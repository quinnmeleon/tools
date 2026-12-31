(() => {
  const $ = q => document.querySelector(q), { clamp, hill } = Line, R = Math.random, calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
  const base = $('#base'), top = $('#top'), wet = $('#wet'), T = top.getContext('2d'), B = base.getContext('2d'), X = wet.getContext('2d'), mind = Mind(), CELL = 22;
  let W = 0, H = 0, D = 1, k = 1, ox = 0, oy = 0; // 屏幕像素密度；纸放大多少、放在哪
  const store = { get: (n, v) => { try { return localStorage.getItem('breath-brush-' + n) ?? v; } catch { return v; } }, set: (n, v) => { try { localStorage.setItem('breath-brush-' + n, v); } catch {} } };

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
    W = innerWidth; H = innerHeight; const foot = $('nav').offsetHeight, high = $('header').offsetTop + $('header').offsetHeight; if (picture) { k = Math.min((W - 24) / paper.size[0], (H - foot - high - 6) / paper.size[1]); ox = (W - paper.size[0] * k) / 2; oy = high + (H - foot - high - 6 - paper.size[1] * k) / 2; }
    else { if (!lines.length) { paper.size = [W, H - foot - high]; ground(); } k = Math.min(W / paper.size[0], (H - foot - high) / paper.size[1]); ox = (W - paper.size[0] * k) / 2; oy = high + (H - foot - high - paper.size[1] * k) / 2; }
    const D1 = Math.min(devicePixelRatio || 1, 2, Math.sqrt(3.6e6 / (W * H))), w = Math.round(W * D1), h = Math.round(H * D1); let old = null;
    if (heavy() && base.width === w && base.height === h && spot0 === [ox, oy, k, D1].join()) return; // 什么都没变，不用重画
    if (heavy() && spot0) { old = document.createElement('canvas'); old.width = base.width; old.height = base.height; old.getContext('2d').drawImage(base, 0, 0); old.was = spot0.split(',').map(Number); }
    D = D1; spot0 = [ox, oy, k, D].join(); for (const c of [base, top, wet]) { c.width = w; c.height = h; } if (old) { stick(old, old.was, old.width, old.height); old.width = 0; } repaint(true);
  };
  const at = g => g.setTransform(1, 0, 0, 1, Math.round(ox * D), Math.round(oy * D));
  const print = (g, z) => { if (!picture || !shade) return; g.imageSmoothingQuality = 'high'; g.globalAlpha = shade; g.drawImage(picture, 0, 0, paper.size[0] * z, paper.size[1] * z); g.globalAlpha = 1; };
  const sheetOf = (g, z, c) => { if (drawn && faint) { g.imageSmoothingQuality = 'high'; g.globalAlpha = faint; g.drawImage(c, 0, 0, paper.size[0] * z, paper.size[1] * z); g.globalAlpha = 1; } };
  const all = (g, z) => { sheetOf(g, z, drawn?.pic); lines.forEach(l => Line.draw(g, z, l, 0, l.fixed ? Infinity : l.dry || 0)); };
  // 线不多就一口气重画。很多时分成小段慢慢重画：旧画面先留着，画好了再换上去，网页不会卡死
  const heavy = () => lines.reduce((s, l) => s + l.x.length, 0) > 30000; let job = 0, slow = false, bare = false;
  const ends = () => lines.map(l => [l, l.fixed ? l.x.length - 1 : l.dry || 0]);
  const busy = () => !filming && !document.hidden && (breaths.size || shoots.length || lead?.down); // 正在画的时候，后台重画要让路
  const still1 = async me => { while (busy() && me === job) await new Promise(r => setTimeout(r, 400)); return me === job; };
  const slowly = async (g, z, list, go, tell) => { let t = performance.now(), n = 0; const all = list.reduce((s, [, b, a = 0]) => s + b - a, 0) || 1; for (const [l, b, a0 = 0] of list) for (let a = a0, m; a < b; a += m) { m = busy() ? 48 : 240; Line.draw(g, z, l, a, Math.min(b, a + m)); n += m; if (performance.now() - t > (busy() ? 5 : 14)) { tell?.(Math.min(1, n / all)); await new Promise(r => (busy() ? requestAnimationFrame(() => setTimeout(r)) : setTimeout(r))); if (!(await go())) return false; t = performance.now(); } } return go(); };
  const wipe = (g, c) => { g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, c.width, c.height); at(g); };
  let rev = 0, look = null; // rev：改过旧线几次。look：上回存下的整张图，重新打开时先贴上它
  const repaint = still => { const me = ++job; if (!still) rev++; wetNow = true; wipe(T, top); sheetOf(T, k * D, drawn?.up); slow = heavy(); if (slow) return look ? paste(me) : anew(me, still && !bare); bare = false; look = null; wipe(B, base); print(B, k * D); all(B, k * D); };
  const stick = (img, [x, y, q, d], w, h) => { const r = (k * D) / (q * d); B.setTransform(1, 0, 0, 1, 0, 0); B.imageSmoothingQuality = 'high'; B.drawImage(img, Math.round(ox * D) - Math.round(x * d) * r, Math.round(oy * D) - Math.round(y * d) * r, w * r, h * r); at(B); }; // 把别的窗口大小时画的整张图，对准贴上
  const paste = async me => { // 贴上存下的整张图，只补画它以后的线。窗口大小变了，再在后台慢慢重画一遍
    const { img, spot, w, h, map } = look, [, , q, d] = spot, r = (k * D) / (q * d); look = null; bare = false; stick(img, spot, w, h); img.close?.();
    if (!(await slowly(B, k * D, ends().map(([l, b]) => [l, b, map.get(l.id) ?? 0]).filter(([, b, a]) => b > a), () => me === job))) return; slow = false; if (Math.abs(r - 1) > 0.001) { slow = true; anew(me, true); } };
  let shot = null, still0 = 0; // 安静下来的时候，给很长的画存一张整图
  const snap = async () => { if (!keep.on || demo || slow || filming || picture || wetNow || busy() || !heavy()) return void (still0 = 0); if (++still0 < 2) return; const pts = lines.reduce((s, l) => s + l.x.length, 0); if (shot && shot[0] === keep.sid && shot[1] === rev && Math.abs(shot[2] - pts) < 6000) return; if (lines.some(l => !l.fixed || !l.id)) return;
    shot = [keep.sid, rev, pts]; const n = keep.sid, m = { rev, spot: [ox, oy, k, D], w: base.width, h: base.height, map: new Map(lines.map(l => [l.id, l.x.length - 1])) }, blob = await new Promise(r => base.toBlob(r, 'image/png')); if (blob) keep.look(n, { ...m, blob }).catch(() => {}); };
  const anew = async (me, calm1) => { // calm1：眼前已经有一张能看的，等没人出声了再慢慢重画
    const show = bare; let seenAt = performance.now(); 
    const c = document.createElement('canvas'), g = c.getContext('2d'), z = k * D, list = ends(), was = new Map(list); c.width = base.width; c.height = base.height; at(g); print(g, z); sheetOf(g, z, drawn?.pic);
    if (!(await slowly(g, z, list, () => me === job && (!calm1 || still1(me)), p => { if (!show || performance.now() - seenAt < 300) return; seenAt = performance.now(); B.setTransform(1, 0, 0, 1, 0, 0); B.drawImage(c, 0, 0); at(B); say(Lang.say('上次的画还在，正在一笔一笔画回来 {}%', Math.floor(p * 100)), 3); }))) { c.width = 0; return; } for (const [l, b] of ends()) { const a = was.get(l) ?? 0; if (b > a) Line.draw(g, z, l, a, b); } // 重画的时候又长出来的
    wipe(B, base); B.setTransform(1, 0, 0, 1, 0, 0); B.drawImage(c, 0, 0); at(B); c.width = 0; slow = bare = false; if (show) say('画回来了，接着画就行。不要了就点“新的一张”', 8); };
  const patch = (x0, y0, x1, y1) => { // 只重画改动的那一小块
    const z = k * D, a = Math.floor(x0 * z) - 1, b = Math.floor(y0 * z) - 1, w = Math.ceil((x1 - x0) * z) + 3, h = Math.ceil((y1 - y0) * z) + 3, M = 46, inside = (l, i) => l.x[i] > x0 - M && l.x[i] < x1 + M && l.y[i] > y0 - M && l.y[i] < y1 + M;
    const some = (l, a, b) => { for (let i = a; i <= b; i += 4) if (inside(l, i)) return true; return inside(l, b); };
    for (const g of [B, T]) { at(g); g.save(); g.beginPath(); g.rect(a, b, w, h); g.clip(); g.clearRect(a, b, w, h); }
    print(B, z); sheetOf(B, z, drawn?.pic); for (const l of lines) { const n = l.x.length - 1; let on = -1; for (let i = 0; i <= n; i += 12) { const yes = some(l, i, Math.min(n, i + 12)); if (yes && on < 0) on = i; if (!yes && on >= 0) { Line.draw(B, z, l, on, i); on = -1; } } if (on >= 0) Line.draw(B, z, l, on, n); }
    sheetOf(T, z, drawn?.up); B.restore(); T.restore(); if (slow) repaint(); };
  let wetNow = false, spot0 = '';

  // —— 正在画的线：新的一段还湿着，跟着气晃；离线头远了、停久了，就干在纸上
  const TAIL = 640; let clock = 0;
  const sway = l => { const n = l.x.length - 1, all = l.s[n], q = l.air || 0; return i => { const back = all - l.s[i], fall = clamp(1 - back / TAIL) * clamp((l.s[i] - (l.dry ? l.s[l.dry] : 0)) / 60 + (l.dry ? 0 : 1)); return q * fall * fall * clamp(back / 40) * 15 * (hill(l.s[i] / 85 - clock * 1.5, l.seed + 7) - 0.5); }; };
  let wet0 = 0, from0 = null; const paint = () => {
    X.setTransform(1, 0, 0, 1, 0, 0); X.clearRect(0, 0, wet.width, wet.height); at(X); let any = false;
    if (from0 !== lines) { from0 = lines; wet0 = 0; } while (lines[wet0]?.fixed) wet0++;
    for (let q = wet0; q < lines.length; q++) { const l = lines[q];
      if (l.fixed) continue; if (l.done) l.air *= 0.955; const n = l.x.length - 1; if (n < 1) { if (l.done) l.fixed = true; continue; } const s = l.s[n];
      if (l.done && l.air < 0.02) { Line.draw(B, D * k, l, l.dry || 0, n); l.fixed = true; Line.seal(l); continue; }
      let i = l.dry || 0; while (i < n - 3 && s - l.s[i] > TAIL) i++; if (i > (l.dry || 0) + 10) { Line.draw(B, D * k, l, l.dry || 0, i); l.dry = i; } any = true;
      Line.draw(X, D * k, l, l.dry || 0, n, calm ? null : sway(l));
    }
    wetNow = any;
  };

  let age = 0, filming = false; // age：这张画一共画了多少秒，只算真有线在长的时候

  // —— 谁在呼吸：a、b 是两个人，ghost 是它自己，shoot 是憋气时乱长的
  let ink = store.get('ink', 'ink'), thick = 1, two = false, ears = [], next = 'a', demo = true, spent = 0, lead = null, handAir = 0, space = false;
  const hand = Hand(paper), breaths = new Map(), last = { a: null, b: null }, echo = []; let shoots = [], ghost = null, silence = 0, panic = 0, fainted = true, reply = null, since = 0;
  let single = null; const tip = () => { const l = single && lines.findLast(l => l.turn > single.turn && l.x.length > 3); if (!l) return null; const n = l.x.length - 1; return [l.x[n], l.y[n], Math.atan2(l.y[n] - l.y[n - 3], l.x[n] - l.x[n - 3])]; }; // 一笔画完：从头到尾就这一条线，停了等着，再出声从原地接着走
  const inkOf = who => (who === 'b' ? (ink.startsWith('skin') ? 'ink' : 'skin:cold') : ink);
  const free = () => { let best = null; if (sketch.length && R() < 0.35 + paper.tight) { for (let i = 0; i < 40; i++) { const l = sketch[Math.floor(R() ** 1.4 * sketch.length)], j = 3 + Math.floor(R() * (l.x.length - 7)), c = l.cov[j] + 0.4 * (l.cov[Math.max(0, j - 14)] + l.cov[Math.min(l.x.length - 1, j + 14)]); if (!best || c < best[0]) best = [c, [l.x[j], l.y[j], Math.atan2(l.y[j + 3] - l.y[j - 3], l.x[j + 3] - l.x[j - 3])]]; } return best[1]; } for (let i = 0; i < 14; i++) { const p = [paper.size[0] * (0.12 + 0.76 * R()), paper.size[1] * (0.14 + 0.72 * R())], c = paper.weight(p[0], p[1], 1) + paper.weight(p[0] + 50, p[1], 1) + paper.weight(p[0], p[1] + 50, 1); if (!best || c < best[0] - 0.02) best = [c, p]; } return best[1]; };
  const begin = (who, group, from, extra = {}) => {
    const l = Line.make(inkOf(who), extra.pale ?? 1); l.turn = group; l.air = 0; lines.push(l); let [x, y, a = R() * 6.28] = from ?? free();
    return hand.make(x, y, a, l, extra);
  };
  const rouse = () => { if (demo) { demo = false; ghost = null; lines = []; age = 0; ground(); repaint(); mind.fresh(); paper.mood = mind.mood; $('#intro').hidden = true; } };
  const slim = () => { if (!sketch.length) return 1; let c = 0, n = 0; for (const l of sketch) for (let i = 5; i < l.cov.length; i += 15) { c += Math.min(4, l.cov[i]); n++; } return Math.max(0.36, 1 / (1 + 0.8 * (c / n))); }; // 底图画过的遍数越多，后来的线越细，免得糊成一团
  const start = (who, lvl) => {
    rouse();
    if (ghost) ghost.stop = true; shoots.forEach(s => (s.stop = true)); reply = null;
    const old = last[who], crowd = old && paper.weight(old.x + Math.cos(old.a) * 90, old.y + Math.sin(old.a) * 90, 1) > 2.6; let from = null;
    if (sketch.length && paper.tight > 0.3) from = free(); else if (old && !crowd) from = [old.x + Math.cos(old.a) * 7, old.y + Math.sin(old.a) * 7, old.a]; // 接着上一口往下走
    else if (!old && two) from = who === 'a' ? [paper.size[0] * 0.14, paper.size[1] * (0.3 + 0.4 * R()), 0] : [paper.size[0] * 0.86, paper.size[1] * (0.3 + 0.4 * R()), Math.PI];
    const on1 = tip(); if (on1) from = on1; const thin = slim(); if (lead && lead.fresh) { from = [lead.x, lead.y, R() * 6.28]; lead.fresh = false; }
    const h = begin(who, ++turn, from, { thin, whole: !!single }); if (on1) { h.e = 1.4; Line.add(h.l, h.x, h.y, 1.4, 1); } breaths.set(who, { who, h, t: 0, curve: [], rough: 0, was: lvl, low: 0, gap: silence, on: true }); silence = 0; panic = 0; fainted = false; hush();
  };
  const finish = b => { b.on = false; const peak = Math.max(0, ...b.curve.map(c => c[0])); if (b.t < 0.18) return; mind.remember(b.curve, b.gap); spent++; tell(); if (two && ears.length < 2) next = b.who === 'a' ? 'b' : 'a'; if (R() < 0.1 + 0.3 * mind.temper && peak > 0.1) reply = 1 + R() * 1.6; };
  const other = who => { const o = breaths.get(who === 'a' ? 'b' : 'a')?.h || last[who === 'a' ? 'b' : 'a']; return two && o ? o : null; };

  const live = (who, ear, dt) => { // 一个人的气
    let lvl = ear.level, b = breaths.get(who);
    if (!b?.on) { if (lvl > 0.07 && (!b || b.h.e < 0.4)) { if (b) { last[who] = b.h; b.h.l.done = true; } start(who, lvl); b = breaths.get(who); } else if (!b) return; }
    if (b.on) {
      b.t += dt; b.low = lvl < 0.035 ? b.low + dt : 0; if (single) { if (b.low > 0.26) { b.rest = true; b.h.l.air *= 1 - Math.min(1, dt * 2); return; } if (b.rest || b.h.l.ink !== inkOf(who) || b.h.l.x.length > 6000) onward(b, who); } else if (b.low > 0.26) finish(b);
      b.rough += (Math.min(1, Math.abs(lvl - b.was) / Math.max(0.05, lvl) / Math.max(dt, 0.008) / 9) - b.rough) * Math.min(1, dt * 7); b.was = lvl; if (b.t * 10 > b.curve.length) b.curve.push([lvl, ear.bright]);
      if (!b.said && b.t > 0.2) { b.said = b.t; const c = b.curve; b.h.g = mind.answer([Math.max(...c.map(q => q[0])), ear.bright, clamp(b.rough), clamp(b.gap / 6)]); paper.mood = mind.mood; b.g0 = b.h.g.g; }
      else if (b.said && b.t - b.said > 1.7 + hill(b.t / 3, turn) * 2.2) { b.said = b.t; if (Math.abs(b.mark - lvl) > 0.16 || R() < 0.35 + 0.4 * mind.temper) b.h.g = mind.turn(b.h.g.g); } if (b.said === b.t) b.mark = lvl;
    }
    b.h.tone = b.on ? ear.pitch || 0 : 0; if (ear.hit && b.on) { if (paper.near) b.h.burst = 16 * ear.hit; else b.h.kick = (R() < 0.5 ? -1 : 1) * (0.5 + 1.1 * ear.hit * R()); } // 鼓点、拍手：线猛地一拐，有底图时猛地一甩
    let l = single ? Math.max(0.08, lvl) : lvl; if (paper.mood === 'contrary' && b.on) l = lvl < 0.035 ? 0 : 0.12 + 0.75 * (1 - lvl) ** 1.6; // 越用力它越细
    b.late = (b.late || []); b.late.push([b.t2 = (b.t2 || 0) + dt, l]); let gone = !b.on;
    if (!single && (paper.mood === 'late' || b.slow)) { b.slow = true; while (b.late.length > 1 && b.late[1][0] < b.t2 - 0.9) b.late.shift(); l = b.t2 < 0.9 ? 0.02 : b.late[0][1]; gone = !b.on && l < 0.02; } else b.late.length = 0; // 慢一拍：你停了它还在走
    if (single && b.h.hop) { b.h.hop = false; b.h.on = null; b.h.roam = b.h.s + 160; }
    b.jam = !single && paper.weight(b.h.x, b.h.y, 1) > 3 && !paper.near ? (b.jam || 0) + dt : 0; if ((b.jam > 0.4 || b.h.hop) && !gone) { const q = b.h, [x, y, a = R() * 6.28] = free(); q.hop = true; shoots.push({ h: q, t: 0, change: 99, long: 0, stop: true }); b.h = begin(who, q.l.turn, [x, y, a], { thin: q.thin }); b.h.v = q.v; b.h.g = paper.near ? q.g : mind.turn(q.g.g); b.jam = 0; } // 挤住了，就抬笔去空的地方接着长
    const o = other(who), to = lead?.down ? (Math.hypot(lead.x - b.h.x, lead.y - b.h.y) > 70 ? [lead.x, lead.y, 0.05] : null) : o && Math.hypot(o.x - b.h.x, o.y - b.h.y) > 36 ? [o.x, o.y, 0.008] : null;
    const alive = hand.run(b.h, dt, l, b.rough, thick, to, gone); b.h.l.air += (Math.min(1, l * 1.3) - b.h.l.air) * Math.min(1, dt * (l > b.h.l.air ? 5 : 1.7));
    if (!alive) { b.h.l.done = true; last[who] = b.h; breaths.delete(who); }
  };

  // 一笔画：换个颜色、歇了一下、画得很长，就在原地接一段，看上去还是一条线，撤的时候只撤最后一段
  const onward = (b, who) => { b.rest = false; const h = b.h, l = Line.make(inkOf(who), 1); l.turn = ++turn; l.air = h.l.air; l.seed = h.l.seed; l.many = h.l.many; const p = h.l, n = p.x.length - 1; p.done = true; if (n >= 0) Line.add(l, p.x[n], p.y[n], p.e[n], p.o[n]); h.l = l; lines.push(l); };
  const self = dt => { // 它自己喘一口以前的气
    if (!ghost) return; const g = ghost; g.t += dt; const i = g.t * 10, c = g.c, j = Math.floor(i), gone = g.stop || j >= c.length - 1, l = gone ? 0 : c[j][0] + (c[j + 1][0] - c[j][0]) * (i - j);
    if (g.h.hop) g.stop = true; const alive = hand.run(g.h, dt, l * 0.85, 0.15, thick, null, gone); g.h.l.air += ((gone ? 0 : 0.5) - g.h.l.air) * Math.min(1, dt * 2); if (!alive) { g.h.l.done = true; ghost = null; }
  };
  const sigh = (c, from) => { if (!c) return; ghost = { t: 0, c, h: begin('a', ++turn, from, { pale: 0.5 }) }; ghost.h.g = mind.turn('skip'); };

  const spots = []; const hold = dt => { // 憋气：从画过的线上往外乱长，越憋越急，最后晕过去
    if (grow && !single && !fainted && !breaths.size && spent && tool === 'draw' && !lead?.down) { silence += dt; const over = silence - mind.patience;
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
  const gather = dt => { if (single || !lead?.down || tool !== 'draw') return; lead.t = (lead.t ?? 0) + dt; if (lead.t < 0.14) return; if (!lead.turn) { rouse(); if (ghost) ghost.stop = true; lead.turn = ++turn; lead.n = 0; lead.wait = 0; fainted = true; reply = null; tell(); }
    if ((lead.wait -= dt) > 0 || shoots.filter(s => s.pull && !s.stop).length > 11) return; lead.wait = 0.09 + 0.004 * lead.n; const n = lead.n++, a = n * 2.4 + R() * 0.5, far = 130 + 300 * R(), pool = [...sketch, ...lines.filter(l => l.fixed && l.turn !== lead.turn)]; let from = null, best = 0.5;
    for (let i = 0; i < 40 && pool.length; i++) { const l = pool[Math.floor(R() * pool.length)], j = Math.floor(R() * l.x.length), dx = l.x[j] - lead.x, dy = l.y[j] - lead.y, d = Math.hypot(dx, dy); if (d < 80 || d > 460 || l.e[j] < 0.4) continue; const off = Math.abs(Math.atan2(Math.sin(Math.atan2(dy, dx) - a), Math.cos(Math.atan2(dy, dx) - a))); if (off < best) { best = off; from = [l.x[j], l.y[j]]; } }
    from ??= [clamp(lead.x + Math.cos(a) * far, 10, paper.size[0] - 10), clamp(lead.y + Math.sin(a) * far, 10, paper.size[1] - 10)]; const side = R() < 0.5 ? -1 : 1, h = begin('a', lead.turn, [...from, Math.atan2(lead.y - from[1], lead.x - from[0]) + side * (0.7 + 0.7 * R())], { thin: 0.35 + 0.5 * R(), loose: true, fast: 1.2 }); h.g = { ...mind.turn('coil'), g: R() < 0.7 ? 'sweep' : 'meander' };
    shoots.push({ h, t: 0, pull: true, side, near: 12 + 50 * R(), long: 1500 }); };
  const drawIn = (s, dt) => { const h = s.h; if (!lead?.down) s.stop = true; const dx = lead.x - h.x, dy = lead.y - h.y, d = Math.hypot(dx, dy), a = Math.atan2(dy, dx) + s.side * 0.75 * clamp(d / 260), gone = s.stop || d < s.near || h.s > s.long; if (gone) { s.stop = true; h.hop = true; }
    const alive = hand.run(h, dt, clamp(0.3 + 0.35 * hill(s.t * 1.3, h.seed) + 0.4 * (ears[0]?.level || 0)), 0.12, thick, [h.x + Math.cos(a) * 99, h.y + Math.sin(a) * 99, 0.09], gone); h.l.air += ((gone ? 0 : 0.7) - h.l.air) * Math.min(1, dt * 3); if (!alive) h.l.done = true; return alive; };

  // —— 改：擦掉、挪动。只动长出来的线，底图的线描不动
  let tool = 'draw', reach = 34, grow = true, edits = [], edit = null; const kept = l => { l.touched = true; if (!edit.was.has(l)) edit.was.set(l, [l.x.slice(), l.y.slice(), l.e.slice()]); };
  const alter = (x, y, px, py) => { let box = null; const wide = reach * (tool === 'rub' ? 1 : 1.8), r2 = wide * wide, way = Math.hypot(x - px, y - py), steps = Math.max(1, Math.ceil(way / (reach * 0.4)));
    for (const l of lines) for (let q = 1; q <= (tool === 'rub' ? steps : 1); q++) { const cx = tool === 'rub' ? px + ((x - px) * q) / steps : px, cy = tool === 'rub' ? py + ((y - py) * q) / steps : py;
      for (let i = 0; i < l.x.length; i++) { const dx = l.x[i] - cx, dy = l.y[i] - cy, d = dx * dx + dy * dy; if (d > r2 || (tool === 'rub' && !l.e[i])) continue; kept(l); const f = (1 - d / r2) ** (tool === 'rub' ? 0.8 : 2); box ??= [1e9, 1e9, -1e9, -1e9]; const grab = () => { box[0] = Math.min(box[0], l.x[i]); box[1] = Math.min(box[1], l.y[i]); box[2] = Math.max(box[2], l.x[i]); box[3] = Math.max(box[3], l.y[i]); }; grab(); if (tool === 'rub') { l.e[i] *= 1 - f; if (l.e[i] < 0.12) l.e[i] = 0; } else { l.x[i] = clamp(l.x[i] + (x - px) * f, 4, paper.size[0] - 4); l.y[i] = clamp(l.y[i] + (y - py) * f, 4, paper.size[1] - 4); grab(); } } }
    if (box) patch(box[0] - 46, box[1] - 46, box[2] + 46, box[3] + 46); return !!box; };

  // —— 时间
  const fake = { level: 0, bright: 0.4 }; let then = 0, ready = false;
  const tick = now => {
    requestAnimationFrame(tick); const dt = Math.min(0.05, (now - then) / 1000); then = now; if (!ready || filming || document.hidden || dt <= 0) return; step(dt);
  };
  // 窗口被挡住、切到别的标签页时，浏览器不再刷新画面。只要还在听，就换一个后台的钟接着画
  try { const w = new Worker(URL.createObjectURL(new Blob(['setInterval(()=>postMessage(0),33)'], { type: 'text/javascript' }))); w.onmessage = () => { if (!document.hidden || !ears.length || !ready || filming) return; const now = performance.now(), dt = Math.min(0.05, (now - then) / 1000); then = now; if (dt > 0) step(dt); }; } catch {}
  const step = dt => {
    push(); clock += dt; if (!demo && (wetNow || breaths.size || ghost || shoots.length)) age += dt; Line.now = age; const press = space && tool === 'draw'; handAir += ((press ? 0.42 + 0.5 * (hill(clock * 0.9, 3) - 0.35) : 0) - handAir) * Math.min(1, dt * (press ? 4 : 9)); fake.level = handAir < 0.02 ? 0 : clamp(handAir); fake.bright = 0.2 + 0.6 * hill(clock * 0.3, 4);
    ears.forEach(e => e.hear(dt)); if (ears.some(e => e.lost)) { const { song, inside } = ears[0]; shut(); say(song ? '歌放完了' : inside ? '不再听电脑的声音了' : '麦克风断开了，再点一次打开。', 6); }
    const mix = () => ({ level: Math.max(ears[0]?.level || 0, fake.level), bright: fake.level > (ears[0]?.level || 0) ? fake.bright : ears[0]?.bright ?? 0.5, pitch: ears[0]?.pitch || 0, hit: ears[0]?.hit || 0 });
    const near = who => { if (tool !== 'draw') return { level: 0, bright: 0.5 }; if (ears.length === 2) { const e = ears[who === 'a' ? 0 : 1], o = ears[who === 'a' ? 1 : 0]; return e.level > o.level * 0.55 ? e : { level: 0, bright: 0.5 }; } const on = [...breaths.values()].find(b => b.on); return (two ? (on ? on.who === who : next === who) : who === 'a') ? mix() : { level: 0, bright: 0.5 }; };
    live('a', near('a'), dt); if (two) live('b', near('b'), dt);
    self(dt); gather(dt); hold(dt); if (demo) wake(dt);
    if (reply !== null && tool === 'draw' && !breaths.size && !ghost && (reply -= dt) < 0) { reply = null; const p = [...lines].reverse().find(l => l.x.length > 30); sigh(mind.recall(), p && !paper.near && R() < 0.5 ? [p.x.at(-1), p.y.at(-1), R() * 6.28] : null); }
    if (wetNow || breaths.size || ghost || shoots.length) paint(); meter();
  };
  // 没人的时候，它自己先浅浅地喘几口
  let naps = 0, nap = 0.5; const wake = dt => { if (ghost || naps > 2 || (nap -= dt) > 0) return; naps++; nap = 0.9; const n = 26 + Math.floor(R() * 16), c = Array.from({ length: n }, (_, i) => [0.6 * Math.max(0, Math.sin((Math.PI * i) / (n - 1))) ** 0.7 * (0.75 + 0.5 * hill(i / 7, naps + 40)), 0.4]), W0 = paper.size[0], H0 = paper.size[1]; sigh(c, [[W0 * 0.16, H0 * 0.42, 0.1], [W0 * 0.8, H0 * 0.3, 2.4], [W0 * 0.45, H0 * 0.82, -0.6]][naps - 1]); ghost.h.g = { ...mind.turn('sweep'), g: ['meander', 'lens', 'coil'][naps - 1] }; };

  // —— 字和按钮
  let quiet = 0; const say = (t, s = 3) => { const p = $('#say'); p.textContent = Lang.say(t); p.classList.add('on'); $('#intro').classList.add('off'); clearTimeout(quiet); quiet = setTimeout(hush, s * 1000); }, hush = () => { $('#say').classList.remove('on'); $('#intro').classList.remove('off'); };
  const tell = () => { $('#know').textContent = mind.count ? Lang.say('它记得 {} 阵风', mind.count) : Lang.say('它什么都还不记得'); $('#undo').disabled = demo || !lines.length; $('#savev').disabled = $('#save').disabled = demo || !(lines.length || breaths.size); $('#forget').hidden = !mind.count; };
  const wave = $('#wave path'), trail = Array(16).fill(0); let beat = 0; const meter = () => { if (++beat % 3) return; if (!demo && breaths.size && $('#save').disabled) tell(); trail.push(Math.max(fake.level, ...ears.map(e => e.level))); trail.shift(); wave.setAttribute('d', 'M' + trail.map((v, i) => `${2 + i * 2.8} ${(11 - (i % 2 ? 1 : -1) * v * 9).toFixed(1)}`).join('L')); };
  const label = () => { awake(); const e = ears[0], on = (q, v) => document.querySelectorAll(q).forEach(b => b.setAttribute('aria-pressed', !!v)); on('#mic', e && !e.song && !e.inside); on('.song', e?.song); on('.inside', e?.inside); $('#wave').toggleAttribute('hidden', !e); $('#intro').hidden = !!e || !demo; };
  const shut = () => { ears.forEach(e => e.close()); ears = []; $('#second').hidden = true; label(); };
  const open = async () => {
    $('#mic').disabled = true; if (ears.length) shut();
    try { if (!navigator.mediaDevices?.getUserMedia) throw Error('none'); ears = [await Ear()]; ears[0].sense = +$('#sense').value / 100; label(); say('先安静一秒，然后哼一声、说话、放首歌，或者轻轻吹', 7); if (two) await pair(); }
    catch (e) { ears = []; label(); say(e?.name === 'NotFoundError' ? '没有找到麦克风。按住画面，或者按住空格，也能画。' : '这里打不开麦克风。按住画面，或者按住空格，也能画。', 8); }
    $('#mic').disabled = false; };
  const pair = async (id = '') => { // 两个人：一个麦克风就轮流呼，有两个麦克风可以同时呼
    const list = await Ear.list().catch(() => []), box = $('#second'), sel = $('#other'); box.hidden = !two || !ears.length || list.length < 2; if (box.hidden) return;
    sel.replaceChildren(new Option(Lang.say('共用一个，轮流吹'), ''), ...list.map(d => new Option(d.label || Lang.say('另一个麦克风'), d.deviceId))); sel.value = id; };
  $('#other').onchange = async e => { if (ears[1]) ears.pop().close(); const id = e.target.value; if (id) try { const x = await Ear(id); x.sense = ears[0].sense; ears[1] = x; } catch { e.target.value = ''; say('这个麦克风打不开。'); } };
  $('#mic').onclick = () => (ears[0] && !ears[0].song && !ears[0].inside ? shut() : open()); $('.song').onclick = () => (ears[0]?.song ? shut() : $('#tune-file').click());
  const inside = async () => { try { const x = await Ear.inside(); if (ears.length) shut(); x.sense = +$('#sense').value / 100; ears = [x]; label(); say('在听电脑的声音。放电影吧，它会跟着画', 7); } catch (e) { console.warn(e); say(e?.name === 'Silent' ? '没有听到声音：再点一次，记得把“同时分享音频”打开' : '没有分享成。再点一次“听电脑”，选放电影的标签页或整个屏幕', 10); } };
  document.querySelectorAll('.inside').forEach(b => { b.hidden = !navigator.mediaDevices?.getDisplayMedia || matchMedia('(pointer:coarse) and (hover:none)').matches; b.onclick = () => (ears[0]?.inside ? shut() : inside()); });
  $('#tune-file').onchange = async e => { const f = e.target.files[0]; e.target.value = ''; if (!f) return; if (ears.length) shut(); say('在听这首歌……', 20); try { const x = await Ear(f); if (ears.length) shut(); x.sense = +$('#sense').value / 100; ears = [x]; label(); say(f.type.startsWith('video/') ? '只用影片的声音在画，画面不会出现' : '歌在画，你也可以按住画面', 6); } catch { say('这首歌打不开，换 MP3 或 WAV 试试。', 6); } };
  const alone = on => { if (!on === !single) return; settle(); if (on && two) pairs(false); single = on ? { turn } : null; last.a = null; ways(); };
  const ways = () => { const q = (id, v) => $(id).setAttribute('aria-pressed', v), d = tool === 'draw'; q('[data-tool=draw]', d && !single && !two); q('#stroke', d && !!single); q('#two', d && two); q('[data-tool=rub]', tool === 'rub'); q('[data-tool=move]', tool === 'move'); };
  $('#stroke').onclick = async () => { if (single) { if (tool !== 'draw') return take('draw'); alone(false); tell(); return say('这一笔画完了', 4); } take('draw'); alone(true); $('#intro').hidden = true; if (!ears.length) await open(); if (ears.length) say('一笔画完：出声它就走，停了它在原地等你。再点一次收笔', 8); };
  const pairs = async on => { if (on === two) return; if (on) alone(false); two = on; ways(); breaths.forEach(b => { b.on = false; if (b.who === 'b') { b.h.l.done = true; breaths.delete('b'); } }); last.b = null; next = 'a'; if (ears[1]) ears.pop().close(); await pair(); if (two) say('一阵从左边来，一阵从右边来，两头往一处长', 5); }; $('#two').onclick = () => { take('draw'); pairs(true); };
  const dye = v => { ink = v; store.set('ink', v); document.querySelectorAll('[data-ink]').forEach(q => q.setAttribute('aria-pressed', q.dataset.ink === v)); $('#dye').setAttribute('aria-pressed', v[0] === '#'); if (v[0] === '#') { $('#colour').value = v; store.set('colour', v); } };
  document.querySelectorAll('[data-ink]').forEach(b => (b.onclick = () => dye(b.dataset.ink)));
  $('#colour').value = store.get('colour', '#7a1f3d'); $('#colour').oninput = $('#colour').onclick = e => { dye(e.target.value); }; if (!/^(ink|white|skin:(cold|warm|rainbow|random)|#[0-9a-f]{6})$/i.test(ink)) ink = 'ink'; dye(ink);
  const slide = (id, go) => { const e = $(id); e.value = store.get(id.slice(1), e.value); const f = () => { go(e.value / 100); store.set(id.slice(1), e.value); }; e.oninput = f; f(); };
  slide('#size', v => (reach = 10 + 110 * v ** 1.4)); slide('#sense', v => ears.forEach(e => (e.sense = v))); slide('#thick', v => (thick = 0.45 + v * 1.7 * v + v * 0.25)); slide('#temper', v => (mind.temper = v));
  const POPS = { tune: 'panel', lay: 'ground', save: 'out', savev: 'outv' }, pop = name => { for (const [b, p] of Object.entries(POPS)) { const on = b === name && $('#' + p).hidden; $('#' + p).hidden = !on; $('#' + b).setAttribute('aria-expanded', on); } }; $('#tune').onclick = () => pop('tune');
  const book = on => { $('#how').hidden = !on; $('#ask').setAttribute('aria-expanded', on); }; $('#ask').onclick = () => book($('#how').hidden); $('#close').onclick = () => { book(false); $('#ask').focus(); }; addEventListener('keydown', e => e.key === 'Escape' && book(false));
  $('#forget').onclick = () => { mind.forget(); tell(); say('它全忘了'); };
  const settle = () => { lines.forEach(l => { if (!l.fixed && l.x.length > 1) { at(B); Line.draw(B, k * D, l, l.dry || 0, l.x.length - 1); } l.done = l.fixed = true; Line.seal(l); }); breaths.clear(); shoots = []; ghost = null; reply = null; fainted = true; silence = 0; panic = 0; if (lead) lead.turn = 0; hush(); };
  const clean = () => { settle(); if (lines.length && !demo) { store0(); keep.fresh(); keep.prune()?.then(past); say('上一张还留着，在“调一调”里能找回', 5); } edits = []; made(null); lines = []; age = 0; last.a = last.b = null; demo = false; spent = 0; mind.fresh(); paper.mood = mind.mood; ground(); place(); tell(); $('#intro').hidden = true; };
  $('#undo').onclick = () => { settle(); const t = Math.max(0, ...lines.map(l => l.turn)), e = edits.at(-1); if (e && e.turn > t) { edits.pop(); e.was.forEach(([x, y, w], l) => { l.x = x; l.y = y; l.e = w; l.touched = true; }); } else lines = lines.filter(l => l.turn !== t); last.a = last.b = null; ground(); repaint(); tell(); };
  const take = name => { tool = name; ways(); $('#reach').hidden = name === 'draw'; $('#ring').hidden = true; if (name !== 'draw') { settle(); if (!heavy()) repaint(); say(name === 'rub' ? '擦掉长出来的线，底图不会被擦' : '按住拖，把线推到别处', 4); } };
  document.querySelectorAll('[data-tool]').forEach(b => (b.onclick = () => { const t = b.dataset.tool; take(t); if (t === 'draw') { alone(false); pairs(false); } })); ways();
  $('#fresh').onclick = clean;

  // —— 底图
  const open1 = async file => { let i; try { i = await createImageBitmap(file); } catch { return null; }
    const q = Math.min(1, 4096 / Math.max(i.width, i.height)), c = document.createElement('canvas'); c.width = Math.round(i.width * q); c.height = Math.round(i.height * q); c.getContext('2d').drawImage(i, 0, 0, c.width, c.height); i.close(); return c; };
  const lay = async file => { const c = await open1(file); if (!c) return say('这张图打不开，换 JPG 或 PNG 试试。', 5);
    await base0(c, () => clean()); if (picture !== c) return; keep.file(file).catch(() => {}); say(sketch.length ? '出声，线就绕着线描长' : '这张图太平了，找不到轮廓。换一张明暗清楚的试试。', 6); };
  const base0 = async (c, then) => { picture = c; const u = 1000 / Math.sqrt(c.width * c.height); paper.size = [c.width * u, c.height * u]; say('在看这张图……', 20); await new Promise(r => setTimeout(r, 40)); const it = await Sketch.trace(c); if (picture !== c) return; seen = it; draft(); where(); pop(''); then(); };
  const draft = () => { drawn = Sketch.choose(seen, $('#detail').value / 100, paper.size); sketch = drawn.lines; paper.near = sketch.length ? Sketch.field(sketch, paper.size) : null; };
  $('#detail').value = store.get('detail2', 50); let wait = 0; $('#detail').oninput = () => { store.set('detail2', $('#detail').value); clearTimeout(wait); wait = setTimeout(() => { settle(); draft(); worn(); repaint(); }, 120); };
  slide('#shade', v => { shade = v; if (ready) repaint(); }); slide('#faint', v => { faint = v; if (ready) repaint(); }); slide('#tight', v => (paper.tight = v)); $('#grow').checked = grow = store.get('grow', '1') === '1'; $('#grow').onchange = e => { grow = e.target.checked; store.set('grow', grow ? '1' : '0'); if (!grow) shoots.forEach(q => (q.stop = true)); };
  $('#lay').onclick = () => (picture ? pop('lay') : $('#file').click()); $('#swap').onclick = () => $('#file').click();
  const where = () => { $('#paper').setAttribute('aria-pressed', !picture); $('#lay').setAttribute('aria-pressed', !!picture); }; where();
  $('#paper').onclick = () => { if (!picture) return; picture = paper.near = null; sketch = []; drawn = seen = null; pop(''); where(); clean(); };
  $('#file').onchange = e => { if (e.target.files[0]) lay(e.target.files[0]); e.target.value = ''; };
  addEventListener('dragover', e => e.preventDefault()); addEventListener('drop', e => { e.preventDefault(); const f = [...e.dataTransfer.files].find(f => f.type.startsWith('image/')); if (f) lay(f); });

  // —— 存：按原来的线重新画一张大的，不是截屏
  let dl = null; const offer = on => ($('#save').hidden = !on);
  if (window.claude?.use) { offer(false); window.claude.use('downloads').then(d => { if (d) { dl = d; offer(true); } }); }
  const area = spill => (spill ? Line.reach(lines, paper.size) : [0, 0, ...paper.size]), spills = () => !$('#over').hidden && $('#spill').checked; // 线画出页面的部分，要不要一起存
  const sheet = async ({ photo, line, clear, spill }, tell) => { const [x0, y0, w, h] = area(spill), z = Math.min(picture ? Math.max(picture.width, picture.height, 3000) : 4000, 4096) / Math.max(w, h), c = document.createElement('canvas'), g = c.getContext('2d'); c.width = Math.round(w * z); c.height = Math.round(h * z); if (!clear) { g.fillStyle = '#e9e9e9'; g.fillRect(0, 0, c.width, c.height); } g.translate(-x0 * z, -y0 * z); const as = f => { const old = [shade, faint]; if (!photo) shade = 0; else shade ||= 0.3; if (!line) faint = 0; else faint ||= 1; f(); [shade, faint] = old; }; as(() => { print(g, z); sheetOf(g, z, drawn?.pic); }); await slowly(g, z, ends(), () => true, tell); as(() => sheetOf(g, z, drawn?.up)); return c; };
  const save = async want => {
    settle(); store0(); say('在画大图……', 20); await new Promise(r => setTimeout(r, 40)); let blob = null; try { const c = await sheet(want, p => say(Lang.say('在画大图 {}%', Math.round(p * 100)), 20)); blob = await new Promise(r => c.toBlob(r, 'image/png')); c.width = 0; } catch (e) { console.warn(e); } if (!blob) return say('没有存下来，再点一次试试。');
    await give(blob, want.clear ? Lang.say('透明底_') : '', 'png'); };
  const naming = (note, ext) => { const d = new Date(), two2 = n => String(n).padStart(2, '0'); return `${Lang.say('呼吸画笔_')}${note}${d.getFullYear()}-${two2(d.getMonth() + 1)}-${two2(d.getDate())}_${two2(d.getHours())}${two2(d.getMinutes())}${two2(d.getSeconds())}.${ext}`; };
  const give = async (blob, note, ext) => {
    const filename = naming(note, ext);
    if (dl) { try { await dl.save({ filename, data: blob }); say('存好了'); } catch (e) { e?.code === 'declined' ? hush() : say('没有存下来，再点一次试试。'); } return; }
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = filename; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 60000); say('存到“下载”里了'); };
  // 视频。做之前先把画存好；做的时候先停笔，把内存都让给它。做好了留着，点“拿走视频”随时拿
  let clip = null, halt = false; const touch = matchMedia('(pointer:coarse)').matches, mmss = n => `${Math.floor(n / 60)}:${String(Math.round(n % 60)).padStart(2, '0')}`;
  const made = v => { clip = v; $('#take').hidden = !v; if (v) $('#take').textContent = Lang.say('拿走视频 {}', `${mmss(v.secs)}，${Math.max(1, Math.round(v.blob.size / 1e6))} MB`.replace('，', Lang.say('，'))); };
  const hand0 = async () => { const { blob, ext } = clip, f = new File([blob], naming('', ext), { type: blob.type }); if (touch && !dl && navigator.canShare?.({ files: [f] })) { try { return await navigator.share({ files: [f] }); } catch (e) { if (e?.name === 'AbortError') return; } } await give(blob, '', ext); }; // 手机上走分享，能直接存进相册
  $('#take').onclick = hand0; $('#len').value = store.get('len', '60'); if (!$('#len').value) $('#len').value = '60'; $('#len').onchange = e => store.set('len', e.target.value);
  $('#film').onclick = async () => {
    if (filming) { halt = true; return; } if (demo || !lines.length) return say('还没有画，没有东西可以存。'); settle(); filming = true; halt = false; made(null); const b = $('#film'), all = [...document.querySelectorAll('nav button,header button,#png,#swap')].filter(q => !q.disabled); b.textContent = Lang.say('停下'); all.forEach(q => (q.disabled = true)); wet.style.pointerEvents = 'none'; awake();
    let v = null, bad = false; try { await store0(true); } catch {} const rough = store.get('making', '') === '1'; store.set('making', '1'); // 上回做到一半网页没了，这回做小一点
    const cap = +$('#len').value, go = side => Film.make({ lines, area: area(spills()), cap, side, under: (g, z) => { print(g, z); sheetOf(g, z, drawn?.pic); }, over: (g, z) => sheetOf(g, z, drawn?.up), tell: p => say(Lang.say('在做视频 {}%，先别关网页', Math.floor(p * 100)), 60), gone: () => halt });
    try { v = await go(rough ? 960 : cap > 200 ? 1280 : 1440); } catch (e) { console.warn(e); try { v = await go(720); } catch (e) { console.warn(e); bad = true; } }
    store.set('making', ''); filming = false; b.textContent = Lang.say('做视频'); all.forEach(q => (q.disabled = false)); wet.style.pointerEvents = ''; tell(); awake(); if (!heavy()) repaint();
    if (bad) return say('视频没有做成，画还好好的。选短一点再试。', 8); if (!v) return say('停下了，画还在。'); made(v); keep.made({ ...v }).catch(() => {}); if ($('#outv').hidden) pop('savev'); if (touch) say('视频做好了，点“拿走视频”', 20); else hand0(); };
  $('#save').onclick = () => { $('#with').hidden = !picture; if ($('#out').hidden) { far(); $('#wphoto').checked = shade > 0; $('#wline').checked = faint > 0; } pop('save'); };
  const far = () => { $('#over').hidden = $('#overv').hidden = !lines.length || area(true)[2] === paper.size[0]; $('#spill').checked = $('#spillv').checked = store.get('spill', picture ? '0' : '1') === '1'; }; $('#savev').onclick = () => { if ($('#outv').hidden) far(); pop('savev'); };
  $('#spill').onchange = $('#spillv').onchange = e => { store.set('spill', e.target.checked ? '1' : '0'); $('#spill').checked = $('#spillv').checked = e.target.checked; };
  $('#png').onclick = () => { const want = { photo: !!picture && $('#wphoto').checked, line: $('#wline').checked, clear: $('#clear').checked, spill: spills() }; pop(''); save(want); };

  // —— 手和键盘：按住，线往这里聚；空格当作出声
  const spot = e => { const x = (e.clientX - ox) / k, y = (e.clientY - oy) / k; return [clamp(x, 8, paper.size[0] - 8), clamp(y, 8, paper.size[1] - 8)]; };
  const ring = e => { const q = $('#ring'); q.hidden = tool === 'draw' || e.pointerType === 'touch'; q.style.width = q.style.height = 2 * reach * (tool === 'move' ? 1.8 : 1) * k + 'px'; q.style.transform = `translate(calc(${e.clientX}px - 50%),calc(${e.clientY}px - 50%))`; };
  wet.onpointerdown = e => { if (e.button) return; const [x, y] = spot(e); wet.setPointerCapture(e.pointerId); pop(''); $('#intro').hidden = true;
    if (tool !== 'draw') { if (demo) return; edit = { turn: ++turn, was: new Map(), at: [x, y] }; if (tool === 'rub') alter(x, y, x, y); return; }
    lead = { x, y, down: true, fresh: ![...breaths.values()].some(b => b.on) }; };
  let stir = null; wet.onpointermove = e => { ring(e); if (edit) { stir = spot(e); return; } if (lead?.down) [lead.x, lead.y] = spot(e); };
  const push = () => { if (!edit || !stir) return; const [x, y] = stir; stir = null; alter(x, y, ...edit.at); edit.at = [x, y]; };
  wet.onpointerup = wet.onpointercancel = () => { if (edit) { push(); if (edit.was.size) { edits.push(edit); edits = edits.slice(-20); } edit = null; ground(); tell(); } if (lead) { lead.down = false; if (lead.t > 0.3) lead.fresh = false; } }; wet.onpointerleave = () => ($('#ring').hidden = true);
  addEventListener('keydown', e => { if (e.code === 'Space' && !e.target.closest('button,input,select')) { e.preventDefault(); space = true; $('#intro').hidden = true; } }); addEventListener('keyup', e => { if (e.code === 'Space') space = false; }); addEventListener('blur', () => { space = false; if (lead) lead.down = false; });
  let sized = 0; const fit = () => { document.documentElement.style.setProperty('--top', $('header').offsetTop + $('header').offsetHeight + 'px'); document.documentElement.style.setProperty('--nav', $('nav').offsetHeight + 'px'); clearTimeout(sized); sized = setTimeout(place, 120); }; addEventListener('resize', fit); new ResizeObserver(fit).observe($('nav')); fit();
  addEventListener('click', e => e.detail && e.target.closest('button,input[type=range],input[type=checkbox]')?.blur()); // 点过按钮以后，空格还是用来出声
  // —— 自动存。闪退、刷新以后，上次的画自己回来
  const keep = Keep(); let full = false; const now0 = () => ({ lines, size: paper.size, age, turn, rev, shade, faint, detail: +$('#detail').value, pic: !!picture });
  const store0 = strict => { if (demo || !lines.length) return Promise.resolve(); return keep.save(now0()).catch(async e => { console.warn(e); if (!full && e?.name === 'QuotaExceededError') { full = true; await keep.room(); past(); return store0(strict); } if (strict) throw e; }); };
  setInterval(() => { if (!filming) store0().then(snap); }, 2000); addEventListener('pagehide', () => store0()); document.addEventListener('visibilitychange', () => { if (document.hidden) store0(); else awake(); });
  let wake0 = null; const awake = async () => { const want = !document.hidden && (filming || ears.length); try { if (want && !wake0) { wake0 = await navigator.wakeLock?.request('screen'); wake0?.addEventListener('release', () => (wake0 = null)); } else if (!want && wake0) { const w = wake0; wake0 = null; await w.release(); } } catch { wake0 = null; } }; // 听着的时候、做视频的时候，屏幕别自己黑掉
  const past = async () => { const l = await keep.others(); $('#before').hidden = !l.length; return l; };
  const revive = async (n, still = () => true, wait = 0) => { let s; try { s = await keep.load(n, wait); } catch (e) { console.warn(e); } if (!s) return false; if (!still()) { keep.fresh(); return false; }
    settle(); breaths.clear(); demo = false; edits = []; made(null); lines = s.lines; age = s.age || 0; turn = Math.max(turn, s.turn || 0); spent = lines.length; last.a = last.b = null; picture = paper.near = null; sketch = []; drawn = seen = null; paper.size = s.size; mind.fresh(); paper.mood = mind.mood; $('#intro').hidden = true; where();
    const c = s.pic && s.file ? await open1(s.file) : null; if (c) await base0(c, () => {}); if (sketch.length) paper.near = Sketch.field(sketch, paper.size); ground(); rev = s.rev || 0; look = null; shot = null; if (!picture && s.look && s.look.rev === rev) try { look = { ...s.look, img: await createImageBitmap(s.look.blob) }; } catch {} bare = true; spot0 = ''; place(); rev = s.rev || 0; label(); tell(); past(); keep.made().then(v => v?.blob && made(v)).catch(() => {}); return true; };
  $('#before').onclick = async () => { const l = await past(); if (!l.length) return; pop(''); settle(); await store0(); if (await revive(l[0].sid)) say('找回来了。原来那张也还留着', 5); else say('没有找回来，可能在另一个网页里开着。', 5); };
  (async () => { await keep.start(); if (!keep.on) return; const l = await past(), idle = () => demo && !picture; if (!l.length || !idle()) return; const broke = store.get('making', '') === '1';
    for (const s of l) if (await revive(s.sid, idle, s === l[0] ? 4000 : 0)) { say(broke ? '上次做视频时网页断了，画还在。再存会做得小一点，更稳' : '上次的画还在，接着画就行。不要了就点“新的一张”', 8); break; } })();
  Lang.start(() => { label(); tell(); made(clip); if (filming) $('#film').textContent = Lang.say('停下'); hush(); });
  ground(); place(); label(); tell(); ready = true; then = performance.now(); requestAnimationFrame(tick);
  window.breath = { step, mute: () => ears.length && shut(), keep, get age() { return age; }, mind, paper, sheet, get lines() { return lines; }, set ready(v) { ready = v; }, set two(v) { two = v; }, get sketch() { return sketch; }, get ear() { return ears[0]; }, fake: f => (ears = [f]) };
})();
