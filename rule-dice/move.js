'use strict';
// 玩法一：颜色搬家。一种颜色有了重量，往一个方向掉。
const Move = (() => {
  const NAMES = { green: ['绿', 'Green'], red: ['红', 'Red'], blue: ['蓝', 'Blue'], light: ['亮', 'Light'], dark: ['暗', 'Dark'], vivid: ['艳', 'Vivid'], skin: ['肤色', 'Skin'], own: ['吸来的', 'Picked'] };
  const WAYS = { up: ['往上', 'up'], down: ['往下', 'down'], left: ['往左', 'left'], right: ['往右', 'right'] }, FULL = 2600, BASE = 1800, SIDE = matchMedia('(pointer:coarse)').matches ? 1100 : BASE, calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
  const c = $('#c'), pic = Kit.board(), film = Film(pic); let x, im, px, first, W, H, rule = { what: 'green', way: 'up', much: 1 }, own = null, run = null, step = 0, end = 0, share = 0, on = false, trail = [], at = 0, place = [], seed = 1, busy = false, marks = [], stale = true;
  const name = () => T(...NAMES[Array.isArray(rule.what) ? 'own' : rule.what]), limit = () => Math.round(FULL * Math.max(W, H) / BASE / 2) * 2;
  // 滑条前半段细：1% 到 10% 的差别比 60% 到 70% 大得多
  const toMuch = v => Math.max(.01, Math.round((v / 100) ** 2 * 100) / 100), toBar = m => Math.round(Math.sqrt(m) * 100);
  const paint = () => { if (!W) return; place = Kit.show(c, [pic]); tell(); };
  const flush = () => { x.putImageData(im, 0, 0); };
  const tell = () => { if (busy) return; const pc = Math.round(share * 100); Kit.say(!stale && share < .004 ? T(`这张图里几乎没有${name()}，搬不动。换一种颜色，或者点画面吸一种。`, `There is hardly any ${name().toLowerCase()} here, so nothing moves. Try another, or tap the picture to pick one.`) : step ? T(`第 ${step} 步。${name()}，${WAYS[rule.way][0]}`, `Step ${step}. ${name()}, ${WAYS[rule.way][1]}`) + (stale ? '' : T(`，占全部的 ${pc}%`, `, ${pc}% of the picture`)) : T('挑一种颜色，定一个方向，然后走。', 'Choose a colour and a direction, then go.')); };
  const buttons = () => { $$('[data-kind]').forEach(b => b.setAttribute('aria-pressed', b.dataset.kind === (Array.isArray(rule.what) ? 'own' : rule.what))); $$('[data-way]').forEach(b => b.setAttribute('aria-pressed', b.dataset.way === rule.way)); $('#much').value = toBar(rule.much); $('#many').textContent = Math.round(rule.much * 100) + '%'; const g = $('#go'); g.dataset.en = on ? 'Pause' : 'Go'; g._zh = on ? '停' : '走'; g.textContent = T(g._zh, g.dataset.en); };
  // 每个圆点涂的是图里这种颜色真正的平均色
  function swatches() { const small = Kit.fit(pic, { side: 260 }), d = new Uint32Array(Kit.pen(small).getImageData(0, 0, small.width, small.height).data.buffer);
    $$('[data-kind]').forEach(b => { const k = b.dataset.kind; if (k === 'own') { b.hidden = !own; if (own) b.firstChild.style.setProperty('--of', `rgb(${own})`); return; } const { heavy } = Rule.weigh(d, small.width, small.height, k, 1, 1), s = [0, 0, 0]; let n = 0; heavy.forEach((v, i) => { if (v) { n++; s[0] += d[i] & 255; s[1] += d[i] >> 8 & 255; s[2] += d[i] >> 16 & 255; } }); const few = n < heavy.length * .004; b.style.opacity = few ? .35 : ''; b.firstChild.style.setProperty('--of', few ? 'transparent' : `rgb(${s.map(v => Math.round(v / n))})`); b.firstChild.style.boxShadow = few ? 'inset 0 0 0 1px' : ''; }); }
  const list = () => Kit.strip(trail.map(q => ({ c: q.t, name: q.step })), at, back);
  function keep() { trail.length = Math.min(trail.length, at + 1); if (trail.at(-1)?.step === step && trail.length) return; trail.push({ step, px: px.slice(), rule: { ...rule }, t: Kit.thumb(pic) }); if (trail.length > 10) trail.splice(1, 1); at = trail.length - 1; list(); }
  function back(i) { pause(); at = i; const q = trail[i]; px.set(q.px); step = q.step; rule = { ...q.rule }; run = null; stale = true; flush(); buttons(); paint(); list(); }
  function change(f) { const was = on; if (step && run) { halt(); keep(); } f(); run = null; stale = true; buttons(); if (was) go(); else tell(); }
  const halt = () => { on = false; }, pause = () => { halt(); buttons(); };
  function go() { if (busy) return; if (!run) { seed = Math.random() * 2 ** 31 | 0; const q = Rule.weigh(px, W, H, rule.what, rule.much, seed); share = q.share; stale = false; run = Rule.mover(px, q.heavy, W, H, rule.way, seed); end = step + limit(); marks = [.01, .035, .11, .33, 1].map(v => step + Math.max(2, Math.round(limit() * v / 2) * 2)); if (share < .004) { run = null; stale = false; pause(); return tell(); } } else if (step >= end) end += limit() / 2;
    if (!on) { on = true; buttons(); requestAnimationFrame(tick); } }
  let then = 0; function tick(t) { if (!on) return; const t0 = performance.now(), dt = Math.min(.1, (t - then) / 1000 || .016); then = t; const from = end - limit(), pace = calm ? 400 : Math.max(2, (step - from) / 45); let k = 0;
    // 每次走偶数步：单数步和双数步的格子错开一格，不然画面会闪
    do { run(2); step += 2; k += 2; } while (k < pace && step < end && step < (marks[0] ?? 1e9) && performance.now() - t0 < 24);
    flush(); film.snap(dt); if (step >= marks[0]) { marks.shift(); keep(); } paint(); if (step >= end) { keep(); return pause(); } requestAnimationFrame(tick); }
  function take(i) { halt(); first = Kit.fit(i, { side: SIDE }); W = pic.width = first.width; H = pic.height = first.height; x = Kit.pen(pic); own = null; if (Array.isArray(rule.what)) rule.what = 'green'; reset(); swatches(); buttons(); }
  function reset() { halt(); x.drawImage(first, 0, 0); im = x.getImageData(0, 0, W, H); px = new Uint32Array(im.data.buffer); step = 0; run = null; stale = true; trail = []; at = 0; film.clear(); film.snap(0, true); keep(); buttons(); paint(); }
  const roll = () => change(() => { const R = Math.random, ok = $$('[data-kind]').filter(b => !b.style.opacity && !b.hidden).map(b => b.dataset.kind); let k, w; do { k = ok[R() * ok.length | 0] || 'dark'; w = Rule.WAYS[R() * 4 | 0]; } while (k === rule.what && w === rule.way); rule = { what: k === 'own' ? own : k, way: w, much: [.05, .1, .25, .5, 1, 1, 1][R() * 7 | 0] }; });
  $('#kinds').innerHTML = Object.entries(NAMES).map(([k, [zh, en]]) => `<button class="pic" data-kind="${k}" data-en="${en}"${k === 'own' ? ' hidden' : ''}><i></i>${zh}</button>`).join('');
  $$('[data-kind]').forEach(b => { b.onclick = () => change(() => { rule.what = b.dataset.kind === 'own' ? own : b.dataset.kind; }); }); $$('[data-way]').forEach(b => { b.onclick = () => change(() => { rule.way = b.dataset.way; }); });
  $('#much').oninput = e => { $('#many').textContent = Math.round(toMuch(e.target.value) * 100) + '%'; }; $('#much').onchange = e => { const m = toMuch(e.target.value); change(() => { rule.much = m; }); };
  
  const pick = e => { const p = place[0]; if (!p || busy) return; const a = Math.floor((e.clientX - p.x) / p.s), b = Math.floor((e.clientY - p.y) / p.s); if (a < 0 || b < 0 || a >= W || b >= H) return; const s = [0, 0, 0]; let n = 0; for (let v = Math.max(0, b - 3); v <= Math.min(H - 1, b + 3); v++) for (let u = Math.max(0, a - 3); u <= Math.min(W - 1, a + 3); u++) { const q = px[v * W + u]; s[0] += q & 255; s[1] += q >> 8 & 255; s[2] += q >> 16 & 255; n++; }
    change(() => { own = s.map(v => Math.round(v / n)); rule.what = own; const o = $('[data-kind=own]'); o.hidden = false; o.firstChild.style.setProperty('--of', `rgb(${own})`); }); if (!on) go(); };
  const title = () => T('颜色搬家', 'colour-moving-day');
  const movie = async () => { pause(); if (!step) return go(); busy = true; await film.snap(0, true); const ok = await Kit.movie(film, title()); busy = false; if (ok) { film.snap(0, true); tell(); } };
  // 同一张原图、同一个颜色和方向，只改多少去搬
  $('#k-six').onclick = async () => { pause(); busy = true; const s = Kit.fit(first, { side: 900 }), w = s.width, h = s.height, g = Math.round(w * .025), f = Math.max(18, Math.round(w * .036)), row = h + f * 2, o = Kit.board(), q = o.getContext('2d'), base = Kit.pen(s).getImageData(0, 0, w, h), n = Math.round(FULL * Math.max(w, h) / BASE); o.width = w * 3 + g * 4; o.height = row * 2 + g * 2; q.fillStyle = '#e9e9e9'; q.fillRect(0, 0, o.width, o.height); q.fillStyle = '#15161a'; q.font = `${f}px "Instrument Sans","PingFang SC",sans-serif`;
    try { for (const [i, m] of [.01, .05, .1, .25, .5, 1].entries()) { const d = new ImageData(new Uint8ClampedArray(base.data), w, h), p = new Uint32Array(d.data.buffer), go = Rule.mover(p, Rule.weigh(p, w, h, rule.what, m, 7).heavy, w, h, rule.way, 7); for (let k = 0; k < n; k += 40) { go(40); if (k % 400 === 0) { Kit.say(T(`在排第 ${i + 1} 张，一共 6 张`, `Working on ${i + 1} of 6`)); await new Promise(r => setTimeout(r)); } } const X = g + i % 3 * (w + g), Y = g + (i / 3 | 0) * row; q.putImageData(d, X, Y); q.fillText(m * 100 + '%', X, Y + h + f * 1.3); } Kit.give(await Kit.png(o), title() + '_1-100', 'png'); } finally { busy = false; tell(); } };
  return { get img() { return pic; }, take, reset, go, get on() { return on; }, stop() { pause(); if (step) keep(); }, dice() { roll(); go(); }, movie, now: async () => { pause(); return pic; }, title, pick,
    leave: pause, redraw() { if (!W) return; buttons(); paint(); list(); }, demo(i) { take(i); rule = { what: 'red', way: 'up', much: 1 }; buttons(); if (!calm) go(); },
    get px() { return px; }, get step() { return step; }, get share() { return share; } };
})();
