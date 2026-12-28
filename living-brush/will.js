// 性子：看懂画里哪里有东西、哪里是尖端，再决定它自己怎么动。每张画的形状不同，所以变出来的也不同。
const Will = () => {
  const rnd = Math.random, cl = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v), ease = t => t * t * (3 - 2 * t);
  let W = 1, H = 1, parts = [], tips = [], eyes = [], next = 1.5, seed = null, unit = 100, last = '', age = 0, photo = false, edge = [], frame = [0, 0, 1, 1];
  const agents = [], buds = [];
  // 认图：缩小成格子，找浓的地方（可以分裂的一块）和伸出去的尖端
  function look(stage, w, h, box) {
    W = w; H = h; round(stage, box); outline(stage, box); age = 0; next = 9; photo = !!box; const s = 6, gw = Math.ceil(w / s), gh = Math.ceil(h / s), c = document.createElement('canvas'), x = c.getContext('2d', { willReadFrequently: true });
    c.width = gw; c.height = gh; x.imageSmoothingQuality = 'high'; x.drawImage(stage, 0, 0, gw, gh);
    const d = x.getImageData(0, 0, gw, gh).data, I = new Float32Array(gw * gh), sum = new Float32Array((gw + 1) * (gh + 1));
    let x0 = gw, x1 = 0, y0 = gh, y1 = 0;
    // 用局部的明暗差，不用绝对的黑：照片也能找到有东西的地方
    for (let i = 0; i < gw * gh; i++) { const X = i % gw, Y = (i / gw) | 0, L = j => d[j * 4 + 1], a = L(i), b = L(Math.min(gw * gh - 1, i + 1)), e = L(Math.min(gw * gh - 1, i + gw)); I[i] = X < gw - 1 && Y < gh - 1 ? cl((Math.abs(a - b) + Math.abs(a - e)) / 90) : 0; if (I[i] > 0.12) { x0 = Math.min(x0, X); x1 = Math.max(x1, X); y0 = Math.min(y0, Y); y1 = Math.max(y1, Y); } }
    for (let Y = 0; Y < gh; Y++) for (let X = 0, r = 0; X < gw; X++) { r += I[Y * gw + X]; sum[(Y + 1) * (gw + 1) + X + 1] = sum[Y * (gw + 1) + X + 1] + r; }
    const S = (X, Y) => sum[cl(Y, 0, gh) * (gw + 1) + cl(X, 0, gw)], mean = (X, Y, r) => { X |= 0; Y |= 0; r |= 0; return (S(X + r, Y + r) - S(X - r, Y + r) - S(X + r, Y - r) + S(X - r, Y - r)) / (4 * r * r); };
    parts = []; tips = []; if (x1 <= x0) return;
    frame = [x0 * s, y0 * s, x1 * s, y1 * s]; unit = Math.sqrt((x1 - x0) * (y1 - y0)) * s; const R = Math.max(3, unit / s / 11);
    const all = [];
    for (let Y = y0; Y <= y1; Y += 2) for (let X = x0; X <= x1; X += 2) {
      const m = mean(X, Y, R); if (m < 0.04) continue;
      let ox = 0, oy = 0, empty = 0; // 往哪边是空的
      for (let k = 0; k < 12; k++) { const a = k * 0.5236, e = mean(X + Math.cos(a) * R * 2.2, Y + Math.sin(a) * R * 2.2, R); if (e < m * 0.22) { empty++; ox += Math.cos(a); oy += Math.sin(a); } }
      const core = mean(X, Y, Math.max(2, R / 2.4)); all.push({ x: X * s, y: Y * s, m, k: m + core * 0.6, a: Math.atan2(oy, ox), out: Math.hypot(ox, oy) / 4, empty });
    }
    const take = (list, far, n) => { const o = []; for (const p of list) { if (o.length >= n) break; if (o.every(q => Math.hypot(q.x - p.x, q.y - p.y) > far)) o.push(p); } return o; };
    if (box) all.forEach((p, i) => { if (Math.min(p.x - box[0], p.y - box[1], box[2] - p.x, box[3] - p.y) < unit * 0.1) p.k = p.empty = 0; });
    parts = take([...all].filter(p => p.k).sort((a, b) => b.k - a.k), unit * 0.15, 16);
    tips = take(all.filter(p => p.empty >= 6).sort((a, b) => b.empty * b.m ** 0.4 - a.empty * a.m ** 0.4), unit * 0.14, 10);
  }
  // 找圆的东西：眼睛、漩涡、轮子。每个边缘点沿着明暗方向投票，票聚在一起的地方就是圆心
  function round(stage, box) {
    const s = 3, gw = Math.ceil(W / s), gh = Math.ceil(H / s), c = document.createElement('canvas'), x = c.getContext('2d', { willReadFrequently: true });
    c.width = gw; c.height = gh; x.imageSmoothingQuality = 'high'; x.drawImage(stage, 0, 0, gw, gh); const d = x.getImageData(0, 0, gw, gh).data, L = (X, Y) => d[(Y * gw + X) * 4 + 1], found = [];
    for (const R of [5, 7, 10, 14, 19]) {
      const V = new Float32Array(gw * gh), w = Math.max(1, Math.round(R / 5));
      for (let Y = 2; Y < gh - 2; Y++) for (let X = 2; X < gw - 2; X++) { const a = L(X + 1, Y) - L(X - 1, Y), b = L(X, Y + 1) - L(X, Y - 1), m = Math.hypot(a, b); if (m < 26) continue;
        for (const k of [1, -1]) { const U = Math.round(X + (k * a / m) * R), T = Math.round(Y + (k * b / m) * R); if (U > w && T > w && U < gw - w - 1 && T < gh - w - 1) V[T * gw + U] += Math.min(m, 90) / 90; } }
      const e = R * 1.5; for (let Y = R; Y < gh - R; Y++) for (let X = R; X < gw - R; X++) { let v = 0; for (let j = -w; j <= w; j++) for (let i = -w; i <= w; i++) v += V[(Y + j) * gw + X + i]; v /= R; if (v > 1.7) found.push({ x: X * s, y: Y * s, r: R * s, v }); }
    }
    eyes = []; for (const f of found.sort((a, b) => b.v - a.v)) { if (eyes.length >= 7) break; if (box && (f.x < box[0] + f.r * 2 || f.y < box[1] + f.r * 2 || f.x > box[2] - f.r * 2 || f.y > box[3] - f.r * 2)) continue; if (eyes.every(o => Math.hypot(o.x - f.x, o.y - f.y) > (o.r + f.r) * 2.2)) eyes.push({ ...f, f: 0.12 + rnd() * 0.12, o: rnd() * 6.28, R: 1, w: 0 }); }
  }
  // 轮廓：墨聚成的团的边，记下每一点朝外的方向，刺就从这里长
  function outline(stage, box) {
    const s = 3, gw = Math.ceil(W / s), gh = Math.ceil(H / s), c = document.createElement('canvas'), x = c.getContext('2d', { willReadFrequently: true });
    c.width = gw; c.height = gh; x.imageSmoothingQuality = 'high'; x.drawImage(stage, 0, 0, gw, gh); const d = x.getImageData(0, 0, gw, gh).data; let I = new Float32Array(gw * gh), mean = 0, m = 0;
    for (let i = 0; i < gw * gh; i++) { I[i] = 1 - (0.3 * d[i * 4] + 0.59 * d[i * 4 + 1] + 0.11 * d[i * 4 + 2]) / 255; }
    if (box) for (let Y = Math.ceil(box[1] / s); Y < box[3] / s - 1; Y++) for (let X = Math.ceil(box[0] / s); X < box[2] / s - 1; X++) { mean += I[Y * gw + X]; m++; }
    const blur = (a, r) => { for (const [n, len, st, step] of [[gh, gw, gw, 1], [gw, gh, 1, gw]]) { const b = new Float32Array(a.length); for (let j = 0; j < n; j++) { const at = i => a[j * st + Math.min(len - 1, Math.max(0, i)) * step]; let q = 0; for (let i = -r; i <= r; i++) q += at(i); for (let i = 0; i < len; i++) { b[j * st + i * step] = q / (2 * r + 1); q += at(i + r + 1) - at(i - r); } } a = b; } return a; };
    I = blur(blur(I, 2), 2); const T = box ? Math.min(0.8, (mean / m) * 1.12 + 0.06) : 0.2; edge = [];
    for (let Y = 3; Y < gh - 3; Y++) for (let X = 3; X < gw - 3; X++) { const i = Y * gw + X; if (I[i] < T || (I[i - 1] >= T && I[i + 1] >= T && I[i - gw] >= T && I[i + gw] >= T)) continue; if (box && (X * s < box[0] + 12 || Y * s < box[1] + 12 || X * s > box[2] - 12 || Y * s > box[3] - 12)) continue;
      const a = I[i + 2] - I[i - 2], b = I[i + 2 * gw] - I[i - 2 * gw], l = Math.hypot(a, b); if (l < 0.04) continue; const nx = -a / l, ny = -b / l; let free = 0; for (let k = 3; k < 40; k++) { const U = Math.round(X + nx * k), V = Math.round(Y + ny * k); if (U < 0 || V < 0 || U >= gw || V >= gh || I[V * gw + U] > T * 0.8) break; free = k * s; }
      edge.push({ x: X * s, y: Y * s, a: Math.atan2(ny, nx), free, c: [d[i * 4], d[i * 4 + 1], d[i * 4 + 2]] }); }
  }
  const inside = (x, y, m = 30) => x > m && y > m && x < W - m && y < H - m;
  const near = (list, x, y, d) => list.some(o => Math.hypot(o.x - x, o.y - y) < d), any = l => l[(rnd() * l.length) | 0];
  // —— 它自己会做的事：整幅慢慢晃、眼睛来回转（都在 body.js），偶尔分裂，偶尔烂
  const acts = {
    split() { // 一个圆的东西分成两个
      if (buds.length >= 2) return; const p = any(eyes.filter(e => !near(buds, e.x, e.y, unit * 0.22)).slice(0, 5)); if (!p) return;
      const r = Math.max(unit * 0.035, Math.min(unit * 0.1, p.r * 1.35)); bud(p.x, p.y, r, { a: rnd() * 6.28, H: 1.25 + rnd() * 0.3, again: rnd() < 0.5 ? 1 : 0 });
    },
    rot() { const p = any(parts); if (p) seed = [p.x, p.y, 15, 0]; },
  };
  const bud = (x, y, r, o) => { const b = { x, y, r, a: 0, h: 0.001, H: 1.35, t: 0, grow: 9 + rnd() * 3, stay: 14 + rnd() * 12, turn: (rnd() - 0.5) * 0.5, ...o }; b.a0 = b.a; buds.push(b); return b; };
  function tick(dt, quiet) {
    if ((next -= dt) < 0 && !quiet && parts.length) {
      next = 6 + rnd() * 6; last = photo || last === 'split' || rnd() < 0.3 ? 'rot' : 'split'; acts[last]();
    }
    age += dt; for (const e of eyes) { e.R = Math.min(unit * 0.17, e.r * 3); e.w = (photo ? 0.2 : 0.85) * Math.sin(age * e.f + e.o) * Math.min(1, age / 6); }
    for (let i = agents.length - 1; i >= 0; i--) {
      const a = agents[i]; if (a.kind === 'hand') continue; a.t += dt; if (a.t > a.life) { agents.splice(i, 1); continue; }
      const k = Math.sin((a.t / a.life) * Math.PI) ** 2;
      if (a.kind === 'pull') { a.dir += a.bend * dt; if (!inside(a.x, a.y, a.r * 0.4)) a.t = Math.max(a.t, a.life * 0.8); a.vx = Math.cos(a.dir) * a.v * k; a.vy = Math.sin(a.dir) * a.v * k; a.x += a.vx * dt; a.y += a.vy * dt; }
      if (a.kind === 'twist') a.spin = a.w * k;
    }
    for (let i = buds.length - 1; i >= 0; i--) {
      const b = buds[i]; if (b.held) continue; b.t += dt; const after = b.t - b.grow - b.stay;
      // 先憋一会儿，拉长，再一下子分开；最后又合回去
      let e = ease(cl(b.t / b.grow)); if (after > 0) e = 1 - ease(cl(after / 10)); if (after > 10) { buds.splice(i, 1); continue; }
      b.h = Math.max(0.001, (b.from || 0) + (b.H - (b.from || 0)) * e) * (after > 0 && b.from ? 1 - ease(cl(after / 10)) : 1) + 0.03 * Math.sin(b.t * 1.1) * e; b.a = b.a0 + b.turn * e;
      if (b.again && !b.did && b.t > b.grow + 1 && after < -12 && buds.length < 8) { b.did = true; const s = rnd() < 0.5 ? -1 : 1; bud(b.x + Math.cos(b.a) * b.h * b.r * 0.86 * s, b.y + Math.sin(b.a) * b.h * b.r * 0.86 * s, b.r * 0.72, { a: b.a + 1.57 + (rnd() - 0.5) * 0.5, H: 1.2, grow: 8, stay: Math.max(1, -after - 19) }); }
    }
  }
  return { look, tick, agents, buds, bud, acts, get unit() { return unit; }, get parts() { return parts; }, get tips() { return tips; }, get eyes() { return eyes; }, get edge() { return edge; }, get frame() { return frame; }, seed() { const s = seed; seed = null; return s; }, infect(x, y, r) { seed = [x, y, r, 0]; }, calm() { agents.length = buds.length = 0; next = 3; } };
};
