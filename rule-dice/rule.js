'use strict';
/* 颜色搬家的规则。一步里，有重量的点和它要去的方向上那个紧挨着的、没重量的点换位置，别的什么都不做。
   所以颜色一个不多、一个不少，只是换了地方。
   写成一个函数，是因为“再来一遍”要把它整个搬进后台线程里用。 */
const RuleMaker = () => {
  // 每种颜色怎么算重量。数大于 14 才算有重量。
  const KINDS = {
    green: (r, g, b) => g * 2 - r - b, red: (r, g, b) => r * 2 - g - b, blue: (r, g, b) => b * 2 - r - g,
    light: (r, g, b) => .299 * r + .587 * g + .114 * b - 128, dark: (r, g, b) => 128 - (.299 * r + .587 * g + .114 * b),
    vivid: (r, g, b) => Math.max(r, g, b) - Math.min(r, g, b) - 40, skin: (r, g, b) => r > g + 12 && g > b + 4 && r > 90 ? r - g + 30 : -40
  };
  /** 从画面上吸来的一种颜色：越像它越重。色相比明暗要紧。 */
  const like = ([R, G, B]) => { const L = (R + G + B) / 3; return (r, g, b) => { const l = (r + g + b) / 3, d = l - L, x = r - l - (R - L), y = g - l - (G - L), z = b - l - (B - L); return 58 - Math.sqrt((x * x + y * y + z * z) * 2 + d * d * .35); }; };
  const dice = seed => { let s = seed | 0; return () => { s = s + 0x6d2b79f5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; };
  const blur = (a, w, h) => { // 轻轻糊一下（1.2），免得一个个噪点各走各的
    const k = [.3329, .2352, .0830, .0146, .0013].map((v, i, l) => v / (l[0] + 2 * (l[1] + l[2] + l[3] + l[4]))), t = new Float32Array(a.length), at = (i, n) => i < 0 ? -i : i >= n ? 2 * n - 2 - i : i;
    for (let y = 0; y < h; y++) for (let x = 0, o = y * w; x < w; x++) { let v = a[o + x] * k[0]; for (let i = 1; i < 5; i++) v += (a[o + Math.max(0, at(x - i, w))] + a[o + Math.max(0, at(x + i, w))]) * k[i]; t[o + x] = v; }
    for (let y = 0; y < h; y++) for (let x = 0, o = y * w; x < w; x++) { let v = t[o + x] * k[0]; for (let i = 1; i < 5; i++) v += (t[Math.max(0, at(y - i, h)) * w + x] + t[Math.max(0, at(y + i, h)) * w + x]) * k[i]; a[o + x] = v; }
    return a; };
  /** 谁有重量。px 是 RGBA 一个点一个 32 位数。返回 {heavy, share}，share 是这张图里有多少点算得上。 */
  function weigh(px, w, h, what, much, seed) {
    const f = Array.isArray(what) ? like(what) : KINDS[what], n = w * h, a = new Float32Array(n), R = dice(seed), heavy = new Uint8Array(n); let c = 0;
    for (let i = 0; i < n; i++) { const p = px[i]; a[i] = f(p & 255, p >> 8 & 255, p >> 16 & 255); } blur(a, w, h);
    for (let i = 0; i < n; i++) { if (a[i] + Math.sqrt(-2 * Math.log(R() + 1e-9)) * Math.cos(6.2832 * R()) * 3 > 14) { c++; if (much >= 1 || R() < much) heavy[i] = 1; } }
    return { heavy, share: c / n };
  }
  /** 开始搬。返回 go(步数)，直接改 px 和 heavy。 */
  function mover(px, heavy, w, h, way, seed) {
    const R = dice(seed ^ 0x51ed), up = way === 'up' || way === 'down', len = up ? h : w, wide = up ? w : h, s = { down: w, up: -w, right: 1, left: -1 }[way], t = up ? 1 : w, o = way === 'up' ? (h - 1) * w : way === 'left' ? w - 1 : 0;
    // 每一列有自己的摩擦，有快有慢
    const raw = Array.from({ length: wide }, () => R() * .75 + .2), rub = new Uint32Array(wide); for (let i = 0; i < wide; i++) { let v = 0; for (let j = -4; j < 5; j++) v += raw[i + j] || 0; rub[i] = v / 9 * 4294967295; }
    let n = 0, q = (seed | 1) >>> 0;
    const swap = (a, b) => { const v = px[a]; px[a] = px[b]; px[b] = v; heavy[a] = 0; heavy[b] = 1; };
    const one = () => { n++; const odd = n & 1;
      const pass = (p, k) => { if (heavy[p] && !heavy[p + s]) { q ^= q << 13; q ^= q >>> 17; q ^= q << 5; if (q >>> 0 < rub[k]) swap(p, p + s); } };
      if (up) for (let i = odd; i < len - 1; i += 2) for (let j = 0, p = o + i * s; j < wide; j++, p++) pass(p, j);
      else for (let j = 0; j < wide; j++) for (let i = odd, p = o + j * t + i * s; i < len - 1; i += 2, p += 2 * s) pass(p, j);
      if (n % 6 === 0) { const e = R() < .5 ? -t : t; for (let i = 0; i < len - 1; i++) for (let j = 3; j < wide - 2; j += 2) { const p = o + i * s + j * t; if (heavy[p] && heavy[p + s] && !heavy[p + s + e]) { q ^= q << 13; q ^= q >>> 17; q ^= q << 5; if (q >>> 0 < 1503238553) swap(p, p + s + e); } } } }; // 堵住了，偶尔往旁边滑一格
    return k => { while (k-- > 0) one(); return n; };
  }
  return { KINDS: Object.keys(KINDS), WAYS: ['up', 'down', 'left', 'right'], weigh, mover, dice };
};
const Rule = RuleMaker();
