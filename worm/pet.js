// 桌面虫：一个小透明窗口，里面一只虫。它不再自己跑世界，肚子里是一张画好的世界慢慢移过；双击用浏览器打开真正的世界。
// 省电是第一位的：没事时每秒画几次，藏起来就完全停下。
(async function () {
'use strict';
const SITE = 'https://quinnmeleon.github.io/life/';
const $ = i => document.getElementById(i), root = document.documentElement, clamp = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v;
const mk = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; };
const mem = { get(k, d) { try { const v = JSON.parse(localStorage.getItem(k)); return v === null ? d : v; } catch { return d; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} } };
// 旧版肚子里那个世界还存在 localStorage 的 alife-last2 里，这里不碰它
const SIZES = [['很小', .3], ['小', .42], ['中', .58], ['大', .8], ['很大', 1.2]], BOX = [318, 226], MID = .54, WIN = { width: 230, height: 190 };
const D = clamp(devicePixelRatio || 1, 1, 2), cv = $('bug'), cx = cv.getContext('2d'), door = $('door');
let want = mem.get('pet-size2', .42), size = want;
const box = () => [Math.ceil(BOX[0] * size), Math.ceil(BOX[1] * size)];

/* ---------- 肚子里的世界：一张图，按当前大小缩好一次，之后只是慢慢移 ---------- */
const ZOOM = 2.3, BELLY = [760, 300], wide = { cv: null, w: BELLY[0] * ZOOM, h: BELLY[1] * ZOOM, ox: 0 };
const pic = src => new Promise((ok, no) => { const m = new Image(); m.onload = () => ok(m); m.onerror = no; m.src = src; });
let belly, plants;
function fit() {
  const [w, h] = box(); cv.width = w * D; cv.height = h * D; cv.style.width = w + 'px'; cv.style.height = h + 'px';
  const z = ZOOM * Worm.UNIT * size * D, c = wide.cv = mk(BELLY[0] * z, BELLY[1] * z), q = c.getContext('2d'), g = q.createLinearGradient(0, 0, c.width, 0);
  q.imageSmoothingQuality = 'high'; q.drawImage(belly, 0, 0, c.width, c.height); Worm.HAZE.forEach((k, i) => g.addColorStop(i / 2, k)); q.globalCompositeOperation = 'screen'; q.fillStyle = g; q.fillRect(0, 0, c.width, c.height); warm();
}

/* ---------- 虫 ---------- */
const look = [0, 0], st = { move: 0, go: .6, ph: 0, look, open: 1, mouth: 0, wave: 0, ring: 0, sag: 0, curl: 0, sit: 0, y: 0, held: 0, nod: 0, spin: 0, head: 1, t: 0, world: wide };
let x = 0, y = 0, dir = 1, face = 1, gaze = 1, headAt = 1, turning = 0, tilt = 0, goal = null, rest = 6, area = null, place = null, stay = mem.get('pet-still', false), sleep = 0, come = 0, hop = 0, whirl = .5, hidden = false, over = false, menuOpen = false;
let act = null, food = null, tip = null, cursor = null, near = false, quiet = 0; const bits = [];
const ACTS = {   // 点一下：t 是 0–1
  jump: [.9, t => { st.open = 1.6; hop = Math.sin(t * Math.PI) * 16; st.wave = t < .8 ? 1 : 0; st.mouth = .4; whirl = 5; }],
  shy: [2.4, t => { const e = Math.sin(t * Math.PI); st.curl = Math.min(1, e * 1.3); st.open = 1 - e * .5; whirl = 1; }],
  spit: [1.5, t => { st.mouth = t < .7 ? .6 + .4 * Math.sin(t * 30) : 0; st.nod = -.14 * Math.sin(t * Math.PI); if (t > .15 && t < .7 && Math.random() < .5) puff(1); }],
  roar: [1.2, t => { const e = Math.sin(t * Math.PI); st.mouth = e; st.wave = e; st.nod = -.22 * e; st.open = 1.4; whirl = 3; }],
  dizzy: [2, t => { const e = Math.sin(t * Math.PI); whirl = 22 * e; st.open = 1 + .5 * e; st.nod = Math.sin(t * 20) * .1 * e; }],
  yum: [2.2, t => { st.mouth = .4 + .4 * Math.sin(t * 34); st.open = 1.3; whirl = 3; }],
};
let lastAct = '';
function poke(k) { if (!k) { const l = ['jump', 'shy', 'spit', 'roar', 'dizzy'].filter(q => q !== lastAct); k = l[Math.random() * l.length | 0]; } lastAct = k; act = { k, t: 0 }; st.ring = 1; sleep = 0; quiet = 0; }
function puff(n) { if (tip) for (let i = 0; i < n; i++) bits.push({ x: tip.mouth[0], y: tip.mouth[1], vx: headAt * (14 + Math.random() * 22) * size, vy: (-8 - Math.random() * 16) * size, r: (1.2 + Math.random() * 2.4) * size, t: 0 }); }
function feed() { food = { t: 0, n: Math.random() * 4 | 0 }; sleep = 0; goal = null; rest = 8; quiet = 0; }
const ease = (k, to, r) => { st[k] += (to - st[k]) * r; };

// 头先转，身子跟着转。头只有左右两边：走路、被拖时朝着去的方向，闲着时朝鼠标那边
function turn(dt) {
  if (!st.held && !goal && !sleep && !act && !food) { if (cursor && near) { const d = cursor.x - x - box()[0] / 2; if (Math.abs(d) > 70 * size) gaze = d < 0 ? -1 : 1; } else gaze = dir; }
  else if (goal && !st.held) gaze = dir;
  if (dir !== Math.sign(face) || Math.abs(face) < 1) { turning += dt; if (turning > .16) face = clamp(face + dir * dt * 7, -1, 1); } else turning = 0;
  headAt = clamp(headAt + gaze * dt * 9, -1, 1); st.head = headAt * (face < 0 ? -1 : 1);
}
function paint(dt) {
  const [w, h] = box(), q = 1 - Math.pow(.002, dt); hop *= .8;
  ease('wave', 0, q * 1.5 > 1 ? 1 : q * 1.5); ease('mouth', food ? .75 : 0, q); ease('nod', sleep ? .12 : 0, q); ease('curl', sleep ? .55 : 0, sleep ? q * .3 : q); ease('sit', sleep ? 1 : 0, q); ease('sag', st.held ? 1 : 0, q);
  st.ring = Math.max(0, st.ring - dt * 1.1); whirl += ((sleep ? .08 : st.held ? 9 : over ? 1.6 : .5) - whirl) * q; ease('open', sleep ? .6 : st.held ? 1.5 : over ? 1.25 : 1, q);
  let lx = .35, ly = .2; if (cursor && near && tip) { const dx = cursor.x - x - w / 2 - face * 96 * size, dy = cursor.y - y - h * MID, d = Math.hypot(dx, dy) || 1, k = Math.min(1, d / 40); lx = dx / d * k * (headAt < 0 ? -1 : 1); ly = dy / d * k; } look[0] += (lx - look[0]) * q; look[1] += (ly - look[1]) * q;
  if (act) { act.t += dt / ACTS[act.k][0]; if (act.t >= 1) act = null; else ACTS[act.k][1](act.t); }
  turn(dt); st.film = !act && !st.held && !sleep && st.ring === 0 && Math.max(st.curl, st.wave, st.sag, st.sit) < .02; st.t += dt; st.spin += dt * whirl; st.y = -hop / Worm.UNIT; 
  cx.setTransform(D, 0, 0, D, 0, 0); cx.clearRect(0, 0, w, h); tip = Worm.draw(cx, w / 2 - face * 14 * size, h * MID, face, tilt * (face < 0 ? -1 : 1), size, st); tip.mouth = tip.mouth.map(v => v / D); tip.nose = tip.nose.map(v => v / D); cx.setTransform(D, 0, 0, D, 0, 0);
  if (food) { food.t += dt * 1.1; const u = Math.min(1, food.t), s = (food.t > 1 ? Math.max(.1, 2 - food.t) : 1) * 9 * size, fy = tip.mouth[1] * u * u + 4 * (1 - u); cx.drawImage(plants, food.n * 64, 0, 64, 64, tip.mouth[0] - s, fy - s, s * 2, s * 2); if (food.t > 1.8) { food = null; poke('yum'); } }
  for (let i = bits.length - 1; i >= 0; i--) { const b = bits[i]; b.t += dt; b.x += b.vx * dt; b.y += b.vy * dt; b.vx *= .95; if (b.t > 1.5) { bits.splice(i, 1); continue; } cx.globalAlpha = 1 - b.t / 1.5; cx.fillStyle = 'rgba(214,236,214,.55)'; cx.strokeStyle = '#105c58'; cx.lineWidth = .8; cx.beginPath(); cx.arc(b.x, b.y, b.r * (1 + b.t * .5), 0, 7); cx.fill(); cx.stroke(); cx.fillStyle = '#fff'; cx.beginPath(); cx.arc(b.x - b.r * .3, b.y - b.r * .3, b.r * .28, 0, 7); cx.fill(); } cx.globalAlpha = 1;
  if (sleep) { cx.fillStyle = '#105c58'; cx.strokeStyle = 'rgba(255,255,255,.8)'; cx.lineWidth = 2.5; for (let i = 0; i < 2; i++) { const t = (st.t * .35 + i * .5) % 1; cx.globalAlpha = Math.sin(t * Math.PI) * .9; cx.font = `600 ${(8 + t * 5) * size + 2}px Georgia,serif`; const X = tip.nose[0] + headAt * t * 8, Y = Math.max(12, tip.nose[1] - (12 + t * 24) * size); cx.strokeText('z', X, Y); cx.fillText('z', X, Y); } cx.globalAlpha = 1; }
}

/* ---------- 走路：默认自己慢慢乱走，走一段歇几秒 ---------- */
const lim = () => { const [w, h] = box(); return [area.l, area.t, area.l + Math.max(0, area.w - w), area.t + Math.max(0, area.h - h)]; };
function pick() { const [a, b, c, d] = lim(); if (Math.random() < .05) { sleep = 20 + Math.random() * 30; return; } const go = (110 + Math.random() * 380) * (Math.random() < .62 ? dir : -dir); let gx = clamp(x + go, a, c); if (Math.abs(gx - x) < 40) gx = clamp(x - go, a, c); goal = { x: gx, y: clamp(y + (Math.random() - .5) * Math.abs(gx - x) * 1.1, b, d) }; }
function walk(dt) {
  if (come > 0 && cursor) { come -= dt; const [w, h] = box(), l = lim(); goal = { x: clamp(cursor.x - w / 2 - dir * 125 * size, l[0], l[2]), y: clamp(cursor.y - h * MID, l[1], l[3]), hurry: 1 }; if (Math.hypot(goal.x - x, goal.y - y) < 14) { come = 0; goal = null; rest = 10; poke('roar'); } else if (come <= 0) { come = 0; goal = null; rest = 10; } }
  st.move = 0; let tt = 0;
  if (goal && !food && !act) { const dx = goal.x - x, dy = goal.y - y, d = Math.hypot(dx, dy); if (d < 5) { goal = null; rest = 2 + Math.random() * 7; } else { if (Math.abs(dx) > 8) dir = dx < 0 ? -1 : 1; if (Math.abs(face - dir) < .7) { const v = (goal.hurry ? 80 : 22) * Math.sqrt(size), s = Math.min(d, v * dt); x += dx / d * s; y += dy / d * s; st.move = 1; st.ph += dt * (goal.hurry ? 14 : 5.5); tt = clamp(Math.atan2(dy, Math.abs(dx)) * dir, -.42, .42); place(x, y); } } }
  else if (sleep) sleep = Math.max(0, sleep - dt); else if (!goal && !stay && !food && !act && (rest -= dt) < 0) pick();
  tilt += (tt - tilt) * Math.min(1, dt * 4);
}

/* ---------- 心跳：有动作才画得密 ---------- */
let last = performance.now(), load = 0, timer = 0, api = null;
function beat() {
  clearTimeout(timer); if (hidden) return; if (document.hidden) { timer = setTimeout(beat, 1500); last = performance.now(); return; }
  const t0 = performance.now(), dt = Math.min(.4, (t0 - last) / 1000); last = t0; quiet += dt;
  if (st.held && api && press) api.drag(press); if (!press && !over && !menuOpen) walk(dt); else { st.move = 0; if (!st.held) tilt *= Math.max(0, 1 - dt * 5); } if (!st.move) st.ph += dt * (st.held ? 7 : 2);
  paint(dt); load += (performance.now() - t0 - load) * .1;
  const lively = st.held || act || food || bits.length || headAt !== gaze || face !== dir, gap = lively || st.move ? 33 : sleep ? 400 : over || quiet < 20 ? 66 : 100;
  timer = setTimeout(beat, Math.max(gap - (performance.now() - t0), load * 2));   // 电脑慢就画得更少
}
let warming = 0; const warm = () => { clearTimeout(warming); warming = setTimeout(function go() { if (hidden) return; if (!document.hidden && !st.held && !Worm.warm(D, size, wide)) return; warming = setTimeout(go, document.hidden ? 1500 : 60); }, 400); };   // 把走路的姿势趁空画好
const wake = () => { if (!area) return; clearTimeout(timer); last = performance.now() - 16; beat(); };

/* ---------- 鼠标：按住拖、点一下、双击、右键 ---------- */
let press = null; const hitAt = (px, py) => Worm.hit(px * D, py * D, (over ? 9 : 5) * D), hit = e => { const b = cv.getBoundingClientRect(); return hitAt(e.clientX - b.left, e.clientY - b.top); };
addEventListener('mousemove', e => { if (!api) { const was = near; over = !menuOpen && (e.target === cv || e.target === door) && hit(e); cursor = { x: e.clientX, y: e.clientY }; near = true; if (!was) wake(); } cv.style.cursor = st.held ? 'grabbing' : over ? 'grab' : ''; });
cv.addEventListener('pointerdown', e => { if (menuOpen) closeMenu(); if (e.button || !hit(e)) return; press = { X: e.screenX, Y: e.screenY, lx: e.screenX, x, y }; try { cv.setPointerCapture(e.pointerId); } catch {} if (api) api.grab(press); });
cv.addEventListener('pointermove', e => {
  if (!press) return; const dx = e.screenX - press.X, dy = e.screenY - press.Y; if (!st.held && Math.hypot(dx, dy) < 5) return;
  if (!st.held) { st.held = 1; act = null; sleep = 0; goal = null; come = 0; quiet = 0; wake(); }
  if (Math.abs(e.screenX - press.lx) > 12) { gaze = dir = e.screenX < press.lx ? -1 : 1; press.lx = e.screenX; }   // 往哪边拖，头就转向哪边
  if (api && !press.fail) api.drag(press); else { x = press.x + dx; y = press.y + dy; place(x, y); } tilt = clamp(tilt + e.movementX * .012 * face, -.28, .28); });
function drop() {
  if (!press) return; const was = st.held, p = press; press = null; st.held = 0; quiet = 0;
  if (was) { goal = null; come = 0; rest = 12; hop = 5; if (api) { api.dropped(p).then(() => mem.set('pet-spot', { x, y })); } else { const l = lim(); x = clamp(x, l[0], l[2]); y = clamp(y, l[1], l[3]); place(x, y); mem.set('pet-spot', { x, y }); } }
  else { poke(); ajar(); } wake(); }
cv.addEventListener('pointerup', drop); cv.addEventListener('pointercancel', drop);
// 双击：点第一下以后，虫身上盖一层看不见的真链接，第二下点到的就是它，浏览器打开世界
let shutAt = 0; const shut = () => { door.hidden = true; }; function ajar() { const [w, h] = box(); door.style.cssText = `width:${w}px;height:${h}px;transform:${cv.style.transform || 'none'}`; door.hidden = false; clearTimeout(shutAt); shutAt = setTimeout(shut, 520); }
const links = () => { door.href = $('life').href = Lang.to(SITE); }; links(); Lang.on(() => { links(); closeMenu(); }); door.addEventListener('pointerdown', () => clearTimeout(shutAt)); door.addEventListener('pointerup', () => { shutAt = setTimeout(shut, 80); }); door.addEventListener('click', () => { clearTimeout(shutAt); setTimeout(shut, 50); poke('jump'); wake(); });
function resize(k) { mem.set('pet-size2', want = k); const [w, h] = box(); size = k; const [w2, h2] = box(); x += (w - w2) / 2; y += h * MID - h2 * MID; if (area) { const l = lim(); x = clamp(x, l[0], l[2]); y = clamp(y, l[1], l[3]); } fit(); if (api) api.size(); place(x, y); wake(); }
function hide() { hidden = !hidden; if (hidden) { clearTimeout(timer); cx.setTransform(1, 0, 0, 1, 0, 0); cx.clearRect(0, 0, cv.width, cv.height); over = false; api.ignore(true); } else { wake(); api.watch(); } api.tray(); }
const items = () => [
  { label: T('打开它的世界（双击也行）'), href: Lang.to(SITE) }, { type: 'separator' },
  { label: T('喂它'), click: feed }, { label: sleep ? T('叫醒它') : T('哄它睡觉'), click: () => { sleep = sleep ? 0 : 600; goal = null; } }, { label: T('叫它过来'), click: () => { sleep = 0; come = 12; } }, { label: stay ? T('继续走') : T('停下来'), click: () => { stay = !stay; goal = null; rest = .5; mem.set('pet-still', stay); if (api) api.tray(); } },
  { label: T('大小'), submenu: SIZES.map(([l, k]) => ({ label: T(l), type: 'radio', checked: Math.abs(k - want) < .01, click: () => resize(k) })) },
  ...(api ? [{ type: 'separator' }, { label: hidden ? '出来' : '藏起来', click: hide }] : [])];
const petItems = () => [...items(), ...(api ? [{ label: '关掉它：右下角小图标右键，点 Exit', enabled: false }] : [])];
const wakeAfter = l => l.map(i => i.click ? { ...i, click: () => { i.click(); if (!hidden) wake(); } } : i);
function closeMenu() { if (!menuOpen) return; menuOpen = false; $('petmenu').hidden = true; if (api) api.size(); }
function openMenu(X, Y) { // 自己画的菜单：系统菜单弹不出来时用它
  const m = $('petmenu'); m.replaceChildren();
  for (const it of petItems()) { if (it.type === 'separator') continue; if (it.submenu) { const r = document.createElement('div'); r.className = 'sizes'; for (const q of it.submenu) { const b = document.createElement('button'); b.textContent = q.label; if (q.checked) b.className = 'on'; b.onclick = () => { closeMenu(); q.click(); }; r.append(b); } m.append(r); continue; }
    const b = document.createElement(it.href ? 'a' : it.click ? 'button' : 'p'); b.textContent = it.label; if (it.href) { b.href = it.href; b.target = '_blank'; b.rel = 'noopener'; } if (it.click || it.href) { b.setAttribute('role', 'menuitem'); b.onclick = () => { setTimeout(closeMenu, 0); if (it.click) it.click(); if (!hidden) wake(); }; } m.append(b); }
  menuOpen = true; m.hidden = false; const h = m.offsetHeight; if (api) { api.size(Math.max(box()[0], 200), Math.max(box()[1], h + 8)); m.style.left = m.style.top = '2px'; } else { m.style.left = clamp(X, 0, innerWidth - 198) + 'px'; m.style.top = clamp(Y, 0, innerHeight - h - 4) + 'px'; } }
addEventListener('contextmenu', async e => { e.preventDefault(); if ((e.target !== cv && e.target !== door) || !hit(e)) return; shut(); quiet = 0; if (api) { menuOpen = true; try { await api.popup(wakeAfter(petItems())); menuOpen = false; return; } catch { menuOpen = false; } } openMenu(e.clientX, e.clientY); });
addEventListener('pointerdown', e => { if (menuOpen && !e.target.closest('#petmenu')) closeMenu(); }); addEventListener('keydown', e => { if (e.key === 'Escape') closeMenu(); });

function begin(ar, mv, x0, y0) { area = ar; place = mv; x = x0; y = y0; fit(); place(x, y); wake(); }
function icon(n) { const c = mk(n, n), q = c.getContext('2d'), k = n / 256; q.fillStyle = '#d3dacb'; q.beginPath(); q.roundRect(6 * k, 6 * k, 244 * k, 244 * k, 54 * k); q.fill(); q.save(); q.clip(); Worm.badge(q, 122 * k, 142 * k, .56 * k); q.restore(); return c.toDataURL('image/png'); }

/* ---------- 网页里的样子，和装进桌面以后 ---------- */
if (mem.get('pet-out', 0)) root.classList.add('pet');
const showCard = () => root.classList.remove('pet'), go = $('go'), note = $('note'), button = (t, f) => { go.hidden = false; go.textContent = t; go.onclick = f; };
try { [belly, plants] = await Promise.all([pic('belly.jpg'), pic('food.png'), Worm.load()]); } catch { showCard(); note.textContent = T('图片没载到，刷新再试。'); return; }
if (!root.classList.contains('pet') && !mem.get('pet-size2', 0)) size = innerWidth > 500 ? 1.4 : .9;
begin({ l: 0, t: 0, w: innerWidth, h: innerHeight }, (px, py) => { cv.style.transform = `translate(${px}px,${py}px)`; }, Math.max(0, innerWidth * .5 - box()[0] / 2), Math.max(0, innerHeight * .4 - box()[1] / 2));
addEventListener('resize', () => { if (area && !api) { area = { l: 0, t: 0, w: innerWidth, h: innerHeight }; const l = lim(); x = clamp(x, l[0], l[2]); y = clamp(y, l[1], l[3]); place(x, y); } });
window.__pet = { get s() { return { x, y, size, sleep, menuOpen, stay, hidden, over, dir, gaze, face, headAt, load, act: act && act.k }; }, poke, walkTo(gx, gy) { stay = false; goal = { x: gx, y: gy }; wake(); }, tip: () => tip };
const desk = window.claude && claude.use ? await claude.use('desktop').catch(() => null) : null;
if (!desk || !desk.window) {
  showCard(); const s = desk && desk.install ? await desk.install.state().catch(() => 'unavailable') : 'unavailable';
  if (s === 'available') button('装到我的电脑上', async () => { const r = await desk.install.request().catch(() => 'failed'); note.textContent = r === 'installed' ? '装好后打开它，再点“放它出来”。' : r === 'cancelled' ? '没有装。想装时再点一次。' : '没装成，过一会儿再试。'; });
  else if (s === 'installed' && desk.install.open) button('打开它', () => desk.install.open().catch(() => { note.textContent = '没打开，从开始菜单里找“桌面上的虫”。'; }));
  else note.textContent = '';
  return;
}
desk.app.dock.setIcon(icon(256)).catch(() => {});
// 窗口从不设成“总在最前”，别的应用一点就盖住它
const opts = () => ({ frame: false, transparent: true, alwaysOnTop: false, dragHeight: 0, resizable: false, maximizable: false, hasShadow: false, ...WIN });
async function release() {
  const r = await desk.window.setOptions(opts()); if (r.reloading) return; if (r.applied === 'next_open') { showCard(); mem.set('pet-out', 1); note.textContent = '把这个窗口关掉，再打开一次，它就出来了。'; go.hidden = true; return; }
  const S = window.screen, small = icon(64); let seen = {}, busy = false, next = null, passing = null, eyes = 0;
  const send = b => { next = { ...next, ...b }; if (busy) return; busy = true; const q = next; next = null; desk.window.setBounds(q).catch(() => {}).finally(() => { busy = false; if (next) send({}); }); };
  const at = () => ({ x: Math.round(x), y: Math.round(y) }), whole = () => { const [width, height] = box(); return { ...at(), width, height }; }, far = (a, X, Y) => Math.hypot(Math.max(a.x - X, 0, X - a.x - a.width), Math.max(a.y - Y, 0, Y - a.y - a.height));
  api = {
    // 不用 forward：那会让系统把整台电脑的每次鼠标移动都先送过来，电脑忙时鼠标跟着卡
    ignore: v => { if (v === passing) return; passing = v; desk.window.setIgnoreMouseEvents(v).catch(() => { passing = null; }); },
    // 自己隔一会儿看一眼鼠标在哪：离得远看得少，靠近了看得勤，到虫身上才接鼠标
    async watch() {
      clearTimeout(eyes); if (hidden) return; let gap = 400;
      if (!document.hidden && !press && !menuOpen) try { const p = await desk.screen.getCursorScreenPoint(), [w, h] = box(), d = far({ x, y, width: w, height: h }, p.x, p.y), was = over; if (hidden) return; cursor = p; near = d < 260; if (!press && !menuOpen) { over = d === 0 && hitAt(p.x - x, p.y - y); if (over !== was) { if (over) quiet = 0; wake(); } api.ignore(!over); } gap = d < 40 ? 50 : d < 260 ? 120 : come > 0 ? 150 : 400; } catch {}
      clearTimeout(eyes); eyes = setTimeout(api.watch, gap);
    },
    popup: t => desk.Menu.popup(t), size: (w, h) => send(w ? { ...at(), width: w, height: h } : whole()),
    grab(p) { Promise.all([desk.screen.getCursorScreenPoint(), desk.window.getBounds()]).then(([c, b]) => { p.ox = c.x - b.x; p.oy = c.y - b.y; }).catch(() => { p.fail = 1; }); },
    drag(p) { if (p.ox === undefined || p.wait) return; p.wait = 1; desk.screen.getCursorScreenPoint().then(c => { p.wait = 0; if (press !== p) return; x = c.x - p.ox; y = c.y - p.oy; place(x, y); }, () => { p.wait = 0; }); },
    async dropped(p) { try { if (p && p.ox !== undefined) { const c = await desk.screen.getCursorScreenPoint(); x = c.x - p.ox; y = c.y - p.oy; } const l = await desk.screen.getAllDisplays(), [w, h] = box(), mx = x + w / 2, my = y + h / 2, d = l.map(q => q.workArea).sort((a, b) => far(a, mx, my) - far(b, mx, my))[0]; area = { l: d.x, t: d.y, w: d.width, h: d.height }; if (!p || far(d, mx, my) > 0) { const q = lim(); x = clamp(x, q[0], q[2]); y = clamp(y, q[1], q[3]); } } catch {} place(x, y); },
    tray: () => desk.tray.set({ icon: small, iconIsTemplate: false, toolTip: '桌面上的虫', menu: wakeAfter(items()) }).catch(() => {}) };
  root.classList.add('pet'); size = want; fit(); cv.style.transform = 'none'; place = () => { if (menuOpen) return; const p = at(); if (p.x !== seen.x || p.y !== seen.y) { seen = p; send(p); } }; area = { l: S.availLeft || 0, t: S.availTop || 0, w: S.availWidth, h: S.availHeight };
  const [w, h] = box(), p = mem.get('pet-spot', { x: area.l + area.w - w - 90, y: area.t + area.h - h - 24 }); x = p.x; y = p.y; goal = null; rest = 3; send(whole()); await api.dropped(); await api.tray(); api.watch(); addEventListener('pagehide', () => mem.set('pet-spot', { x, y })); setInterval(() => { if (!press && !hidden) mem.set('pet-spot', { x, y }); }, 60000); wake();
}
const failed = e => { showCard(); note.textContent = `没放出来：${String(e && e.message || e).slice(0, 120)}`; }, ov = await desk.permissions.state('overlay').catch(() => 'unavailable');
if (ov === 'granted' && mem.get('pet-out', 0)) release().catch(failed);
else showCard(), button('放它出来', async () => { try { const s = (await desk.permissions.request(['overlay', 'menu-bar'])).overlay; if (s === 'granted') { mem.set('pet-out', 1); await release(); } else if (s === 'denied') { note.textContent = '电脑没允许它浮在桌面上。再点一次可以改。'; go.onclick = () => desk.permissions.manage().then(() => location.reload()).catch(failed); } else note.textContent = '这台电脑现在不能放它出来，过一会儿再试。'; } catch (e) { failed(e); } });
})();
