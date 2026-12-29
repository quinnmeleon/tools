'use strict';
// 像素画法。所有东西先用普通画布线条画在很小的画布上，再压到同一套颜色里（quantise），
// 过渡处用 4×4 网点拌开，所以会有马赛克颗粒。换颜色只改 INK。
const INK = {
  night: '#1c1e30', deep: '#2b3150', blue: '#47557d', blue2: '#6c7ea4', blue3: '#9dabc4', blue4: '#c6cfda',
  soot: '#3b2f3b', clay0: '#5f3d46', clay: '#935d5e', clay2: '#b97f77', clay3: '#d4a59a', clay4: '#e8cbc0',
  moss0: '#29362f', moss1: '#45543f', moss: '#6b7a51', moss2: '#929f6e', moss3: '#b9c295', moss4: '#d8dcba',
  brass: '#7d653d', gold: '#b3934f', gold2: '#d3b872', gold3: '#e8d79f', gold4: '#f3ebcb',
  ash0: '#53545f', ash1: '#83858c', ash2: '#abaeb0', ash3: '#cdd0cf', ash4: '#e6e7e5',
  teal: '#3f7a78', teal2: '#79b0a2', plum: '#6b4f7c', plum2: '#a588ad'
};
const Art = (() => {
  const make = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
  const pen = c => c.getContext('2d', { willReadFrequently: true });
  const rgb = Object.values(INK).map(h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)));
  const near = new Uint8Array(32768).fill(255); // 15 位颜色 → 色板里最近的一个
  const nearest = (r, g, b) => {
    const key = (r >> 3) << 10 | (g >> 3) << 5 | b >> 3; if (near[key] < 255) return rgb[near[key]];
    let best = 0, low = 1e9; rgb.forEach((p, i) => { const m = (r + p[0]) / 2, a = r - p[0], q = g - p[1], z = b - p[2], d = (2 + m / 256) * a * a + 4 * q * q + (3 - m / 256) * z * z; if (d < low) { low = d; best = i; } });
    near[key] = best; return rgb[best];
  };
  const DOT = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map(v => (v + .5) / 16 - .5);
  const clamp = v => v < 0 ? 0 : v > 255 ? 255 : v;
  /** 压到色板。mix 是网点强度；edge 给剪影描一圈边。 */
  function quantise(ctx, w, h, mix = 26, edge) {
    const im = ctx.getImageData(0, 0, w, h), d = im.data, solid = new Uint8Array(w * h);
    for (let i = 0, p = 0; p < solid.length; p++, i += 4) {
      if (d[i + 3] < 120) { d[i + 3] = 0; continue; }
      solid[p] = 1; const n = DOT[(p % w & 3) + ((p / w & 3) << 2)] * mix, q = nearest(clamp(d[i] + n), clamp(d[i + 1] + n), clamp(d[i + 2] + n));
      d[i] = q[0]; d[i + 1] = q[1]; d[i + 2] = q[2]; d[i + 3] = 255;
    }
    if (edge) { const e = [1, 3, 5].map(i => parseInt(edge.slice(i, i + 2), 16));
      for (let y = 0, p = 0; y < h; y++) for (let x = 0; x < w; x++, p++) if (!solid[p] && ((x && solid[p - 1]) || (x < w - 1 && solid[p + 1]) || (y && solid[p - w]) || (y < h - 1 && solid[p + w]))) { d[p * 4] = e[0]; d[p * 4 + 1] = e[1]; d[p * 4 + 2] = e[2]; d[p * 4 + 3] = 255; } }
    ctx.putImageData(im, 0, 0);
  }
  const hash = (x, y = 0) => { let n = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263); n = Math.imul(n ^ n >>> 13, 1274126177); return ((n ^ n >>> 16) >>> 0) / 4294967296; };
  const wave = (x, s = 0) => Math.sin(x * .031 + s) * .5 + Math.sin(x * .083 + s * 2.3) * .3 + Math.sin(x * .19 + s * 4.1) * .2;

  const oval = (c, x, y, a, b, f, q = 0) => { c.fillStyle = f; c.beginPath(); c.ellipse(x, y, Math.max(.1, a), Math.max(.1, b), q, 0, 7); c.fill(); };
  const poly = (c, pts, f) => { c.fillStyle = f; c.beginPath(); pts.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y)); c.closePath(); c.fill(); };
  const line = (c, pts, f, w = 1) => { c.strokeStyle = f; c.lineWidth = w; c.lineCap = c.lineJoin = 'round'; c.beginPath(); pts.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y)); c.stroke(); };
  const curl = (x, y, r, turns = 1.6, from = 0, dir = 1) => Array.from({ length: 34 }, (_, i) => { const u = i / 33, a = from + dir * u * turns * 6.283; return [x + Math.cos(a) * r * (1 - u * .93), y + Math.sin(a) * r * (1 - u * .93)]; });
  const ball = (c, x, y, r, a, b, d) => { const g = c.createRadialGradient(x - r * .35, y - r * .45, r * .1, x, y, r * 1.1); g.addColorStop(0, a); g.addColorStop(.55, b); g.addColorStop(1, d); return g; };
  const fall = (c, y0, y1, ...f) => { const g = c.createLinearGradient(0, y0, 0, y1); f.forEach((v, i) => g.addColorStop(i / (f.length - 1), v)); return g; };

  /** 全园共用的眼睛：螺旋眼珠，三根短粗的下睫毛。lid 0 睁 1 闭。 */
  function eye(c, x, y, r, look = [0, 0], lid = 0, iris = INK.teal2, lash = INK.plum) {
    for (const k of [-1, 0, 1]) line(c, [[x + k * r * .55, y + r * .8], [x + k * r * .8, y + r * 1.42]], lash, Math.max(1, r * .22));
    oval(c, x, y, r + .6, r + .6, INK.night); if (lid > .8) { oval(c, x, y, r, r, INK.clay3); line(c, [[x - r, y + r * .1], [x, y + r * .45], [x + r, y + r * .1]], INK.night, 1); return; }
    oval(c, x, y, r, r, INK.ash4); const ix = x + look[0] * r * .34, iy = y + look[1] * r * .34;
    oval(c, ix, iy, r * .62, r * .62, iris); if (r > 4.5) line(c, curl(ix, iy, r * .52, 1.5, x), INK.deep, 1); oval(c, ix, iy, Math.max(.9, r * .24), Math.max(.9, r * .24), INK.night);
    if (r > 3) { c.fillStyle = INK.gold4; c.fillRect(Math.round(ix - r * .4), Math.round(iy - r * .5), 1, 1); }
    if (lid > 0) { c.save(); c.beginPath(); c.arc(x, y, r + .6, 0, 7); c.clip(); c.fillStyle = INK.clay2; c.fillRect(x - r - 1, y - r - 1, r * 2 + 2, (r * 2 + 2) * lid); c.restore(); }
  }
  /** 嘴：k 是张开多少。牙长短不一。 */
  function mouth(c, x, y, w, h, k, teeth = 5, lip = INK.clay0) {
    const o = Math.max(1, h * k); oval(c, x, y, w / 2 + 1.4, o / 2 + 1.4, lip); oval(c, x, y, w / 2, o / 2, INK.night);
    if (k > .45) oval(c, x, y + o * .28, w * .28, o * .16, INK.clay);
    if (k > .15) for (let i = 0; i < teeth; i++) { const u = (i + .5) / teeth * 2 - 1, tx = x + u * w * .42, top = y - Math.sqrt(Math.max(0, 1 - u * u * .8)) * o / 2, l = Math.min(o * .55, 2 + hash(i, w | 0) * 3.4); poly(c, [[tx - 1.3, top], [tx + 1.3, top], [tx + (hash(i, 9) - .5) * 1.6, top + l]], INK.gold4); }
  }
  return { make, pen, quantise, hash, wave, oval, poly, line, curl, ball, fall, eye, mouth };
})();
