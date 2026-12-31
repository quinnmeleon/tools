'use strict';
// 玩法二：再来一遍。同样的动作一遍遍做，每一遍都从上一遍的结果开始。
const Again = (() => {
  // [编号, 中文, 英文, 图标]
  const STAY = [['sharp', '糊了再勾清', 'Blur-sharpen', 'M7 13c5-6 8 5 13 0s8 5 13 0M7 21c5-6 8 5 13 0s8 5 13 0M7 29c5-6 8 5 13 0s8 5 13 0'], ['dark', '变粗', 'Thicken', 'M12 32 22 8M16 33 26 9M20 34 30 10M14 32 24 8M18 33 28 9'], ['light', '变细', 'Thin', 'M15 33 25 8'], ['flip', '黑白对调', 'Invert', 'M20 7a13 13 0 1 0 0 26zM20 7a13 13 0 0 1 0 26M11 14l9 0M8 20h12M11 27h9'], ['middle', '抹平', 'Smooth', 'M7 30c4-14 9-16 13-12s8 4 13-6'], ['grain', '撒沙', 'Sand', 'M10 12h.1M18 8h.1M27 11h.1M32 19h.1M23 18h.1M14 20h.1M8 27h.1M19 28h.1M28 27h.1M24 34h.1M13 34h.1M34 32h.1']];
  const MOVE = [['strips', '剪成条', 'Cut strips', 'M8 9h5v22H8zM17 13h5v22h-5zM26 6h6v22h-6z'], ['fold', '对折', 'Fold', 'M20 6v28M17 12 7 20l10 8zM23 12l10 8-10 8z'], ['slide', '推走', 'Slide', 'M7 9h17v22H7zM28 9h5v22h-5M15 20h14m-5-5 5 5-5 5'], ['zoom', '放大', 'Enlarge', 'M7 7h26v26H7zM14 15h11v11H14zM14 15 7 7M25 15l8-8M25 26l8 7M14 26l-7 7'], ['weight', '换重量', 'Gravity', 'M9 8v12M15 8v20M21 8v9M27 8v24M33 8v14']];
  const ALL = [...STAY, ...MOVE], NAME = Object.fromEntries(ALL.map(([k, zh, en]) => [k, [zh, en]])), END = 512, coarse = matchMedia('(pointer:coarse)').matches, calm = matchMedia('(prefers-reduced-motion:reduce)').matches, MARKS = [0, 1, 2, 4, 8, 16, 32, 64, 128, 256, 512];
  const c = $('#c'), one = Kit.board(), film = Film(one); let img, on = false, want = 0, bag = new Set(['sharp']), paths = [], trail = [], at = 0, step = 0, waiting = 0, word = [], busy = false, turn = 0, stop = END;
  // 每条路一个后台线程。线程里装的是 acts.js 和颜色搬家的规则。
  const URLS = URL.createObjectURL(new Blob([`'use strict';const Rule=(${RuleMaker})(),A=(${ActsMaker})(Rule);let m,R;onmessage=({data:q})=>{if(q.px){m=A.open(q.px,q.w,q.h);R=Rule.dice(q.seed);return;}m=A.acts[q.act](m,R);const b=A.pack(m);postMessage({px:b,turn:q.turn},[b]);};`], { type: 'text/javascript' }));
  const path = () => { const w = new Worker(URLS), p = { w, v: Kit.board(), R: null, last: '', log: [] }; w.onmessage = e => got(p, e.data); w.onerror = e => { console.warn(e.message); halt(); Kit.say(T('这一步没做成，换个动作试试。', 'That round failed. Try another action.')); }; return p; };
  const send = (p, px, w, h) => { const s = Math.random() * 2 ** 31 | 0; p.R = Rule.dice(s ^ 77); p.w.postMessage({ px, w, h, seed: s }); };
  const show = () => { if (!paths.length) return; Kit.show(c, paths.map(p => p.v)); };
  // 四条路录影片时拼成一张
  const sheet = () => { const v = paths[0].v, n = paths.length, k = n > 1 ? 2 : 1, g = n > 1 ? Math.round(v.width * .03) : 0, w = v.width * k + g * (k - 1), h = v.height * k + g * (k - 1); if (one.width !== w || one.height !== h) { one.width = w; one.height = h; } const x = one.getContext('2d'); x.fillStyle = '#e9e9e9'; x.fillRect(0, 0, w, h); paths.forEach((p, i) => x.drawImage(p.v, i % k * (v.width + g), (i / k | 0) * (v.height + g))); };
  const tell = () => { if (busy) return; const w = word.map(k => T(...NAME[k])).join(T('、', ', ')); Kit.say(step ? T(`第 ${step} 遍：${w}`, `Round ${step}: ${w}`) : T('选一个或几个动作，然后来一遍。', 'Choose one or more actions, then go once.')); };
  const buttons = () => { $$('[data-act]').forEach(b => b.setAttribute('aria-pressed', bag.has(b.dataset.act))); const g = $('#go'); g._zh = on ? '停' : '一直来'; g.dataset.en = on ? 'Pause' : 'Keep going'; g.textContent = T(g._zh, g.dataset.en); const f = $('#four'); f.setAttribute('aria-pressed', paths.length > 1); f._zh = paths.length > 1 ? '只走一条' : '走四条路'; f.dataset.en = paths.length > 1 ? 'One path' : 'Four paths'; f.textContent = T(f._zh, f.dataset.en); };
  const list = () => Kit.strip(trail.map(q => ({ c: q.t, name: q.step })), at, back);
  const copy = v => { const o = Kit.board(); o.width = v.width; o.height = v.height; o.getContext('2d').drawImage(v, 0, 0); return o; };
  function keep(force) { if (trail.at(-1)?.step === step) return; if (!force && !MARKS.includes(step)) return; sheet(); trail.push({ step, word, v: paths.map(p => copy(p.v)), t: Kit.thumb(one) }); if (trail.length > 14) trail.splice(trail.findIndex(q => q.step && !MARKS.includes(q.step)) > 0 ? trail.findIndex(q => q.step && !MARKS.includes(q.step)) : 1, 1); at = trail.length - 1; list(); }
  const halt = () => { on = false; want = 0; buttons(); };
  const load = () => { turn++; waiting = 0; paths.forEach(p => { const { width: w, height: h } = p.v, d = Kit.pen(p.v).getImageData(0, 0, w, h).data.buffer; send(p, d, w, h); }); };
  function back(i) { halt(); if (at === trail.length - 1 && trail[at].step !== step) { keep(true); } at = i; const q = trail[i]; step = q.step; word = q.word; stop = Math.max(END, step + 1); paths.forEach((p, k) => { const v = q.v[k] || q.v[0]; p.v.getContext('2d').drawImage(v, 0, 0); p.last = ''; }); load(); list(); show(); tell(); }
  function round() { if (!paths.length || waiting) return; if (!bag.size) { halt(); return Kit.say(T('先选一个动作。', 'Choose an action first.')); } if (at < trail.length - 1) { trail.length = at + 1; }
    waiting = paths.length; const now = new Set(); for (const p of paths) { let l = [...bag]; if (l.length > 1) l = l.filter(k => k !== p.last); const k = l[p.R() * l.length | 0]; p.last = k; now.add(k); p.w.postMessage({ act: k, turn }); } word = [...now]; }
  function got(p, q) { if (q.turn !== turn) return; p.v.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(q.px), p.v.width, p.v.height), 0, 0); if (--waiting) return;
    step++; if (want) want--; sheet(); film.snap(0, step <= 60 || step % 4 === 0); show(); tell(); keep(false); if (want && step >= stop) { keep(true); stop = step + END; halt(); return; }
    // 开头几遍慢一点，看得清是怎么变的
    if (want) setTimeout(() => { if (want) round(); }, calm ? 300 : step < 5 ? 420 : step < 17 ? 130 : 0); else if (on) halt(); else if (!MARKS.includes(step)) keep(true); }
  const go = n => { if (busy) return; if (!bag.size) return Kit.say(T('先选一个动作。', 'Choose an action first.')); want = n; on = n > 1; buttons(); round(); };
  function reset() { halt(); step = 0; word = []; at = 0; trail = []; stop = END; film.clear(); const s = Kit.fit(img, { area: paths.length > 1 ? (coarse ? 160e3 : 300e3) : coarse ? 360e3 : 720640 }); paths.forEach(p => { p.v.width = s.width; p.v.height = s.height; p.last = ''; Kit.pen(p.v).drawImage(s, 0, 0); }); load(); sheet(); film.snap(0, true); keep(true); show(); tell(); }
  const many = n => { while (paths.length < n) paths.push(path()); while (paths.length > n) paths.pop().w.terminate(); };
  const take = i => { img = Kit.fit(i, { side: 2000 }); if (!paths.length) many(1); reset(); };
  const pics = (box, l) => { $(box).innerHTML = l.map(([k, zh, en, d]) => `<button class="pic" data-act="${k}" data-en="${en}"><svg viewBox="0 0 40 40" aria-hidden="true"><path d="${d}"${k === 'grain' ? ' stroke-width="2.6"' : ''}/></svg>${zh}</button>`).join(''); }; pics('#stay', STAY); pics('#move', MOVE);
  $$('[data-act]').forEach(b => { b.onclick = () => { const k = b.dataset.act; bag.has(k) ? bag.delete(k) : bag.add(k); buttons(); }; });
  $('#once').onclick = () => { if (on) halt(); else go(1); };
  const dice = () => { const l = ALL.map(a => a[0]).sort(() => Math.random() - .5); bag = new Set(l.slice(0, [1, 2, 3, 4][Math.random() * 4 | 0])); buttons(); if (!on) go(Infinity); };
  $('#four').onclick = () => { if (busy) return; const four = paths.length === 1; halt(); if (four && bag.size < 2) bag = new Set(MOVE.map(a => a[0])); many(four ? 4 : 1); reset(); if (four) go(Infinity); };
  const title = () => T('再来一遍', 'once-again'), rest = async () => { halt(); while (waiting) await new Promise(r => setTimeout(r, 30)); };
  // 一条路一行，从左到右是第几遍
  $('#k-row').onclick = async () => { await rest(); keep(true); const v = paths[0].v, k = Math.min(1, 420 / v.width), w = Math.round(v.width * k), h = Math.round(v.height * k), g = Math.round(w * .04), f = Math.round(w * .075), o = Kit.board(), x = o.getContext('2d'); o.width = g + trail.length * (w + g); o.height = g + paths.length * (h + g) + f * 2; x.fillStyle = '#e9e9e9'; x.fillRect(0, 0, o.width, o.height); x.imageSmoothingQuality = 'high'; x.fillStyle = '#15161a'; x.font = `${f}px "Instrument Sans","PingFang SC",sans-serif`;
    trail.forEach((q, i) => { const X = g + i * (w + g); q.v.forEach((v, j) => x.drawImage(v, X, g + j * (h + g), w, h)); x.fillText(q.step, X, o.height - f * .9); }); Kit.give(await Kit.png(o), title() + T('_一路', '_rounds'), 'png'); };
  const movie = async () => { await rest(); if (!step) return tell(); busy = true; const ok = await Kit.movie(film, title()); busy = false; sheet(); film.snap(0, true); if (ok) tell(); };
  return { get img() { return paths[0]?.v; }, take(i) { take(i); buttons(); }, reset, go: () => go(Infinity), get on() { return on; }, stop() { halt(); if (!waiting) keep(true); }, dice, movie, now: async () => { await rest(); sheet(); return one; }, title,
    leave: halt, redraw() { if (!paths.length) return; buttons(); show(); tell(); list(); }, demo(i) { take(i); buttons(); if (!calm) { stop = 32; go(Infinity); } },
    get step() { return step; }, get trail() { return trail; }, get bag() { return bag; }, get paths() { return paths; } };
})();
