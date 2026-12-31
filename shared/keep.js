'use strict';
/* 共用的自动存。每个工具一个自己的 IndexedDB（keep-工具名），东西只在这台设备的这个浏览器里，不上传。
   网页闪退、刷新、被系统关掉，再打开时接着做；做好的图和影片也各留一份，下载没成还能再拿。

   用法：
     const K = Keep('living-brush', {
       pack: async () => ({ data, parts, thumb }),   // 现在这件作品。没东西可存就返回 null
       open: async ({ data, parts }) => {},          // 把存过的作品摆回去
       fresh: () => {},                              // 从头来
       every: 4000, film, button: '#save' });
     K.dirty()      人动过了，过一会儿存
     K.fresh()      换了一张新的（旧的那件留着，在“找回”里）
     K.now()        马上存。存图、做影片这种吃力的事之前先叫一次
     K.begin()      打开网页时叫一次；接上了上次的就返回 true
     K.made(blob, 名字)   做好的文件留一份
     K.recorder(流, {type, bps, name})  录像。一秒一段写进来，断了也留得住；K.raw 是同时录的原画面
   data  是能直接存的东西，每次整份重写，一次写在同一个事务里，要么全成要么全不算。
   parts 是 {名字: 值或者取值的函数}，大而不变的东西（原图、走过的每一步），一个名字只写一次；这次没列出来的就删掉。
   在怪东西游乐场里打开时用另一个库，也不自己接上（游乐场会喂新素材进来），只说一声，由人决定。 */
{ const s = document.createElement('script'); s.src = new URL('disk.js?v=1', document.currentScript.src); s.async = false; document.head.append(s); } // 录像直接写进硬盘，见 disk.js
const Keep = (tool, opt = {}) => {
  const disk = () => typeof Disk !== 'undefined' && Disk;
  let inside = false; try { inside = window.parent !== window; } catch { inside = true; }
  const NAME = 'keep-' + tool + (inside ? '-park' : ''), STORES = ['work', 'parts', 'reels', 'frames', 'made', 'tapes', 'bits'], SPARE = 4, MADE = opt.files || 3;
  const T = (zh, en) => (document.documentElement.lang.startsWith('en') ? en : zh), wait = ms => new Promise(r => setTimeout(r, ms));
  let db = null, sid = Date.now(), let_go = null, had = new Set(), dirt = 0, saving = null, last = 0, worked = false, full = false, stop = false, frames = new Set(), top = 0, came = null;
  const memo = (k, v) => { try { if (v === undefined) return localStorage.getItem(NAME + k); if (v === null) localStorage.removeItem(NAME + k); else localStorage.setItem(NAME + k, v); } catch {} return null; }, broke = !!memo('-making'); addEventListener('pagehide', () => { memo('-making', null); memo('-opening', null); });
  const req = q => new Promise((ok, no) => { q.onsuccess = () => ok(q.result); q.onerror = () => no(q.error); }), done = t => new Promise((ok, no) => { t.oncomplete = () => ok(true); t.onabort = t.onerror = () => no(t.error || Error('abort')); });
  const span = (...k) => IDBKeyRange.bound(k, [...k, []]);
  const connect = () => new Promise((ok, no) => { const q = indexedDB.open(NAME, 1); q.onupgradeneeded = () => STORES.forEach(s => q.result.createObjectStore(s)); q.onsuccess = () => { const d = q.result; d.onversionchange = () => d.close(); d.onclose = () => { if (db === d) db = null; }; ok(d); }; q.onerror = () => no(q.error); setTimeout(() => no(Error('slow')), 6000); });
  let opening = null; const ready = () => (db ? Promise.resolve(db) : (opening ??= connect().then(d => (db = d)).finally(() => (opening = null))));
  // 手机切到后台再回来，和存储的连接有时会断。断了就重新接上再来一次
  const tx = async (names, mode, f) => { for (let go = 0; ; go++) { const d = await ready(); try { const t = d.transaction(names, mode, mode === 'readwrite' && !names.includes('frames') ? { durability: 'strict' } : undefined), end = done(t); end.catch(() => {}); const r = await f(...[].concat(names).map(n => t.objectStore(n))); await end; return r; } catch (e) { if (go || /Quota|DataClone/.test(e?.name)) throw e; if (db === d) { try { d.close(); } catch {} db = null; } await wait(60); } } };
  // 同一件作品只许一个网页开着，免得两边互相盖掉
  const hold = n => (navigator.locks ? new Promise(ok => { navigator.locks.request(NAME + n, { ifAvailable: true }, l => { if (!l) { ok(null); return; } return new Promise(r => ok(r)); }).catch(() => ok(() => {})); }) : Promise.resolve(() => {}));
  const seize = async n => { for (let i = 0; ; i++) { const f = await hold(n); if (f || i > 3) return f; await wait(250); } }; // 刚刷新时，上一个网页可能还没松手
  const take = (n, free) => { let_go?.(); sid = n; let_go = free; };
  const wipe = n => tx(['work', 'parts', 'reels', 'frames'], 'readwrite', (w, p, r, f) => { w.delete(n); p.delete(span(n)); r.delete(n); f.delete(span(n)); });
  const works = async () => (await tx('work', 'readonly', w => req(w.getAll()))).sort((a, b) => b.at - a.at), things = async () => (await tx('made', 'readonly', m => req(m.getAll()))).sort((a, b) => b.at - a.at);
  const flat = async v => (v instanceof Blob ? { _blob: await v.arrayBuffer(), type: v.type } : v), round = v => (v?._blob ? new Blob([v._blob], { type: v.type }) : v);
  const small = c => { try { if (!c?.width) return null; const k = Math.min(1, 220 / Math.max(c.width, c.height)), o = document.createElement('canvas'), x = o.getContext('2d'); o.width = Math.max(1, Math.round(c.width * k)); o.height = Math.max(1, Math.round(c.height * k)); x.fillStyle = '#e9e9e9'; x.fillRect(0, 0, o.width, o.height); x.imageSmoothingQuality = 'high'; x.drawImage(c, 0, 0, o.width, o.height); return new Promise(r => o.toBlob(r, 'image/jpeg', 0.8)).then(b => b && flat(b)); } catch { return null; } };
  /** 旧的只留最近几件。没人要的过程小图也清掉。spare：除了现在这件，留几件。 */
  const prune = async (spare = SPARE) => { const l = await works(), keep = new Set(l.filter(w => w.sid !== sid).slice(0, spare).map(w => w.sid)), reels = await tx('reels', 'readonly', r => req(r.getAllKeys())), loose = await tx('frames', 'readonly', async f => { const s = new Set(); let k = await req(f.openKeyCursor()); while (k) { const n = k.key[0]; s.add(n); k = await req(f.openKeyCursor(IDBKeyRange.lowerBound([n, []], true))); } return [...s]; });
    for (const n of new Set([...l.map(w => w.sid), ...reels, ...loose])) { if (n === sid || keep.has(n)) continue; const free = await hold(n); if (free) { await wipe(n).catch(() => {}); free(); } } };
  const room = async () => { await prune(1).catch(() => {}); await lose((await things()).slice(2)).catch(() => {}); }; // 地方不够了：先让出更早的
  const tight = e => { console.warn(e); if (full) return; full = true; note(T('这里存不下了，现在的样子只在网页里。先存一张图出来。', 'There is no room left to autosave. Save an image now.'), [], 0); };

  const write = async force => {
    if (!dirt && !force) return true; const mark = dirt, n = sid, old = had; let got = opt.pack?.(); if (got?.then) got = await got; const pic = got ? small(got.thumb) : null; if (!got) { if (dirt === mark) dirt = 0; return false; }
    const { data = null, parts = {} } = got, fresh = [], keys = Object.keys(parts); for (const k of keys) if (!old.has(k)) { const v = typeof parts[k] === 'function' ? await parts[k]() : parts[k]; if (v !== undefined && v !== null) fresh.push([k, await flat(v)]); }
    const rec = { sid: n, at: Date.now(), data: await flat(await data), pic: await pic, keys: keys.filter(k => old.has(k) || fresh.some(f => f[0] === k)) };
    const put = () => tx(['work', 'parts'], 'readwrite', (w, p) => { w.put(rec, n); fresh.forEach(([k, v]) => p.put(v, [n, k])); for (const k of old) if (!keys.includes(k)) p.delete([n, k]); });
    try { await put(); } catch (e) { if (!/Quota/.test(e?.name)) throw e; await room(); await put(); }
    if (n === sid) had = new Set(rec.keys); if (dirt === mark) dirt = 0; last = Date.now(); worked = true; if (full) { full = false; bar.remove(); } return true; };
  const now = async (force = true) => { if (stop) return false; while (saving) { await saving; if (!dirt) return true; } if (!dirt && !(force && worked)) { await film(); return false; }
    saving = (async () => { try { navigator.storage?.persist?.()?.catch?.(() => {}); return await write(force); } catch (e) { tight(e); return false; } })(); try { return await saving; } finally { saving = null; await film(); } };

  // —— 过程小图：不放在内存里，一批一批写下去。film.js 用
  let reeling = null; const reel = { broke,
    top: () => ++top,
    /** list：现在留着的每一张 {id, w, h, b}。写下去的，b 就清掉。 */
    async sync(list, meta) { if (stop) return; while (reeling) await reeling; const n = sid, seen = frames, news = list.filter(p => p.b && !seen.has(p.id)), ids = new Set(list.map(p => p.id));
      reeling = (async () => { try { for (let i = 0; i === 0 || i < news.length; i += 24) { const some = news.slice(i, i + 24), bufs = await Promise.all(some.map(p => p.b.arrayBuffer())), end = i + 24 >= news.length; if (n !== sid) return;
            await tx(['frames', 'reels'], 'readwrite', (f, r) => { some.forEach((p, j) => f.put(bufs[j], [n, p.id])); if (end) { for (const k of seen) if (!ids.has(k)) f.delete([n, k]); r.put({ ...meta, list: list.filter(p => seen.has(p.id) || p.b).map(p => [p.id, p.w, p.h]) }, n); } });
            some.forEach(p => { seen.add(p.id); p.sid = n; p.b = null; }); if (end) for (const k of [...seen]) if (!ids.has(k)) seen.delete(k); } } catch (e) { if (/Quota/.test(e?.name)) { await room().catch(() => {}); } console.warn(e); } })(); await reeling; reeling = null; },
    async get(p) { if (p.b) return p.b; const a = await tx('frames', 'readonly', f => req(f.get([p.sid, p.id]))); return a ? new Blob([a], { type: 'image/jpeg' }) : null; },
  };
  const film = async () => { try { await opt.film?.sync?.(); } catch (e) { console.warn(e); } };

  // —— 说一声的小条，和“找回”
  const css = document.createElement('style'); css.textContent = `.k-bar,.k-box{position:fixed;z-index:60;box-sizing:border-box;background:#e9e9e9;color:#15161a;border:1px solid #15161a;font:14px/1.5 "Instrument Sans","PingFang SC","Noto Sans SC","Microsoft YaHei",sans-serif;text-align:left;text-shadow:none;letter-spacing:0;-webkit-user-select:none;user-select:none}
.k-bar{left:16px;top:52px;max-width:min(420px,calc(100vw - 32px));padding:9px 12px 0}.k-bar p,.k-box p{margin:0 0 9px;padding:0;position:static;opacity:1;max-width:none;font:inherit;color:inherit;background:none}.k-bar div{display:flex;flex-wrap:wrap;gap:0 18px}
.k-bar button,.k-box button{all:unset;box-sizing:border-box;cursor:pointer;min-height:44px;display:inline-flex;align-items:center;font:inherit;text-decoration:underline;text-underline-offset:4px;text-decoration-thickness:1px}.k-bar button:focus-visible,.k-box button:focus-visible{outline:1.5px solid #15161a;outline-offset:2px}
.k-box{left:50%;top:50%;transform:translate(-50%,-50%);width:min(520px,calc(100vw - 32px));max-height:calc(100dvh - 48px);overflow:auto;padding:14px 16px 6px;-webkit-overflow-scrolling:touch}.k-box ul{list-style:none;margin:0;padding:0}.k-box li{display:flex;gap:14px;align-items:center;border-top:1px solid #15161a;padding:10px 0;margin:0}.k-box li img,.k-box li i{flex:none;width:84px;height:84px;object-fit:contain;background:#fff;display:grid;place-items:center;font-style:normal}.k-box li div{flex:1;min-width:0}.k-box li p{margin:0}.k-box li button{margin-right:18px}.k-found[hidden]{display:none!important}`; document.head.append(css);
  const press = (label, f) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = label; b.onclick = e => { e.stopPropagation(); f(b); }; return b; }, still = el => { for (const k of ['pointerdown', 'click', 'keydown']) el.addEventListener(k, e => e.stopPropagation()); return el; };
  const bar = still(document.createElement('div')); bar.className = 'k-bar'; bar.setAttribute('role', 'status');
  const note = (text, acts = [], ms = 14000) => { const p = document.createElement('p'), d = document.createElement('div'); p.textContent = text; d.append(...acts.map(([l, f]) => press(l, () => { bar.remove(); f?.(); })), press(T('知道了', 'OK'), () => bar.remove())); bar.replaceChildren(p, d); { const r = door?.parentElement.getBoundingClientRect(); bar.style.top = (r && r.height && r.top < 90 && r.bottom < innerHeight / 3 ? Math.max(52, r.bottom + 6) : 52) + 'px'; } document.body.append(bar); clearTimeout(note.t); if (ms) note.t = setTimeout(() => bar.remove(), ms); };
  const when = t => new Date(t).toLocaleString(T('zh-CN', 'en-AU'), { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' });
  const give = async o => { const b = await whole(o); if (opt.give) return opt.give(b, o.name); const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = o.name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 6e4); };
  const box = still(document.createElement('section')); box.className = 'k-box'; box.setAttribute('role', 'dialog'); let urls = []; const shut = () => { box.remove(); urls.forEach(u => URL.revokeObjectURL(u)); urls = []; };
  const look = async () => { shut(); const [w, m] = await Promise.all([works().catch(() => []), things().catch(() => [])]), ul = document.createElement('ul'), p = document.createElement('p'); box.setAttribute('aria-label', T('找回', 'Recover'));
    const row = (pic, name, ...b) => { const li = document.createElement('li'), d = document.createElement('div'), t = document.createElement('p'); let i; if (pic) { i = new Image(); i.alt = ''; const u = URL.createObjectURL(round(pic)); urls.push(u); i.src = u; } else { i = document.createElement('i'); i.textContent = T('影片', 'video'); } t.textContent = name; d.append(t, ...b); li.append(i, d); return li; };
    const sure = (label, f) => press(label, b => { if (!b.dataset.sure) { b.dataset.sure = 1; b.textContent = T('确定删', 'Really delete'); setTimeout(() => { delete b.dataset.sure; b.textContent = label; }, 2600); return; } f(); });
    for (const o of w) ul.append(row(o.pic, `${when(o.at)}${o.sid === sid ? T('　现在这件', ' · open now') : ''}`, ...(o.sid === sid ? [] : [press(T('接着做', 'Continue'), async () => { shut(); if (!(await load(o.sid))) note(T('这件在另一个网页里开着，或者打不开。', 'This one is open in another tab, or would not open.')); }), sure(T('删掉', 'Delete'), async () => { await wipe(o.sid).catch(() => {}); look(); })])));
    for (const o of m) ul.append(row(/^image/.test(o.type) && o.data ? { _blob: o.data, type: o.type } : o.pic, `${when(o.at)}　${o.cut ? T('录到一半断了的', 'cut-off recording') : /^video/.test(o.type) ? o.raw || /原视频|_original/.test(o.name) ? T('原视频', 'original video') : T('存过的影片', 'finished video') : T('存过的图', 'finished image')}　${((o.size || 0) / 1e6).toFixed(1)} MB`, press(T('再存一次', 'Save again'), () => give(o)), sure(T('删掉', 'Delete'), async () => { await lose([o]); look(); })));
    p.textContent = !db ? T('这个浏览器不让存，关掉网页就没了。', 'This browser will not keep anything after the page closes.') : w.length + m.length ? T('自动存在这台设备的这个浏览器里。只留最近几件，要紧的请存成图或影片。清掉浏览器数据，它们也会没。', 'Kept automatically in this browser on this device. Only the latest few stay, so save anything important as a file. Clearing browser data removes them.') : T('还没有。动手以后会自动存在这里。', 'Nothing yet. Once you start, it is kept here automatically.'); box.replaceChildren(p, ul, press(T('关上', 'Close'), shut)); document.body.append(box); box.scrollTop = 0; };
  addEventListener('keydown', e => { if (e.key === 'Escape') shut(); }); addEventListener('pointerdown', e => { if (box.isConnected && !box.contains(e.target)) shut(); }, true);
  let door = null; { const at = typeof opt.button === 'string' ? document.querySelector(opt.button) : opt.button; if (at) { door = document.createElement('button'); door.type = 'button'; door.className = 'k-found'; door.id = 'k-found'; const label = () => { door.textContent = T('找回', 'Recover'); if (box.isConnected) shut(); }; label(); new MutationObserver(label).observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] }); door.onclick = e => { e.stopPropagation(); if (box.isConnected) shut(); else look(); }; opt.before ? at.before(door) : opt.first ? at.prepend(door) : at.after(door); } }

  const load = async (n, free) => { if (n === sid) return false; if (!free) { await now(); free = await seize(n); } if (!free) return false;
    try { const [rec, keys, vals, r] = await tx(['work', 'parts', 'reels'], 'readonly', async (w, p, q) => Promise.all([req(w.get(n)), req(p.getAllKeys(span(n))), req(p.getAll(span(n))), req(q.get(n))])); if (!rec) throw Error('gone'); const parts = {}; keys.forEach(([, k], i) => (parts[k] = round(vals[i])));
      memo('-opening', n + ':' + (memo('-tried') || 0)); memo('-tried', String(+(memo('-tried') || 0) + 1)); while (saving) await saving; while (reeling) await reeling; if (sid !== n) take(n, free); had = new Set(keys.map(k => k[1])); dirt = 0; worked = true; frames = new Set((r?.list || []).map(f => f[0])); top = Math.max(top, ...frames, 0); opt.film?.restore?.(r ? { ...r, list: r.list.map(([id, w, h]) => ({ id, w, h, sid: n, b: null })) } : null);
      await opt.open({ data: round(rec.data), parts, at: rec.at }); setTimeout(() => { memo('-opening', null); memo('-tried', null); }, 3000); dirt = 0; return true;
    } catch (e) { console.warn(e); memo('-opening', null); if (sid === n) { sid = Math.max(Date.now(), n + 1); had = new Set(); frames = new Set(); worked = false; } free(); opt.film?.clear?.(); return false; } };
  const fresh = () => { if (dirt) now(); const n = Math.max(Date.now(), sid + 1); let_go?.(); let_go = null; sid = n; had = new Set(); frames = new Set(); dirt = 0; worked = false; if (db) { hold(n).then(f => { if (sid === n) let_go = f; else f?.(); }); prune().catch(() => {}); } };

  // 做好的文件。小的整份存（data），录像直接用录的时候写下的碎片（tape），不再抄一遍，省内存
  const whole = async o => (o.disk ? new Blob([await disk().get(o.disk)], { type: o.type }) : o.data ? new Blob([o.data], { type: o.type }) : new Blob((await tx('bits', 'readonly', b => req(b.getAll(span(o.tape))))).map(a => new Blob([a])), { type: o.type }));
  const lose = l => (l.length ? tx(['made', 'bits'], 'readwrite', (m, b) => l.forEach(o => { m.delete(o.id); if (o.disk) disk()?.drop(o.disk); if (o.tape) b.delete(span(o.tape)); })) : null);
  const trim = async () => { const l = await things(), vid = o => /^video/.test(o.type); await lose([...l.filter(vid).slice(6), ...l.filter(o => !vid(o)).slice(MADE)]); };
  const turnIn = async (o, more = {}) => { const size = o.disk ? await disk().get(o.disk).then(f => f.size).catch(() => 0) : await tx('bits', 'readonly', b => new Promise((ok, no) => { let s = 0; const q = b.openCursor(span(o.id)); q.onerror = () => no(q.error); q.onsuccess = () => { const c = q.result; if (!c) return ok(s); s += c.value.byteLength; c.continue(); }; })); await tx(['tapes', 'made'], 'readwrite', (t, m) => { t.delete(o.id); if (size) m.put({ id: o.id, at: Math.floor(o.id), name: o.name, type: o.type, ...(o.disk ? { disk: o.disk } : { tape: o.id }), size, ...more }, o.id); }); return size; };
  /** 上次录到一半断了的，放进“找回”。 */
  const mend = async () => { let n = 0; for (const o of await tx('tapes', 'readonly', t => req(t.getAll()))) { const free = await seize('t' + o.id); if (!free) continue; try { if (await turnIn(o, { cut: true })) n++; } finally { free(); } } return n; };
  const made = async (blob, name, more = {}) => { if (!blob) return false; try { const o = { id: Date.now() + Math.random(), at: Date.now(), name, type: blob.type, size: blob.size, data: await blob.arrayBuffer(), ...more }; const put = () => tx('made', 'readwrite', m => m.put(o, o.id)); try { await put(); } catch (e) { if (!/Quota/.test(e?.name)) throw e; await room(); await put(); } await trim(); return true; } catch (e) { console.warn(e); return false; } };
  const tape = (name, type) => { const id = Date.now() + Math.random(), o = { id, name, type }, loose = new Map(); let free = null, n = 0, file = null, line = hold('t' + id).then(async f => { free = f; if (disk() && (await disk().ready())) { file = disk().open(NAME + '-' + id); o.disk = file.name; } return tx('tapes', 'readwrite', t => t.put(o, id)); }).catch(console.warn); return {
    push(b) { if (!b?.size) return; const i = n++; loose.set(i, b); line = line.then(async () => { if (file) { file.push(b); loose.delete(i); return; } const a = await b.arrayBuffer(), put = () => tx('bits', 'readwrite', s => s.put(a, [id, i])); try { await put(); } catch (e) { if (!/Quota/.test(e?.name)) throw e; await room(); await put(); } loose.delete(i); }).catch(console.warn); },
    /** 录完了：拼成一个文件交出来，浏览器里也留着一份。 */
    async done() { await line; if (!n) { await tx('tapes', 'readwrite', t => t.delete(id)).catch(console.warn); free?.(); return null; }
      if (file) { const blob = await file.end(type); try { await turnIn(o, file.full ? { cut: true } : {}); await trim(); } catch (e) { console.warn(e); } free?.(); return blob; }
      let l = []; try { const [ks, vs] = await tx('bits', 'readonly', b => Promise.all([req(b.getAllKeys(span(id))), req(b.getAll(span(id)))])); ks.forEach((q, j) => (l[q[1]] = new Blob([vs[j]]))); } catch (e) { console.warn(e); } loose.forEach((b, i) => (l[i] = b)); const blob = new Blob(l.filter(Boolean), { type });
      try { await turnIn(o); await trim(); } catch (e) { console.warn(e); } free?.(); return blob; } }; };
  /** 录一路画面，一秒一段写下去。stop() 交出录好的文件，没录到就是 null。 */
  const recorder = (stream, { type, bps, name }) => { const r = new MediaRecorder(stream, { mimeType: type, videoBitsPerSecond: bps, videoKeyFrameIntervalDuration: 1000 }), t = tape(name, type.split(';')[0]); r.ondataavailable = e => t.push(e.data); const ended = new Promise(ok => (r.onstop = () => { self.raw?.halt(); ok(t.done()); })), self = { ended, raw: null, get on() { return r.state !== 'inactive'; }, stop() { if (r.state !== 'inactive') r.stop(); self.raw?.halt(); return ended; } }; r.start(1000); return self; };
  /** 录像时，把没加效果的原画面也录一份。摄像头直接录它自己的流（最省力）；影片抄到一张小画布上录。
      录不了、或者跟不上（lag 里看每一帧隔多久），就放下这一路，效果版不受影响。 */
  const raw = ({ stream, el, type, name, small = false }) => { let c = null, x = null, s = stream, slow = 0, quit = false, r; const off = { paint() {}, lag() {}, halt() {}, stop: async () => null, quit: true };
    try { if (s) s = new MediaStream(s.getVideoTracks()); else { const w = el.videoWidth, h = el.videoHeight, k = Math.min(1, (small ? 960 : 1280) / Math.max(w, h)); c = document.createElement('canvas'); c.width = Math.max(2, Math.round((w * k) / 2) * 2); c.height = Math.max(2, Math.round((h * k) / 2) * 2); x = c.getContext('2d'); x.drawImage(el, 0, 0, c.width, c.height); s = c.captureStream(30); } r = recorder(s, { type, bps: 8e6, name }); } catch (e) { console.warn(e); return off; }
    return { name, paint() { if (c && !quit) x.drawImage(el, 0, 0, c.width, c.height); }, lag(dt) { slow = slow * 0.96 + Math.min(dt, 0.5) * 0.04; if (slow > 0.14 && !quit) { quit = true; r.stop(); } }, halt() { r.stop(); }, get quit() { return quit; }, async stop() { const b = await r.stop(); if (c) { s.getTracks().forEach(t => t.stop()); c.width = c.height = 0; } return b; } }; };

  const begin = async () => { try { await ready(); } catch (e) { console.warn(e); return false; }
    const n = sid; hold(n).then(f => { if (sid === n) let_go = f; else f?.(); }); let cut = 0; try { cut = await mend(); } catch (e) { console.warn(e); }
    let l = []; try { l = await works(); } catch (e) { console.warn(e); } const [bs, bn] = (memo('-opening') || '').split(':').map(Number), bad = bn > 0 ? bs : 0; if (!bs) memo('-tried', null); memo('-opening', null); // 连着两次都在打开它的时候断掉，才不再自动打开
    const again = o => async () => { if (!(await load(o.sid))) note(T('没能打开它。它还留在“找回”里。', 'It would not open. It is still under Recover.')); };
    let got = null; if (!opt.open) l = []; let mine = null; for (const o of l) { if ((mine = await seize(o.sid))) { got = o; break; } } // 别的网页正开着的跳过
    if (got && inside) { mine(); note(T('上次在这里没做完的还留着。', 'Something you left unfinished here is still kept.'), [[T('接着做', 'Continue'), again(got)]]); }
    else if (got && got.sid === bad) { mine(); mine = null; note(T('上次打开这件作品时网页断了，所以先没有打开。它还在。', 'The page broke while opening your last piece, so it was left closed. It is still here.'), [[T('再试一次', 'Try again'), again(got)]], 0); got = null; }
    else if (got && opt.skip?.()) { mine(); got = null; } else if (got) { if (await load(got.sid, mine)) { came = got; mine = null; note(T('接着上次的做。', 'Picked up where you left off.') + (broke ? T('上次做影片时网页断了，这次会做得小一点。', ' The page broke while making a video, so the next one will be smaller.') : ''), [...(cut ? [[T('看看录到一半的影片', 'See the cut-off recording'), look]] : []), [T('从头来', 'Start fresh'), () => { fresh(); opt.film?.clear?.(); opt.fresh?.(); note(T('上一件还留着，在“找回”里。', 'The last piece is kept under Recover.')); }]]); } else { got = null; note(T('没能打开上次的作品。它还留在“找回”里。', 'Your last piece would not open. It is still under Recover.'), [], 0); } }
    if (cut && !came) note(T('上次录到一半断了，录到的部分还在。', 'A recording was cut off last time. What was captured is still here.'), [[T('看看', 'See it'), look]], 0);
    prune().catch(() => {}); return !!came; };
  // 切到后台太久，手机会把显卡收走，画面就空了。这时不能再存（会存成空的），请人重新打开
  opt.canvas?.addEventListener('webglcontextlost', e => { e.preventDefault(); if (stop) return; stop = true; clearInterval(clock); note(T('画面被手机收走了，作品已经存着。', 'The device took the canvas away. Your work is saved.'), [[T('重新打开', 'Reopen'), () => location.reload()]], 0); });
  const every = opt.every || 4000, clock = setInterval(() => { if (dirt && !saving && !opt.busy?.() && Date.now() - last > every) now(false); }, 1000), away = () => { if (dirt) now(false); else film(); };
  document.addEventListener('visibilitychange', () => { if (document.hidden) away(); }); addEventListener('pagehide', away); addEventListener('freeze', away);
  if (inside) window.__keepNow = () => (dirt && !stop ? now(false) : saving || film()); // 游乐场关掉工具之前先叫它存一次
  return { begin, now, fresh, load, look, made, recorder, raw, note, reel, prune, inside, T, works, things, get worked() { return worked; }, get on() { return !!db; }, get sid() { return sid; }, get pending() { return dirt; }, dirty() { dirt++; },
    film(f) { opt.film = f; },
    /** 正在做影片时记一笔。没清掉就说明上次崩在这里。 */
    making: on => memo('-making', on ? '1' : null), broke, stop() { stop = true; clearInterval(clock); } };
};
