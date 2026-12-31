{
  const $ = s => document.querySelector(s), canvas = $('#c'), glass = Glass(canvas), mold = Mold(), phone = Math.min(screen.width, screen.height) < 600;
  // 顶上那行字：平时说手上这个工具怎么用，有事时先说事，过几秒换回来
  const HINT = { sow: '点画面，种一块霉。霉里面是刚才，外面是现在。', feed: '按住一块霉不放，它会长得更快。', cut: '在霉上划一刀，把它切开。', turn: '按住一块霉左右拖，转它的时间。' };
  let pen = 'sow'; const say = (t, ms = 5000) => { const p = $('#say'); p.textContent = Lang.t(t); clearTimeout(say.t); if (ms) say.t = setTimeout(() => (p.textContent = Lang.t(HINT[pen])), ms); };
  if (!glass) say('这个浏览器打不开它。换新版 Chrome 或 Edge 试试。', 0);
  else {
    const GRID = phone ? 190 : 250, PAST = phone ? 448 : 640, eye = document.createElement('canvas'), ex = eye.getContext('2d', { willReadFrequently: true });
    let film = null, stream = null, mirror = false, clip = 0, going = true, touched = false, deep = 6, tint = 0.45, grain = 0.45, fresh = true, since = 0, seen = 9, last = 0, url = null, big = phone ? 960 : 1280, slow = 0, still = 0, ready = false, turn = 0;
    // —— 自动存：霉、它记着的过去、正在放的画面。断了再打开接着长
    let src = null; const jpeg = c => new Promise(r => c.toBlob(r, 'image/jpeg', 0.88)), bytes = async c => (await jpeg(c)).arrayBuffer(), pic = b => createImageBitmap(b instanceof Blob ? b : new Blob([b]));
    const K = Keep('time-mold', { every: 12000, canvas, button: '#lang', before: true, busy: () => !!rec, give: (b, n) => keep(b, n.split('.').pop(), n), skip: () => touched,
      pack: () => { if (!touched || !ready || !src) return null; const ring = glass.sheet(); if (!ring) return null; let frame = null; if (!src.part && src.kind !== 'clip') { const v = film, k = Math.min(1, 1280 / Math.max(v.videoWidth, v.videoHeight)); frame = document.createElement('canvas'); frame.width = even(v.videoWidth * k); frame.height = even(v.videoHeight * k); const x = frame.getContext('2d'); if (mirror) x.setTransform(-1, 0, 0, 1, frame.width, 0); x.drawImage(v, 0, 0, frame.width, frame.height); }
        const parts = {}; if (src.part) parts[src.part] = src.file; for (const c of mold.list) if (c.slot >= 0 && c.pin) parts['pin' + c.pin] = () => jpeg(glass.grab(c.slot, c.len));
        const d = { mold: mold.save(), glass: glass.state, src: { kind: src.kind, id: src.id, part: src.part }, at: film.currentTime, going, still, dials: ['hunger', 'span', 'grain', 'tint'].map(i => $('#' + i).value) }; return { thumb: glass.shot(240, false, ...view()), parts, data: (async () => ({ ...d, ring: await bytes(ring), frame: frame && (await bytes(frame)) }))() }; },
      open: async ({ data: d, parts }) => { const f = d.src.part && parts[d.src.part]; quiet(); if (mold.W) mold.clear(); touched = true; let ok = false;
        try { if (d.src.kind === 'clip') { clip = Math.max(0, CLIPS.findIndex(c => c.id === d.src.id)); ok = await sample(); } else if (f) { const u = URL.createObjectURL(f); await (d.src.kind === 'photo' ? photo(u) : start(u)); if (url) URL.revokeObjectURL(url); url = u; mark(-1); ok = true; src = { ...d.src, file: f }; if (d.src.kind === 'film') film.currentTime = d.at; } } catch (e) { console.warn(e); }
        if (!ok && d.frame) { const u = URL.createObjectURL(new Blob([d.frame])); await photo(u); URL.revokeObjectURL(u); mark(-1); src = { kind: d.src.kind }; }
        const pins = []; for (const c of d.mold.colonies) { const b = c.pin && parts['pin' + c.pin]; if (b) pins.push({ img: await pic(b), slot: c.slot, len: c.len }); else c.slot = -1; } glass.load(d.glass, await pic(d.ring), pins); mold.load(d.mold); still = film._still ? d.still || 0.01 : 0;
        ['hunger', 'span', 'grain', 'tint'].forEach((i, n) => { $('#' + i).value = d.dials[n]; $('#' + i).dispatchEvent(new Event('input')); }); document.querySelectorAll('#skins button').forEach((o, n) => o.setAttribute('aria-pressed', n === d.mold.wear + 1)); pause(d.going); fresh = true; },
      fresh: () => { mold.clear(); touched = false; if (!film) sample(); } });
    const even = v => Math.max(2, Math.round(v / 2) * 2);

    // —— 画面大小
    const fit = () => { const m = $('#stage'), k = Math.min(m.clientWidth / canvas.width, m.clientHeight / canvas.height), w = canvas.width * k, h = canvas.height * k; canvas.style.width = w + 'px'; canvas.style.height = h + 'px'; canvas.style.left = (m.clientWidth - w) / 2 + 'px'; canvas.style.top = (m.clientHeight - h) / 2 + 'px'; };
    const shape = () => { const a = film.videoWidth, b = film.videoHeight, k = Math.min(1, big / Math.max(a, b)) * Math.max(1, 900 / Math.max(a, b)); canvas.width = even(a * k); canvas.height = even(b * k); fit(); };
    const adopt = v => { // 接上新的视频。以前的过去还留着
      if (film && film !== v) { film.pause(); if (film._still) film._still = false; film.srcObject = null; film.removeAttribute('src'); film.load(); } film = v; fresh = true; still = v._still ? 0.01 : 0; shape(); const a = v.videoWidth, b = v.videoHeight, k = PAST / Math.max(a, b), g = GRID / Math.max(a, b);
      glass.size(even(a * k), even(b * k)); mold.resize(Math.max(24, Math.round(a * g)), Math.max(24, Math.round(b * g))); eye.width = mold.W; eye.height = mold.H; seen = 9; since = 9; ready = true; };
    const start = (src, live) => new Promise((ok, no) => {
      const v = document.createElement('video'), mine = ++turn; v.muted = v.playsInline = v.loop = true; v.setAttribute('muted', ''); v.setAttribute('playsinline', ''); if (live) v.srcObject = src; else v.src = src;
      const late = setTimeout(() => no(Error('slow')), 20000); v.onerror = () => { clearTimeout(late); no(Error('bad')); };
      v.onloadeddata = async () => { clearTimeout(late); if (mine !== turn) return no(Error('old')); if (!v.videoWidth) return no(Error('bad')); if (going || live) await v.play().catch(() => {}); if (mine !== turn) { v.pause(); return no(Error('old')); } adopt(v); ok(); }; });
    let front = !phone; const quiet = () => { $('#turn').hidden = true; stream?.getTracks().forEach(t => t.stop()); stream = null; mirror = false; $('#cam').textContent = Lang.t('摄像头'); };
    const photo = async u => { // 照片装成一段不动的视频
      const i = new Image(); i.src = u; await i.decode(); const mine = ++turn, k = Math.min(1, 2400 / Math.max(i.naturalWidth, i.naturalHeight)), c = document.createElement('canvas'); c.width = even(i.naturalWidth * k); c.height = even(i.naturalHeight * k); c.getContext('2d').drawImage(i, 0, 0, c.width, c.height); if (mine !== turn) throw Error('old');
      Object.assign(c, { videoWidth: c.width, videoHeight: c.height, readyState: 4, currentTime: 1, _still: true, play: async () => {}, pause() {}, load() {} }); adopt(c); };
    const open = async file => { if (!file) return; const pic = file.type.startsWith('image/'); if (!pic && !file.type.startsWith('video/')) return say('这不是视频，也不是照片。'); const u = URL.createObjectURL(file); try { await (pic ? photo(u) : start(u)); quiet(); if (url) URL.revokeObjectURL(url); url = u; mark(-1); pause(true); src = pic || file.size < 8e7 ? { kind: pic ? 'photo' : 'film', part: 'src' + Date.now(), file } : { kind: 'big' }; if (touched) K.dirty(); say(pic ? '在照片上种，长出来的是上一段视频。' : mold.list.length ? '霉还活着，里面装着上一段视频。' : '点一下，让它开始发霉。'); } catch (e) { URL.revokeObjectURL(u); if (e.message !== 'old') say(pic ? '这张照片打不开。换成 JPG 或 PNG 再试。' : '这段视频浏览器打不开。换成 MP4（H.264）再试。', 8000); } };
    const read = id => window.CLIP?.[id] ? Promise.resolve() : new Promise((ok, no) => { const t = document.createElement('script'); t.src = `clips/${id}.js?v=2`; t.onload = ok; t.onerror = no; document.head.append(t); });
    const made = {}, sample = async () => { const { id } = CLIPS[clip]; try { if (!made[id]) { await read(id); const blob = await (await fetch(CLIP[id]).catch(() => null))?.blob(); made[id] = blob ? URL.createObjectURL(blob) : CLIP[id]; } if (CLIPS[clip].id !== id) return; await start(made[id]); quiet(); mark(clip); src = { kind: 'clip', id }; if (touched) K.dirty(); return true; } catch (e) { if (e.message !== 'old') say('示例没打开。点“放视频、照片”试试你自己的。', 8000); } };
    const mark = n => document.querySelectorAll('#clips button').forEach((b, i) => b.setAttribute('aria-pressed', i === n));
    CLIPS.forEach((c, n) => { const b = document.createElement('button'), i = new Image(); i.src = c.pic; i.alt = ''; b.append(i); b.setAttribute('aria-label', c.name); b.title = c.name; b.addEventListener('click', () => { clip = n; pause(true); sample(); }); $('#clips').append(b); });
    ['随它', '菌褶', '年轮', '云芝', '迷宫', '细胞', '霉'].forEach((t, n) => { const b = document.createElement('button'); b.textContent = t; b.setAttribute('aria-pressed', !n); b.addEventListener('click', () => { mold.wear = n - 1; const early = n && !touched && mold.list.length; if (early) mold.list.forEach(c => (c.skin = n - 1)); document.querySelectorAll('#skins button').forEach(o => o.setAttribute('aria-pressed', o === b)); pens[0].click(); say(early ? Lang.en ? `Pattern changed to ${Lang.t(t)}. Tap somewhere else to plant more.` : `长成${t}了。点别的地方，再种一块。` : n ? Lang.en ? `Pattern set to ${Lang.t(t)}. Tap the picture to plant some.` : `花纹换成${t}。点画面，种一块看看。` : '花纹让它自己挑。点画面，种一块看看。'); }); $('#skins').append(b); });

    // —— 每一帧
    const dirty = () => { const v = film; if (v.readyState < 2) return; if (v.currentTime !== v._t || stream) { v._t = v.currentTime; glass.show(v, mirror); rec?.raw?.paint(); } };
    const tick = dt => {
      if (!ready) return; dirty(); rec?.raw?.lag(dt); if (touched && going && !rec) K.dirty(); const gap = deep / glass.RING;
      if (going) {
        seen += dt; since += dt; if (still) still += dt / gap; else if (since >= gap) { glass.keep(); since = since > gap * 3 ? 0 : since - gap; }
        if (seen > 0.12) { seen = 0; ex.setTransform(mirror ? -1 : 1, 0, 0, 1, mirror ? mold.W : 0, 0); ex.drawImage(film, 0, 0, mold.W, mold.H); mold.see(ex.getImageData(0, 0, mold.W, mold.H).data, fresh); fresh = false; }
        if (held && pen === 'feed') mold.feed(held.x, held.y, dt); mold.run(dt); }
      glass.draw(...view()); };
    const view = () => { const gap = deep / glass.RING; return [mold, since / gap, 1, tint, 1 / gap, grain, still]; };
    const frame = t => { requestAnimationFrame(frame); const dt = (t - last) / 1000; if (dt < 0.029) return; last = t; tick(Math.min(dt, 0.1));
      if (!rec && dt < 1) { slow = slow * 0.97 + dt * 0.03; if (slow > 0.06 && big > 640 && ready) { big = Math.max(640, Math.round(big * 0.8)); slow = 0.03; shape(); } } }; // 电脑跑不动就把画面变小一点

    // —— 手
    let held = null, kin = null; const at = e => { const r = canvas.getBoundingClientRect(); return { x: (e.clientX - r.left) / r.width, y: (e.clientY - r.top) / r.height }; };
    canvas.addEventListener('pointerdown', e => { if (!ready || e.button) return; touched = true; K.dirty(); try { canvas.setPointerCapture(e.pointerId); } catch {} held = at(e); if (pen === 'sow') { kin = mold.sow(held.x, held.y); } if (pen === 'cut') mold.cut(held.x, held.y, held.x, held.y); if (pen === 'turn') { kin = mold.turn(held.x, held.y, 0); if (!kin && mold.list.length) say('按在霉上，左右拖。'); } if (pen !== 'sow' && !mold.list.length) say('还没有霉。先用“种”点一下画面。'); });
    canvas.addEventListener('pointermove', e => { if (!held) return; const p = at(e), d = Math.hypot((p.x - held.x) * mold.W, (p.y - held.y) * mold.H); if (pen === 'cut') { mold.cut(held.x, held.y, p.x, p.y); held = p; } else if (pen === 'sow') { if (d > 2) { const n = Math.ceil(d / 2); for (let i = 1; i <= n; i++) mold.sow(held.x + ((p.x - held.x) * i) / n, held.y + ((p.y - held.y) * i) / n, kin); held = p; } } else { if (pen === 'turn') { if (kin) { kin.turn = (kin.turn || 0) + (p.x - held.x) * 110; kin.spin = (kin.spin || 0) * 0.6 + (p.x - held.x) * 1400; } else kin = mold.turn(p.x, p.y, p.x - held.x); } held = p; } });
    const up = () => { if (!held) return; held = kin = null; if (pen === 'cut') mold.healed(); mold.remember(); }; canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up);
    const pens = [...document.querySelectorAll('[data-pen]')]; pens.forEach(b => b.addEventListener('click', () => { pen = b.dataset.pen; say(HINT[pen], 0); pens.forEach(o => o.setAttribute('aria-pressed', o === b)); }));
    const pause = v => { going = v; $('#stop').textContent = Lang.t(v ? '停' : '继续'); if (film) v ? film.play().catch(() => {}) : film.pause(); };
    $('#stop').addEventListener('click', () => pause(!going)); $('#clean').addEventListener('click', () => { if (mold.list.length) K.fresh(); mold.clear(); pens[0].click(); });
    // 怎么玩：第一次来是开着的，收起以后记住。从游乐场进来时那边有提示，先收着
    const help = (v, keep = true) => { $('#how').hidden = !v; $('#ask').setAttribute('aria-expanded', v); $('#ask b').textContent = v ? '×' : '？'; $('#ask span').textContent = Lang.t(v ? '收起' : '怎么玩'); if (keep) try { localStorage.setItem('time-mold-how', v ? 'open' : 'shut'); } catch {} fit(); };
    let shown = true; try { shown = localStorage.getItem('time-mold-how') !== 'shut'; } catch {} try { if (parent !== window && parent.location.pathname.includes('/playground/')) shown = false; } catch {}
    help(shown, false); $('#ask').addEventListener('click', () => help($('#how').hidden)); document.querySelectorAll('#how details').forEach(d => d.addEventListener('toggle', fit));
    $('#more').addEventListener('click', e => { const t = $('#tune'); t.hidden = !t.hidden; e.currentTarget.setAttribute('aria-expanded', !t.hidden); fit(); });
    const dials = [], dial = (id, f, w) => { const i = $(id), go = () => { f(+i.value); i.nextElementSibling.textContent = w(+i.value); }; dials.push(go); i.addEventListener('input', go); go(); };
    dial('#hunger', v => (mold.hunger = v), v => Lang.t(v < 0.6 ? '慢' : v < 1.6 ? '一般' : '快')); dial('#span', v => (deep = v), v => v + (Lang.en ? ' s' : ' 秒')); dial('#grain', v => (grain = v / 100), v => v + '%'); dial('#tint', v => (tint = v), v => Math.round(v * 100) + '%');
    $('#put').addEventListener('click', () => $('#file').click()); $('#file').addEventListener('change', e => { open(e.target.files[0]); e.target.value = ''; });
    $('#cam').addEventListener('click', async () => {
      if (stream) { quiet(); return sample(); }
      let s; try { s = await navigator.mediaDevices.getUserMedia({ video: { width: { ideal: 1280 }, facingMode: front ? 'user' : 'environment' } }); pause(true); await start(s, true); stream = s; src = { kind: 'cam' }; mark(-1); mirror = s.getVideoTracks()[0]?.getSettings?.().facingMode !== 'environment'; $('#cam').textContent = Lang.t('关摄像头'); say('用手去蹭霉试试，它会被你带走。', 8000); navigator.mediaDevices.enumerateDevices?.().then(l => ($('#turn').hidden = !stream || l.filter(d => d.kind === 'videoinput').length < 2)); } catch (e) { s?.getTracks().forEach(t => t.stop()); if (e.message === 'old') return; say(e.name === 'NotFoundError' ? '没有找到摄像头。' : '摄像头没打开。看看浏览器有没有允许，或者先放一段视频。', 8000); } });
    $('#turn').addEventListener('click', async () => { front = !front; quiet(); $('#cam').click(); });
    const wide = v => { document.body.classList.toggle('bare', v); fit(); }, full = () => { const v = !document.body.classList.contains('bare'); wide(v); if (v) document.documentElement.requestFullscreen?.().catch(() => {}); else if (document.fullscreenElement) document.exitFullscreen(); };
    $('#wide').addEventListener('click', full); $('#back').addEventListener('click', full); document.addEventListener('fullscreenchange', () => { if (!document.fullscreenElement) wide(false); });
    addEventListener('dragover', e => { e.preventDefault(); document.body.classList.add('drop'); }); addEventListener('dragleave', e => { if (!e.relatedTarget) document.body.classList.remove('drop'); }); addEventListener('drop', e => { e.preventDefault(); document.body.classList.remove('drop'); open(e.dataTransfer.files[0]); });
    addEventListener('keydown', e => { if (e.ctrlKey || e.metaKey || e.altKey) return; if ('1234'.includes(e.key)) pens[e.key - 1].click(); if (e.key === 'Escape') { if (document.body.classList.contains('bare')) wide(false); else if (!$('#how').hidden) help(false); } if (e.key === 'f') full(); if (e.key === ' ' && !/BUTTON|INPUT/.test(e.target.tagName)) { e.preventDefault(); pause(!going); } });

    // —— 存。Claude 里走它的下载；自己电脑上可以选一次文件夹，以后直接写进去
    let dl = null, folder = null, rec = null; const save = $('#save'), film_ = $('#rec'), spot = $('#spot'), inside = !!window.claude?.use;
    if (inside) { save.hidden = film_.hidden = $('#only').hidden = true; window.claude.use('downloads').then(d => { if (d) { dl = d; save.hidden = film_.hidden = $('#only').hidden = false; } }); }
    const db = f => new Promise(ok => { try { const q = indexedDB.open('time-mold', 1); q.onupgradeneeded = () => q.result.createObjectStore('notes'); q.onerror = () => ok(); q.onsuccess = () => { const t = q.result.transaction('notes', 'readwrite'), r = f(t.objectStore('notes')); t.oncomplete = () => ok(r.result); t.onerror = t.onabort = () => ok(); }; } catch { ok(); } });
    const named = () => (spot.textContent = folder ? (Lang.en ? `Saving to ${folder.name}` : `存到：${folder.name}`) : Lang.t('存到哪里'));
    if (window.showDirectoryPicker && !inside) { spot.hidden = false; db(s => s.get('folder')).then(f => { if (f && !folder) { folder = f; named(); } }); }
    spot.addEventListener('click', async () => { try { folder = await showDirectoryPicker({ id: 'time-mold', mode: 'readwrite', startIn: 'videos' }); db(s => s.put(folder, 'folder')); named(); say(Lang.en ? `From now on it saves straight into “${folder.name}”.` : `以后都直接存进“${folder.name}”。`); } catch (e) { if (e?.name !== 'AbortError') say('这个文件夹用不了，换一个试试。'); } });
    const allowed = async () => { if (!folder) return false; const o = { mode: 'readwrite' }; try { return (await folder.queryPermission(o)) === 'granted' || (await folder.requestPermission(o)) === 'granted'; } catch { return false; } };
    const nameIt = (ext, tag = '') => { const d = new Date(), n = v => String(v).padStart(2, '0'); return `time-mold-${n(d.getMonth() + 1)}${n(d.getDate())}-${n(d.getHours())}${n(d.getMinutes())}${n(d.getSeconds())}${tag}.${ext}`; };
    const keep = async (blob, ext, filename) => { if (!filename) { filename = nameIt(ext); await Promise.race([K.made(blob, filename), new Promise(r => setTimeout(r, 2500))]); }
      if (dl) { try { await dl.save({ filename, data: blob }); } catch (e) { if (e?.code !== 'declined') say('没有存下来，再试一次。'); } return; }
      if (await allowed()) try { const w = await (await folder.getFileHandle(filename, { create: true })).createWritable(); await w.write(blob); await w.close(); return say(Lang.en ? `Saved: ${folder.name} / ${filename}` : `存好了：${folder.name} / ${filename}`); } catch (e) { console.warn(e); say(Lang.en ? `Couldn’t save into “${folder.name}”, so it was downloaded instead.` : `没能存进“${folder.name}”，这次改成下载。`); }
      const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = filename; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 6e4); };
    const snap = alone => { if (!ready) return; if (alone && !mold.list.length) return say('还没有霉。先种一点。'); glass.shot(2400, alone, ...view()).toBlob(b => (b ? keep(b, 'png') : say('没有存下来，再试一次。'))); }; // 存 2400 像素的大图
    save.addEventListener('click', () => snap(false)); $('#only').addEventListener('click', () => snap(true));
    film_.addEventListener('click', () => { // 按一下开始，再按一下停，最长一分钟
      if (rec) return rec.stop(); if (!ready) return; const type = ['video/mp4;codecs=avc1.640028', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm'].find(t => window.MediaRecorder?.isTypeSupported(t)); if (!type) return say('这个浏览器录不了。换新版 Chrome 或 Edge 试试。');
      // 效果版和没长霉的原画面一起录，同时开始、同时停。手机跟不上时先放下原画面那一路
      K.now(); const s = canvas.captureStream(30), t0 = performance.now(), ext = type.includes('mp4') ? 'mp4' : 'webm', name = nameIt(ext), name2 = nameIt(ext, Lang.en ? '_original' : '_原视频'); let r; try { r = K.recorder(s, { type, bps: 1e7, name }); } catch { return say('这个浏览器录不了。换新版 Chrome 或 Edge 试试。'); } rec = r; if (!film._still) r.raw = K.raw({ stream, el: film, type, name: name2, small: phone });
      const clock = setInterval(() => { const n = Math.floor((performance.now() - t0) / 1000); film_.textContent = Lang.en ? `Stop ${n} s` : `停下 ${n} 秒`; if (n >= 60) r.stop(); }, 250); film_.setAttribute('aria-pressed', true); film_.textContent = Lang.en ? 'Stop 0 s' : '停下 0 秒';
      r.ended.then(async blob => { clearInterval(clock); const early = r.raw?.quit, plain = await r.raw?.stop(); s.getTracks().forEach(t => t.stop()); rec = null; film_.setAttribute('aria-pressed', false); film_.textContent = Lang.t('录像'); if (!blob) return say('没录到东西，再试一次。'); await keep(blob, ext, name);
        if (plain) { if (!K.inside) setTimeout(() => keep(plain, ext, name2), 1200); K.note(Lang.t(early ? '录好了。手机跟不上，原视频只录到前面一段。' : '录了两段：长了霉的，和没长霉的原视频。哪段没下载成，点它再存。'), [[Lang.t('存长了霉的'), () => keep(blob, ext, name)], [Lang.t('存原视频'), () => keep(plain, ext, name2)]], 0); } }); });

    Lang.paint(); $('#lang').addEventListener('click', () => { Lang.swap(); dials.forEach(f => f()); named(); say(HINT[pen], 0); fit(); });
    mold.onNew = c => glass.pin(c, mold.list); canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); ready = false; say('显卡断了一下，刷新这一页就好。', 0); });
    addEventListener('resize', fit); if (window.ResizeObserver) new ResizeObserver(fit).observe($('#stage')); document.addEventListener('visibilitychange', () => { if (!film || !going) return; document.hidden ? film.pause() : film.play().catch(() => {}); });
    const test = location.hash === '#test'; window.__m = { K, view, mold, glass, tick, adopt, get film() { return film; }, get ready() { return ready; }, start };
    // 一打开就先有一块在长
    K.begin().then(async on => { if (on || touched) return; await sample(); }).then(() => { say(HINT[pen], 0); if (!test) setTimeout(() => { if (ready && !mold.list.length) mold.sow(0.5 + Math.random() * 0.2, 0.3 + Math.random() * 0.2); }, 1200); }); if (!test) requestAnimationFrame(frame);
  }
}
