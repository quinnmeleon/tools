'use strict';
const $ = s => document.querySelector(s), byId = i => document.getElementById(i);
const el = (tag, props = {}, ...kids) => { const n = document.createElement(tag); for (const [k, v] of Object.entries(props)) k === 'class' ? n.className = v : k.startsWith('aria') || k === 'for' ? n.setAttribute(k, v) : n[k] = v; n.append(...kids.filter(k => k != null && k !== false)); return n; };
const btn = (text, onclick, cls = '') => el('button', { type: 'button', textContent: text, onclick, class: cls });
const say = (text, ms = 4500) => { const p = byId('say'); p.textContent = text; try { p.hidePopover?.(); p.showPopover?.(); } catch {} clearTimeout(say.t); say.t = setTimeout(() => { try { p.hidePopover?.(); } catch {} }, ms); };
const size = n => n < 1048576 ? Math.max(1, Math.round(n / 1024)) + ' KB' : (n / 1048576).toFixed(1) + ' MB';
const when = t => new Date(t).toLocaleString('zh-CN', { year: 'numeric', month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false });
const pick = l => l[Math.random() * l.length | 0];
const list = () => [...Pool.pieces.values()].sort((a, b) => b.when - a.when);
let gates = []; const rides = () => [...FACILITIES, ...gates].filter(f => f.eats?.length && (f.kind === 'home' || Ride.same(f.url)));
const eaters = p => rides().filter(f => f.eats.includes(Pool.kind(p)));
const facility = id => [...FACILITIES, ...gates].find(f => f.id === id);
const via = p => p.via?.name || p.rideName || '';
const isTouch = matchMedia('(pointer: coarse)').matches;

let held = null, tab = 'raw', seen = null, trip = null, idea = null;
const spat = []; // 刚吐出来、还没决定去处的

// —— 小图
const GLYPH = { audio: '声', file: '文' };
/** 读一读这份东西：能不能打开，顺便留一张小图。 */
async function probe(blob, kind) {
  if (kind !== 'image' && kind !== 'video') return { ok: true, thumb: '' };
  const url = URL.createObjectURL(blob), shut = () => URL.revokeObjectURL(url), late = ms => new Promise((_, no) => setTimeout(() => no(Error('late')), ms)); let v;
  try { let w, h;
    if (kind === 'image') { v = new Image(); v.src = url; await Promise.race([v.decode(), late(12000)]); w = v.naturalWidth || 400; h = v.naturalHeight || 400; }
    else { v = document.createElement('video'); v.muted = v.playsInline = true; v.preload = 'auto'; v.src = url; await Promise.race([new Promise((ok, no) => { v.onloadedmetadata = () => v.videoWidth ? ok() : no(Error('bad')); v.onerror = () => no(Error('bad')); v.load(); }), late(15000)]); /* iPhone 要先放一下才肯给画面 */ v.play().catch(() => {}); if (v.readyState < 2) await Promise.race([new Promise(ok => { v.onloadeddata = ok; }), new Promise(ok => setTimeout(ok, 4000))]); v.pause(); if (isFinite(v.duration)) { v.currentTime = v.duration * .4; await Promise.race([new Promise(ok => { v.onseeked = ok; }), new Promise(ok => setTimeout(ok, 2500))]); } w = v.videoWidth; h = v.videoHeight; }
    const k = 240 / Math.max(w, h), c = el('canvas', { width: Math.max(1, w * k), height: Math.max(1, h * k) }); c.getContext('2d').drawImage(v, 0, 0, c.width, c.height); const thumb = c.toDataURL('image/webp', .8); v.removeAttribute('src'); return { ok: true, thumb }; }
  catch { return { ok: false, thumb: '' }; } finally { shut(); }
}
const thumb = p => p.thumb ? el('img', { class: 'thumb', src: p.thumb, alt: '', draggable: false }) : el('span', { class: 'thumb glyph', textContent: GLYPH[Pool.kind(p)] || '？' });

// —— 收进来
async function take(files, quiet) {
  files = [...files].filter(f => f.size); const got = []; let back = 0;
  for (const f of files) { if (/\.zip$/i.test(f.name)) { try { const n = await Pool.unpack(f); if (n !== null) { back += n; continue; } } catch (e) { say('这个整池包没读完：' + e.message, 8000); continue; } }
    if (!quiet) say('正在看「' + f.name + '」……', 20000); const kind = Pool.typeOf(f.name, f).split('/')[0], look = await probe(f, kind); const p = await Pool.add(f, f.name, 'raw', { thumb: look.thumb, ...(look.ok ? {} : { unread: true }) }); got.push(p); Pool.log('import', { name: p.name }); Scene.splash(); }
  if (back) say(`放回来 ${back} 件，来路也都在。`); if (!files.length) { say('没读到文件。文件夹要先打开，再选里面的文件。'); return got; }
  const p = got.at(-1); refresh(); if (p && !quiet) { hold(p); say(p.loose ? '浏览器存不下了，这份只在这次打开里。想留的话先下载。' : p.unread ? `「${p.name}」放进来了，但这个浏览器读不出画面。影片换成 H.264 的 mp4、图换成 JPG 或 PNG 就能喂。` : got.length > 1 ? `${got.length} 件都掉进池里了。` : '掉进池里了。', p.loose || p.unread ? 9000 : 3000); } return got;
}
async function fetchPiece(p) { const b = await Pool.blob(p); return new File([b], p.name, { type: p.type }); }
async function download(p) { try { const u = URL.createObjectURL(await Pool.blob(p)), a = el('a', { href: u, download: p.name }); document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 60000); } catch (e) { say(e.message); } }

// —— 手里
function hold(p) { held = p; const kind = p && Pool.kind(p); Scene.hold(p ? kind : null); for (const { f, el } of spots) { const yes = !!p && !!f.eats?.includes(kind); el.classList.toggle('yes', yes); el.classList.toggle('no', !!p && !!f.eats && !yes); } document.querySelectorAll('.float').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.id === p?.id))); if (!p) idea = null; hand(); }
const chips = (p, cls = '') => eaters(p).map(f => btn(f.name, () => enter(f, p), 'eat ' + cls));
function hand() {
  const h = byId('hand'); h.replaceChildren();
  if (trip) { h.append(el('p', {}, '一份喂两处：还差 ', el('b', { textContent: trip.to[trip.i].name })), btn('去' + trip.to[trip.i].name, () => enter(trip.to[trip.i], trip.p, { trip: true }), 'main'), btn('不去了', () => { trip = null; hand(); }, 'plain')); return; }
  if (held) { const p = held, e = eaters(p); h.append(thumb(p), el('span', { class: 'name', textContent: p.name }), el('div', { class: 'chips' }, el('span', { textContent: p.unread ? '这个浏览器读不出它' : e.length ? '谁吃得下' : '现在没有谁吃这种文件' }), ...(p.unread ? [] : chips(p))));
    h.append(el('div', { class: 'chips right' }, btn('看看它', () => openPool(p)), btn('放回水里', () => hold(null), 'plain'))); return; }
  idea ||= think(); h.append(btn('放一样东西进来', () => byId('files').click(), 'main'));
  if (idea) h.append(el('p', {}, '飞虫想把 ', el('b', { textContent: idea.p.name }), ' 叼去 ', el('b', { textContent: idea.f.name }), '：' + idea.dare), btn('跟它去', () => { const i = idea; idea = null; Scene.mothTo(i.f.id, true); enter(i.f, i.p, { dare: i.dare, slow: 700 }); }), btn('换一条', another, 'plain')); else h.append(el('p', { textContent: '图、影片、声音都行。点一只怪东西，也可以空手进去玩。' }));
}
/** 飞虫：挑一份东西，送去它那一支从没去过的地方，再出一道题。 */
function think(not) {
  const been = p => { const s = new Set(), up = q => { if (!q) return; if (q.via) s.add(q.via.id); Pool.parents(q).forEach(f => up(Pool.pieces.get(f.id))); }; up(p); Pool.children(p).forEach(c => c.via && s.add(c.via.id)); return s; };
  const all = list().filter(p => !p.unread).flatMap(p => { const b = been(p); return eaters(p).filter(f => f.dares).map(f => ({ p, f, fresh: !b.has(f.id) })); }).filter(o => !not || o.f !== not.f || o.p !== not.p); if (!all.length) return null;
  const fresh = all.filter(o => o.fresh), o = pick(fresh.length ? fresh : all); return { ...o, dare: pick(o.f.dares) };
}
function another() { idea = think(idea); Scene.mothTo(idea?.f.id, true); setTimeout(() => Scene.mothTo(null), 6000); hand(); }

// —— 地图
const spots = FACILITIES.map(f => { const b = el('button', { type: 'button', class: 'spot' }, el('span', {}, el('b', { textContent: f.name + (f.kind === 'door' ? ' ↗' : '') }), el('small', { textContent: f.eats ? '吃' + f.eats.map(k => KINDS[k]).join('、') : f.place }))); b.dataset.id = f.id; b.setAttribute('aria-label', `${f.name}，${f.place}${f.eats ? '，吃' + f.eats.map(k => KINDS[k]).join('、') : ''}`); b.onclick = () => tap(f); byId('spots').append(b); return { f, el: b }; });
function tap(f) { if (f.id === 'lot') return openLot(); if (f.id === 'notes') return openNotes(); if (f.kind === 'door') return enter(f);
  if (held && !f.eats.includes(Pool.kind(held))) { say(`${f.name}只吃${f.eats.map(k => KINDS[k]).join('、')}。手里的先放着，空手进去。`); return enter(f); } enter(f, held); }
const floats = new Map();
function refresh() {
  byId('count').textContent = Pool.pieces.size; const l = list(), keep = new Set(l.map(p => p.id)); for (const [id, f] of floats) if (!keep.has(id)) { f.el.remove(); floats.delete(id); }
  for (const p of l) { let f = floats.get(p.id); if (!f) { const c = el('canvas', { width: 20, height: 16 }), b = el('button', { type: 'button', class: 'float' }, c); b.dataset.id = p.id; f = { el: b, n: parseInt(p.id.slice(0, 4), 16) % 100 }; floats.set(p.id, f); byId('floats').append(b); drag(b, () => Pool.pieces.get(p.id), () => held?.id === p.id ? openPool(p) : hold(Pool.pieces.get(p.id))); } f.stage = p.stage; f.el.setAttribute('aria-label', '拿起 ' + p.name); f.el.title = p.name; if (f.thumb !== p.thumb) { f.thumb = p.thumb; paintFloat(f.el.firstChild, p); } }
  Scene.setFloats(l.map(p => floats.get(p.id))); for (const s of document.querySelectorAll('[data-zone]')) s.querySelector('i').textContent = l.filter(p => p.stage === s.dataset.zone).length || ''; if (held && !keep.has(held.id)) held = null; if (byId('pool').open) renderPool(); hold(held);
}
function paintFloat(c, p) { const x = c.getContext('2d'), frame = () => { x.clearRect(0, 0, 20, 16); x.fillStyle = INK.night; x.fillRect(0, 1, 20, 14); x.fillRect(1, 0, 18, 16); x.fillStyle = INK.gold4; x.fillRect(1, 1, 18, 14); }; frame(); if (p.thumb) { const i = new Image(); i.onload = () => { frame(); const k = Math.max(16 / i.width, 12 / i.height); x.save(); x.beginPath(); x.rect(2, 2, 16, 12); x.clip(); x.imageSmoothingQuality = 'high'; x.drawImage(i, 10 - i.width * k / 2, 8 - i.height * k / 2, i.width * k, i.height * k); x.restore(); }; i.src = p.thumb; } else { x.fillStyle = INK.blue; if (Pool.kind(p) === 'audio') [3, 7, 5, 10, 4, 8, 3].forEach((h, i) => x.fillRect(3 + i * 2, 8 - h / 2 | 0, 1, h)); else for (let i = 0; i < 4; i++) x.fillRect(4, 4 + i * 2, i % 2 ? 8 : 12, 1); } }

// —— 拖：鼠标和手指一套。拖到怪东西嘴边是喂，拖到池子的另一层是换库
function drag(node, piece, onTap, mouseOnly) {
  let from = null, on = null, moving = false; const ghost = byId('ghost');
  const under = e => document.elementsFromPoint(e.clientX, e.clientY).map(n => n.closest?.('.spot, #pond')).find(Boolean);
  const zone = e => [...document.querySelectorAll('[data-zone]')].find(z => { const r = z.getBoundingClientRect(); return e.clientX > r.left && e.clientX < r.right && e.clientY > r.top && e.clientY < r.bottom; });
  const clear = () => { Scene.over(null); document.querySelectorAll('.over,.drop').forEach(n => n.classList.remove('over', 'drop')); };
  const move = e => { if (!from) return; if (!moving) { if (Math.hypot(e.clientX - from[0], e.clientY - from[1]) < 7) return; moving = true; byId('pool').close(); hold(piece()); ghost.replaceChildren(thumb(piece())); try { ghost.showPopover(); } catch {} } e.preventDefault(); ghost.style.transform = `translate(${e.clientX - 42}px,${e.clientY - 33}px)`; clear(); on = under(e); if (on?.classList.contains('spot')) { const f = facility(on.dataset.id); if (f.eats?.includes(Pool.kind(piece()))) { on.classList.add('over'); Scene.over(f.id); } } else if (on) zone(e)?.classList.add('drop'); const edge = e.clientY > innerHeight - 90 ? 14 : e.clientY < 60 ? -14 : 0; if (edge) scrollBy(0, edge); };
  const up = async e => { removeEventListener('pointermove', move); removeEventListener('pointerup', up); removeEventListener('pointercancel', up); const was = moving; from = null; moving = false; try { ghost.hidePopover(); } catch {} clear(); if (!was) return; node.dataset.dragged = 1; setTimeout(() => delete node.dataset.dragged, 60); if (e.type === 'pointercancel' || !on) return;
    const p = piece(); if (on.id === 'pond') { const z = zone(e)?.dataset.zone; if (z && z !== p.stage) { await setStage(p, z); Scene.splash(); } return; } const f = facility(on.dataset.id); if (f.kind === 'ride' || f.id === 'twin') tap(f); else say(`${f.name}不吃东西。`); };
  node.addEventListener('pointerdown', e => { if (e.button || (mouseOnly && e.pointerType === 'touch')) return; from = [e.clientX, e.clientY]; on = null; addEventListener('pointermove', move, { passive: false }); addEventListener('pointerup', up); addEventListener('pointercancel', up); });
  node.addEventListener('click', () => { if (!node.dataset.dragged) onTap(); }); node.addEventListener('dragstart', e => e.preventDefault());
}
async function setStage(p, stage) { await Pool.change(p, { stage }); Pool.log('stage', { name: p.name, stage }); refresh(); say(`「${p.name}」现在在${STAGES[stage]}库。`, 2500); }

// —— 进设施
let ride = null;
async function enter(f, p = null, o = {}) {
  if (f.id === 'twin') return openTwin(p); if (p?.unread) { say('这个浏览器读不出这份东西，喂不了。可以先下载，换个格式再放进来。', 7000); p = null; }
  for (const d of document.querySelectorAll('dialog[open]')) if (d.id !== 'ride') d.close(); if (o.slow) await new Promise(r => setTimeout(r, o.slow));
  if (!byId('ride').open) { const a = Scene.at(f.id); if (p) Scene.chew(f.id); if (a && !matchMedia('(prefers-reduced-motion: reduce)').matches) { const w = byId('world'); w.style.transformOrigin = `${a.x}px ${a.y}px`; w.style.transform = 'scale(7)'; w.classList.add('in'); await new Promise(r => setTimeout(r, 520)); } }
  if (f.kind === 'door' || !Ride.same(f.url)) { Pool.log('visit', { ride: f.name }); location.href = f.url; return; }
  const me = ride = { f, p, dare: o.dare || '', trip: !!o.trip, step: 0, own: '' }; Scene.pause(true); byId('ride-name').textContent = f.name; has('正在开门……'); const d = byId('ride-dare'); d.hidden = !me.dare; d.textContent = '飞虫的题：' + me.dare;
  if (!byId('ride').open) { byId('ride').showModal(); history.pushState({ ride: f.id }, ''); } byId('ride').append(byId('tray')); steps(); Pool.log('visit', { ride: f.name, name: p?.name || '' });
  try { await Ride.open(f, p && await fetchPiece(p), p && Pool.kind(p), byId('stage'), { spat: (b, n) => { if (ride === me) offer(b, n, me); }, lost: n => say(`「${n}」没接住，请在工具里再存一次。`, 7000), click: t => stepOn(t), own: files => own(files, me) }); if (ride !== me) return; has(p ? '吃着：' + p.name : '空手进来的'); steps(); }
  catch (e) { if (ride === me) { has('没打开'); byId('stage').replaceChildren(el('p', { style: 'color:#382f50;padding:24px', textContent: `${f.name}没能打开（${e.message}）。素材还在池里。` }), btn('再试一次', () => enter(f, p, o), 'main')); } }
}
const has = t => { byId('ride-has').textContent = t; byId('ride-has').title = t; };
function steps() { const s = ride.f.steps || []; byId('ride-steps').replaceChildren(...s.map(([, t], i) => el('li', { textContent: t, class: i < ride.step ? 'done' : i === ride.step ? 'now' : '' }))); Ride.light(s[ride.step]?.[0]); }
function stepOn(t) { const s = ride?.f.steps; if (!s) return; for (let i = s.length - 1; i >= ride.step; i--) if (s[i][0] && t.closest?.(s[i][0])) { ride.step = i + 1; while (s[ride.step] && !s[ride.step][0]) ride.step++; setTimeout(() => ride && steps(), 60); return; } }
/** 人在设施里自己换了素材：文件也收进原素材库，来源才接得上。 */
async function own(files, me) { if (!files.length) { me.p = null; me.own = me.f.name + '自带的示例或摄像头'; has('用着：' + me.own); return; } const f = files.find(f => me.f.eats?.includes(Pool.typeOf(f.name, f).split('/')[0])); if (!f) return; const [p] = await take([f], true); if (p && ride === me) { me.p = p; me.own = ''; has('吃着：' + p.name); say(`你换了一份，「${p.name}」也放进原素材库了。`); } }
function leave(fromBack) { if (!ride && !byId('ride').open) return; Ride.close(); ride = null; byId('stage').replaceChildren(); byId('ride').close(); document.body.append(byId('tray')); const w = byId('world'); w.style.transform = ''; w.classList.remove('in'); Scene.pause(false); Scene.mothTo(null); if (!fromBack && history.state?.ride) history.back(); refresh(); if (trip) hand(); }
byId('leave').onclick = () => leave(); byId('ride').addEventListener('cancel', e => { e.preventDefault(); leave(); }); addEventListener('popstate', () => { if (byId('ride').open) { document.querySelectorAll('dialog[open]').forEach(d => d.id !== 'ride' && d.close()); leave(true); } });
addEventListener('pageshow', e => { if (e.persisted) { const w = byId('world'); w.style.transform = ''; w.classList.remove('in'); } });
byId('swap').onclick = () => { if (ride) openPool(null, ride.f); };

// —— 吐出来的
const EXT = /\.[a-z0-9]{2,5}$/i;
function nameFor(p, f, file) { const ext = (file.match(EXT) || [''])[0]; const stem = p ? p.name.replace(EXT, '').replace(/ \d+$/, '') : f.name; return (p ? `${stem}·${f.mark || f.name}` : stem).slice(0, 80) + ext; }
async function offer(blob, file, me, from) {
  if (!blob.size) return say('吐出来是空的，在工具里再存一次试试。'); const type = Pool.typeOf(file, blob), kind = type.split('/')[0], src = from || (me.p ? [me.p] : []), s = { blob, kind, name: nameFor(src[0], me.f, file), from: src, f: me.f, dare: me.dare || '', how: me.how || '', own: me.own || '', trip: me.trip, url: URL.createObjectURL(blob) }; spat.unshift(s); tray(); const look = await probe(blob, kind); s.thumb = look.thumb; s.unread = !look.ok; tray();
}
async function keep(s, stage) {
  if (s.piece) { if (s.piece.stage !== stage) await setStage(s.piece, stage); return s.piece; }
  const p = await Pool.add(s.blob, s.name, stage, { thumb: s.thumb || (await probe(s.blob, s.kind)).thumb, from: s.from.map(q => ({ id: q.id, name: q.name })), parentId: s.from[0]?.id, sourceName: s.from[0]?.name || s.own, rideName: s.f.name, via: { id: s.f.id, name: s.f.name, dare: s.dare, how: s.how } });
  s.piece = p; held = p; Pool.log('keep', { name: p.name, stage, ride: s.f.name, source: s.from.map(q => q.name).join(' 和 ') || s.own }); if (p.loose) say('浏览器存不下了，这份只在这次打开里。请先下载。', 9000); if (s.trip && trip) { trip.got.push(p); trip.i++; if (trip.i >= trip.to.length) { const t = trip; trip = null; setTimeout(() => { gone(s); leave(); openTwin(t.got[0], t.got[1]); say('两处都喂过了，摆在一起看看。'); }, 300); } } refresh(); tray(); return p;
}
function gone(s) { const i = spat.indexOf(s); if (i >= 0) spat.splice(i, 1); setTimeout(() => URL.revokeObjectURL(s.url), 1000); tray(); }
function tray() {
  const t = byId('tray'); t.hidden = !spat.length; t.replaceChildren(...spat.slice(0, 6).map(s => {
    const view = s.kind === 'image' ? el('img', { src: s.url, alt: '刚吐出来的图' }) : s.kind === 'video' ? el('video', { src: s.url, muted: true, loop: true, autoplay: true, playsInline: true, controls: true }) : el('span', { class: 'thumb glyph', style: 'width:96px;height:72px', textContent: '文' }), before = new Set(s.from.flatMap(p => eaters(p).map(f => f.id)));
    const fake = { type: s.kind + '/x' }, next = s.unread ? [] : eaters(fake).map(f => btn(f.name, async () => { const p = await keep(s, s.piece?.stage || 'process'); gone(s); if (byId('twin').open) byId('twin').close(); enter(f, p); }, 'eat' + (s.from.length && !before.has(f.id) ? ' new' : '')));
    const top = el('p', {}, s.piece ? `「${s.piece.name}」在${STAGES[s.piece.stage]}库里了` : `吐出来一${s.kind === 'video' ? '段影片' : s.kind === 'image' ? '张图' : '份文件'}，${size(s.blob.size)}`, el('small', { textContent: (s.from.length ? '用的是 ' + s.from.map(p => p.name).join(' 和 ') : s.own ? '用的是' + s.own : '空手做的') + '，经过' + s.f.name + (s.unread ? '。这个浏览器放不出它，可以先下载' : '') }));
    const act = s.piece ? [s.trip && trip ? btn('去下一处：' + trip.to[trip.i].name, () => { gone(s); enter(trip.to[trip.i], trip.p, { trip: true }); }, 'main') : null, btn('看看它', () => { gone(s); openPool(s.piece); }), s.piece.stage !== 'work' ? btn('收为作品', () => keep(s, 'work')) : null, btn('好了', () => gone(s), 'plain')] : [btn('留在过程库', () => keep(s, 'process'), 'main'), btn('收为作品', () => keep(s, 'work')), btn('下载', () => { const a = el('a', { href: s.url, download: s.name }); document.body.append(a); a.click(); a.remove(); }), btn('让它过去', () => gone(s), 'plain')];
    return el('div', { class: 'spat' }, view, el('div', {}, top, el('div', { class: 'chips' }, ...act.filter(Boolean)), next.length ? el('div', { class: 'chips' }, el('span', { textContent: s.piece ? '接着喂给' : '直接带去' }), ...next) : null)); }));
}
addEventListener('beforeunload', e => { if (spat.some(s => !s.piece) || list().some(p => p.loose)) e.preventDefault(); });

// —— 素材池
let poolFor = null;
function openPool(p, f = null) { poolFor = f; seen = p || null; if (p) tab = p.stage; else if (f) { const l = list().filter(q => f.eats?.includes(Pool.kind(q))); if (l.length && !l.some(q => q.stage === tab)) tab = l[0].stage; } if (!byId('pool').open) byId('pool').showModal(); renderPool(); }
const tile = (p, onTap) => { const b = el('button', { type: 'button', title: p.name }, thumb(p), el('span', { class: 'n', textContent: p.name })); b.setAttribute('aria-pressed', String(seen?.id === p.id)); if (onTap) { b.onclick = onTap; return el('li', {}, b); } drag(b, () => p, () => { seen = p; renderPool(); }, true); return el('li', {}, b); };
function renderPool() {
  if (seen && !Pool.pieces.has(seen.id)) seen = null; byId('pool-title').textContent = poolFor ? '挑一份喂给' + poolFor.name : '素材池'; byId('pool').classList.toggle('picked', !!seen);
  byId('tabs').replaceChildren(...Object.entries(STAGES).map(([k, n]) => { const b = btn(`${n} ${list().filter(p => p.stage === k).length}`, () => { tab = k; seen = null; renderPool(); }); b.setAttribute('aria-pressed', String(tab === k)); return b; }));
  const l = list().filter(p => p.stage === tab), none = { raw: '还空着。放自己的图、影片、声音进来，原文件会一直留着。', process: '怪东西吐出来的，想接着玩就留在这里。', work: '自己挑出来想留的，收在这里，还能再拿出去玩。' }[tab]; byId('grid').replaceChildren(...(l.length ? l.map(p => tile(p)) : [el('li', { class: 'void', textContent: none })]));
  byId('where').textContent = Pool.kept ? '都存在这个浏览器里，刷新、关掉都还在。清理浏览器数据会没有，换设备或换浏览器看不到，先「整池带走」，到那边再放进来。' : '这个浏览器不让存东西，关掉就没了，想留的请下载。'; detail();
}
let viewUrl = '';
async function detail() {
  const box = byId('piece'), p = seen; URL.revokeObjectURL(viewUrl); box.replaceChildren(); if (!p) { box.append(el('small', { textContent: Pool.pieces.size ? '点一份，看它从哪来、能去哪。' + (isTouch ? '' : '也可以直接拖出去喂。') : '' })); return; }
  const kind = Pool.kind(p), name = el('input', { type: 'text', value: p.name, maxLength: 120 }); name.setAttribute('aria-label', '名字'); name.onchange = async () => { const v = name.value.trim(); if (v) { await Pool.change(p, { name: v }); refresh(); } };
  const e = p.unread ? [] : poolFor?.eats?.includes(kind) ? [btn('喂给' + poolFor.name, () => enter(poolFor, p), 'main')] : chips(p), stage = el('div', { class: 'chips stage' }, el('span', { textContent: '放在' }), ...Object.entries(STAGES).map(([k, n]) => { const b = btn(n, () => { tab = k; setStage(p, k); }); b.setAttribute('aria-pressed', String(p.stage === k)); return b; }));
  let sure = false; const cut = btn('从池里拿掉', async () => { if (!sure) { sure = true; cut.textContent = '确定拿掉？找不回来'; return; } await Pool.drop(p); Pool.log('drop', { name: p.name }); seen = null; refresh(); }, 'plain'), two = eaters(p).filter(f => f.kind === 'ride');
  const back = matchMedia('(max-width:720px)').matches ? btn('回到列表', () => { seen = null; renderPool(); }, 'plain') : null;
  box.append(...[back && el('div', { class: 'chips' }, back), name, el('small', { textContent: `${KINDS[kind]}，${size(p.size)}，${when(p.when)}` + (p.loose ? '。没存住，只在这次打开里' : '') + (p.unread ? '。这个浏览器读不出它的画面' : '') }), e.length ? el('div', { class: 'chips' }, el('span', { textContent: poolFor ? '' : '喂给' }), ...e) : null, stage, el('div', { class: 'chips' }, btn('下载', () => download(p)), two.length > 1 && !p.unread ? btn('一份喂两处', () => split(p, two)) : null, cut), kin(p)].filter(Boolean));
  if (kind === 'file' || p.unread) return; try { const b = await Pool.blob(p); if (seen !== p || !box.contains(name)) return; viewUrl = URL.createObjectURL(b); const v = kind === 'image' ? el('img', { src: viewUrl, alt: p.name }) : el(kind, { src: viewUrl, controls: true, muted: kind === 'video', playsInline: true, loop: true }); box.insertBefore(v, name); } catch (e) { box.prepend(el('small', { textContent: e.message })); }
}
/** 来路：从最早那份往下，一代一代排。 */
function kin(p) {
  const roots = new Set(), up = (q, d = 0) => { const l = Pool.parents(q).map(f => Pool.pieces.get(f.id)).filter(Boolean); if (!l.length || d > 60) roots.add(q); else l.forEach(x => up(x, d + 1)); }; up(p); const box = el('div', { class: 'kin' }, el('h3', { textContent: '来路' })), done = new Set();
  const row = (q, depth) => { if (done.has(q.id)) return; done.add(q.id); const lost = Pool.parents(q).filter(f => !Pool.pieces.has(f.id) && f.name).map(f => f.name), mate = Pool.parents(q).slice(1).map(f => f.name), text = [q.name, via(q) ? el('em', { textContent: ` 经过${via(q)}` }) : ' 原素材'];
    const b = el('button', { type: 'button' }, thumb(q), el('span', {}, ...text, el('small', { style: 'display:block', textContent: [STAGES[q.stage] + '库', mate.length && '另一头吃的是 ' + mate.join('、'), lost.length && '上一份 ' + lost.join('、') + ' 已拿掉', !Pool.parents(q).length && via(q) && (q.sourceName ? '用的是' + q.sourceName : '空手做的'), q.via?.how, q.via?.dare && '题：' + q.via.dare].filter(Boolean).join('，') }))); b.style.paddingLeft = 3 + Math.min(depth, 6) * 22 + 'px'; if (q === p) b.setAttribute('aria-current', 'true'); b.onclick = () => { seen = q; tab = q.stage; renderPool(); }; box.append(b); Pool.children(q).forEach(c => row(c, depth + 1)); };
  roots.forEach(r => row(r, 0)); const sib = Pool.parents(p).flatMap(f => { const q = Pool.pieces.get(f.id); return q ? [q, ...Pool.children(q)] : []; }).filter(q => q !== p && ['image', 'video'].includes(Pool.kind(q))); if (sib.length && ['image', 'video'].includes(Pool.kind(p))) box.append(el('div', { class: 'chips' }, btn('和上一份摆在一起看', () => openTwin(sib[0], p)), sib.length > 1 ? btn('和另一个版本摆在一起', () => openTwin(sib.at(-1), p)) : null)); return box;
}
function split(p, fs) { const box = byId('piece'), got = []; box.replaceChildren(el('h3', { textContent: `把「${p.name}」喂给哪两处` }), el('small', { textContent: '先后各玩一次，两个结果会摆到双头虫面前。' }), el('div', { class: 'chips' }, ...fs.map(f => { const b = btn(f.name, () => { const i = got.indexOf(f); i < 0 ? got.push(f) : got.splice(i, 1); b.setAttribute('aria-pressed', String(i < 0)); b.className = i < 0 ? 'main' : 'eat'; if (got.length === 2) { trip = { p, to: [...got], i: 0, got: [] }; enter(got[0], p, { trip: true }); } }, 'eat'); return b; })), btn('算了', () => renderPool(), 'plain')); }

// —— 双头虫
let head = 0; const twin = byId('twin');
async function openTwin(a, b) { for (const d of document.querySelectorAll('dialog[open]')) if (d !== twin && d.id !== 'ride') d.close(); if (byId('ride').open) leave(); const ok = p => p && ['image', 'video'].includes(Pool.kind(p)) && !p.unread; if (!twin.open) twin.showModal(); twin.append(byId('tray')); Mix.way = Mix.WAYS[0]; head = ok(a) && !ok(b) ? 1 : 0; try { await Mix.put(0, ok(a) ? a : null); await Mix.put(1, ok(b) ? b : null); } catch (e) { say(e.message); } renderTwin(); }
function renderTwin() {
  Mix.heads.forEach((m, i) => { const h = byId('head-' + i); h.replaceChildren(m ? thumb(m.piece) : el('span', { textContent: (i ? '右' : '左') + '头，空着' })); h.setAttribute('aria-pressed', String(head === i)); h.setAttribute('aria-label', (i ? '右头 ' : '左头 ') + (m?.piece.name || '空着')); h.onclick = () => { head = i; renderTwin(); }; });
  const near = Mix.heads[1 - head]?.piece, fam = new Set(near ? [...Pool.children(near), ...Pool.parents(near).flatMap(f => [Pool.pieces.get(f.id), ...Pool.children({ id: f.id })])].filter(Boolean).map(p => p.id) : []); const l = list().filter(p => ['image', 'video'].includes(Pool.kind(p)) && !p.unread).sort((a, b) => fam.has(b.id) - fam.has(a.id));
  byId('feed').replaceChildren(...l.map(p => tile(p, async () => { try { await Mix.put(head, p); } catch (e) { say(e.message); } if (!Mix.heads[1 - head]) head = 1 - head; renderTwin(); }))); const both = Mix.heads.every(Boolean), any = Mix.heads.some(Boolean), film = Mix.heads.some(m => m && Pool.kind(m.piece) === 'video');
  byId('ways').replaceChildren(...Mix.WAYS.map(w => { const b = btn(w.name, () => { Mix.way = w; renderTwin(); }); b.setAttribute('aria-pressed', String(Mix.way === w)); b.disabled = !both; return b; })); byId('much').hidden = !both || Mix.way.id === 'side'; byId('mix-png').disabled = byId('mix-flip').disabled = !both; byId('mix-film').disabled = !both || !film; byId('mix-film').hidden = !film; byId('mix').hidden = !any; byId('mix-none').hidden = any; if (any) Mix.show(byId('mix'));
}
$('#much input').oninput = e => { Mix.much = e.target.value / 100; Mix.draw(byId('mix'), 480); }; $('#much input').onchange = () => Mix.draw(byId('mix'), 720);
const mixed = () => ({ f: facility('twin'), how: Mix.way.name + (Mix.way.id === 'side' ? '' : `，左右 ${Math.round(100 - Mix.much * 100)} 比 ${Math.round(Mix.much * 100)}`) }), mixFrom = () => Mix.heads.map(m => m.piece);
byId('mix-png').onclick = async () => { try { offer(await Mix.still(), '搅.png', mixed(), mixFrom()); } catch (e) { say(e.message); } };
byId('mix-film').onclick = async e => { const b = e.currentTarget, t = b.textContent, me = mixed(), from = mixFrom(); twin.querySelectorAll('.pick button, .pick input').forEach(n => n.disabled = true); try { const r = await Mix.film(p => { b.textContent = `正在搅 ${Math.round(p * 100)}%`; }); offer(r.blob, '搅.' + r.ext, me, from); } catch (x) { say('这段没搅成：' + x.message, 7000); } b.textContent = t; $('#much input').disabled = false; if (twin.open) renderTwin(); };
byId('mix-flip').onclick = async () => { const [a, b] = mixFrom(); await Mix.put(0, b); await Mix.put(1, a); renderTwin(); };
twin.addEventListener('close', () => { Mix.stop(); Mix.put(0); Mix.put(1); if (twin.contains(byId('tray'))) document.body.append(byId('tray')); });

// —— 未完待续
const LINE = { import: a => `放进「${a.name}」`, visit: a => a.name ? `带「${a.name}」去${a.ride}` : `空手去${a.ride}`, keep: a => `${a.ride}吐出「${a.name}」${a.source ? '，用的是 ' + a.source : ''}，放进${STAGES[a.stage]}库`, stage: a => `把「${a.name}」挪到${STAGES[a.stage]}库`, drop: a => `拿掉「${a.name}」` };
const line = a => LINE[a.kind]?.(a) || [a.name, a.ride].filter(Boolean).join('，') || '玩了一会儿';
async function openNotes() { byId('notes').showModal(); byId('diary').replaceChildren(...DIARY.flatMap(([d, t, x]) => [el('dt', { textContent: d.replaceAll('-', '.') + ' ' + t }), el('dd', { textContent: x })])); byId('next').replaceChildren(...NEXT.map(t => el('li', { textContent: t }))); const l = (await Pool.all('activity')).sort((a, b) => b.when - a.when); byId('log').replaceChildren(...(l.length ? l.slice(0, 40).map(a => el('li', { textContent: when(a.when) + ' ' + line(a) })) : [el('li', { textContent: '还没有。' })])); }
byId('save-log').onclick = async () => { const l = (await Pool.all('activity')).sort((a, b) => a.when - b.when), how = p => Pool.parents(p).length || via(p) ? `，来自 ${Pool.parents(p).map(f => f.name).join(' 和 ') || p.sourceName || '空手'}，经过${via(p)}${p.via?.how ? '（' + p.via.how + '）' : ''}${p.via?.dare ? '，飞虫的题：' + p.via.dare : ''}` : ''; const t = ['# 怪东西游乐场 · 我的游玩记录', '', '## 现在池里有什么', '', ...list().reverse().map(p => `- ${p.name}（${STAGES[p.stage]}库，${when(p.when)}${how(p)}）`), '', '## 发生过的事', '', ...l.map(a => `- ${when(a.when)} ${line(a)}`), ''].join('\n'), u = URL.createObjectURL(new Blob([t], { type: 'text/markdown' })), a = el('a', { href: u, download: '怪东西游乐场_游玩记录.md' }); document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 9000); };

// —— 空地：自己插的牌子存在这个浏览器里；要所有人都看到，把那几行抄进 facilities.js
async function loadGates() { gates = (await Pool.all('gates')).filter(g => { try { return g.name && new URL(g.url).protocol.startsWith('http'); } catch { return false; } }).map(g => ({ kind: 'ride', place: '', eats: [], look: 'lot', ...g, id: g.id || 'gate-' + g.url })); }
function openLot() { if (!byId('lot').open) byId('lot').showModal(); byId('gates').replaceChildren(...[...FACILITIES.filter(f => f.url), { ...WORM, kind: 'door' }, ...gates].map(f => { const link = f.eats?.length && Ride.same(f.url), li = el('li', {}, el('b', { style: 'font-weight:400', textContent: f.name }), el('small', { textContent: link ? `能收发素材。吃${f.eats.map(k => KINDS[k]).join('、')}，吐${f.spits || '它能下载的东西'}` : '单独开的门，素材要自己带过去' }));
  if (gates.includes(f)) li.append(el('div', { class: 'chips' }, btn('进去', () => enter(f, held && f.eats.includes(Pool.kind(held)) ? held : null)), btn('抄成代码', () => { const u = new URL(f.url), code = `{ id: '${f.id}', name: ${JSON.stringify(f.name)}, place: ${JSON.stringify(f.place)}, kind: '${link ? 'ride' : 'door'}', url: ${JSON.stringify(u.href)}, look: 'lot', wide: [178, 99], tall: [-48, 454], eats: ${JSON.stringify(f.eats)}, spits: ${JSON.stringify(f.spits || '')}, mark: ${JSON.stringify(f.name.slice(0, 2))} },`; if (!li.querySelector('pre')) li.append(el('pre', { textContent: code })); navigator.clipboard?.writeText(code).then(() => say('抄好了，贴进 facilities.js。')).catch(() => {}); }), btn('拔掉', async () => { await Pool.cut('gates', f.key || f.id); await loadGates(); openLot(); refresh(); }, 'plain'))); return li; })); }
byId('gate').onsubmit = async e => { e.preventDefault(); const d = new FormData(e.target); let url; try { url = new URL(d.get('url'), location.href); if (!/^https?:$/.test(url.protocol)) throw 0; } catch { byId('gate-say').textContent = '网址不对，要以 https:// 开头。'; return; } const id = 'gate-' + Pool.id().slice(0, 8), g = { id, name: d.get('name').trim(), place: d.get('place').trim(), url: url.href, eats: d.getAll('eats'), spits: d.get('spits').trim() }; await Pool.put('gates', id, g); await loadGates(); e.target.reset(); byId('gate-say').textContent = g.eats.length && !Ride.same(g.url) ? '插好了。它在别的网站上，浏览器不让园区递东西过去，所以是一扇单独的门。' : g.eats.length ? '插好了，拿着它吃的东西时会看到它。' : '插好了，是一扇门。'; openLot(); refresh(); };

// —— 杂事
byId('files').onchange = async e => { const l = [...e.target.files]; e.target.value = ''; const got = await take(l); if (got.length && poolFor && byId('pool').open) { seen = got.at(-1); tab = 'raw'; renderPool(); } else if (byId('pool').open) { seen = got.at(-1) || null; tab = 'raw'; renderPool(); } };
byId('add').onclick = () => byId('files').click(); byId('open-pool').onclick = () => openPool(); byId('pond').onclick = e => { const z = [...document.querySelectorAll('[data-zone]')].find(z => { const r = z.getBoundingClientRect(); return e.clientY >= r.top && e.clientY <= r.bottom; }); if (z) tab = z.dataset.zone; openPool(); }; byId('open-notes').onclick = openNotes;
byId('worm').onclick = () => { location.href = WORM.url; }; byId('moth').onclick = () => { if (held) hold(null); another(); if (!idea) say('池里还没有它叼得动的东西。'); };
byId('pack').onclick = async e => { const b = e.currentTarget; if (!Pool.pieces.size) return say('池里还空着。'); b.disabled = true; try { const z = await Pool.pack(p => { b.textContent = `正在装 ${Math.round(p * 100)}%`; }), u = URL.createObjectURL(z), a = el('a', { href: u, download: `素材池_${new Date().toISOString().slice(0, 10)}.zip` }); document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 60000); say('装好了。到另一台设备上，把这个 zip 直接放进池里就行。', 7000); } catch (x) { say('没装成：' + x.message, 7000); } b.textContent = '整池带走'; b.disabled = false; };
document.querySelectorAll('[data-shut]').forEach(b => b.onclick = () => b.closest('dialog').close()); document.querySelectorAll('.sheet').forEach(d => d.addEventListener('click', e => { if (e.target === d) { const r = d.getBoundingClientRect(); if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) d.close(); } }));
byId('pool').addEventListener('close', () => { poolFor = null; URL.revokeObjectURL(viewUrl); byId('piece').replaceChildren(); });
addEventListener('dragover', e => { if (e.dataTransfer?.types.includes('Files')) { e.preventDefault(); const s = e.target.closest?.('.spot'); Scene.over(s?.dataset.id || null); } }); addEventListener('drop', async e => { const l = [...e.dataTransfer?.files || []]; if (!l.length) return; e.preventDefault(); Scene.over(null); const id = e.target.closest?.('.spot')?.dataset.id, [p] = (await take(l)).slice(-1), f = id && facility(id); if (p && f?.eats?.includes(Pool.kind(p)) && !p.unread) enter(f, p); });
addEventListener('paste', e => { const l = [...e.clipboardData?.files || []]; if (l.length && !ride) take(l); });

(async () => {
  Scene.start({ canvas: byId('park'), layer: byId('layer'), spots, moth: byId('moth'), worm: byId('worm') }); hand();
  try { await Pool.load(); await loadGates(); } catch { say('素材池没打开，刷新一次试试。', 8000); }
  let first = false; try { first = !Pool.pieces.size && !localStorage.getItem('park-seeded'); } catch {}
  if (first) try { for (const [url, name] of [['assets/sample-still.png', '洞里的菊石 示例.png'], ['assets/sample-swing.mp4', '吊着的眼睛 示例.mp4']]) { const b = await (await fetch(url)).blob(), look = await probe(b, name.endsWith('png') ? 'image' : 'video'); await Pool.add(b, name, 'raw', { example: true, thumb: look.thumb, ...(look.ok ? {} : { unread: true }) }); } localStorage.setItem('park-seeded', 1); } catch {}
  refresh(); for (const p of list()) if (!p.thumb && !p.unread && ['image', 'video'].includes(Pool.kind(p))) try { const look = await probe(await Pool.blob(p), Pool.kind(p)); if (look.thumb) { await Pool.change(p, { thumb: look.thumb }); refresh(); } } catch {}
})();
