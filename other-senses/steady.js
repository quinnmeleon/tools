// 手会抖。这里用一张很小的图估计镜头挪了多少，让记忆跟着地方走，而不是跟着屏幕走。
// 顺便记住见过的颜色（“失明”用）。
const Steady = () => {
  let W = 72, H = 40, big, small, bx, sx, ref = null, base = [0, 0], o = [0, 0], vel = [0, 0], age = 0, gain = 1, refMean = 1, bad = 0;
  const mk = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d', { willReadFrequently: true })]; };
  const at = (a, x, y) => { x = Math.max(0, Math.min(W - 1.001, x)); y = Math.max(0, Math.min(H - 1.001, y)); const i = x | 0, j = y | 0, u = x - i, v = y - j, k = j * W + i; return (a[k] * (1 - u) + a[k + 1] * u) * (1 - v) + (a[k + W] * (1 - u) + a[k + W + 1] * u) * v; };
  const err = (C, g, dx, dy, step) => { let s = 0, n = 0; for (let y = 4; y < H - 4; y += step) for (let x = 4; x < W - 4; x += step) { const X = x - dx, Y = y - dy; if (X < 0 || Y < 0 || X > W - 2 || Y > H - 2) continue; s += Math.min(0.15, Math.abs(at(C, X, Y) * g - ref[y * W + x])); n++; } return n > 20 ? s / n : 1; };
  const solve = (C, g, d) => { // 一步步挪到对得上为止；对不上的像素（动的东西）少听它的
    for (let it = 0; it < 7; it++) {
      let a = 1e-4, b = 0, c = 1e-4, p = 0, q = 0;
      for (let y = 2; y < H - 2; y++) for (let x = 2; x < W - 2; x++) { const X = x - d[0], Y = y - d[1]; if (X < 1 || Y < 1 || X > W - 3 || Y > H - 3) continue; const e = at(C, X, Y) * g - ref[y * W + x], gx = (at(C, X + 1, Y) - at(C, X - 1, Y)) * g / 2, gy = (at(C, X, Y + 1) - at(C, X, Y - 1)) * g / 2, w = 1 / (1 + (e / 0.03) ** 2); a += w * gx * gx; b += w * gx * gy; c += w * gy * gy; p += w * gx * e; q += w * gy * e; }
      const D = a * c - b * b; if (D < 1e-7) break; const ux = Math.max(-1.5, Math.min(1.5, (c * p - b * q) / D)), uy = Math.max(-1.5, Math.min(1.5, (a * q - b * p) / D)); d[0] += ux; d[1] += uy; if (Math.abs(ux) + Math.abs(uy) < 0.01) break;
    } return d; };
  const mean = a => { let s = 0; for (const v of a) s += v; return s / a.length; };
  let rgb = null;
  const look = (video, dt) => { // 返回 {off 镜头挪到哪, gain 明暗补偿, speed, cut 换了场景}
    const vw = video.videoWidth || video.width, vh = video.videoHeight || video.height, k = 72 / Math.max(vw, vh), nw = Math.max(24, Math.round(vw * k)), h = Math.max(24, Math.round(vh * k)); // 长边 72 格，竖着拍也一样快
    if (nw !== W || h !== H || !small) { W = nw; H = h; [big, bx] = mk(W * 3, H * 3); [small, sx] = mk(W, H); ref = null; }
    bx.drawImage(video, 0, 0, W * 3, H * 3); sx.imageSmoothingQuality = 'high'; sx.drawImage(big, 0, 0, W, H); rgb = sx.getImageData(0, 0, W, H).data;
    const C = new Float32Array(W * H); for (let i = 0, k = 0; i < C.length; i++, k += 4) C[i] = (rgb[k] * 0.3 + rgb[k + 1] * 0.59 + rgb[k + 2] * 0.11) / 255;
    const m = Math.max(0.01, mean(C)), out = { off: null, gain, speed: 0, cut: false };
    if (!ref) { ref = C; refMean = m; o = [0, 0]; gain = 1; out.gain = 1; out.cut = true; out.off = [...base]; return out; }
    const g = refMean / m; let d = [o[0] + vel[0], o[1] + vel[1]], e = err(C, g, d[0], d[1], 2);
    if (e > 0.035) { let best = [e, d]; for (let y = -6; y <= 6; y += 2) for (let x = -8; x <= 8; x += 2) { const t = err(C, g, o[0] + x, o[1] + y, 3); if (t < best[0] - 0.002) best = [t, [o[0] + x, o[1] + y]]; } d = best[1]; }
    d = solve(C, g, d); e = err(C, g, d[0], d[1], 2); const stay = err(C, g, o[0], o[1], 2); if (stay <= e * 1.04 + 0.0004) d = [...o];
    vel = [(d[0] - o[0]) * 0.7, (d[1] - o[1]) * 0.7]; out.speed = Math.hypot(d[0] - o[0], d[1] - o[1]) / W;
    if (e > 0.085 || g > 2.2 || g < 0.45) bad++; else bad = 0;
    if (bad > 1) { base = [base[0] + d[0] / W, base[1] + d[1] / H]; ref = C; refMean = m; o = [0, 0]; vel = [0, 0]; gain = 1; bad = 0; age = 0; out.cut = true; out.gain = 1; out.off = [...base]; return out; }
    o = d; age += dt; out.gain = gain * g; out.off = [base[0] + o[0] / W, base[1] + o[1] / H];
    if (Math.abs(o[0]) > W * 0.14 || Math.abs(o[1]) > H * 0.14 || age > 8) { base = out.off; gain = out.gain; gain += (1 - gain) * 0.15; ref = C; refMean = m; o = [0, 0]; age = 0; }
    return out; };

  // —— 颜色的记忆：8×8×8 格，每格记着看了多久
  const N = 8, KEY = 'other-senses-seen', tex = new Uint8Array(N ** 3); let seen = new Float32Array(N ** 3), bored = 0, raw = null, prey = [0.5, 0.5, 0.2], bred = 0, miss = 0, lo = 0, hi = 0, own = false, saved = 0;
  const wake = () => { try { const s = JSON.parse(localStorage.getItem(KEY)); if (s?.seen?.length === N ** 3) { const k = 0.5 ** ((Date.now() - s.at) / 432e6); seen = Float32Array.from(s.seen, v => v * k); } } catch {} };
  const keep = () => { try { localStorage.setItem(KEY, JSON.stringify({ at: Date.now(), seen: Array.from(seen, v => Math.round(v * 100) / 100) })); } catch {} };
  const source = mine => { if (own) keep(); own = mine; bred = 0; seen = new Float32Array(N ** 3); bored = 0; lo = hi = 0; ref = null; if (mine) wake(); };
  const forget = () => { bred = 0; seen = new Float32Array(N ** 3); bored = 0; lo = hi = 0; if (own) try { localStorage.removeItem(KEY); } catch {} };
  const learn = (dt, cut) => { // 越常见的颜色，新鲜度越低；总留着最不常见的那一点
    if (!rgb) return; if (cut) { bored *= 0.55; bred *= 0.3; } bored += dt; const n = W * H, near = (k, go) => { let i = 0, X = [0, 0, 0], U = [0, 0, 0]; for (; i < 3; i++) { const x = Math.max(0, Math.min(N - 1.001, (rgb[k + i] / 255) * N - 0.5)); X[i] = x | 0; U[i] = x - X[i]; } // 摊给相邻的几格，边界才不会花
      for (i = 0; i < 8; i++) { const a = i & 1, b = (i >> 1) & 1, c = i >> 2; go(X[0] + a + (X[1] + b) * N + (X[2] + c) * N * N, (a ? U[0] : 1 - U[0]) * (b ? U[1] : 1 - U[1]) * (c ? U[2] : 1 - U[2])); } };
    const add = (dt * 40) / n; for (let k = 0; k < n * 4; k += 4) near(k, (i, u) => (seen[i] += add * u));
    let top = 1; for (const v of seen) if (v > top) top = v; const f = v => 1 - Math.log1p(v * 4) / Math.log1p(top * 4); for (let i = 0; i < seen.length; i++) tex[i] = f(seen[i]) * 255;
    const list = new Uint8Array(n); for (let k = 0; k < n; k++) { let s = 0; near(k * 4, (i, u) => (s += tex[i] * u)); list[k] = s; } raw = list.slice(); list.sort();
    const q = 0.93 * (1 - Math.exp(-bored / 14)), a = list[(q * 0.9 * (n - 1)) | 0] / 255, b = list[Math.min(n - 1, (Math.min(0.985, q * 1.05) * (n - 1)) | 0)] / 255, s = Math.min(1, dt * 1.5);
    lo += (a - lo) * s; hi += (Math.max(b, a + 0.06) - hi) * s; { // 找画面里最少见、又在动的那一块（“繁殖”用）
      const B = 6, q = new Float32Array(Math.ceil(W / B) * Math.ceil(H / B)), bw = Math.ceil(W / B); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) q[((y / B) | 0) * bw + ((x / B) | 0)] += Math.max(0, raw[y * W + x] / 255 - hi);
      let m = -1, best = 0; q.forEach((v, i) => { const x = ((i % bw) + 0.5) * B / W, y = (((i / bw) | 0) + 0.5) * B / H, k = v * (1 + 1.2 * Math.exp(-((x - prey[0]) ** 2 + (y - prey[1]) ** 2) * 60)) * (1 - 0.5 * Math.hypot(x - 0.5, y - 0.5)); if (k > best) { best = k; m = i; } });
      if (m >= 0 && best > 0.8) { let X = ((m % bw) + 0.5) * B, Y = (((m / bw) | 0) + 0.5) * B; for (let it = 0; it < 4; it++) { let a = 0, b = 0, c = 0; for (let y = Math.max(0, (Y - 9) | 0); y < Math.min(H, Y + 9); y++) for (let x = Math.max(0, (X - 9) | 0); x < Math.min(W, X + 9); x++) { const v = Math.max(0, raw[y * W + x] / 255 - hi); a += v; b += v * x; c += v * y; } if (a > 0) { X = b / a; Y = c / a; } } const jump = Math.hypot(X / W - prey[0], Y / H - prey[1]) > 0.2, k = jump ? 1 : Math.min(1, dt * 9); if (jump && ++miss < 12 && bred) ; else { miss = 0; prey[0] += (X / W - prey[0]) * k; prey[1] += (Y / H - prey[1]) * k; } bred += dt; } }
    saved += dt; if (own && saved > 6) { saved = 0; keep(); } };
  return { look, learn, source, forget, tex, N, get grid() { return rgb && { data: rgb, w: W, h: H }; }, get edge() { return [lo, hi]; }, prey, get bred() { return bred; }, get bored() { return bored; } };
};
