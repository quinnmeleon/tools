// 线怎么画。几股铅笔线互相绞着，分开又合上，中间露出纸；转弯的地方笔压得重；两头收尖。线要虚实相间。
const Line = (() => {
  const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), dice = s => () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const N = Float32Array.from({ length: 4096 }, dice(11)), at = i => N[i & 4095];
  const hill = (t, s) => { const i = Math.floor(t), u = t - i, o = s * 131 + i; return at(o) + (at(o + 1) - at(o)) * u * u * (3 - 2 * u); };
  const masks = new Map(), dyed = new Map();
  const mask = z => { // 纸有纹，铅笔填不满
    if (!masks.has(z)) { const c = document.createElement('canvas'), n = (c.width = c.height = 256), x = c.getContext('2d'), d = x.createImageData(n, n), rnd = dice(5), big = Float32Array.from({ length: n * n }, rnd);
      for (let i = 0; i < n * n; i++) { const X = i % n, Y = (i - X) / n; d.data[4 * i + 3] = 255 * clamp((0.62 * big[Math.floor(Y / z) * n + Math.floor(X / z)] + 0.38 * rnd() - 0.04) * 1.9) ** 0.9; } x.putImageData(d, 0, 0); masks.set(z, c); }
    return masks.get(z); };
  const graphite = (g, z, rgb) => { const key = z + ':' + rgb.join(); let p = dyed.get(key);
    if (!p) { const c = document.createElement('canvas'), x = c.getContext('2d'); c.width = c.height = 256; x.drawImage(mask(z), 0, 0); x.globalCompositeOperation = 'source-in'; x.fillStyle = `rgb(${rgb.join()})`; x.fillRect(0, 0, 256, 256); if (dyed.size > 220) dyed.delete(dyed.keys().next().value); p = g.createPattern(c, 'repeat'); dyed.set(key, p); } else if (dyed.size > 160) { dyed.delete(key); dyed.set(key, p); } return p; }; // 最久没用的先扔，别一次全清：清了每一帧都要重新调色，会卡
  // 变色：每条线自己挑几种颜色、自己的快慢，几股之间也错开，所以没有两条变得一样
  const hsl = (h, s, l) => { h = ((h % 360) + 360) % 360; const f = n => { const k = (n + h / 30) % 12; return Math.round(255 * (l - s * Math.min(l, 1 - l) * Math.max(-1, Math.min(k - 3, 9 - k, 1)))); }; return [f(0), f(8), f(4)]; };
  const COATS = {
    cold: r => Array.from({ length: 4 }, () => hsl(150 + 135 * r(), 0.35 + 0.55 * r(), 0.2 + 0.32 * r())),
    warm: r => Array.from({ length: 4 }, () => hsl(-38 + 82 * r(), 0.5 + 0.45 * r(), 0.27 + 0.27 * r())),
    rainbow: r => { const a = 360 * r(), way = r() < 0.5 ? -1 : 1; return Array.from({ length: 7 }, (_, i) => hsl(a + (way * i * 360) / 7, 0.66, 0.38 + 0.1 * r())); },
    random: r => Array.from({ length: 2 + Math.floor(4 * r()) }, () => (r() < 0.16 ? [22, 22, 24] : hsl(360 * r(), 0.25 + 0.55 * r(), 0.16 + 0.42 * r()))),
  };
  const coat = l => (l.coat ??= { c: COATS[l.ink.slice(5)](dice(l.seed * 7 + 1)), pace: 45 + 330 * dice(l.seed * 3 + 2)() ** 1.5, apart: dice(l.seed + 9)() * 1.3 });
  const colour = (l, s, k) => { if (l.ink === 'ink') return [22, 22, 24]; if (l.ink === 'white') return [250, 250, 250]; if (l.ink[0] === '#') return [1, 3, 5].map(i => parseInt(l.ink.slice(i, i + 2), 16));
    const { c, pace, apart } = coat(l), n = c.length, t = s / pace + 0.9 * hill(s / 130, l.seed) + k * apart, i = Math.floor(t), u = Math.round(clamp((t - i) * 1.5 - 0.25) * 6) / 6, a = c[i % n], b = c[(i + 1) % n]; return a.map((v, q) => Math.round((v + (b[q] - v) * u) / 12) * 12); };
  const make = (ink, pale = 1) => ({ x: [], y: [], e: [], o: [], s: [], t: [], seed: Math.floor(Math.random() * 3000), many: 3 + Math.floor(Math.random() * 3), ink, pale });
  const add = (l, x, y, e, o) => { const n = l.x.length; l.s.push(n ? l.s[n - 1] + Math.hypot(x - l.x[n - 1], y - l.y[n - 1]) : 0); l.x.push(x); l.y.push(y); l.e.push(e); l.o.push(o); l.t.push(self.now); };
  const seal = l => { for (const k of ['x', 'y', 'e', 'o', 's', 't']) if (Array.isArray(l[k])) l[k] = Float32Array.from(l[k]); }; // 画完的线换成紧凑的存法，画几个小时也不占内存
  /** 从第 a 点画到第 b 点。D：放大多少。sway(i)：这一点此刻往旁边让开多少。 */
  const draw = (g, D, l, a, b, sway) => {
    const n = l.x.length; b = Math.min(b, n - 1); if (b <= a) return;
    if (l.ink.startsWith('skin') && b - a > 12) { for (let i = a; i < b;) { const j = Math.min(b, (Math.floor(i / 12) + 1) * 12); draw(g, D, l, i, j, sway); i = j; } return; }
    if (b - a > 240) { for (let i = a; i < b;) { const j = Math.min(b, (Math.floor(i / 240) + 1) * 240); draw(g, D, l, i, j, sway); i = j; } return; } // 很长的线分段画
    const no = i => { const A = Math.max(0, i - 1), B = Math.min(n - 1, i + 1), dx = l.x[B] - l.x[A], dy = l.y[B] - l.y[A], q = Math.hypot(dx, dy) || 1; return [-dy / q, dx / q]; };
    const bend = i => { const A = Math.max(0, i - 2), B = Math.min(n - 1, i + 2), ax = l.x[i] - l.x[A], ay = l.y[i] - l.y[A], bx = l.x[B] - l.x[i], by = l.y[B] - l.y[i]; return Math.atan2(ax * by - ay * bx, ax * bx + ay * by); };
    const C = [], sd = l.seed; let N0 = no(a), T0 = bend(a), W0 = sway ? sway(a) : 0;
    for (let j = a; j <= b; j++) {
      const J = Math.min(n - 1, j + 1), m = j < b ? Math.max(1, Math.round((l.s[J] - l.s[j]) / 1.7)) : 1, N1 = no(J), T1 = bend(J), W1 = sway ? sway(J) : 0;
      for (let k = 0; k < m; k++) {
        const t = k / m, mix = (p, q) => p + (q - p) * t, s = mix(l.s[j], l.s[J]), e = mix(l.e[j], l.e[J]), nx = mix(N0[0], N1[0]), ny = mix(N0[1], N1[1]), w = mix(W0, W1), open = clamp((hill(s / 62, sd) - 0.24) * 1.8), o = mix(l.o[j], l.o[J]);
        C.push({ x: mix(l.x[j], l.x[J]) + nx * w, y: mix(l.y[j], l.y[J]) + ny * w, nx, ny, e, s, turn: mix(T0, T1), open, phase: s * 0.023 + 4.4 * hill(s / 105, sd + 3) + sd, wide: Math.max(0, e - 0.45) * (0.3 + 1.6 * open) * o });
      }
      N0 = N1; T0 = T1; W0 = W1;
    }
    if (C.every(c => c.e < 0.1)) return;
    const z = Math.max(1, Math.round(D * 0.8));
    for (let k = 0; k < l.many; k++) {
      g.fillStyle = graphite(g, z, colour(l, l.s[a - (a % 12)], k));
      const O = C.map(c => c.wide * Math.sin(c.phase + (6.283 * k) / l.many + 1.5 * (hill(c.s / 43, sd + 10 + k) - 0.5)) + c.e * 0.45 * (hill(c.s / 17, sd + 20 + k) - 0.5) + 0.9 * (hill(c.s / 5.5, sd + 30 + k) - 0.5));
      const press = C.map((c, i) => Math.max(clamp((hill(c.s / 24, sd + 60 + k) - 0.58) * 2.8), clamp((Math.abs(c.turn) - 0.25) * 1.3) * (Math.sign(c.turn) * O[i] <= 0 || !k ? 1 : 0.35), (1 - c.open) * 0.2) * clamp(c.e / 0.7));
      const there = C.map(c => (k ? clamp((c.e - 0.5 - 0.22 * k) * 2.6) * clamp(hill(c.s / 58, sd + 70 + k) * 2.6 - 0.35) : clamp(c.e * 1.6)));
      const stroke = (w, rough, alpha) => {
        let on = -1; g.globalAlpha = alpha * l.pale;
        const edge = (i, q) => { const c = C[i], v = O[i] + q * (w[i] / 2 + (at(Math.round(c.s / 1.7) * 3 + sd + 97 * k + 1200 * (q + 1)) - 0.5) * Math.min(w[i], rough + 0.24 * w[i])); g.lineTo((c.x + c.nx * v) * D, (c.y + c.ny * v) * D); };
        for (let i = 0; i <= C.length; i++) { const go = i < C.length && w[i] > 0.1; if (go && on < 0) on = i; else if (!go && on >= 0) { if (i - on > 1) { g.beginPath(); for (let j = on; j < i; j++) edge(j, 1); for (let j = i - 1; j >= on; j--) edge(j, -1); g.fill(); } on = -1; } }
      };
      stroke(C.map((c, i) => there[i] * (0.8 + 0.07 * c.e + press[i] * (0.3 + 0.42 * c.e))), 0.7, 0.72);
      stroke(C.map((c, i) => there[i] * (press[i] < 0.12 ? 0 : 0.2 + press[i] * (0.3 + 0.36 * c.e))), 0.6, 0.95);
    }
    g.globalAlpha = 1;
  };
  /** 线实际铺到哪里。画久了，绞着的几股会甩到页面外面很远。回 [左, 上, 宽, 高]；没怎么超出，就是页面本身。 */
  const reach = (lines, [w, h]) => {
    let x0 = 0, y0 = 0, x1 = w, y1 = h; const far = Math.max(w, h);
    for (const l of lines) { const n = l.x.length; for (let i = 1; i < n - 1; i += 2) { const o = l.o[i], e = l.e[i]; if (o * e < 14) continue; const s = l.s[i], open = clamp((hill(s / 62, l.seed) - 0.24) * 1.8), r = Math.max(0, e - 0.45) * (0.3 + 1.6 * open) * o; if (r < 14) continue;
      const dx = l.x[i + 1] - l.x[i - 1], dy = l.y[i + 1] - l.y[i - 1], q = Math.hypot(dx, dy) || 1, p = s * 0.023 + 4.4 * hill(s / 105, l.seed + 3) + l.seed;
      for (let k = 0; k < l.many; k++) { const v = r * Math.sin(p + (6.283 * k) / l.many + 1.5 * (hill(s / 43, l.seed + 10 + k) - 0.5)), x = l.x[i] - (dy / q) * v, y = l.y[i] + (dx / q) * v; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; } } }
    if (Math.max(-x0, -y0, x1 - w, y1 - h) < far * 0.04) return [0, 0, w, h];
    x0 = Math.max(-far, x0 - 24); y0 = Math.max(-far, y0 - 24); x1 = Math.min(w + far, x1 + 24); y1 = Math.min(h + far, y1 + 24); return [x0, y0, x1 - x0, y1 - y0];
  };
  /** now：画到第几秒了，每个点都记下来，存视频时照着重放。 */
  const self = { make, add, seal, draw, reach, hill, clamp, now: 0 }; return self;
})();
