'use strict';
/* “再来一遍”的动作。每个动作收一张画，交回一张画，下一遍再从交回来的那张开始。
   画是一串 0 到 1 的小数，h 行 w 列 3 色，记在 {d, w, h} 里。R 是骰子，同一个种子掷出来的一样。
   加动作：在 acts 里加一个，再到 main.js 的 ACTS 里写上名字和图标。
   写成一个函数，是因为它要整个搬进后台线程里跑，页面才不会卡。Rule 是颜色搬家的规则，换重量用它。 */
const ActsMaker = Rule => {
  const cut = v => v < 0 ? 0 : v > 1 ? 1 : v, N = 3;
  // 出了边就照镜子
  const mirror = (i, n) => { while (i < 0 || i >= n) i = i < 0 ? -i : 2 * n - 2 - i; return i; };
  const bell = s => { const r = Math.ceil(s * 3), k = Array.from({ length: r + 1 }, (_, i) => Math.exp(-i * i / 2 / s / s)), t = k[0] + 2 * k.slice(1).reduce((a, b) => a + b, 0); return k.map(v => v / t); };
  const pool = {}, room = (k, n) => pool[k]?.length === n ? pool[k] : (pool[k] = new Float32Array(n));
  function blur(d, w, h, s, out, tmp) { const k = bell(s), r = k.length - 1, W = w * N, line = new Float32Array((w + 2 * r) * N);
    for (let y = 0; y < h; y++) { const o = y * W; for (let x = -r; x < w + r; x++) { const m = mirror(x, w); for (let c = 0; c < N; c++) line[(x + r) * N + c] = d[o + m * N + c]; } for (let i = 0; i < W; i++) { const p = i + r * N; let v = line[p] * k[0]; for (let j = 1, q = N; j <= r; j++, q += N) v += (line[p - q] + line[p + q]) * k[j]; tmp[o + i] = v; } }
    for (let y = 0; y < h; y++) { const o = y * W, k0 = k[0]; for (let i = 0; i < W; i++) out[o + i] = tmp[o + i] * k0; for (let j = 1; j <= r; j++) { const a = mirror(y - j, h) * W, b = mirror(y + j, h) * W, kj = k[j]; for (let i = 0; i < W; i++) out[o + i] += (tmp[a + i] + tmp[b + i]) * kj; } } return out; }
  const spread = f => ({ d, w, h }) => { const W = w * N, t = room('t', d.length), o = new Float32Array(d.length); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) for (let c = 0; c < N; c++) { const i = y * W + x * N + c; t[i] = f(d[i], d[x ? i - N : i], d[x < w - 1 ? i + N : i]); } for (let y = 0; y < h; y++) for (let i = y * W, e = i + W; i < e; i++) o[i] = f(t[i], t[y ? i - W : i], t[y < h - 1 ? i + W : i]); return { d: o, w, h }; };
  const turn = ({ d, w, h }) => { const o = new Float32Array(d.length); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) for (let c = 0; c < N; c++) o[(x * h + y) * N + c] = d[(y * w + x) * N + c]; return { d: o, w: h, h: w }; };
  const either = f => (x, R) => R() < .5 ? f(x, R) : turn(f(turn(x), R));
  const acts = {
    // —— 留在原位：每个点只看身边几格
    sharp({ d, w, h }) { const n = d.length, a = blur(d, w, h, 1.6, room('a', n), room('t', n)), b = blur(d, w, h, 3.4, room('b', n), room('t', n)), o = new Float32Array(n); for (let i = 0; i < n; i++) o[i] = cut(a[i] + 2.2 * (a[i] - b[i])); return { d: o, w, h }; },
    dark: spread((a, b, c) => Math.min(a, b, c)), light: spread((a, b, c) => Math.max(a, b, c)),
    flip({ d, w, h }) { return { d: d.map(v => 1 - v), w, h }; },
    // 身边 5×5 格里取中间那个
    middle({ d, w, h }) { const o = new Float32Array(d.length), u = new Uint8Array(d.length), H = new Uint16Array(256); for (let i = 0; i < u.length; i++) u[i] = d[i] * 255 + .5; const X = v => v < 0 ? 0 : v >= w ? w - 1 : v;
      for (let c = 0; c < N; c++) for (let y = 0; y < h; y++) { const rows = [-2, -1, 0, 1, 2].map(j => Math.max(0, Math.min(h - 1, y + j)) * w); H.fill(0); let m = 128, under = 0; const put = (v, s) => { H[v] += s; if (v < m) under += s; };
        for (const r of rows) for (let x = -2; x < 3; x++) put(u[(r + X(x)) * N + c], 1);
        for (let x = 0; x < w; x++) { if (x) for (const r of rows) { put(u[(r + X(x - 3)) * N + c], -1); put(u[(r + X(x + 2)) * N + c], 1); } while (under > 12) { m--; under -= H[m]; } while (under + H[m] <= 12) { under += H[m]; m++; } o[(y * w + x) * N + c] = m / 255; } } return { d: o, w, h }; },
    grain({ d, w, h }, R) { const o = new Float32Array(d.length); for (let i = 0; i < o.length; i += N) { const g = Math.sqrt(-2 * Math.log(R() + 1e-9)) * Math.cos(6.2832 * R()) * .12; for (let c = 0; c < N; c++) o[i + c] = cut(d[i + c] + g); } return { d: o, w, h }; },
    // —— 换地方：点搬了家，自己不变
    strips: either(({ d, w, h }, R) => { const near = R() < .5, n = [[5, 8, 13], [13, 21, 34]][+near][R() * 3 | 0], e = [...new Set([0, w, ...Array.from({ length: n }, () => w * R() | 0)])].sort((a, b) => a - b), P = e.slice(1).map((b, i) => ({ a: e[i], b, up: near && R() < .28 }));
      if (near) for (let i = 0; i < P.length >> 1; i++) { const a = R() * P.length | 0, b = Math.max(0, Math.min(P.length - 1, a + (R() * 11 | 0) - 5)); [P[a], P[b]] = [P[b], P[a]]; } else for (let i = P.length - 1; i > 0; i--) { const j = R() * (i + 1) | 0; [P[i], P[j]] = [P[j], P[i]]; }
      const o = new Float32Array(d.length); let x = 0; for (const { a, b, up } of P) { for (let y = 0; y < h; y++) { const s = ((up ? h - 1 - y : y) * w + a) * N; o.set(d.subarray(s, s + (b - a) * N), (y * w + x) * N); } x += b - a; } return { d: o, w, h }; }),
    fold: either(({ d, w, h }, R) => { const half = R() < .7, o = new Float32Array(d.length); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const s = half ? Math.min(x, w - 1 - x) : w - 1 - x; for (let c = 0; c < N; c++) o[(y * w + x) * N + c] = d[(y * w + s) * N + c]; } return { d: o, w, h }; }),
    slide({ d, w, h }, R) { const a = R() * w | 0, b = R() * h | 0, o = new Float32Array(d.length); for (let y = 0; y < h; y++) { const s = (y + b) % h * w; o.set(d.subarray((s + a) * N, (s + w) * N), y * w * N); o.set(d.subarray(s * N, (s + a) * N), (y * w + w - a) * N); } return { d: o, w, h }; },
    zoom({ d, w, h }, R) { const z = .8, W = w * z, H = h * z, a = R() * (w - W), b = R() * (h - H), o = new Float32Array(d.length); for (let y = 0; y < h; y++) { const v = Math.min(h - 1.001, b + y * z), j = v | 0, q = v - j; for (let x = 0; x < w; x++) { const u = Math.min(w - 1.001, a + x * z), i = u | 0, p = u - i, s = (j * w + i) * N; for (let c = 0; c < N; c++) o[(y * w + x) * N + c] = (d[s + c] * (1 - p) + d[s + N + c] * p) * (1 - q) + (d[s + w * N + c] * (1 - p) + d[s + w * N + N + c] * p) * q; } } return { d: o, w, h }; },
    weight(m, R) { const { w, h } = m, px = new Uint32Array(pack(m)), what = ['dark', 'light', 'vivid', 'skin'][R() * 4 | 0], s = R() * 2 ** 31 | 0; Rule.mover(px, Rule.weigh(px, w, h, what, 1, s).heavy, w, h, Rule.WAYS[R() * 4 | 0], s)(Math.round(260 * Math.max(w, h) / 900)); return open(px.buffer, w, h); }
  };
  const pack = ({ d, w, h }) => { const o = new Uint8ClampedArray(w * h * 4); for (let i = 0, j = 0; j < o.length; i += 3, j += 4) { o[j] = d[i] * 255; o[j + 1] = d[i + 1] * 255; o[j + 2] = d[i + 2] * 255; o[j + 3] = 255; } return o.buffer; };
  const open = (b, w, h) => { const u = new Uint8Array(b), d = new Float32Array(w * h * 3); for (let i = 0, j = 0; j < u.length; i += 3, j += 4) { d[i] = u[j] / 255; d[i + 1] = u[j + 1] / 255; d[i + 2] = u[j + 2] / 255; } return { d, w, h }; };
  return { acts, pack, open };
};
