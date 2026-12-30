// 把一段动作压成石头。take = {w,h,n,m:每层动的地方(0-255),c:每层的颜色,v:每层动得多快}
// 改脾气看 LAWS；改厚薄、塌、碎看 press 里的 thick / sag / crumble。
const Noise = (() => {
  const R = new Float32Array(4096); let s = 9; for (let i = 0; i < 4096; i++) { s = (s * 1103515245 + 12345) & 0x7fffffff; R[i] = (s >> 8 & 0xffff) / 65535; }
  const at = (x, y, z) => R[(x * 73 + y * 179 + z * 283) & 4095], q = t => t * t * (3 - 2 * t);
  return (x, y, z) => { const a = Math.floor(x), b = Math.floor(y), c = Math.floor(z), u = q(x - a), v = q(y - b), w = q(z - c);
    const f = k => { const p = at(a, b, k), r = at(a, b + 1, k), e = p + (at(a + 1, b, k) - p) * u; return e + (r + (at(a + 1, b + 1, k) - r) * u - e) * v; };
    const o = f(c); return o + (f(c + 1) - o) * w; };
})();
const dice = seed => { let s = seed >>> 0 || 1; return () => { s = (s + 0x6d2b79f5) >>> 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };

const blur = (F, w, h, r, t = new Float32Array(F.length)) => { // 方框模糊一遍
  const d = 1 / (2 * r + 1);
  for (let y = 0; y < h; y++) { let s = 0, o = y * w; for (let x = -r; x <= r; x++) s += F[o + Math.min(w - 1, Math.max(0, x))]; for (let x = 0; x < w; x++) { t[o + x] = s * d; s += F[o + Math.min(w - 1, x + r + 1)] - F[o + Math.max(0, x - r)]; } }
  for (let x = 0; x < w; x++) { let s = 0; for (let y = -r; y <= r; y++) s += t[x + w * Math.min(h - 1, Math.max(0, y))]; for (let y = 0; y < h; y++) { F[y * w + x] = s * d; s += t[x + w * Math.min(h - 1, y + r + 1)] - t[x + w * Math.max(0, y - r)]; } }
  return F;
};

// 沿着 T 这条高度描一圈，返回一串串点（格子坐标），里面永远在左手边
const SEG = [[], [3, 0], [0, 1], [3, 1], [1, 2], [3, 0, 1, 2], [0, 2], [3, 2], [2, 3], [2, 0], [0, 1, 2, 3], [2, 1], [1, 3], [1, 0], [0, 3], []];
let NEXT = new Int32Array(0);
const contour = (F, w, h, T, least = 9) => {
  if (NEXT.length < 2 * w * (h + 1) + 2) NEXT = new Int32Array(2 * w * (h + 1) + 2); const next = NEXT.fill(-1), from = [], out = [], e = [0, 0, 0, 0];
  for (let j = 0; j < h - 1; j++) for (let i = 0, p = j * w; i < w - 1; i++, p++) {
    const c = (F[p] > T) | ((F[p + 1] > T) << 1) | ((F[p + w + 1] > T) << 2) | ((F[p + w] > T) << 3); if (!c || c === 15) continue;
    e[0] = 2 * p; e[1] = 2 * p + 3; e[2] = 2 * (p + w); e[3] = 2 * p + 1; const s = SEG[c]; for (let q = 0; q < s.length; q += 2) { next[e[s[q]]] = e[s[q + 1]]; from.push(e[s[q]]); }
  }
  for (const a of from) { if (next[a] < 0) continue; let k = a, lx = -9, ly = -9; const r = [];
    while (next[k] >= 0) { const p = k >> 1, x = p % w, y = (p / w) | 0, g = F[p], o = k & 1 ? F[p + w] : F[p + 1], t = Math.min(1, Math.max(0, (T - g) / (o - g || 1))), X = k & 1 ? x : x + t, Y = k & 1 ? y + t : y;
      if ((X - lx) ** 2 + (Y - ly) ** 2 > 1.5) { r.push(X, Y); lx = X; ly = Y; } const nx = next[k]; next[k] = -1; k = nx; }
    if (r.length >= least * 2) { const n = r.length, s = new Float32Array(n); for (let i = 0; i < n; i += 2) for (let d = 0; d < 2; d++) s[i + d] = (r[(i + d - 2 + n) % n] + 2 * r[i + d] + r[(i + d + 2) % n]) / 4; out.push(s); }
  }
  return out;
};

// 把自己画的一小段线，沿着一圈边一遍遍盖过去
const stamp = (c, line, k) => { const n = c.length / 2, len = [0]; for (let i = 0; i < n; i++) { const j = (i + 1) % n; len.push(len[i] + Math.hypot(c[j * 2] - c[i * 2], c[j * 2 + 1] - c[i * 2 + 1])); }
  let first = 0; for (let i = 1; i < n; i++) if (c[i * 2] + c[i * 2 + 1] > c[first * 2] + c[first * 2 + 1]) first = i; const all = len[n], many = Math.round(all / (line.size * k)); if (many < 2) return c; const unit = all / many, P = line.p, out = new Float32Array(many * P.length); let o = 0, i = first;
  const spot = d => { d = (d + len[first]) % all; if (d < len[i]) i = 0; while (len[i + 1] < d) i++; const j = (i + 1) % n, t = (d - len[i]) / (len[i + 1] - len[i] || 1); return [c[i * 2] + (c[j * 2] - c[i * 2]) * t, c[i * 2 + 1] + (c[j * 2 + 1] - c[i * 2 + 1]) * t]; };
  for (let q = 0; q < many; q++) { const [ax, ay] = spot((q * unit) % all), [bx, by] = spot(((q + 1) * unit) % all), dx = bx - ax, dy = by - ay; for (let j = 0; j < P.length; j += 2) { out[o++] = ax + dx * P[j] - dy * P[j + 1]; out[o++] = ay + dy * P[j] + dx * P[j + 1]; } } return out; };

// 会动的东西占的地方，用来把每段动作放到同样大小
const frameOf = t => { if (t.box) return t.box; const { w, h, n, m } = t; let a = w, b = h, c = 0, d = 0; for (let k = 0; k < n; k++) for (let y = 0, p = k * w * h; y < h; y++) for (let x = 0; x < w; x++, p++) if (m[p] > 128) { if (x < a) a = x; if (x > c) c = x; if (y < b) b = y; if (y > d) d = y; }
  if (c <= a) { a = 0; b = 0; c = w; d = h; } return (t.box = { x: (a + c) / 2, y: (b + d) / 2, s: 2 / Math.max(c - a, d - b, 8) }); };
const HEAT = 32, heatOf = t => { const H = new Float32Array(HEAT * HEAT), b = frameOf(t); let top = 0; // 哪些地方动过最多
  for (let j = 0; j < HEAT; j++) for (let i = 0; i < HEAT; i++) { const x = Math.round((((i + 0.5) / HEAT) * 2 - 1) / b.s + b.x), y = Math.round((((j + 0.5) / HEAT) * 2 - 1) / b.s + b.y); if (x < 0 || y < 0 || x >= t.w || y >= t.h) continue; let s = 0; for (let k = 0; k < t.n; k++) s += t.m[k * t.w * t.h + y * t.w + x]; H[j * HEAT + i] = s; if (s > top) top = s; }
  if (top) for (let i = 0; i < H.length; i++) H[i] /= top; return H; };

// 影像：把那一刻的真画面，按形状剪下来
const Sprite = (l, q, w, h, box) => { const t = l.src, P = t.pics, g = P.w / t.w, F = q.F; let a = w, b = h, c = -1, d = -1; for (let y = 0, p = 0; y < h; y++) for (let x = 0; x < w; x++, p++) if (F[p] > 90) { if (x < a) a = x; if (x > c) c = x; if (y < b) b = y; if (y > d) d = y; } if (c < 0) return null; a = Math.max(0, a - 1); b = Math.max(0, b - 1); c = Math.min(w - 1, c + 1); d = Math.min(h - 1, d + 1);
  const e = P.w / w, W = Math.max(1, Math.round((c - a) * e)), H = Math.max(1, Math.round((d - b) * e)), cv = document.createElement('canvas'); cv.width = W; cv.height = H; const x = cv.getContext('2d'), I = x.createImageData(W, H), O = I.data, D = P.list[l.at], bx = l.src === undefined ? box : frameOf(t), Z = P.bg, near = t.whole ? 0 : P.T, plain = !l.flip && !l.turn && !l.grow; let far = 0;
  for (let j = 0, o = 0; j < H; j++) { const Y = b + (j + 0.5) / e, y0 = Math.min(h - 2, Y | 0), v = Y - y0; for (let i = 0; i < W; i++, o += 4) { const X = a + (i + 0.5) / e, x0 = Math.min(w - 2, X | 0), u = X - x0, p = y0 * w + x0, m = (F[p] * (1 - u) + F[p + 1] * u) * (1 - v) + (F[p + w] * (1 - u) + F[p + w + 1] * u) * v; if (m < 108) continue;
      let sx = X * e, sy = Y * e; if (!plain) { let r = ((X - box.x) * box.s) / (l.grow || 1), s = ((Y - box.y) * box.s) / (l.grow || 1); if (l.flip) r = -r; if (l.turn) { const z = r; r = -s; s = z; } sx = (r / bx.s + bx.x) * g; sy = (s / bx.s + bx.y) * g; } sx = sx < 0 ? 0 : sx >= P.w ? P.w - 1 : sx | 0; sy = sy < 0 ? 0 : sy >= P.h ? P.h - 1 : sy | 0; const k = (sy * P.w + sx) * 3; let al = m > 148 ? 255 : (m - 108) * 6.4; if (near && m < 246) { const d = Math.max(Math.abs(D[k] - Z[k]), Math.abs(D[k + 1] - Z[k + 1]), Math.abs(D[k + 2] - Z[k + 2])); al = Math.min(al, Math.max(0, (d - near * 0.55) / (near * 0.45)) * 255); } O[o] = D[k]; O[o + 1] = D[k + 1]; O[o + 2] = D[k + 2]; O[o + 3] = al; } }
  x.putImageData(I, 0, 0); for (const [X, Y] of [[a, b], [c, b], [a, d], [c, d]]) far = Math.max(far, Math.hypot((X - box.x) * box.s + q.ox, (Y - box.y) * box.s + q.oy)); return { cv, F, x: (a - box.x) * box.s + q.ox, y: (b - box.y) * box.s + q.oy, s: box.s / e, dz: q.dz, ox: q.ox, oy: q.oy, far }; };

const LAWS = ['gap', 'over', 'stranger', 'shelf', 'slide'];

// ground = {heat, old:[take]}：地里记着的东西
const Stone = (take, opt, ground = {}) => {
  const { w, h } = take, A = w * h, rnd = dice(opt.seed), n = take.n, box = frameOf(take), old = (ground.old || []).slice(0, 3), B = 0, N = n, crumble = opt.crumble, film = opt.film, heat = ground.heat;
  const warm = (x, y) => { if (!heat) return 0; const i = Math.floor((x + 1) * HEAT / 2), j = Math.floor((y + 1) * HEAT / 2); return i < 0 || j < 0 || i >= HEAT || j >= HEAT ? 0 : heat[j * HEAT + i]; };
  // 从任何一段动作里取一层，放到现在这块的大小
  const sheet = (t, k, flip, turn, grow = 1) => { const o = new Uint8Array(A), b = frameOf(t), q = k * t.w * t.h; for (let j = 0, p = 0; j < h; j++) for (let i = 0; i < w; i++, p++) { let x = ((i - box.x) * box.s) / grow, y = ((j - box.y) * box.s) / grow; if (flip) x = -x; if (turn) { const c = x; x = -y; y = c; } const X = Math.round(x / b.s + b.x), Y = Math.round(y / b.s + b.y); if (X >= 0 && Y >= 0 && X < t.w && Y < t.h) o[p] = t.m[q + Y * t.w + X]; } return o; };
  const L = [];
  for (let k = 0; k < n; k++) L.push({ m: take.m.subarray(k * A, k * A + A), v: take.v[k], th: film ? 1 : 0.3 + take.v[k] ** 0.7, still: !film && take.v[k] < 0.1, src: take, at: k, col: [take.c[k * 3], take.c[k * 3 + 1], take.c[k * 3 + 2]], dx: 0, dy: 0 });

  // 这块地今天的脾气，两样
  const laws = opt.laws || (crumble < 0.04 ? [] : 0) || (() => { const a = Math.floor(rnd() * 5), b = (a + 1 + Math.floor(rnd() * 4)) % 5; return [LAWS[a], LAWS[b]]; })(), span = f => { const l = Math.round(n * f), a = B + Math.round(n * 0.12 + rnd() * (n * 0.72 - l)); return [a, a + l]; };
  if (laws.includes('over')) { const [a, b] = span(0.16 + rnd() * 0.14), cut = L.slice(a, b).reverse(); cut.forEach((l, i) => { const m = new Uint8Array(A); for (let j = 0; j < h; j++) for (let x = 0; x < w; x++) { const X = Math.round(2 * box.x - x); if (X >= 0 && X < w) m[j * w + x] = l.m[j * w + X]; } L[a + i] = { ...l, m, odd: 1, flip: 1 }; }); }
  if (laws.includes('stranger')) { const [a, b] = span(0.08 + rnd() * 0.1), t = old[Math.floor(rnd() * old.length)] || take, at = rnd() * 0.5, f = rnd() < 0.5; for (let k = a; k < b; k++) { const q = Math.floor(t.n * (at + (0.5 * (k - a)) / (b - a))); L[k] = { ...L[k], m: sheet(t, q, f, t === take, 0.9), odd: 1, src: t, at: q, flip: f, turn: t === take, grow: 0.9 }; } }
  if (laws.includes('shelf')) { let k = B + 6; while (k < N - 3) { const F = Float32Array.from(L[k].m); blur(F, w, h, Math.round(w * 0.022) + 1); const lip = 1.6 + rnd() * 2.2, g = rnd() * 99; for (let j = 0, p = 0; j < h; j++) for (let i = 0; i < w; i++, p++) F[p] = Math.min(255, F[p] * (0.7 + lip * Noise(i * 0.09, j * 0.09, g))); L[k] = { ...L[k], m: F, lip: 1 }; k += 4 + Math.floor(rnd() * 15); } }
  if (laws.includes('slide')) { const a = B + Math.round(n * (0.2 + rnd() * 0.5)), q = rnd() * 6.3, d = 0.18 + rnd() * 0.3; for (let k = a; k < N; k++) { const t = 1 - Math.exp(-(k - a) / (n * 0.07)); L[k].dx += Math.cos(q) * d * t; L[k].dy += Math.sin(q) * d * t; } }
  let gap = null; if (laws.includes('gap')) { const [a, b] = span(0.1 + rnd() * 0.08), both = []; for (let p = 0; p < A; p++) if (L[a - 1].m[p] > 150 && L[b].m[p] > 150) both.push(p); if (both.length > 30) { gap = { a, b, pins: [] }; for (let i = 0; i < 5; i++) { const p = both[Math.floor(rnd() * both.length)]; gap.pins.push([p % w, (p / w) | 0, (0.035 + rnd() * 0.05) / box.s]); } for (let k = a; k < b; k++) { L[k].th = 0.8; L[k].still = 0; } } }

  let sum = 0; for (const l of L) if (!l.base) sum += l.th; let z = 0; for (const l of L) { if (!l.base) l.th *= (1.45 * opt.high) / sum; z += l.th; l.z = z; } const low = B ? L[B - 1].z : 0; for (const l of L) l.z -= low;

  // 往下塌：下面空着的地方，上面的层会垂下去
  { const H = new Float32Array(A), S = new Float32Array(A), t = new Float32Array(A), r = Math.max(2, Math.round(w * 0.035)); let last = L[0].z;
    L.forEach((l, k) => { for (let p = 0; p < A; p++) H[p] += (l.th * l.m[p]) / 255; if (k % 2 && !l.base) { l.H = L[k - 1].H; return; } S.set(H); blur(S, w, h, r, t); l.H = S.slice(); }); }
  const lift = (l, x, y) => { x = Math.max(0, Math.min(w - 1.01, x)); y = Math.max(0, Math.min(h - 1.01, y)); const i = x | 0, j = y | 0, u = x - i, v = y - j, p = j * w + i, H = l.H; const s = (H[p] * (1 - u) + H[p + 1] * u) * (1 - v) + (H[p + w] * (1 - u) + H[p + w + 1] * u) * v; return l.base ? l.z : l.z + (Math.min(s, l.z) - l.z) * opt.sag; };

  // 猛的一下 → 断层
  const faults = [], crack = (k, x, y, q, drop, slip) => faults.push({ k, x, y, c: Math.cos(q), s: Math.sin(q), drop, slip });
  { const by = L.map((l, k) => [l.v, k]).filter(([, k]) => k > B + n * 0.15 && k < N - n * 0.08).sort((a, b) => b[0] - a[0]), took = []; for (const [, k] of by) { if (took.length >= Math.round(crumble * 3)) break; if (took.some(t => Math.abs(t - k) < n * 0.16)) continue; took.push(k); let X = 0, Y = 0, s = 1e-6; const m = L[k].m; for (let p = 0; p < A; p += 3) if (m[p] > 128) { X += p % w; Y += (p / w) | 0; s++; } crack(k, (X / s - box.x) * box.s + (rnd() - 0.5) * 0.5, (Y / s - box.y) * box.s + (rnd() - 0.5) * 0.5, rnd() * 6.3, 0.05 + rnd() * 0.16, 0.015 + rnd() * 0.05); } }
  const hold = (f, k) => (k <= f.k ? 1 : Math.exp(-(k - f.k) / (n * 0.09)));

  const chips = [], off = opt.seed % 97;
  const chipAt = (c, x, y, z) => Math.hypot(x - c.x, y - c.y, (z - c.z) * 1.15) - c.r * (opt.film ? 0.9 + 0.2 * Noise(x * 3 + c.n, y * 3, z * 3) : 0.72 + 0.56 * Noise(x * 5 + c.n, y * 5, z * 5));
  const opal = (x, y, z) => Math.max(0, Math.min(1, (Noise(x * 2.1 + off, y * 2.1, z * 2.6) - 0.52 + warm(x, y) * 0.24) * 5)); // 做过很多次的地方，里面变成欧泊

  const F = new Float32Array(A), G = new Float32Array(A);
  // 手挖的沟：每个点最高还剩到哪（0 到 1）。q = {x,y,z:沟底,r,s:1}
  const left = new Float32Array(A).fill(9), bowl = (q, d) => q.z + (1.03 - q.z) * d ** 3; let dug = false;
  const etch = q => { dug = true; const R = q.r / box.s, X = q.x / box.s + box.x, Y = q.y / box.s + box.y, a = Math.max(0, Math.floor(X - R)), b = Math.min(w - 1, Math.ceil(X + R)), c = Math.max(0, Math.floor(Y - R)), d = Math.min(h - 1, Math.ceil(Y + R)); for (let j = c; j <= d; j++) for (let i = a; i <= b; i++) { const u = Math.hypot(i - X, j - Y) / R; if (u < 1) left[j * w + i] = Math.min(left[j * w + i], bowl(q, u)); } return [a, b, c, d]; };
  const field = (k, broken) => { const l = L[k], m = l.m, fast = l.base ? 0.5 : 0.75 + l.v * 0.5, e = l.base ? 0.45 : crumble;
    for (let j = 0, p = 0; j < h; j++) for (let i = 0; i < w; i++, p++) { if (!m[p] || !i || !j || i === w - 1 || j === h - 1) { F[p] = 0; continue; } const x = (i - box.x) * box.s, y = (j - box.y) * box.s; let f = m[p];
      const a = Noise(x * 2.8 + off, y * 2.8, l.z * 4.2 + 7), g = Noise(x * 13, y * 13 + off, l.z * 23); f -= 900 * e * fast * Math.max(0, a + warm(x, y) * 0.22 - 0.74 + (0.5 - e) * 0.1) + 95 * e * g; F[p] = f; }
    if (gap && k >= gap.a && k < gap.b) { const t = Math.abs((2 * (k - gap.a)) / (gap.b - gap.a) - 1) ** 3; for (let j = 0, p = 0; j < h; j++) for (let i = 0; i < w; i++, p++) { let q = -99; for (const [X, Y, r] of gap.pins) q = Math.max(q, r * (0.8 + 2.4 * t) - Math.hypot(i - X, j - Y)); F[p] = Math.min(F[p], 128 + q * 60); } }
    const sl = opt.slope; if (sl && sl.a > 0) { // 斜着切一刀：离你越近切得越深
      const R = 1.05, lo = 1.02 - sl.a * 1.05, zz = l.z / L[N - 1].z; for (let j = 0, p = 0; j < h; j++) for (let i = 0; i < w; i++, p++) if (F[p] > 0) { const x = (i - box.x) * box.s, y = (j - box.y) * box.s, u = (x * sl.x + y * sl.y + R) / (2 * R); let top = 1.02 + (lo - 1.02) * u * 1.25; if (crumble > 0.04) top += (Noise(x * 2.4 + off, y * 2.4, 4) - 0.5) * 0.5 * crumble; F[p] = Math.min(F[p], 128 + (top - zz) * 1400); } }
    if (opt.wave > 0) { // 波纹：像石头扔进水里，一圈圈高低不同，每一圈是不同的时候
      const zz = l.z / L[N - 1].z, cx = Math.cos(off) * 0.3, cy = Math.sin(off) * 0.25; for (let j = 0, p = 0; j < h; j++) for (let i = 0; i < w; i++, p++) if (F[p] > 0) { const x = (i - box.x) * box.s, y = (j - box.y) * box.s, r = Math.hypot(x - cx, y - cy) + 0.07 * Noise(x * 2.5 + off, y * 2.5, 8); F[p] = Math.min(F[p], 128 + (1.02 - opt.wave * 0.72 * (0.5 - 0.5 * Math.cos(r * 21)) * Math.exp(-r * 0.55) - zz) * 1400); } }
    if (dug) { const zz = l.z / L[N - 1].z; for (let p = 0; p < A; p++) if (F[p] > 0 && left[p] < 2) F[p] = Math.min(F[p], 128 + (left[p] - zz) * 1400); }
    if (broken) for (const c of chips) { if (Math.abs(l.z - c.z) > c.r * 1.3) continue; for (let j = 0, p = 0; j < h; j++) for (let i = 0; i < w; i++, p++) if (F[p] > 0) F[p] = Math.min(F[p], 128 + (chipAt(c, (i - box.x) * box.s, (j - box.y) * box.s, l.z) / box.s) * 70); } };

  const parts = (k, src) => { // 一层 → 被断层切开的几片，每片带着自己挪了多远
    const l = L[k], act = faults.filter(f => hold(f, k) > 0.05), out = [];
    for (let r = 0; r < 1 << act.length; r++) { G.set(src); let any = !act.length;
      if (act.length) for (let j = 0, p = 0; j < h; j++) for (let i = 0; i < w; i++, p++) if (G[p] > 0) { for (let q = 0; q < act.length; q++) { const f = act[q], d = (((i - box.x) * box.s - f.x) * f.c + ((j - box.y) * box.s - f.y) * f.s) / box.s; G[p] = Math.min(G[p], 128 + (r & (1 << q) ? -d : d) * 70); } if (G[p] > 128) any = true; }
      if (!any) continue; let dz = 0, ox = l.dx || 0, oy = l.dy || 0; act.forEach((f, q) => { if (r & (1 << q)) { const t = hold(f, k); dz -= f.drop * t; ox -= f.c * f.slip * t; oy -= f.s * f.slip * t; } }); out.push({ F: Uint8ClampedArray.from(G), ox, oy, dz }); }
    return { act, out }; };
  const ringsOf = (k, { act, out: list }, extra = true) => { // 每片描一圈圈带高低的点
    const l = L[k], out = [];
    for (const { F: g, ox, oy, dz } of list) { const add = (c, inner) => { if (opt.line && !inner) c = stamp(c, opt.line, 1 / box.s); const m = c.length / 2, P = new Float32Array(m * 3), O = new Uint8Array(m); for (let i = 0; i < m; i++) { const X = c[i * 2], Y = c[i * 2 + 1], x = (X - box.x) * box.s, y = (Y - box.y) * box.s; P[i * 3] = x + ox; P[i * 3 + 1] = y + oy; P[i * 3 + 2] = lift(l, X, Y) + dz;
          if (!inner) { let cut = 0; for (const f of act) if (Math.abs((x - f.x) * f.c + (y - f.y) * f.s) < 0.022) cut = 0.8; for (const c of chips) if (Math.abs(chipAt(c, x, y, l.z)) < 0.035) cut = 1; if (cut) O[i] = 40 + 215 * opal(x, y, l.z) * cut; } } out.push({ p: P, o: O, inner }); };
      for (const c of contour(g, w, h, 128)) add(c, 0); if (extra) for (const c of contour(g, w, h, 214, 14)) add(c, 1); } return out; };
  const shape = (k, src, extra) => { const p = parts(k, src); return film ? { cuts: p.out.map(q => Sprite(L[k], q, w, h, box)).filter(Boolean), rings: [] } : { rings: ringsOf(k, p, extra) }; };
  const cut = k => { field(k, true); Object.assign(L[k], shape(k, F)); };

  // 敲：knocks 里每一下记着 {x,y,z(占总高的几分之几),r,seed}
  const TOP = L[N - 1].z, near = c => (_, k) => Math.abs(L[k].z - c.z) < c.r * 1.3;
  const plant = q => { const g = dice(q.seed), c = { x: q.x, y: q.y, z: q.z * TOP, r: q.r, n: g() * 50 }; chips.push(c); if (g() < 0.22 && crumble > 0.04 && faults.length < 5) { const k = L.findIndex(l => l.z >= c.z); crack(k < 0 ? N - 1 : k, c.x, c.y, g() * 6.3, 0.05 + g() * 0.12, 0.03 + g() * 0.06); c.split = 1; } return c; };
  (opt.knocks || []).forEach(q => (q.s ? etch(q) : plant(q))); for (let k = 0; k < N; k++) cut(k);

  let wide = 0.9; for (const l of L) { for (const r of l.rings) for (let i = 0; i < r.p.length; i += 9) wide = Math.max(wide, Math.hypot(r.p[i], r.p[i + 1])); for (const c of l.cuts || []) wide = Math.max(wide, c.far); }

  return { layers: L, laws, film, box, w, h, take, base: B, height: TOP, wide, n,
    scrape(q) { // 手指划过去，当场挖掉
      const [a, b, c, d] = etch(q); for (let k = N - 1; k >= 0; k--) { const zz = L[k].z / L[N - 1].z; if (zz <= q.z) break; const R = q.r * Math.cbrt(Math.min(1, (zz - q.z) / (1.03 - q.z)));
        for (const o of L[k].cuts) { const g = o.cv.getContext('2d'); g.globalCompositeOperation = 'destination-out'; g.beginPath(); g.arc((q.x - (o.x - o.ox)) / o.s, (q.y - (o.y - o.oy)) / o.s, R / o.s, 0, 7); g.fill(); g.globalCompositeOperation = 'source-over'; for (let j = c; j <= d; j++) for (let i = a; i <= b; i++) if (left[j * w + i] < zz) o.F[j * w + i] = 0; } } },
    knock(q) { // 敲掉一块，返回掉下来的那块
      const c = { x: q.x, y: q.y, z: q.z * TOP, r: q.r, n: dice(q.seed)() * 50 }, hit = [...L.keys()].filter(k => near(c)(0, k)), bit = [];
      for (const k of hit) { field(k, true); for (let j = 0, p = 0; j < h; j++) for (let i = 0; i < w; i++, p++) if (F[p] > 0) F[p] = Math.min(F[p], 128 - (chipAt(c, (i - box.x) * box.s, (j - box.y) * box.s, L[k].z) / box.s) * 70); bit.push({ ...L[k], ...shape(k, F, false) }); }
      const all = plant(q).split; for (const k of all ? L.keys() : hit) cut(k); return bit; },
  };
};

