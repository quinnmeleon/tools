// 看：一个很小的神经网络（TEED，五万多个数），看过人手描的轮廓，分得出“东西的边”和“布纹、水波、噪点”。
// 全在这台电脑上算，照片不传出去。能开几个 Worker 就分几块一起算，开不了就在页面里算。
const Eye = (() => {
  const brain = () => {
    let W = null, at = 0; const LUT = new Float32Array(8193);
    for (let i = 0; i <= 8192; i++) { const x = (i - 4096) / 256, u = (1 + 1 / (1 + Math.exp(-x))) ** 2; LUT[i] = (x * (u - 1)) / (u + 1); }
    const wake = b => { const H = new Uint16Array(b); W = new Float32Array(H.length); for (let i = 0; i < H.length; i++) { const h = H[i], e = (h >> 10) & 31, m = h & 1023; W[i] = (h >> 15 ? -1 : 1) * (e ? 2 ** (e - 15) * (1 + m / 1024) : (2 ** -14 * m) / 1024); } };
    const take = n => W.subarray(at, (at += n));
    const T = (c, h, w) => ({ c, h, w, v: new Float32Array(c * h * w) });
    const smish = t => { const v = t.v; for (let i = 0; i < v.length; i++) { const x = v[i]; v[i] = x > 15.9 ? 0.6 * x : x < -15.9 ? 0 : LUT[(x * 256 + 4096.5) | 0]; } return t; };
    const conv3 = (t, co, stride = 1, pad = 1) => { // 3×3 卷积
      const { c, h, w } = t, K = take(co * c * 9), B = take(co), pw = w + 2 * pad, ph = h + 2 * pad, P = new Float32Array(c * ph * pw); for (let i = 0; i < c; i++) for (let y = 0; y < h; y++) P.set(t.v.subarray((i * h + y) * w, (i * h + y + 1) * w), (i * ph + y + pad) * pw + pad);
      const oh = Math.floor((ph - 3) / stride) + 1, ow = Math.floor((pw - 3) / stride) + 1, o = T(co, oh, ow), V = o.v;
      for (let n = 0; n < co; n++) { const base = n * oh * ow; V.fill(B[n], base, base + oh * ow);
        for (let i = 0; i < c; i++) { const q = (n * c + i) * 9, a = K[q], b = K[q + 1], d = K[q + 2], e = K[q + 3], f = K[q + 4], g = K[q + 5], j = K[q + 6], k = K[q + 7], l = K[q + 8];
          for (let y = 0; y < oh; y++) { let p = (i * ph + y * stride) * pw, r = p + pw, s = r + pw, z = base + y * ow; for (const end = z + ow; z < end; z++, p += stride, r += stride, s += stride) V[z] += a * P[p] + b * P[p + 1] + d * P[p + 2] + e * P[r] + f * P[r + 1] + g * P[r + 2] + j * P[s] + k * P[s + 1] + l * P[s + 2]; } } }
      return o; };
    const conv1 = (t, co, stride = 1) => { const { c, h, w, v } = t, K = take(co * c), B = take(co), oh = Math.ceil(h / stride), ow = Math.ceil(w / stride), o = T(co, oh, ow); for (let n = 0; n < co; n++) { const base = n * oh * ow; o.v.fill(B[n], base, base + oh * ow); for (let i = 0; i < c; i++) { const f = K[n * c + i]; for (let y = 0; y < oh; y++) { let p = (i * h + y * stride) * w, z = base + y * ow; for (const end = z + ow; z < end; z++, p += stride) o.v[z] += f * v[p]; } } } return o; };
    const grow = (t, k) => { const { c, h, w, v } = t, K = take(c * c * k * k), B = take(c), pad = (k - 2) / 2, H = 2 * h, X = 2 * w, o = T(c, H, X); for (let n = 0; n < c; n++) o.v.fill(B[n], n * H * X, (n + 1) * H * X); // 放大一倍
      for (let i = 0; i < c; i++) for (let n = 0; n < c; n++) for (let a = 0; a < k; a++) for (let b = 0; b < k; b++) { const f = K[((i * c + n) * k + a) * k + b]; for (let y = 0; y < h; y++) { const Y = 2 * y + a - pad; if (Y < 0 || Y >= H) continue; const p = (i * h + y) * w, z = (n * H + Y) * X + b - pad; for (let x = b < pad ? 1 : 0, end = 2 * (w - 1) + b - pad < X ? w : w - 1; x < end; x++) o.v[z + 2 * x] += f * v[p + x]; } } return o; };
    const pool = t => { const { c, h, w, v } = t, H = h >> 1, X = w >> 1, o = T(c, H, X); for (let n = 0; n < c; n++) for (let y = 0; y < H; y++) for (let x = 0; x < X; x++) { let m = -1e9; for (let a = Math.max(0, 2 * y - 1); a <= Math.min(h - 1, 2 * y + 1); a++) for (let b = Math.max(0, 2 * x - 1); b <= Math.min(w - 1, 2 * x + 1); b++) { const q = v[(n * h + a) * w + b]; if (q > m) m = q; } o.v[(n * H + y) * X + x] = m; } return o; };
    const each = (t, m) => { const { c, h, w } = t, K = take(c * m * 9), B = take(c * m), o = T(c * m, h, w), P = new Float32Array((h + 2) * (w + 2)), s = w + 2; for (let i = 0; i < c; i++) { for (let y = 0; y < h; y++) P.set(t.v.subarray((i * h + y) * w, (i * h + y + 1) * w), (y + 1) * s + 1); for (let n = 0; n < m; n++) { const q = (i * m + n) * 9; for (let y = 0; y < h; y++) for (let x = 0, p = y * s, z = ((i * m + n) * h + y) * w; x < w; x++, p++, z++) o.v[z] = B[i * m + n] + K[q] * P[p] + K[q + 1] * P[p + 1] + K[q + 2] * P[p + 2] + K[q + 3] * P[p + s] + K[q + 4] * P[p + s + 1] + K[q + 5] * P[p + s + 2] + K[q + 6] * P[p + 2 * s] + K[q + 7] * P[p + 2 * s + 1] + K[q + 8] * P[p + 2 * s + 2]; } } return o; };
    /** v：蓝绿红三层，已减去平均色；h、w 都是 8 的倍数。返回每一点有多像边，0 到 1。 */
    const look = (v, h, w) => { at = 0;
      const a = smish(conv3(smish(conv3({ c: 3, h, w, v }, 16, 2)), 16)), b = conv3(smish(conv3(a, 32)), 32), side = conv1(a, 32, 2), down = pool(b), pre = conv1(down, 48);
      for (let i = 0; i < side.v.length; i++) side.v[i] += down.v[i]; const d = conv3(smish(conv3(smish(side), 48, 1, 2)), 48, 1, 0); for (let i = 0; i < d.v.length; i++) d.v[i] = 0.5 * (d.v[i] + pre.v[i]);
      const u1 = grow(smish(conv1(a, 1)), 2), u2 = grow(smish(conv1(b, 1)), 2), u3 = grow(smish(conv1(grow(smish(conv1(d, 16)), 4), 1)), 4), n = h * w, all = T(3, h, w); all.v.set(u1.v); all.v.set(u2.v, n); all.v.set(u3.v, 2 * n);
      const x = each(smish(all), 8), sum = T(1, h, w); for (let j = 0; j < 24; j++) for (let i = 0; i < n; i++) sum.v[i] += x.v[j * n + i]; const y = each(smish(x), 1); for (let j = 0; j < 24; j++) for (let i = 0; i < n; i++) sum.v[i] += y.v[j * n + i];
      smish(sum); for (let i = 0; i < n; i++) sum.v[i] = 1 / (1 + Math.exp(-sum.v[i])); return sum.v; };
    return { wake, look };
  };
  const bytes = () => Uint8Array.from(atob(EyeData), c => c.charCodeAt(0)).buffer;
  let crew = null, self0 = null;
  const hire = () => { if (crew) return crew; crew = []; try { const url = URL.createObjectURL(new Blob([`const B=(${brain})();onmessage=e=>{const{b,v,h,w}=e.data;if(b)return B.wake(b);const r=B.look(v,h,w);postMessage(r,[r.buffer])}`], { type: 'text/javascript' })); for (let i = 0; i < Math.max(1, Math.min(4, (navigator.hardwareConcurrency || 2) - 1)); i++) { const w = new Worker(url); w.postMessage({ b: bytes() }); crew.push(w); } } catch { crew = []; } return crew; };
  const ask = (w, m) => new Promise((yes, no) => { w.onmessage = e => yes(e.data); w.onerror = e => { e.preventDefault?.(); no(e); }; w.postMessage(m); });
  /** d：RGBA 像素。返回同样大小的一层，0 到 1。横着切成几条，每条上下多看一点，接缝处看不出来。 */
  const look = async (d, w, h) => {
    const M = [122.679, 116.669, 104.007], X = Math.ceil(w / 8) * 8, Y = Math.ceil(h / 8) * 8, out = new Float32Array(w * h), n = Math.max(1, Math.min(hire().length || 3, Math.floor(Y / 96))), cut = i => Math.round((Y / 8 / n) * i) * 8;
    const part = i => { const a = Math.max(0, cut(i) - 40), b = Math.min(Y, cut(i + 1) + 40), H = b - a, v = new Float32Array(3 * H * X); for (let c = 0; c < 3; c++) for (let y = 0; y < H; y++) for (let x = 0; x < X; x++) v[(c * H + y) * X + x] = d[4 * (Math.min(h - 1, a + y) * w + Math.min(w - 1, x)) + 2 - c] - M[2 - c]; return { v, h: H, w: X, a }; };
    const keep = (i, a, r) => { for (let y = cut(i); y < Math.min(h, cut(i + 1)); y++) for (let x = 0; x < w; x++) out[y * w + x] = r[(y - a) * X + x]; };
    const alone = async () => { if (!self0) { self0 = brain(); self0.wake(bytes()); } for (let i = 0; i < n; i++) { const p = part(i); keep(i, p.a, self0.look(p.v, p.h, p.w)); await new Promise(r => setTimeout(r)); } };
    if (!crew.length) await alone(); else try { await Promise.all(Array.from({ length: n }, async (_, i) => { const p = part(i); keep(i, p.a, await ask(crew[i], { v: p.v, h: p.h, w: p.w })); })); } catch { crew.forEach(w => w.terminate()); crew = []; await alone(); }
    return out; };
  return { look };
})();
