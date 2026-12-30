// 从取样的那一小块里长出东西。形状、节、足、孔都从这块的明暗和线条里量出来；颜色和表皮是这块照片自己的像素。
const growKit = () => { // 写成函数，好让后台线程也能用同一份

  const N = 512, M = 960, H = 256; // 取样、成品、找线条时的边长
  const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v), mix = (a, b, t) => a + (b - a) * t, step = (a, b, v) => { v = clamp((v - a) / (b - a)); return v * v * (3 - 2 * v); };

  const blur = (src, n, r) => { // 三次均值，接近高斯
    let a = Float32Array.from(src), b = new Float32Array(n * n); r = Math.max(1, Math.round(r));
    const pass = (s, d, di, dj) => { for (let j = 0; j < n; j++) { let sum = 0; const o = j * dj; for (let i = -r; i <= r; i++) sum += s[o + clamp(i, 0, n - 1) * di]; for (let i = 0; i < n; i++) { d[o + i * di] = sum / (2 * r + 1); sum += s[o + Math.min(n - 1, i + r + 1) * di] - s[o + Math.max(0, i - r) * di]; } } };
    for (let k = 0; k < 3; k++) { pass(a, b, 1, n); pass(b, a, n, 1); } return a;
  };
  const pick = (f, n, x, y) => { x = clamp(x, 0, n - 1.001); y = clamp(y, 0, n - 1.001); const i = x | 0, j = y | 0, u = x - i, v = y - j, k = j * n + i; return mix(mix(f[k], f[k + 1], u), mix(f[k + n], f[k + n + 1], u), v); };

  const thin = (m, n) => { // Zhang–Suen 细化：把一片收成一条线
    let go = true; const del = [];
    while (go) { go = false; for (let s = 0; s < 2; s++) { del.length = 0;
      for (let y = 1; y < n - 1; y++) for (let x = 1; x < n - 1; x++) { const i = y * n + x; if (!m[i]) continue; const p = [m[i - n], m[i - n + 1], m[i + 1], m[i + n + 1], m[i + n], m[i + n - 1], m[i - 1], m[i - n - 1]]; let b = 0, c = 0; for (let k = 0; k < 8; k++) { b += p[k]; if (!p[k] && p[(k + 1) & 7]) c++; } if (b < 2 || b > 6 || c !== 1) continue; if (s ? p[0] && p[6] && (p[2] || p[4]) : p[2] && p[4] && (p[0] || p[6])) continue; del.push(i); }
      if (del.length) go = true; for (const i of del) m[i] = 0; } }
    return m;
  };
  const longest = (m, n, min) => { // 每一片线里最长的一条，取走以后再找一遍
    const paths = [], seen = new Int32Array(n * n), from = new Int32Array(n * n); let tag = 0, biggest = 0; const nb = [-n - 1, -n, -n + 1, -1, 1, n - 1, n, n + 1];
    const walk = start => { tag++; const q = [start]; seen[start] = tag; from[start] = -1; for (let h = 0; h < q.length; h++) for (const d of nb) { const j = q[h] + d; if (m[j] && seen[j] !== tag) { seen[j] = tag; from[j] = q[h]; q.push(j); } } return q; };
    for (let round = 0; round < 3; round++) { const done = new Uint8Array(n * n), found = [];
      for (let i = n; i < n * n - n; i++) if (m[i] && !done[i]) { const q = walk(i); for (const j of q) done[j] = 1; if (!round) biggest = Math.max(biggest, q.length); if (q.length < min) continue; const r = walk(q[q.length - 1]); let j = r[r.length - 1]; const p = []; while (j >= 0) { p.push(j); j = from[j]; } if (p.length >= min) found.push(p); }
      for (const p of found) { paths.push(p.map(j => [(j % n) + .5, ((j / n) | 0) + .5])); for (const j of p) m[j] = 0; } }
    return { paths: paths.sort((a, b) => b.length - a.length), biggest };
  };
  const even = (p, k, soft = 3) => { // 沿线均匀取 k 个点，抹掉像素的锯齿
    const s = p.map((_, i) => { let x = 0, y = 0, c = 0; for (let j = Math.max(0, i - soft); j <= Math.min(p.length - 1, i + soft); j++) { x += p[j][0]; y += p[j][1]; c++; } return [x / c, y / c]; });
    const d = [0]; for (let i = 1; i < s.length; i++) d.push(d[i - 1] + Math.hypot(s[i][0] - s[i - 1][0], s[i][1] - s[i - 1][1])); const L = d[d.length - 1] || 1, o = []; let j = 1;
    for (let i = 0; i < k; i++) { const t = (i / (k - 1)) * L; while (j < d.length - 1 && d[j] < t) j++; const u = clamp((t - d[j - 1]) / (d[j] - d[j - 1] || 1)); o.push([mix(s[j - 1][0], s[j][0], u), mix(s[j - 1][1], s[j][1], u)]); } o.len = L; return o;
  };
  const along = (p, t) => { const f = clamp(t) * (p.length - 1), i = Math.min(p.length - 2, f | 0), u = f - i, a = p[i], b = p[i + 1], dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1; return [mix(a[0], b[0], u), mix(a[1], b[1], u), dx / l, dy / l]; };
  const dips = (f, gap) => { const o = []; for (let i = 2; i < f.length - 2; i++) { let low = true; for (let j = Math.max(0, i - gap); j <= Math.min(f.length - 1, i + gap); j++) if (f[j] < f[i]) { low = false; break; } if (low && (!o.length || i - o[o.length - 1] > gap)) o.push(i); } return o; };
  const level = f => { const s = Array.from(f).sort((a, b) => a - b), a = s[(s.length * .05) | 0], b = s[(s.length * .95) | 0]; return Array.from(f, v => clamp((v - a) / (b - a || 1))); };

  // —— 量一量这一块 ——
  const read = (rgba, mask) => {
    const L = new Float32Array(N * N); for (let i = 0; i < N * N; i++) L[i] = (rgba[i * 4] * .3 + rgba[i * 4 + 1] * .59 + rgba[i * 4 + 2] * .11) / 255;
    let n = 0, cx = 0, cy = 0, m = 0, R = 0, G = 0, B = 0; for (let y = 0, i = 0; y < N; y++) for (let x = 0; x < N; x++, i++) if (mask[i]) { n++; cx += x; cy += y; m += L[i]; R += rgba[i * 4]; G += rgba[i * 4 + 1]; B += rgba[i * 4 + 2]; } cx /= n; cy /= n; m /= n; const col = [R / n, G / n, B / n];
    const s1 = blur(L, N, 1), s2 = blur(L, N, 6), s3 = blur(L, N, 22); let xx = 0, yy = 0, xy = 0, sd = 0, fine = 0, coarse = 0, gx = 0, gy = 0, gg = 0, sk = 0;
    for (let y = 1, i; y < N - 1; y++) for (let x = 1; x < N - 1; x++) { i = y * N + x; if (!mask[i]) continue; const a = x - cx, b = y - cy; xx += a * a; yy += b * b; xy += a * b; sd += (L[i] - m) ** 2; const f = s1[i] - s2[i]; fine += f * f; sk += f * f * f; coarse += (s2[i] - s3[i]) ** 2; const p = s2[i + 1] - s2[i - 1], q = s2[i + N] - s2[i - N]; gx += p * p - q * q; gy += 2 * p * q; gg += p * p + q * q; }
    sd = Math.sqrt(sd / n) || .01; fine = Math.sqrt(fine / n) || .001; coarse = Math.sqrt(coarse / n); const ang = .5 * Math.atan2(2 * xy, xx - yy), rt = Math.hypot((xx - yy) / 2, xy), big = Math.sqrt(((xx + yy) / 2 + rt) / n) * 2, small = Math.sqrt(Math.max(1, ((xx + yy) / 2 - rt) / n)) * 2;
    // 线条：暗的缝或亮的脉，哪种更明显就用哪种
    const sign = sk < 0 ? -1 : 1, line = blur(L.map((v, i) => sign * (s1[i] - s2[i])), N, 2), bin = new Uint8Array(H * H); let e = 0; for (let i = 0; i < N * N; i++) if (mask[i]) e += line[i] ** 2; e = Math.sqrt(e / n);
    for (let y = 1; y < H - 1; y++) for (let x = 1; x < H - 1; x++) { const i = y * 2 * N + x * 2; bin[y * H + x] = mask[i] && line[i] > e * 1.05 ? 1 : 0; }
    const sk1 = thin(bin, H); let total = 0; for (const v of sk1) total += v; const { paths, biggest } = longest(sk1, H, 16);
    const lines = paths.slice(0, 14).map(p => { const q = even(p.map(v => [v[0] * 2, v[1] * 2]), 40, 5); const a = q[0], b = q[39]; q.bend = Math.hypot(a[0] - b[0], a[1] - b[1]) / q.len; return q; });
    const ca = Math.cos(ang), sa = Math.sin(ang), prof = [], K = 48; // 顺着长边的明暗，轮廓跟着它走
    for (let k = 0; k < K; k++) { let s = 0; for (let j = -4; j <= 4; j++) { const a = ((k + .5) / K * 2 - 1) * big * .9, b = (j / 4) * small * .6; s += pick(s2, N, cx + ca * a - sa * b, cy + sa * a + ca * b); } prof.push(s); }
    const disc = (r0, r1) => { let s = 0, c = 0; for (let k = 0; k < 48; k++) { const t = k / 24 * Math.PI, r = small * mix(r0, r1, (k % 4) / 3); s += pick(s2, N, cx + Math.cos(t) * r, cy + Math.sin(t) * r); c++; } return s / c; }, eye = Math.abs(disc(0, .35) - disc(.6, .95)) / sd; // 中间和四周差多少
    return { eye, rgba, mask, L, s1, s2, s3, line, e, sign, cx, cy, ang, big, small, m, sd, fine, coarse, col, lines, prof: level(prof), area: n / N / N, long: big / small, flow: Math.hypot(gx, gy) / (gg || 1), web: total ? biggest / total : 0, dense: total / (n / 4), grain: fine / (coarse || .001) };
  };

  // —— 像什么：从最像到最不像排队 ——
  const KINDS = ['甲', '节', '星', '螺', '枝', '迹', '翅', '伞', '扇', '团', '羽'];
  const guess = A => {
    const s = { 甲: .43 + Math.min(.15, A.lines.filter(l => l.len > A.small * .5).length * .03), 节: (A.long - 1.5) * .8 + A.flow * .45, 星: .4 + A.eye * .5 - (A.long - 1) * .9, 螺: .3 - (A.long - 1) * .5 + step(.05, .02, A.fine) * .5 + step(.032, .015, A.dense) * .4, 枝: .1 + A.web * 2 + (A.dense - .035) * 8, 迹: .2 + step(.09, .25, A.sd) * .3 + step(1, .55, A.grain) * .5 };
    const own = A.lines[0] ? A.lines[0].len / (2 * A.big) : 0; // 最长的一道线占多长
    Object.assign(s, { 翅: .36 + A.flow * .3 - (A.long - 1) * .15, 伞: .3 + Math.min(.24, A.lines.length * .02) - (A.long - 1) * .2, 扇: .34 + A.eye * .2 + step(1, .7, A.grain) * .1, 团: .24 + step(1.2, .6, A.grain) * .32, 羽: .2 + own * .45 });
    // 差不多像的时候，由这一块自己的零头决定：同一块永远长成同一样，挪一点就可能变
    const odd = k => { const v = Math.sin(A.m * 913 + A.sd * 7919 + A.fine * 5309 + A.flow * 331 + k * 77.7) * 9973; return v - Math.floor(v); };
    const top = A.lines[0]?.len || 0, bare = top < A.small * .3 || !A.lines.some(l => l.bend > .45 && l.len > top * .42);
    return KINDS.filter(k => !bare || (k !== '伞' && k !== '羽')).map((k, i) => [k, s[k] + .26 * odd(i)]).sort((a, b) => b[1] - a[1]).map(v => v[0]);
  };

  // —— 形状（可以传给另一块，这就是“同一种”）——
  const shape = (A, kind) => {
    const top = A.lines[0]?.len || 0, legs = (top < A.small * .3 ? [] : A.lines).filter(l => l.bend > .45 && l.len > top * .42).slice(0, 7).map(l => { const p = l.map(v => [...v]), a = Math.atan2(p[39][1] - p[0][1], p[39][0] - p[0][0]), c = Math.cos(-a), s = Math.sin(-a), d = Math.hypot(p[39][0] - p[0][0], p[39][1] - p[0][1]) || 1; return p.map(v => { const x = (v[0] - p[0][0]) / d, y = (v[1] - p[0][1]) / d; return [+(x * c - y * s).toFixed(3), +((x * s + y * c) * .8).toFixed(3)]; }); });
    const F = { kind, prof: A.prof.map(v => +v.toFixed(2)), legs, reach: A.lines.slice(0, 7).map(l => +clamp(l.len / 260, .35, 1).toFixed(2)) };
    if (kind === '星') { const ring = []; for (let k = 0; k < 90; k++) { const t = k / 90 * Math.PI * 2; let s = 0; for (let j = 0; j < 6; j++) { const r = A.small * (.45 + j * .09); s += pick(A.s2, N, A.cx + Math.cos(t) * r, A.cy + Math.sin(t) * r); } ring.push(-s); } F.n = clamp(dips(ring, 3).length, 4, 13); F.arm = level(ring.slice(0, Math.round(90 / F.n)).map((_, i, a) => -ring[i] - ring[i + a.length])).map(v => +v.toFixed(2)); }
    if (kind === '扇' || kind === '伞' || kind === '羽') F.n = clamp(dips(A.prof, 1).length + A.lines.length, kind === '扇' ? 9 : 7, kind === '扇' ? 26 : 22);
    if (kind === '羽') { const l = A.lines[0] || even([src0(A, -1), src0(A, 1)], 40), dx = l[39][0] - l[0][0], dy = l[39][1] - l[0][1], d = Math.hypot(dx, dy) || 1; F.rib = l.map(v => { const x = v[0] - l[0][0], y = v[1] - l[0][1]; return [+((x * dx + y * dy) / d / d).toFixed(3), +(clamp((y * dx - x * dy) / d / d, -.4, .4)).toFixed(3)]; }); }
    if (kind === '节') { const m = new Uint8Array(H * H); for (let y = 1; y < H - 1; y++) for (let x = 1; x < H - 1; x++) m[y * H + x] = A.mask[y * 2 * N + x * 2] ? 1 : 0;
      let sp = longest(thin(m, H), H, 6).paths[0]; const ca = Math.cos(A.ang), sa = Math.sin(A.ang); sp = !sp || sp.length < 30 ? even([[A.cx - ca * A.big, A.cy - sa * A.big], [A.cx + ca * A.big, A.cy + sa * A.big]], 60) : even(sp.map(v => [v[0] * 2, v[1] * 2]), 60, 14);
      F.spine = sp.map(v => [+v[0].toFixed(1), +v[1].toFixed(1)]); const f = []; for (let k = 0; k < 160; k++) { const q = along(sp, k / 159); f.push(pick(A.s1, N, q[0], q[1]) + pick(A.s1, N, q[0] - q[3] * 8, q[1] + q[2] * 8) + pick(A.s1, N, q[0] + q[3] * 8, q[1] - q[2] * 8)); } F.rings = [0, ...dips(blurLine(f, 2), 4).map(i => +(i / 159).toFixed(3)), 1]; }
    return F;
  };
  const src0 = (A, s) => [A.cx + Math.cos(A.ang) * A.big * .85 * s, A.cy + Math.sin(A.ang) * A.big * .85 * s];
  const blurLine = (f, r) => f.map((_, i) => { let s = 0, c = 0; for (let j = Math.max(0, i - r); j <= Math.min(f.length - 1, i + r); j++) { s += f[j]; c++; } return s / c; });
  const at = (f, t) => { const v = clamp(t) * (f.length - 1), i = Math.min(f.length - 2, v | 0); return mix(f[i], f[i + 1], v - i); };

  // —— 长出来：成品的每个像素记着自己来自取样的哪一点（X、Y），多高（Z），有没有（A）——
  const build = (A, F) => {
    const X = new Float32Array(M * M), Y = new Float32Array(M * M), Z = new Float32Array(M * M), O = new Float32Array(M * M);
    const put = (i, x, y, z, a) => { if (a <= 0 || (O[i] > .5 && Z[i] > z)) return; if (a < O[i]) return; X[i] = x; Y[i] = y; Z[i] = z; O[i] = a; };
    const ca = Math.cos(A.ang), sa = Math.sin(A.ang), src = (a, b) => [A.cx + ca * a - sa * b, A.cy + sa * a + ca * b], rough = (x, y) => clamp((pick(A.s1, N, x, y) - pick(A.s2, N, x, y)) / A.fine, -2.5, 2.5), slow = (x, y) => clamp((pick(A.s2, N, x, y) - pick(A.s3, N, x, y)) / (A.coarse || .01), -2, 2);
    const strand = (pts, w0, w1, skin, zb) => { // 一条足或须：形状是一道裂纹，表皮是那道裂纹两边的像素
      const L = pts.reduce((s, p, i) => (i ? s + Math.hypot(p[0] - pts[i - 1][0], p[1] - pts[i - 1][1]) : 0), 0), k = Math.ceil(L * 1.6);
      for (let i = 0; i <= k; i++) { const t = i / k, p = along(pts, t), q = along(skin, t), w = mix(w0, w1, t ** .8) * (1 + .16 * rough(q[0], q[1])), n = Math.ceil(w + 1.5); for (let j = -n * 2; j <= n * 2; j++) { const d = j / 2, x = Math.round(p[0] - p[3] * d), y = Math.round(p[1] + p[2] * d); if (x < 1 || y < 1 || x > M - 2 || y > M - 2) continue; const u = d / w; put(y * M + x, q[0] - q[3] * d * .9, q[1] + q[2] * d * .9, zb + w * Math.sqrt(Math.max(0, 1 - u * u)), clamp(w - Math.abs(d) + .5)); } } };
    const skins = A.lines.length ? A.lines : [even([src(-A.big * .8, 0), src(A.big * .8, 0)], 40)], C = M / 2;
    const limb = (x, y, dir, len, k, side, w, zb) => { const g = F.legs[k % F.legs.length]; if (!g) return; const c = Math.cos(dir), s = Math.sin(dir); strand(g.map(p => { const a = p[0] * len, b = p[1] * len * side; return [x + c * a - s * b, y + s * a + c * b]; }), w, 1.1, skins[k % skins.length], zb); };

    if (F.kind === '甲') {
      const T = C * .66, G = 64, girth = [], cuts = dips(F.prof, 3).map(i => i / (F.prof.length - 1));
      for (let i = 0; i <= G; i++) { const t = i / G, w = Math.sin(Math.PI * clamp(t * .94 + .04)) ** .62 * (.5 + .5 * at(F.prof, t)); girth.push(t < .42 ? Math.max(w, girth[i - 1] || 0) : Math.max(w, girth[i - 1] * .93)); } // 前半只宽不窄：不长出头颈肩，免得像人
      const wide = t => C * .54 * at(girth, t) * Math.sqrt(Math.min(1, t / .16, (1 - t) / .1)), plate = t => cuts.reduce((g, c) => g * (1 - .3 * Math.exp(-(((t - c) / .012) ** 2))), 1);
      F.legs.forEach((_, k) => { const n = F.legs.length, t = n < 2 ? .4 : .22 + .5 * k / (n - 1), y = C - T + 2 * T * t, w = wide(t) * .7, d = mix(-.95, .95, n < 2 ? .4 : k / (n - 1)), l = C * (.42 + .4 * F.reach[k]); limb(C + w, y, d, l, k, 1, 9, 0); limb(C - w, y + 5, Math.PI - d, l * .95, k, -1, 9, 0); });
      for (let y = 0; y < M; y++) { const t = (y - C + T) / (2 * T); if (t < 0 || t > 1) continue; const w = wide(t); for (let x = 0; x < M; x++) { let u = (x - C) / w; if (Math.abs(u) > 1.5) continue; const lean = u < 0 ? .035 : 0; let v = Math.abs(u), q = src((t * 2 - 1 + lean) * A.big * .92, (v * .92 + .04) * A.small * .95); const f = (1 - v) * w + 5 * rough(q[0], q[1]) + 7 * slow(q[0], q[1]); if (f <= -.5) continue; const hinge = Math.min(1, Math.abs(x - C) / 9); put(y * M + x, q[0], q[1], 12 + w * .75 * Math.sqrt(Math.max(.02, 1 - v * v)) * (.84 + .16 * hinge) * plate(t + v * v * .03), clamp(f + .5)); } }
    }
    if (F.kind === '节') {
      const own = shape(A, '节').spine, sp = F.spine, box = sp.reduce((b, p) => [Math.min(b[0], p[0]), Math.min(b[1], p[1]), Math.max(b[2], p[0]), Math.max(b[3], p[1])], [9e9, 9e9, 0, 0]), k = Math.min(3.2, C * 1.36 / Math.max(box[2] - box[0], box[3] - box[1])), ox = (box[0] + box[2]) / 2, oy = (box[1] + box[3]) / 2, P = sp.map(p => [C + (p[0] - ox) * k, C + (p[1] - oy) * k]), L = P.reduce((s, p, i) => (i ? s + Math.hypot(p[0] - P[i - 1][0], p[1] - P[i - 1][1]) : 0), 0), W = clamp(A.small * k * .62, 24, L * .13), R = F.rings;
      const wide = t => W * (.62 + .5 * at(F.prof, t)) * Math.min(1, Math.sqrt(t * 7 + .02), Math.sqrt((1 - t) * 3.2)); let r = 0; const n = Math.ceil(L * 1.7);
      if (F.legs.length) for (let j = 1; j < R.length - 1; j++) { const t = R[j]; if (t < .08 || t > .9) continue; const p = along(P, t), a = Math.atan2(p[3], p[2]), w = wide(t), l = W * mix(1.5, .7, t) * (.7 + .5 * F.reach[j % F.reach.length]); for (const s of [1, -1]) limb(p[0] - p[3] * w * .7 * s, p[1] + p[2] * w * .7 * s, a + s * (1.95 - .5 * t), l + w * .4, j, s, 4.5, 0); }
      for (let i = 0; i <= n; i++) { const t = i / n, p = along(P, t), q = along(own, t); while (r < R.length - 2 && t > R[r + 1]) r++; const seg = Math.sin(Math.PI * clamp((t - R[r]) / (R[r + 1] - R[r] || 1))) ** .45, w = wide(t) * (.86 + .14 * seg), m = Math.ceil(w + 8) * 2; for (let j = -m; j <= m; j++) { const d = j / 2, sx = q[0] - q[3] * d / k, sy = q[1] + q[2] * d / k, x = Math.round(p[0] - p[3] * d), y = Math.round(p[1] + p[2] * d); if (x < 1 || y < 1 || x > M - 2 || y > M - 2) continue; const f = w - Math.abs(d) + 2.2 * rough(sx, sy); put(y * M + x, sx, sy, 10 + w * .95 * Math.sqrt(Math.max(.02, 1 - (d / w) ** 2)) * (.7 + .3 * seg) + t * 3, clamp(f + .5)); } }
      for (const s of [1, -1]) { const p = along(P, .01); limb(p[0], p[1], Math.atan2(-p[3], -p[2]) + s * .42, W * 2.1, s > 0 ? 0 : 1, s, 4, 4); }
    }
    if (F.kind === '星') {
      const n = F.n, S = Math.PI * 2 / n, R = C * .86, arms = Array.from({ length: n }, (_, k) => .84 + .16 * at(F.prof, k / n));
      for (let y = 0; y < M; y++) for (let x = 0; x < M; x++) { const dx = (x - C) / R, dy = (y - C) / R, r = Math.hypot(dx, dy); if (r > 1.1) continue; const th = Math.atan2(dy, dx) + 7 + .1 * r * r, k = Math.floor(th / S) % n, w = th / S - Math.floor(th / S), v = Math.abs(w - .5) * 2, tilt = v * S / 2, q = [A.cx + Math.cos(tilt + .4) * r * A.small * .96, A.cy + Math.sin(tilt + .4) * r * A.small * .96], arm = 1 - v, len = arms[k] * (.4 + .6 * arm ** .9 * (.55 + .45 * at(F.arm, arm))), f = (len - r) * R + 6 * rough(q[0], q[1]) + 6 * slow(q[0], q[1]); if (f <= -.5) continue;
        const hole = r > .2 && f > 14 ? clamp((pick(A.s1, N, ...q) - pick(A.s2, N, ...q)) / A.fine * 2.2 + 3.4) : 1; put(y * M + x, q[0], q[1], 8 + 90 * (1 - r) ** .8 * (.55 + .45 * arm) + 10 * Math.min(1, f / 22), clamp(f + .5) * hole); }
    }
    if (F.kind === '螺') {
      const turns = 3.2 + F.prof[8] * 1.3, b = .15 + F.prof[30] * .05, top = turns * Math.PI * 2, R = C * .8, ox = C * 1.02, oy = C * 1.03;
      for (let y = 0; y < M; y++) for (let x = 0; x < M; x++) { const dx = (x - ox) / R, dy = (y - oy) / R, r = Math.hypot(dx, dy) + 1e-5; if (r > 1.25) continue; const th = Math.atan2(dy, dx) + Math.PI, g = Math.log(r) / b + top; let k = Math.ceil((g - th) / (Math.PI * 2)), a = th + k * Math.PI * 2; if (a > top) continue; const out = Math.exp(b * (a - top)), inn = Math.exp(b * (a - top - Math.PI * 2)), v = clamp((r - inn) / (out - inn)), t = clamp(a / top), q = src((t * 2 - 1) * A.big * .9, (v * 2 - 1) * A.small * .75), f = (out - r) * R + 3 * rough(q[0], q[1]) * t; if (f <= -.5) continue; const w = (out - inn) * R; put(y * M + x, q[0], q[1], 10 + w * .62 * Math.sqrt(Math.max(.01, 1 - (v * 2 - 1) ** 2)) + w * .1 * Math.sin(a * (9 + F.prof[20] * 14)) * step(0, .3, Math.min(v, 1 - v)), clamp(f + .5) * clamp((top - a) * r * R / 2)); }
    }
    if (F.kind === '螺' && F.legs.length > 2) { const turns = 3.2 + F.prof[8] * 1.3, b = .15 + F.prof[30] * .05, top = turns * Math.PI * 2, m = F.legs.length * 3; for (let k = 0; k < m; k++) { const a = top - .25 - k / m * 5.6, r = Math.exp(b * (a - top)) * C * .78, th = a - Math.PI; limb(C * 1.02 + Math.cos(th) * r, C * 1.03 + Math.sin(th) * r, th + .35, C * (.1 + .16 * F.reach[k % F.reach.length]) * (1 - k / m * .5), k, 1, 9, 2); } } // 线多的地方，壳上带刺
    if (F.kind === '翅') {
      const T = C * .5, lift = .3 + .5 * F.prof[12], fore = C * (.82 + .1 * F.prof[20]), hind = C * (.52 + .25 * F.prof[34]), A0 = [-1.02 - lift * .2, -.02], A1 = [-.06, 1.0 + lift * .25];
      for (let y = 0; y < M; y++) for (let x = 0; x < M; x++) { const s = x < C ? -1 : 1, dx = Math.abs(x - C), dy = y - C * .88, r = Math.hypot(dx, dy), th = Math.atan2(dy, dx);
        for (const [[a0, a1], R, z, sh] of [[A1, hind, 6, 1], [A0, fore, 14, 0]]) { if (th < a0 - .1 || th > a1 + .1) continue; const v = (th - a0) / (a1 - a0), e = R * (sh ? Math.sin(Math.PI * clamp(v * .86 + .1)) ** .5 : .55 + .45 * Math.sin(Math.PI * clamp(.88 - v * .62)) ** 1.5 * 1 ) * (.8 + .3 * at(F.prof, sh ? v * .5 + .5 : v * .5)), q = src((v * 2 - 1) * A.small * .9 + (s < 0 ? 3 : 0), (r / e * 2 - 1) * A.small * .9), f = Math.min(e - r, (th - a0) * r, (a1 - th) * r) + 5 * rough(q[0], q[1]) + 6 * slow(q[0], q[1]); if (f <= -.5) continue; put(y * M + x, q[0], q[1], z + 5 * Math.abs(Math.sin(v * Math.PI * (sh ? 4 : 6))) ** .4 + Math.min(5, f / 3), clamp(f + .5)); } }
      for (let y = 0; y < M; y++) { const t = (y - C * .62) / (T * 1.5); if (t < 0 || t > 1) continue; const w = C * .085 * Math.sin(Math.PI * clamp(t * .92 + .05)) ** .5 * (.7 + .5 * at(F.prof, t)); for (let x = Math.floor(C - w - 2); x <= C + w + 2; x++) { const v = Math.abs(x - C) / w, q = src((t * 2 - 1) * A.big * .9, v * A.small * .3), f = (1 - v) * w + 2 * rough(q[0], q[1]); if (f > -.5) put(y * M + x, q[0], q[1], 24 + w * Math.sqrt(Math.max(.02, 1 - v * v)) * (.8 + .2 * Math.abs(Math.sin(t * 22))), clamp(f + .5)); } }
      for (const s of [1, -1]) limb(C + s * 6, C * .66, -Math.PI / 2 + s * .55, C * .42, 0, s, 4, 20);
    }
    if (F.kind === '伞') {
      const R = C * (.5 + .16 * F.prof[10]), tall = C * (.42 + .22 * F.prof[25]), y0 = C * .82, n = F.n;
      for (let k = 0; k < n; k++) { const u = (k + .5) / n * 2 - 1, g = F.legs[k % (F.legs.length || 1)]; if (g) limb(C + u * R * .84, y0 - 6 + 12 * (1 - u * u), Math.PI / 2 - u * .16, C * (.5 + .55 * F.reach[k % F.reach.length] * (1 - .4 * u * u)), k, k % 2 ? 1 : -1, 6.5, (k % 3) * 3); }
      for (let y = 0; y < M; y++) for (let x = 0; x < M; x++) { const u = (x - C) / R; if (Math.abs(u) > 1.2) continue; const a = Math.sqrt(Math.max(0, 1 - u * u)), v = (y0 - y) / tall, drip = .1 * a + .07 * Math.abs(Math.sin(u * n * 1.57)), q = src(u * A.small * .92, (.75 - v * 1.3) * A.small * .85), f = Math.min((a * (.86 + .22 * at(F.prof, Math.abs(u))) - v) * tall, (v + drip) * tall) + 4 * rough(q[0], q[1]); if (f <= -.5 || Math.abs(u) > 1) continue; put(y * M + x, q[0], q[1], 24 + R * .7 * Math.sqrt(Math.max(.02, 1 - u * u - Math.max(0, v) ** 2 * .8)) + 5 * Math.abs(Math.sin(u * n * 1.57)) * (1 - clamp(v)), clamp(f + .5)); }
    }
    if (F.kind === '扇') {
      const n = F.n, wide = 1.0 + .35 * F.prof[14], R = C * 1.3, oy = C * 1.62;
      for (let y = 0; y < M; y++) for (let x = 0; x < M; x++) { const dx = x - C, dy = oy - y, r = Math.hypot(dx, dy) / R, th = Math.atan2(dx, dy); if (r > 1.15 || Math.abs(th) > wide + .3) continue; const u = th / wide, rib = Math.abs(Math.cos(u * n * 1.5708)), e = (.74 + .26 * Math.cos(u * 1.35)) * (.88 + .12 * at(F.prof, (u + 1) / 2)) + .03 * rib, q = src((r / e * 2 - 1) * A.big * .9, u * A.small * .85), f = Math.min((e - r) * R, (wide * Math.min(1, .55 + r) - Math.abs(th)) * r * R + 3, r * R - 12) + 3 * rough(q[0], q[1]) + 4 * slow(q[0], q[1]); if (f <= -.5) continue; put(y * M + x, q[0], q[1], 10 + 60 * Math.sin(Math.PI * clamp(r / e * .8 + .12)) * Math.sqrt(Math.max(.05, 1 - u * u * .8)) + 11 * rib * r, clamp(f + .5)); }
    }
    if (F.kind === '团') {
      const P = []; for (let y = 8; y < N - 8; y += 4) for (let x = 8; x < N - 8; x += 4) { const i = y * N + x; if (A.mask[i]) P.push([x, y, A.s2[i] - A.s3[i]]); } P.sort((a, b) => b[2] - a[2]); const gap = A.small * .17, B = []; for (const p of P) if (B.length < 70 && B.every(b => Math.hypot(b[0] - p[0], b[1] - p[1]) > gap * (.75 + .9 * at(F.prof, B.length / 70)))) B.push(p);
      const k = C * .74 / A.big; for (const b of B) { let d = 9e9; for (const o of B) if (o !== b) d = Math.min(d, Math.hypot(o[0] - b[0], o[1] - b[1])); b.r = Math.min(d, gap * 2) * .98 * k; }
      for (const b of B) { const cx = C + (b[0] - A.cx) * k, cy = C + (b[1] - A.cy) * k, m = Math.ceil(b.r * 1.2); for (let y = Math.max(1, Math.floor(cy - m)); y < Math.min(M - 1, cy + m); y++) for (let x = Math.max(1, Math.floor(cx - m)); x < Math.min(M - 1, cx + m); x++) { const dx = x - cx, dy = y - cy, r = Math.hypot(dx, dy) / b.r, th = Math.atan2(dy, dx), q = [b[0] + dx / k, b[1] + dy / k], f = (1 - r + .05 * Math.sin(th * 9 + b[0])) * b.r + 3 * rough(q[0], q[1]); if (f <= -.5) continue; const pit = step(.42, .2, r); put(y * M + x, q[0], q[1], 8 + b.r * (.95 * Math.sqrt(Math.max(.02, 1 - r * r)) - .75 * pit) + b.r * .05 * Math.sin(th * 9 + b[0]), clamp(f + .5)); } } // 一颗颗挤在一起，各有一个口
    }
    if (F.kind === '羽') {
      const L = C * 1.5, P = F.rib.map(p => [C + p[1] * L * .8, C * 1.78 - p[0] * L]), n = F.n + 6;
      for (let k = 0; k < n; k++) { const t = .12 + .85 * k / n, p = along(P, t), a = Math.atan2(p[3], p[2]), l = C * (.18 + .5 * Math.sin(Math.PI * clamp(t * .95 + .03)) ** .8 * (.55 + .6 * at(F.prof, t))); for (const s of [1, -1]) { if (F.legs.length) limb(p[0], p[1], a + s * (1.15 - .55 * t), l, k + (s > 0 ? 0 : 2), s, 10 - 5 * t, (k % 4) * 2); else strand([[p[0], p[1]], [p[0] + Math.cos(a + s) * l * .6, p[1] + Math.sin(a + s) * l * .6], [p[0] + Math.cos(a + s * .7) * l, p[1] + Math.sin(a + s * .7) * l]], 10 - 5 * t, 1.2, skins[0], 2); } }
      strand(P, 13, 2, skins[0], 14);
    }
    if (F.kind === '枝') {
      const f = A.line.map((v, i) => v / A.e), m = f.map((v, i) => (A.mask[i] ? clamp(v * 1.3 - .35, 0, 1.6) : 0)), wide = blur(m, N, 3), k = Math.min(3, C * 1.7 / (2 * A.big)), id = new Int32Array(N * N).fill(-1), sizes = [];
      for (let i = 0; i < N * N; i++) if (wide[i] > .3 && id[i] < 0) { const q = [i]; id[i] = sizes.length; for (let h = 0; h < q.length; h++) for (const d of [1, -1, N, -N]) { const j = q[h] + d; if (j >= 0 && j < N * N && wide[j] > .3 && id[j] < 0) { id[j] = sizes.length; q.push(j); } } sizes.push(q.length); }
      const best = sizes.indexOf(Math.max(...sizes)), keep = blur(wide.map((v, i) => (id[i] === best ? v : 0)), N, 1), lo = [9e9, 9e9, 0, 0]; for (let i = 0; i < N * N; i++) if (id[i] === best) { const x = i % N, y = (i / N) | 0; lo[0] = Math.min(lo[0], x); lo[1] = Math.min(lo[1], y); lo[2] = Math.max(lo[2], x); lo[3] = Math.max(lo[3], y); }
      const z = Math.min(4.2, C * 1.72 / Math.max(lo[2] - lo[0], lo[3] - lo[1], 1)), mx = (lo[0] + lo[2]) / 2, my = (lo[1] + lo[3]) / 2; for (let y = 0; y < M; y++) for (let x = 0; x < M; x++) { const sx = (x - C) / z + mx, sy = (y - C) / z + my; if (sx < 0 || sy < 0 || sx > N - 1 || sy > N - 1) continue; const v = pick(keep, N, sx, sy); if (v > .2) put(y * M + x, sx, sy, 6 + 46 * Math.sqrt(clamp(v - .2)), step(.2, .3, v)); }
    }
    if (F.kind === '迹') {
      const steps = 6, k = C * 1.72 / (2 * Math.max(A.big, A.small)), sq = .58; let lo = 9, hi = 0; for (let i = 0; i < N * N; i++) if (A.mask[i]) { lo = Math.min(lo, A.s2[i]); hi = Math.max(hi, A.s2[i]); }
      for (let x = 0; x < M; x++) { const sx = (x - C) / k + A.cx; if (sx < 1 || sx > N - 2) continue; let last = -1; for (let j = 0; j < M / sq; j++) { const sy = (j - C / sq) / k + A.cy; if (sy < 1 || sy > N - 2) continue; const i = (sy | 0) * N + (sx | 0); const inside = A.mask[i], base = j * sq + C * .3; if (!inside) { last = -1; continue; } const h0 = clamp((mix(pick(A.s2, N, sx, sy), pick(A.s3, N, sx, sy), .55) - lo) / (hi - lo)) * steps, h = (Math.floor(h0) + step(.82, 1, h0 % 1)) * 40 + 26 + rough(sx, sy) * .8, y0 = Math.round(base - h), steep = last >= 0 && y0 - last > 1.4, y1 = Math.round(base + 30 + 9 * slow(sx, sy)); for (let y = Math.max(1, y0); y <= Math.min(M - 2, y1); y++) { const o = y * M + x, d = y - y0; X[o] = sx + d * .02; Y[o] = clamp(sy - d / k * .9, 0, N - 1); Z[o] = d < 2 && !steep ? h : -1 - d * .25; O[o] = 1; } last = y0; } }
    }

    // 只留最大的一片，飞出来的碎屑不要
    const id = new Int32Array(M * M).fill(-1), n = []; for (let i = 0; i < M * M; i++) if (O[i] > .35 && id[i] < 0) { const q = [i]; id[i] = n.length; for (let h = 0; h < q.length; h++) for (const d of [1, -1, M, -M]) { const j = q[h] + d; if (j >= 0 && j < M * M && O[j] > .35 && id[j] < 0) { id[j] = n.length; q.push(j); } } n.push(q.length); }
    const max = Math.max(...n); for (let i = 0; i < M * M; i++) if (O[i] && (id[i] < 0 ? !(id[i - 1] >= 0 && n[id[i - 1]] === max || id[i + 1] >= 0 && n[id[i + 1]] === max || id[i - M] >= 0 && n[id[i - M]] === max || id[i + M] >= 0 && n[id[i + M]] === max) : n[id[i]] < max)) O[i] = 0;
    let x0 = M, x1 = 0, y0 = M, y1 = 0; for (let y = 0; y < M; y++) for (let x = 0; x < M; x++) if (O[y * M + x] > 0) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    const mx2 = Math.round((M - x0 - x1) / 2), my2 = Math.round((M - y0 - y1) / 2), off = my2 * M + mx2; if (x1 > x0 && off) for (const f of [X, Y, Z, O]) { const t = f.slice(); f.fill(0); for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) f[(y + my2) * M + x + mx2] = t[y * M + x]; } // 摆到正中
    return paint(A, F, X, Y, Z, O);
  };

  const paint = (A, F, X, Y, Z, O) => { // 打光：左上来光，明暗里的小起伏也当成起伏
    const img = new Uint8ClampedArray(M * M * 4), map = new Uint8Array(M * M * 4), light = new Float32Array(M * M).fill(1), shine = new Float32Array(M * M), ruin = F.kind === '迹', bump = new Float32Array(M * M);
    for (let i = 0; i < M * M; i++) if (O[i] > 0) bump[i] = (ruin ? 0 : Z[i]) + (pick(A.s1, N, X[i], Y[i]) - pick(A.s2, N, X[i], Y[i])) * 48;
    const soft = blur(bump, M, 1);
    const get = (c, x, y) => { const i = x | 0, j = y | 0, u = x - i, v = y - j, k = (j * N + i) * 4, r = i < N - 1 ? 4 : 0, d = j < N - 1 ? N * 4 : 0, s = A.rgba; return mix(mix(s[k + c], s[k + r + c], u), mix(s[k + d + c], s[k + d + r + c], u), v); };
    for (let y = 1; y < M - 1; y++) for (let x = 1; x < M - 1; x++) { const i = y * M + x; if (O[i] <= 0) continue; const sx = clamp(X[i], 0, N - 1), sy = clamp(Y[i], 0, N - 1), g = f => clamp(f, -2.4, 2.4), gx = g(O[i + 1] > 0 && O[i - 1] > 0 ? (soft[i + 1] - soft[i - 1]) / 2 : 0), gy = g(O[i + M] > 0 && O[i - M] > 0 ? (soft[i + M] - soft[i - M]) / 2 : 0), l = 1 / Math.hypot(gx, gy, 1), dif = (gx * .5 + gy * .62 + .6) * l; let s = .42 + .72 * Math.max(0, dif), hot = Math.max(0, (gx * .42 + gy * .5 + 1.55) * l / 1.69) ** 26 * .16; if (ruin) { const wall = Z[i] < 0; s = wall ? .52 * (1 - .35 * step(0, 34, -Z[i])) : s * 1.14; hot = 0; }
      light[i] = s; shine[i] = hot * 255; const o = i * 4; for (let c = 0; c < 3; c++) img[o + c] = get(c, sx, sy) * s + hot * 255; img[o + 3] = O[i] * 255; const a = (sx / N * 65535) | 0, b = (sy / N * 65535) | 0; map[o] = a >> 8; map[o + 1] = a & 255; map[o + 2] = b >> 8; map[o + 3] = b & 255; }
    return { img, map, light, shine };
  };
  // 存图用的大图：形状不变，边长翻倍，表皮从更清楚的取样（n×n 像素）里重新拿
  const large = (r, hd, n) => {
    const K = 2, B = M * K, out = new Uint8ClampedArray(B * B * 4), m = r.map, X = i => (m[i * 4] * 256 + m[i * 4 + 1]) / 65535, Y = i => (m[i * 4 + 2] * 256 + m[i * 4 + 3]) / 65535, A = i => r.img[i * 4 + 3];
    for (let y = 0; y < B - K; y++) for (let x = 0; x < B - K; x++) { const fx = Math.max(0, (x + .5) / K - .5), fy = Math.max(0, (y + .5) / K - .5), i = fx | 0, j = fy | 0, u = fx - i, v = fy - j, a = j * M + i, q = [a, a + 1, a + M, a + M + 1], w = [(1 - u) * (1 - v), u * (1 - v), (1 - u) * v, u * v], al = A(q[0]) * w[0] + A(q[1]) * w[1] + A(q[2]) * w[2] + A(q[3]) * w[3]; if (al < 1) continue;
      let best = 0, bw = -1; for (let k = 0; k < 4; k++) if (A(q[k]) && w[k] > bw) { bw = w[k]; best = k; } const bx = X(q[best]), by = Y(q[best]); let sx = 0, sy = 0, l = 0, h = 0, sum = 0; // 邻居取自别处（折痕、足叠在身上）就不混
      for (let k = 0; k < 4; k++) { if (!A(q[k]) || !w[k]) continue; const px = X(q[k]), py = Y(q[k]); if (Math.abs(px - bx) + Math.abs(py - by) > .02) continue; sx += px * w[k]; sy += py * w[k]; l += r.light[q[k]] * w[k]; h += r.shine[q[k]] * w[k]; sum += w[k]; }
      const gx = clamp(sx / sum * n, 0, n - 1.001), gy = clamp(sy / sum * n, 0, n - 1.001), gi = gx | 0, gj = gy | 0, gu = gx - gi, gv = gy - gj, g = (gj * n + gi) * 4, d = n * 4, o = (y * B + x) * 4; l /= sum; h /= sum; for (let c = 0; c < 3; c++) out[o + c] = mix(mix(hd[g + c], hd[g + 4 + c], gu), mix(hd[g + d + c], hd[g + d + 4 + c], gu), gv) * l + h; out[o + 3] = al; }
    return { img: out, side: B };
  };

  // —— 记录：为什么长成这样；是不是见过 ——
  const whyEn = (A, F) => ({ 甲: F.legs.length ? `There ${F.legs.length > 1 ? `are ${F.legs.length} clear lines` : 'is 1 clear line'} in this patch, so it grew ${F.legs.length} pair${F.legs.length > 1 ? 's' : ''} of legs. Its outline follows the light and dark.` : 'There are no clear lines in this patch, so it has no legs. Its outline follows the light and dark.', 节: `${A.long > 1.6 ? 'You drew a long loop, and it grew along the bend' : 'It grew along the longest direction of this patch'}. Dark bands split it into ${(F.rings || [0, 0]).length - 1} segments.`, 星: `There are ${F.n} bright spots around the centre, so it grew ${F.n} arms. Small dark dots became holes.`, 螺: `${A.fine < .035 ? 'This patch is smooth, with hardly any lines. ' : ''}It rolled itself up ${(3.2 + F.prof[8] * 1.3).toFixed(1)} times. The stripes on the shell are your photo, wound in.`, 枝: `The ${A.sign < 0 ? 'cracks' : 'bright veins'} joined up, and the whole network lifted off. Its shape is unchanged.`, 翅: 'Both sides are the same piece of texture, spread along the veins.', 伞: `The dome is the light and dark of this patch, swollen up. The ${F.n} strands below are all lines from here.`, 扇: `It opens from a single point at the bottom, with ${F.n} ribs.`, 团: 'Every bright spot swelled and they crowded together, each with its own mouth.', 羽: 'The longest line became the stem, and the others grew along both sides.', 迹: 'Light and dark in layers, bright high and dark low. It looks more like something left behind than something alive.' })[F.kind];
  const why = (A, F, en) => (en ? whyEn(A, F) : ({ 甲: F.legs.length ? `这一块里有 ${F.legs.length} 道清楚的线，长成了 ${F.legs.length} 对足。轮廓跟着它的明暗走。` : '这一块里没有清楚的线，所以没有足。轮廓跟着它的明暗走。', 节: `${A.long > 1.6 ? '你圈得长，它顺着那道弯长' : '它顺着这一块最长的方向长'}。暗纹把它分成 ${(F.rings || [0, 0]).length - 1} 节。`, 星: `绕着中心有 ${F.n} 处亮，长成了 ${F.n} 个角。暗的小点成了孔。`, 螺: `${A.fine < .035 ? '这一块很匀，没什么线，' : ''}它把自己卷了 ${(3.2 + F.prof[8] * 1.3).toFixed(1)} 圈，壳上的条纹是这块照片被卷进去的样子。`, 枝: `${A.sign < 0 ? '裂缝' : '亮的脉'}连成了一片，整片提了起来。形状一点没改。`, 翅: '左右两边是同一片纹理，沿着翅脉摊开。', 伞: `上面是这一块的明暗鼓起来的，下面垂着 ${F.n} 根，都是这里的线。`, 扇: `从底下的一点往外张开，张出 ${F.n} 道棱。`, 团: '亮的点各自鼓起来，挤成一团，每一颗都有口。', 羽: '最长的那道线成了中间的梗，别的线长在两边。', 迹: '明暗一层一层，亮的高，暗的低。更像留下来的东西，不像活的。' })[F.kind]);
  const mark = (A, F) => ({ kind: F.kind, n: F.n ? F.n / (F.kind === '星' ? 1 : 3) : F.kind === '节' ? Math.round(((F.rings || []).length - 1) / 4) : F.legs.length, v: [A.flow, A.dense * 8, clamp(A.grain / 2), A.sd * 4, clamp(A.fine * 10)].map(x => +x.toFixed(3)) });
  const near = (a, b) => (a.kind !== b.kind || Math.abs(a.n - b.n) > 1 ? 9 : Math.hypot(...a.v.map((x, i) => x - b.v[i])) + Math.abs(a.n - b.n) * .08);
  // —— 两只混一只：骨架像一只，皮、线和胖瘦来自另一只 ——
  const FIXED = ['枝', '迹', '团'], cross = (a, b) => { if (FIXED.includes(a.F.kind)) [a, b] = [b, a]; if (FIXED.includes(a.F.kind)) return null; const F = { ...a.F, prof: a.F.prof.map((v, i) => +((v + b.F.prof[i] * 2) / 3).toFixed(2)) }; if (b.F.legs.length) { F.legs = b.F.legs; F.reach = b.F.reach; } if (F.n && b.F.n) F.n = Math.round((F.n + b.F.n) / 2); return { F, skin: b }; };
  return { KINDS, large, cross, N, M, read, guess, shape, build, why, mark, near };
};
const Grow = growKit();
