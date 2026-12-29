(() => {
  const $ = q => document.querySelector(q), { clamp, hill } = Line, R = Math.random, calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
  const base = $('#base'), top = $('#top'), wet = $('#wet'), T = top.getContext('2d'), B = base.getContext('2d'), X = wet.getContext('2d'), mind = Mind(), CELL = 22;
  let W = 0, H = 0, D = 1, k = 1, ox = 0, oy = 0; // 屏幕像素密度；纸放大多少、放在哪
  const store = { get: (n, v) => { try { return localStorage.getItem('park-breath-brush-' + n) ?? v; } catch { return v; } }, set: (n, v) => { try { localStorage.setItem('park-breath-brush-' + n, v); } catch {} } };

  // —— 纸
  let lines = [], turn = 0, picture = null, seen = null, drawn = null, sketch = [], shade = 0.3, faint = 1, cells, cw; // shade、faint：照片和线描各有多清楚
  const paper = {
    size: [1, 1], mood: 'plain',
    mark(x, y) { const i = Math.floor(y / CELL) * cw + Math.floor(x / CELL); if (cells[i] < 1.6) cells[i] += 0.12; },
    weight(x, y, own) { const [w, h] = paper.size, m = 34; if (x < m || y < m || x > w - m || y > h - m) return 2.2 + Math.max(m - x, m - y, x - w + m, y - h + m, 0) / 60; const rim = clamp(1 - Math.min(x, y, w - x, h - y) / 110) * 0.8, i = Math.floor(y / CELL) * cw + Math.floor(x / CELL), c = cells[i] + 0.35 * (cells[i - 1] + cells[i + 1] + cells[i - cw] + cells[i + cw] || 0); return rim + (own < 0 && c < 0.7 ? own * c : c); },
    near: null, tight: 0.8, fresher: () => sketch.some(l => l.cov[l.cov.length >> 1] < 1),
  };
  const ground = () => { cw = Math.ceil(paper.size[0] / CELL) + 1; cells = new Float32Array(cw * (Math.ceil(paper.size[1] / CELL) + 1)); lines.forEach(l => l.x.forEach((x, i) => l.e[i] > 0.3 && paper.mark(x, l.y[i]))); worn(); };
  const worn = () => { sketch.forEach(l => l.cov.fill(0)); if (paper.near) lines.forEach(l => { for (let i = 0; i < l.x.length; i++) if (l.e[i] > 0.3) { const n = paper.near(l.x[i], l.y[i]); if (n && n[2] < 14) n[0].cov[n[1]] += 1; } }); }; // 线描的每一段被画过几遍
  const place = () => { // 纸跟着窗口缩放，不重画别的
    W = innerWidth; H = innerHeight; const foot = $('nav').offsetHeight; if (picture) { const high = 44; k = Math.min((W - 24) / paper.size[0], (H - foot - high - 6) / paper.size[1]); ox = (W - paper.size[0] * k) / 2; oy = high + (H - foot - high - 6 - paper.size[1] * k) / 2; }
    else { if (!lines.length) { paper.size = [W, H - foot]; ground(); } k = Math.min(W / paper.size[0], (H - foot) / paper.size[1]); ox = (W - paper.size[0] * k) / 2; oy = (H - foot - paper.size[1] * k) / 2; }
    D = Math.min(devicePixelRatio || 1, 2, Math.sqrt(3.6e6 / (W * H))); for (const c of [base, top, wet]) { c.width = Math.round(W * D); c.height = Math.round(H * D); } repaint();
  };
  const at = g => g.setTransform(1, 0, 0, 1, Math.round(ox * D), Math.round(oy * D));
  const print = (g, z) => { if (!picture || !shade) return; g.imageSmoothingQuality = 'high'; g.globalAlpha = shade; g.drawImage(picture, 0, 0, paper.size[0] * z, paper.size[1] * z); g.globalAlpha = 1; };
  const sheetOf = (g, z, c) => { if (drawn && faint) { g.imageSmoothingQuality = 'high'; g.globalAlpha = faint; g.drawImage(c, 0, 0, paper.size[0] * z, paper.size[1] * z); g.globalAlpha = 1; } };
  const all = (g, z) => { sheetOf(g, z, drawn?.pic); lines.forEach(l => Line.draw(g, z, l, 0, l.fixed ? Infinity : l.dry || 0)); };
  const repaint = () => { for (const [g, c] of [[B, base], [T, top]]) { g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, c.width, c.height); at(g); } print(B, k * D); all(B, k * D); sheetOf(T, k * D, drawn?.up); wetNow = true; };
  const patch = (x0, y0, x1, y1) => { // 只重画改动的那一小块
    const z = k * D, a = Math.floor(x0 * z) - 1, b = Math.floor(y0 * z) - 1, w = Math.ceil((x1 - x0) * z) + 3, h = Math.ceil((y1 - y0) * z) + 3, M = 46, inside = (l, i) => l.x[i] > x0 - M && l.x[i] < x1 + M && l.y[i] > y0 - M && l.y[i] < y1 + M;
    const some = (l, a, b) => { for (let i = a; i <= b; i += 4) if (inside(l, i)) return true; return inside(l, b); };
    for (const g of [B, T]) { at(g); g.save(); g.beginPath(); g.rect(a, b, w, h); g.clip(); g.clearRect(a, b, w, h); }
    print(B, z); sheetOf(B, z, drawn?.pic); for (const l of lines) { const n = l.x.length - 1; let on = -1; for (let i = 0; i <= n; i += 12) { const yes = some(l, i, Math.min(n, i + 12)); if (yes && on < 0) on = i; if (!yes && on >= 0) { Line.draw(B, z, l, on, i); on = -1; } } if (on >= 0) Line.draw(B, z, l, on, n); }
    sheetOf(T, z, drawn?.up); B.restore(); T.restore(); };
  let wetNow = false;

  // —— 正在画的线：新的一段还湿着，跟着气晃；离线头远了、停久了，就干在纸上
  const TAIL = 640; let clock = 0;
  const sway = l => { const n = l.x.length - 1, all = l.s[n], q = l.air || 0; return i => { const back = all - l.s[i], fall = clamp(1 - back / TAIL) * clamp((l.s[i] - (l.dry ? l.s[l.dry] : 0)) / 60 + (l.dry ? 0 : 1)); return q * fall * fall * clamp(back / 40) * 15 * (hill(l.s[i] / 85 - clock * 1.5, l.seed + 7) - 0.5); }; };
  const paint = () => {
    X.setTransform(1, 0, 0, 1, 0, 0); X.clearRect(0, 0, wet.width, wet.height); at(X); let any = false;
    for (const l of lines) {
      if (l.fixed) continue; if (l.done) l.air *= 0.955; const n = l.x.length - 1; if (n < 1) { if (l.done) l.fixed = true; continue; } const s = l.s[n];
      if (l.done && l.air < 0.02) { Line.draw(B, D * k, l, l.dry || 0, n); l.fixed = true; continue; }
      let i = l.dry || 0; while (i < n - 3 && s - l.s[i] > TAIL) i++; if (i > (l.dry || 0) + 10) { Line.draw(B, D * k, l, l.dry || 0, i); l.dry = i; } any = true;
      Line.draw(X, D * k, l, l.dry || 0, n, calm ? null : sway(l));
    }
    wetNow = any;
  };

  // —— 视频：画的时候顺便留小图，只在网页内存里，换一张纸就清掉
  const shot = document.createElement('canvas'), film = Film(shot); let reel = null, filming = false;
  const snap = dt => { if (demo || filming) return; const w = Math.round(paper.size[0] * k * D), h = Math.round(paper.size[1] * k * D), z = Math.min(1, 1280 / Math.max(w, h)); film.snap(dt, false, () => { const W1 = Math.round(w * z), H1 = Math.round(h * z); if (shot.width !== W1 || shot.height !== H1) { shot.width = W1; shot.height = H1; } const q = shot.getContext('2d'); q.fillStyle = '#e9e9e9'; q.fillRect(0, 0, W1, H1); for (const c of [base, wet, top]) q.drawImage(c, Math.round(ox * D), Math.round(oy * D), w, h, 0, 0, W1, H1); }); };

  // —— 谁在呼吸：a、b 是两个人，ghost 是它自己，shoot 是憋气时乱长的
  let ink = store.get('ink', 'ink'), thick = 1, two = false, ears = [], next = 'a', demo = true, spent = 0, lead = null, handAir = 0, space = false;
  const hand = Hand(paper), breaths = new Map(), last = { a: null, b: null }, echo = []; let shoots = [], ghost = null, silence = 0, panic = 0, fainted = true, reply = null, since = 0;
  const inkOf = who => (who === 'b' ? (ink.startsWith('skin') ? 'ink' : 'skin:cold') : ink);
  const free = () => { let best = null; if (sketch.length && R() < 0.35 + paper.tight) { for (let i = 0; i < 40; i++) { const l = sketch[Math.floor(R() ** 1.4 * sketch.length)], j = 3 + Math.floor(R() * (l.x.length - 7)), c = l.cov[j] + 0.4 * (l.cov[Math.max(0, j - 14)] + l.cov[Math.min(l.x.length - 1, j + 14)]); if (!best || c < best[0]) best = [c, [l.x[j], l.y[j], Math.atan2(l.y[j + 3] - l.y[j - 3], l.x[j + 3] - l.x[j - 3])]]; } return best[1]; } for (let i = 0; i < 14; i++) { const p = [paper.size[0] * (0.12 + 0.76 * R()), paper.size[1] * (0.14 + 0.72 * R())], c = paper.weight(p[0], p[1], 1) + paper.weight(p[0] + 50, p[1], 1) + paper.weight(p[0], p[1] + 50, 1); if (!best || c < best[0] - 0.02) best = [c, p]; } return best[1]; };
  const begin = (who, group, from, extra = {}) => {
    const l = Line.make(inkOf(who), extra.pale ?? 1); l.turn = group; l.air = 0; lines.push(l); let [x, y, a = R() * 6.28] = from ?? free();
    return hand.make(x, y, a, l, extra);
  };
  const rouse = () => { if (demo) { demo = false; ghost = null; lines = []; ground(); repaint(); mind.fresh(); paper.mood = mind.mood; $('#intro').hidden = true; } };
  const slim = () => { if (!sketch.length) return 1; let c = 0, n = 0; for (const l of sketch) for (let i = 5; i < l.cov.length; i += 15) { c += Math.min(4, l.cov[i]); n++; } return Math.max(0.36, 1 / (1 + 0.8 * (c / n))); }; // 底图画过的遍数越多，后来的线越细，免得糊成一团
  const start = (who, lvl) => {
    rouse();
    if (ghost) ghost.stop = true; shoots.forEach(s => (s.stop = true)); reply = null;
    const old = last[who], crowd = old && paper.weight(old.x + Math.cos(old.a) * 90, old.y + Math.sin(old.a) * 90, 1) > 2.6; let from = null;
    if (sketch.length && paper.tight > 0.3) from = free(); else if (old && !crowd) from = [old.x + Math.cos(old.a) * 7, old.y + Math.sin(old.a) * 7, old.a]; // 接着上一口往下走
    else if (!old && two) from = who === 'a' ? [paper.size[0] * 0.14, paper.size[1] * (0.3 + 0.4 * R()), 0] : [paper.size[0] * 0.86, paper.size[1] * (0.3 + 0.4 * R()), Math.PI];
    const thin = slim(); if (lead && lead.fresh) { from = [lead.x, lead.y, R() * 6.28]; lead.fresh = false; }
    const h = begin(who, ++turn, from, { thin }); breaths.set(who, { who, h, t: 0, curve: [], rough: 0, was: lvl, low: 0, gap: silence, on: true }); silence = 0; panic = 0; fainted = false; hush();
  };
  const finish = b => { b.on = false; const peak = Math.max(0, ...b.curve.map(c => c[0])); if (b.t < 0.18) return; mind.remember(b.curve, b.gap); spent++; tell(); if (two && ears.length < 2) next = b.who === 'a' ? 'b' : 'a'; if (R() < 0.1 + 0.3 * mind.temper && peak > 0.1) reply = 1 + R() * 1.6; };
  const other = who => { const o = breaths.get(who === 'a' ? 'b' : 'a')?.h || last[who === 'a' ? 'b' : 'a']; return two && o ? o : null; };

  const live = (who, ear, dt) => { // 一个人的气
    let lvl = ear.level, b = breaths.get(who);
    if (!b?.on) { if (lvl > 0.07 && (!b || b.h.e < 0.4)) { if (b) { last[who] = b.h; b.h.l.done = true; } start(who, lvl); b = breaths.get(who); } else if (!b) return; }
    if (b.on) {
      b.t += dt; b.low = lvl < 0.035 ? b.low + dt : 0; if (b.low > 0.26) finish(b);
      b.rough += (Math.min(1, Math.abs(lvl - b.was) / Math.max(0.05, lvl) / Math.max(dt, 0.008) / 9) - b.rough) * Math.min(1, dt * 7); b.was = lvl; if (b.t * 10 > b.curve.length) b.curve.push([lvl, ear.bright]);
      if (!b.said && b.t > 0.2) { b.said = b.t; const c = b.curve; b.h.g = mind.answer([Math.max(...c.map(q => q[0])), ear.bright, clamp(b.rough), clamp(b.gap / 6)]); paper.mood = mind.mood; b.g0 = b.h.g.g; }
      else if (b.said && b.t - b.said > 1.7 + hill(b.t / 3, turn) * 2.2) { b.said = b.t; if (Math.abs(b.mark - lvl) > 0.16 || R() < 0.35 + 0.4 * mind.temper) b.h.g = mind.turn(b.h.g.g); } if (b.said === b.t) b.mark = lvl;
    }
    b.h.tone = b.on ? ear.pitch || 0 : 0; if (ear.hit && b.on) { if (paper.near) b.h.burst = 16 * ear.hit; else b.h.kick = (R() < 0.5 ? -1 : 1) * (0.5 + 1.1 * ear.hit * R()); } // 鼓点、拍手：线猛地一拐，有底图时猛地一甩
    let l = lvl; if (paper.mood === 'contrary' && b.on) l = lvl < 0.035 ? 0 : 0.12 + 0.75 * (1 - lvl) ** 1.6; // 越用力它越细
    b.late = (b.late || []); b.late.push([b.t2 = (b.t2 || 0) + dt, l]); let gone = !b.on;
    if (paper.mood === 'late' || b.slow) { b.slow = true; while (b.late.length > 1 && b.late[1][0] < b.t2 - 0.9) b.late.shift(); l = b.t2 < 0.9 ? 0.02 : b.late[0][1]; gone = !b.on && l < 0.02; } else b.late.length = 0; // 慢一拍：你停了它还在走
    b.jam = paper.weight(b.h.x, b.h.y, 1) > 3 && !paper.near ? (b.jam || 0) + dt : 0; if ((b.jam > 0.4 || b.h.hop) && !gone) { const q = b.h, [x, y, a = R() * 6.28] = free(); q.hop = true; shoots.push({ h: q, t: 0, change: 99, long: 0, stop: true }); b.h = begin(who, q.l.turn, [x, y, a], { thin: q.thin }); b.h.v = q.v; b.h.g = paper.near ? q.g : mind.turn(q.g.g); b.jam = 0; } // 挤住了，就抬笔去空的地方接着长
    const o = other(who), to = lead?.down ? (Math.hypot(lead.x - b.h.x, lead.y - b.h.y) > 70 ? [lead.x, lead.y, 0.05] : null) : o && Math.hypot(o.x - b.h.x, o.y - b.h.y) > 36 ? [o.x, o.y, 0.008] : null;
    const alive = hand.run(b.h, dt, l, b.rough, thick, to, gone); b.h.l.air += (Math.min(1, l * 1.3) - b.h.l.air) * Math.min(1, dt * (l > b.h.l.air ? 5 : 1.7));
    if (!alive) { b.h.l.done = true; last[who] = b.h; breaths.delete(who); }
  };

  const self = dt => { // 它自己喘一口以前的气
    if (!ghost) return; const g = ghost; g.t += dt; const i = g.t * 10, c = g.c, j = Math.floor(i), gone = g.stop || j >= c.length - 1, l = gone ? 0 : c[j][0] + (c[j + 1][0] - c[j][0]) * (i - j);
    if (g.h.hop) g.stop = true; const alive = hand.run(g.h, dt, l * 0.85, 0.15, thick, null, gone); g.h.l.air += ((gone ? 0 : 0.5) - g.h.l.air) * Math.min(1, dt * 2); if (!alive) { g.h.l.done = true; ghost = null; }
  };
  const sigh = (c, from) => { if (!c) return; ghost = { t: 0, c, h: begin('a', ++turn, from, { pale: 0.5 }) }; ghost.h.g = mind.turn('skip'); };

  const spots = []; const hold = dt => { // 憋气：从画过的线上往外乱长，越憋越急，最后晕过去
    if (grow && !fainted && !breaths.size && spent && tool === 'draw' && !lead?.down) { silence += dt; const over = silence - mind.patience;
      if (over > 0 && !ghost) { if (!panic) { panic = ++turn; spots.length = 0; since = 9; reply = null; say('没有风了，它自己乱长'); }
        since += dt; const most = 1 + Math.min(3, over / 2.5); if (over > 13 || (paper.near && spots.length > 5)) { fainted = true; shoots.forEach(s => (s.stop = true)); hush(); }
        else if (since > 1.5 - over * 0.07 && shoots.filter(s => !s.stop).length < most) { since = 0; sprout(over); } } }
    shoots = shoots.filter(s => { s.t += dt; const over = clamp(s.t / 5), l = clamp(0.18 + 0.3 * over + 0.55 * (hill(s.t * 1.7, s.h.seed) - 0.35), 0.06, 0.8), gone = s.stop || s.h.s > s.long || s.h.hop; if (s.pull) return drawIn(s, dt);
      if (s.t > s.change) { s.change = s.t + 0.5 + R() * 1.1; s.h.g = { ...mind.turn(s.h.g.g), size: 0.5 + R() }; }
      const alive = hand.run(s.h, dt, l, 0.35 + 0.5 * over, thick, null, gone); s.h.l.air += ((gone ? 0 : 0.9) - s.h.l.air) * Math.min(1, dt * 3); if (!alive) s.h.l.done = true; return alive; });
  };
  const sprout = () => { // 长的地方要分散，只往一边岔
    if (paper.near) { const p = free(); spots.push(p); const h = begin('a', panic, p, { thin: slim() }); h.g = mind.turn('lens'); shoots.push({ h, t: 0, change: 9, long: 160 + 260 * R() }); return; }
    const own = lines.filter(l => l.x.length > 40 && l.turn !== panic); let best = null;
    for (let i = 0; i < 30 && own.length; i++) { const l = own[Math.floor(R() * own.length)], j = 6 + Math.floor(R() * (l.x.length - 12)); if (l.e[j] < 0.5) continue; const a = Math.atan2(l.y[j + 3] - l.y[j - 3], l.x[j + 3] - l.x[j - 3]) + (R() < 0.5 ? 1 : -1) * (0.5 + R() * 0.7), x = l.x[j], y = l.y[j], near = Math.min(900, ...spots.map(p => Math.hypot(p[0] - x, p[1] - y))), c = near / 260 - paper.weight(x + Math.cos(a) * 80, y + Math.sin(a) * 80, 1) - paper.weight(x + Math.cos(a) * 170, y + Math.sin(a) * 170, 1); if (!best || c > best[0]) best = [c, x, y, a]; }
    if (!best) return; spots.push([best[1], best[2]]); const h = begin('a', panic, best.slice(1), { thin: 0.72, fast: 1.25 }); h.g = { ...mind.turn('lens'), size: 0.5 + R() }; shoots.push({ h, t: 0, change: 0.7, long: 260 + 620 * R() });
  };

  // —— 按住：四周的线绕着弯往手指那里聚，按多久来多少
  const gather = dt => { if (!lead?.down || tool !== 'draw') return; lead.t = (lead.t ?? 0) + dt; if (lead.t < 0.14) return; if (!lead.turn) { rouse(); if (ghost) ghost.stop = true; lead.turn = ++turn; lead.n = 0; lead.wait = 0; fainted = true; reply = null; tell(); }
    if ((lead.wait -= dt) > 0 || shoots.filter(s => s.pull && !s.stop).length > 11) return; lead.wait = 0.09 + 0.004 * lead.n; const n = lead.n++, a = n * 2.4 + R() * 0.5, far = 130 + 300 * R(), pool = [...sketch, ...lines.filter(l => l.fixed && l.turn !== lead.turn)]; let from = null, best = 0.5;
    for (let i = 0; i < 40 && pool.length; i++) { const l = pool[Math.floor(R() * pool.length)], j = Math.floor(R() * l.x.length), dx = l.x[j] - lead.x, dy = l.y[j] - lead.y, d = Math.hypot(dx, dy); if (d < 80 || d > 460 || l.e[j] < 0.4) continue; const off = Math.abs(Math.atan2(Math.sin(Math.atan2(dy, dx) - a), Math.cos(Math.atan2(dy, dx) - a))); if (off < best) { best = off; from = [l.x[j], l.y[j]]; } }
    from ??= [clamp(lead.x + Math.cos(a) * far, 10, paper.size[0] - 10), clamp(lead.y + Math.sin(a) * far, 10, paper.size[1] - 10)]; const side = R() < 0.5 ? -1 : 1, h = begin('a', lead.turn, [...from, Math.atan2(lead.y - from[1], lead.x - from[0]) + side * (0.7 + 0.7 * R())], { thin: 0.35 + 0.5 * R(), loose: true, fast: 1.2 }); h.g = { ...mind.turn('coil'), g: R() < 0.7 ? 'sweep' : 'meander' };
    shoots.push({ h, t: 0, pull: true, side, near: 12 + 50 * R(), long: 1500 }); };
  const drawIn = (s, dt) => { const h = s.h; if (!lead?.down) s.stop = true; const dx = lead.x - h.x, dy = lead.y - h.y, d = Math.hypot(dx, dy), a = Math.atan2(dy, dx) + s.side * 0.75 * clamp(d / 260), gone = s.stop || d < s.near || h.s > s.long; if (gone) { s.stop = true; h.hop = true; }
    const alive = hand.run(h, dt, clamp(0.3 + 0.35 * hill(s.t * 1.3, h.seed) + 0.4 * (ears[0]?.level || 0)), 0.12, thick, [h.x + Math.cos(a) * 99, h.y + Math.sin(a) * 99, 0.09], gone); h.l.air += ((gone ? 0 : 0.7) - h.l.air) * Math.min(1, dt * 3); if (!alive) h.l.done = true; return alive; };

  // —— 改：擦掉、挪动。只动长出来的线，底图的线描不动
  let tool = 'draw', reach = 34, grow = true, edits = [], edit = null; const kept = l => { if (!edit.was.has(l)) edit.was.set(l, [l.x.slice(), l.y.slice(), l.e.slice()]); };
  const alter = (x, y, px, py) => { let box = null; const wide = reach * (tool === 'rub' ? 1 : 1.8), r2 = wide * wide, way = Math.hypot(x - px, y - py), steps = Math.max(1, Math.ceil(way / (reach * 0.4)));
    for (const l of lines) for (let q = 1; q <= (tool === 'rub' ? steps : 1); q++) { const cx = tool === 'rub' ? px + ((x - px) * q) / steps : px, cy = tool === 'rub' ? py + ((y - py) * q) / steps : py;
      for (let i = 0; i < l.x.length; i++) { const dx = l.x[i] - cx, dy = l.y[i] - cy, d = dx * dx + dy * dy; if (d > r2 || (tool === 'rub' && !l.e[i])) continue; kept(l); const f = (1 - d / r2) ** (tool === 'rub' ? 0.8 : 2); box ??= [1e9, 1e9, -1e9, -1e9]; const grab = () => { box[0] = Math.min(box[0], l.x[i]); box[1] = Math.min(box[1], l.y[i]); box[2] = Math.max(box[2], l.x[i]); box[3] = Math.max(box[3], l.y[i]); }; grab(); if (tool === 'rub') { l.e[i] *= 1 - f; if (l.e[i] < 0.12) l.e[i] = 0; } else { l.x[i] = clamp(l.x[i] + (x - px) * f, 4, paper.size[0] - 4); l.y[i] = clamp(l.y[i] + (y - py) * f, 4, paper.size[1] - 4); grab(); } } }
    if (box) patch(box[0] - 46, box[1] - 46, box[2] + 46, box[3] + 46); return !!box; };

  // —— 时间
  const fake = { level: 0, bright: 0.4 }; let then = 0, ready = false;
  const tick = now => {
    requestAnimationFrame(tick); const dt = Math.min(0.05, (now - then) / 1000); then = now; if (!ready || document.hidden || dt <= 0) return; step(dt);
  };
  const step = dt => {
    push(dt); clock += dt; const press = space && tool === 'draw'; handAir += ((press ? 0.42 + 0.5 * (hill(clock * 0.9, 3) - 0.35) : 0) - handAir) * Math.min(1, dt * (press ? 4 : 9)); fake.level = handAir < 0.02 ? 0 : clamp(handAir); fake.bright = 0.2 + 0.6 * hill(clock * 0.3, 4);
    ears.forEach(e => e.hear(dt)); if (ears.some(e => e.lost)) { const over = ears[0].song; shut(); say(over ? '歌放完了' : '麦克风断开了，再点一次打开。', 6); }
    const mix = () => ({ level: Math.max(ears[0]?.level || 0, fake.level), bright: fake.level > (ears[0]?.level || 0) ? fake.bright : ears[0]?.bright ?? 0.5, pitch: ears[0]?.pitch || 0, hit: ears[0]?.hit || 0 });
    const near = who => { if (tool !== 'draw') return { level: 0, bright: 0.5 }; if (ears.length === 2) { const e = ears[who === 'a' ? 0 : 1], o = ears[who === 'a' ? 1 : 0]; return e.level > o.level * 0.55 ? e : { level: 0, bright: 0.5 }; } const on = [...breaths.values()].find(b => b.on); return (two ? (on ? on.who === who : next === who) : who === 'a') ? mix() : { level: 0, bright: 0.5 }; };
    live('a', near('a'), dt); if (two) live('b', near('b'), dt);
    self(dt); gather(dt); hold(dt); if (demo) wake(dt);
    if (reply !== null && tool === 'draw' && !breaths.size && !ghost && (reply -= dt) < 0) { reply = null; const p = [...lines].reverse().find(l => l.x.length > 30); sigh(mind.recall(), p && !paper.near && R() < 0.5 ? [p.x.at(-1), p.y.at(-1), R() * 6.28] : null); }
    if (wetNow || breaths.size || ghost || shoots.length) { paint(); snap(dt); } meter();
  };
  // 没人的时候，它自己先浅浅地喘几口
  let naps = 0, nap = 0.5; const wake = dt => { if (ghost || naps > 2 || (nap -= dt) > 0) return; naps++; nap = 0.9; const n = 26 + Math.floor(R() * 16), c = Array.from({ length: n }, (_, i) => [0.6 * Math.max(0, Math.sin((Math.PI * i) / (n - 1))) ** 0.7 * (0.75 + 0.5 * hill(i / 7, naps + 40)), 0.4]), W0 = paper.size[0], H0 = paper.size[1]; sigh(c, [[W0 * 0.16, H0 * 0.42, 0.1], [W0 * 0.8, H0 * 0.3, 2.4], [W0 * 0.45, H0 * 0.82, -0.6]][naps - 1]); ghost.h.g = { ...mind.turn('sweep'), g: ['meander', 'lens', 'coil'][naps - 1] }; };

  // —— 字和按钮
  let quiet = 0; const say = (t, s = 3) => { const p = $('#say'); p.textContent = t; p.classList.add('on'); $('#intro').classList.add('off'); clearTimeout(quiet); quiet = setTimeout(hush, s * 1000); }, hush = () => { $('#say').classList.remove('on'); $('#intro').classList.remove('off'); };
  const tell = () => { $('#know').textContent = mind.count ? `它记得 ${mind.count} 阵风` : '它什么都还不记得'; $('#undo').disabled = demo || !lines.length; $('#film').disabled = $('#save').disabled = demo || !(lines.length || breaths.size); $('#forget').hidden = !mind.count; };
  const wave = $('#mic path'), trail = Array(16).fill(0); let beat = 0; const meter = () => { if (++beat % 3) return; if (!demo && breaths.size && $('#save').disabled) tell(); trail.push(Math.max(fake.level, ...ears.map(e => e.level))); trail.shift(); wave.setAttribute('d', 'M' + trail.map((v, i) => `${2 + i * 2.8} ${(11 - (i % 2 ? 1 : -1) * v * 9).toFixed(1)}`).join('L')); };
  const label = () => { $('#mic span').textContent = ears[0]?.song ? '停下歌' : ears.length ? '关掉麦克风' : '打开麦克风'; $('#mic').setAttribute('aria-pressed', !!ears.length); $('#intro').hidden = !!ears.length || !demo; };
  const shut = () => { ears.forEach(e => e.close()); ears = []; $('#second').hidden = true; label(); };
  const open = async () => {
    if (ears.length) return shut(); $('#mic').disabled = true;
    try { if (!navigator.mediaDevices?.getUserMedia) throw Error('none'); ears = [await Ear()]; ears[0].sense = +$('#sense').value / 100; label(); say('先安静一秒，然后哼一声、说话、放首歌，或者轻轻吹', 7); if (two) await pair(); }
    catch (e) { ears = []; label(); say(e?.name === 'NotFoundError' ? '没有找到麦克风。按住画面，或者按住空格，也能画。' : '这里打不开麦克风。按住画面，或者按住空格，也能画。', 8); }
    $('#mic').disabled = false; };
  const pair = async (id = '') => { // 两个人：一个麦克风就轮流呼，有两个麦克风可以同时呼
    const list = await Ear.list().catch(() => []), box = $('#second'), sel = $('#other'); box.hidden = !two || !ears.length || list.length < 2; if (box.hidden) return;
    sel.replaceChildren(new Option('共用一个，轮流吹', ''), ...list.map(d => new Option(d.label || '另一个麦克风', d.deviceId))); sel.value = id; };
  $('#other').onchange = async e => { if (ears[1]) ears.pop().close(); const id = e.target.value; if (id) try { const x = await Ear(id); x.sense = ears[0].sense; ears[1] = x; } catch { e.target.value = ''; say('这个麦克风打不开。'); } };
  $('#mic').onclick = $('#go').onclick = open; document.querySelectorAll('.song').forEach(b => (b.onclick = () => $('#tune-file').click()));
  const listenToFile = async file => {
    if (ears.length) shut();
    say('在听这段音频……', 20);
    try {
      const ear = await Ear(file);
      if (ears.length) shut();
      ear.sense = +$('#sense').value / 100;
      ears = [ear];
      label();
      say('声音在画，你也可以按住画面', 5);
      return true;
    } catch {
      say('这段音频打不开，换 MP3 或 WAV 试试。', 6);
      return false;
    }
  };
  $('#tune-file').onchange = e => {
    const file = e.target.files[0];
    e.target.value = '';
    if (file) listenToFile(file);
  };
  $('#two').onclick = async e => { two = !two; e.currentTarget.setAttribute('aria-pressed', two); breaths.forEach(b => { b.on = false; if (b.who === 'b') { b.h.l.done = true; breaths.delete('b'); } }); last.b = null; next = 'a'; if (ears[1]) ears.pop().close(); await pair(); if (two) say('一阵从左边来，一阵从右边来，两头往一处长', 5); };
  const dye = v => { ink = v; store.set('ink', v); document.querySelectorAll('[data-ink]').forEach(q => q.setAttribute('aria-pressed', q.dataset.ink === v)); const skin = v.startsWith('skin'); $('#skin').setAttribute('aria-pressed', skin); if (skin) store.set('skin', v); $('#dye').setAttribute('aria-pressed', v[0] === '#'); if (v[0] === '#') { $('#colour').value = v; store.set('colour', v); } };
  const coats = on => { $('#coats').hidden = !on; $('#skin').setAttribute('aria-expanded', on); };
  document.querySelectorAll('[data-ink]').forEach(b => (b.onclick = () => { dye(b.dataset.ink); if (!b.closest('#coats')) coats(false); })); $('#skin').onclick = () => { if (!ink.startsWith('skin')) { dye(store.get('skin', 'skin:cold')); coats(true); } else coats($('#coats').hidden); };
  $('#colour').value = store.get('colour', '#7a1f3d'); $('#colour').oninput = $('#colour').onclick = e => { dye(e.target.value); coats(false); }; if (!/^(ink|white|skin:(cold|warm|rainbow|random)|#[0-9a-f]{6})$/i.test(ink)) ink = 'ink'; dye(ink);
  const slide = (id, go) => { const e = $(id); e.value = store.get(id.slice(1), e.value); const f = () => { go(e.value / 100); store.set(id.slice(1), e.value); }; e.oninput = f; f(); };
  slide('#size', v => (reach = 10 + 110 * v ** 1.4)); slide('#sense', v => ears.forEach(e => (e.sense = v))); slide('#thick', v => (thick = 0.45 + v * 1.7 * v + v * 0.25)); slide('#temper', v => (mind.temper = v));
  const POPS = { tune: 'panel', lay: 'ground', save: 'out' }, pop = name => { for (const [b, p] of Object.entries(POPS)) { const on = b === name && $('#' + p).hidden; $('#' + p).hidden = !on; $('#' + b).setAttribute('aria-expanded', on); } }; $('#tune').onclick = () => pop('tune');
  const book = on => { $('#how').hidden = !on; $('#ask').setAttribute('aria-expanded', on); }; $('#ask').onclick = () => book($('#how').hidden); $('#close').onclick = () => { book(false); $('#ask').focus(); }; addEventListener('keydown', e => e.key === 'Escape' && book(false));
  $('#forget').onclick = () => { mind.forget(); tell(); say('它全忘了'); };
  const settle = () => { lines.forEach(l => { l.done = l.fixed = true; }); breaths.clear(); shoots = []; ghost = null; reply = null; fainted = true; silence = 0; panic = 0; if (lead) lead.turn = 0; hush(); };
  const clean = () => { settle(); edits = []; film.clear(); reel = null; lines = []; last.a = last.b = null; demo = false; spent = 0; mind.fresh(); paper.mood = mind.mood; ground(); place(); tell(); $('#intro').hidden = true; };
  $('#undo').onclick = () => { settle(); const t = Math.max(0, ...lines.map(l => l.turn)), e = edits.at(-1); if (e && e.turn > t) { edits.pop(); e.was.forEach(([x, y, w], l) => { l.x = x; l.y = y; l.e = w; }); } else lines = lines.filter(l => l.turn !== t); last.a = last.b = null; ground(); repaint(); tell(); };
  const take = name => { tool = name; document.querySelectorAll('[data-tool]').forEach(b => b.setAttribute('aria-pressed', b.dataset.tool === name)); $('#reach').hidden = name === 'draw'; $('#ring').hidden = true; if (name !== 'draw') { settle(); repaint(); say(name === 'rub' ? '擦掉长出来的线，底图不会被擦' : '按住拖，把线推到别处', 4); } };
  document.querySelectorAll('[data-tool]').forEach(b => (b.onclick = () => take(b.dataset.tool)));
  $('#fresh').onclick = clean;

  // —— 底图
  const lay = async file => {
    let i; try { i = await createImageBitmap(file); } catch { say('这张图打不开，换 JPG 或 PNG 试试。', 5); return false; }
    const q = Math.min(1, 4096 / Math.max(i.width, i.height)), c = document.createElement('canvas'); c.width = Math.round(i.width * q); c.height = Math.round(i.height * q); c.getContext('2d').drawImage(i, 0, 0, c.width, c.height); i.close();
    picture = c; const u = 1000 / Math.sqrt(c.width * c.height); paper.size = [c.width * u, c.height * u]; say('在看这张图……', 20); await new Promise(r => setTimeout(r, 40)); seen = Sketch.trace(c); draft(); $('#lay').textContent = '底图'; pop(''); clean(); say(sketch.length ? '出声，线就绕着线描长' : '这张图太平了，找不到轮廓。换一张明暗清楚的试试。', 6); return true; };
  const draft = () => { drawn = Sketch.choose(seen, $('#detail').value / 100, paper.size); sketch = drawn.lines; paper.near = sketch.length ? Sketch.field(sketch, paper.size) : null; };
  $('#detail').value = store.get('detail2', 50); let wait = 0; $('#detail').oninput = () => { store.set('detail2', $('#detail').value); clearTimeout(wait); wait = setTimeout(() => { settle(); draft(); worn(); repaint(); }, 120); };
  slide('#shade', v => { shade = v; if (ready) repaint(); }); slide('#faint', v => { faint = v; if (ready) repaint(); }); slide('#tight', v => (paper.tight = v)); $('#grow').checked = grow = store.get('grow', '1') === '1'; $('#grow').onchange = e => { grow = e.target.checked; store.set('grow', grow ? '1' : '0'); if (!grow) shoots.forEach(q => (q.stop = true)); };
  $('#lay').onclick = () => (picture ? pop('lay') : $('#file').click()); $('#swap').onclick = () => $('#file').click();
  $('#away').onclick = () => { picture = paper.near = null; sketch = []; drawn = seen = null; pop(''); $('#lay').textContent = '放底图'; clean(); };
  $('#file').onchange = e => { if (e.target.files[0]) lay(e.target.files[0]); e.target.value = ''; };
  addEventListener('dragover', e => e.preventDefault()); addEventListener('drop', e => { e.preventDefault(); const f = [...e.dataTransfer.files].find(f => f.type.startsWith('image/')); if (f) lay(f); });

  // —— 存：按原来的线重新画一张大的，不是截屏
  let dl = null; const offer = on => ($('#save').hidden = !on);
  if (window.claude?.use) { offer(false); window.claude.use('downloads').then(d => { if (d) { dl = d; offer(true); } }); }
  const sheet = ({ photo, line, clear }) => { const [w, h] = paper.size, z = Math.min(picture ? Math.max(picture.width, picture.height, 3000) : 4000, 4096) / Math.max(w, h), c = document.createElement('canvas'), g = c.getContext('2d'); c.width = Math.round(w * z); c.height = Math.round(h * z); if (!clear) { g.fillStyle = '#e9e9e9'; g.fillRect(0, 0, c.width, c.height); } const old = [shade, faint]; if (!photo) shade = 0; else shade ||= 0.3; if (!line) faint = 0; else faint ||= 1; print(g, z); all(g, z); sheetOf(g, z, drawn?.up); [shade, faint] = old; return c; };
  const save = async want => {
    settle(); repaint(); say('在画大图……', 20); await new Promise(r => setTimeout(r, 40)); const blob = await new Promise(r => sheet(want).toBlob(r, 'image/png')); if (!blob) return say('没有存下来，再点一次试试。');
    await give(blob, want.clear ? '透明底_' : '', 'png'); };
  const give = async (blob, note, ext) => {
    const d = new Date(), two2 = n => String(n).padStart(2, '0'), filename = `呼吸画笔_${note}${d.getFullYear()}-${two2(d.getMonth() + 1)}-${two2(d.getDate())}_${two2(d.getHours())}${two2(d.getMinutes())}${two2(d.getSeconds())}.${ext}`;
    if (window.parkBridge?.offer(filename, blob)) { say('结果送到下方了'); return; }
    if (dl) { try { await dl.save({ filename, data: blob }); say('存好了'); } catch (e) { e?.code === 'declined' ? hush() : say('没有存下来，再点一次试试。'); } return; }
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = filename; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 60000); say('存到“下载”里了'); };
  $('#film').onclick = async () => { if (filming) return; if (!film.length && !reel) return say('还没有画，没有东西可以存。'); filming = true; $('#film').disabled = true;
    try { await new Promise(r => setTimeout(r, 300)); reel = film.take(reel); const v = await film.make(reel, p => say(`在做视频 ${Math.round(p * 100)}%`, 20)); await give(v.blob, '', v.ext); } catch (e) { console.warn(e); say('视频没有做成，再点一次试试。', 5); }
    filming = false; $('#film').disabled = false; };
  $('#save').onclick = () => { $('#with').hidden = !picture; if ($('#out').hidden) { $('#wphoto').checked = shade > 0; $('#wline').checked = faint > 0; } pop('save'); };
  $('#png').onclick = () => { const want = { photo: !!picture && $('#wphoto').checked, line: $('#wline').checked, clear: $('#clear').checked }; pop(''); save(want); };

  // —— 手和键盘：按住，线往这里聚；空格当作出声
  const spot = e => { const x = (e.clientX - ox) / k, y = (e.clientY - oy) / k; return [clamp(x, 8, paper.size[0] - 8), clamp(y, 8, paper.size[1] - 8)]; };
  const ring = e => { const q = $('#ring'); q.hidden = tool === 'draw' || e.pointerType === 'touch'; q.style.width = q.style.height = 2 * reach * (tool === 'move' ? 1.8 : 1) * k + 'px'; q.style.transform = `translate(calc(${e.clientX}px - 50%),calc(${e.clientY}px - 50%))`; };
  wet.onpointerdown = e => { if (e.button) return; const [x, y] = spot(e); wet.setPointerCapture(e.pointerId); pop(''); $('#intro').hidden = true;
    if (tool !== 'draw') { if (demo) return; edit = { turn: ++turn, was: new Map(), at: [x, y] }; if (tool === 'rub') alter(x, y, x, y); snap(0.05); return; }
    lead = { x, y, down: true, fresh: ![...breaths.values()].some(b => b.on) }; };
  let stir = null; wet.onpointermove = e => { ring(e); if (edit) { stir = spot(e); return; } if (lead?.down) [lead.x, lead.y] = spot(e); };
  const push = dt => { if (!edit || !stir) return; const [x, y] = stir; stir = null; if (alter(x, y, ...edit.at)) snap(dt); edit.at = [x, y]; };
  wet.onpointerup = wet.onpointercancel = () => { if (edit) { push(0.05); if (edit.was.size) edits.push(edit); edit = null; ground(); tell(); } if (lead) { lead.down = false; if (lead.t > 0.3) lead.fresh = false; } }; wet.onpointerleave = () => ($('#ring').hidden = true);
  addEventListener('keydown', e => { if (e.code === 'Space' && !e.target.closest('button,input,select')) { e.preventDefault(); space = true; $('#intro').hidden = true; } }); addEventListener('keyup', e => { if (e.code === 'Space') space = false; }); addEventListener('blur', () => { space = false; if (lead) lead.down = false; });
  let sized = 0; const fit = () => { document.documentElement.style.setProperty('--nav', $('nav').offsetHeight + 'px'); clearTimeout(sized); sized = setTimeout(place, 120); }; addEventListener('resize', fit); new ResizeObserver(fit).observe($('nav'));
  addEventListener('click', e => e.detail && e.target.closest('button,input[type=range],input[type=checkbox]')?.blur()); // 点过按钮以后，空格还是用来出声
  ground(); place(); label(); tell(); ready = true; then = performance.now(); requestAnimationFrame(tick);
  window.parkBridge?.connect(file => file.type.startsWith('audio/') ? listenToFile(file) : lay(file), '#away');
  window.breath = { step, mind, paper, sheet, get lines() { return lines; }, set ready(v) { ready = v; }, set two(v) { two = v; }, get sketch() { return sketch; }, get ear() { return ears[0]; }, fake: f => (ears = [f]) };
})();
