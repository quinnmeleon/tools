'use strict';
// 园区的画面：天、地层、洞、水池画一次；怪东西一秒八拍地动。坐标都是像素格，地面 y=0。
const Scene = (() => {
  const { make, pen, quantise, hash, wave, oval, poly, line, curl, fall } = Art, I = INK, BEAT = 125, STAGE = ['raw', 'process', 'work'];
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  let canvas, ctx, layer, base, W, H, S, cx, gy, tall, pool, spots = [], t = 20, look = [0, 0], ptr = null, rings = [], bits = [], lab = 13, fx = 1, fy = 1, floats = [], hold = null, last = 0, paused = false, moth, worm;
  const X = x => Math.round(cx + x), Y = y => Math.round(gy + y);

  // —— 不动的部分
  const inPool = (x, y) => { const { x: px, y: a, w, h } = pool; if (y < a || y > a + h) return false; const u = (y - a) / h, half = w / 2 - Math.pow(u, 5) * 26 + wave(y * 3, 4) * 2.4 + wave(y * 9, 2); return Math.abs(x - px) < half; };
  const holes = () => spots.filter(s => s.y > 0).map(s => { const q = Creatures.all[s.f.look]; return { x: s.x, y: s.y, a: Math.min(q.w / 2 + 10, tall && q.w < 100 ? 47 : 88), h: q.h + (tall ? 14 : 17) }; });
  const inHole = (h, x, y) => { const d = y - h.y; if (d > lab || d < -h.h) return false; const u = d < 0 ? -d / h.h : 0, half = h.a * Math.pow(1 - Math.pow(u, 3.2), .5) + wave(y * 4 + h.x, h.y) * 2.6; return Math.abs(x - h.x) < half - (d > lab - 3 ? (d - lab + 3) * 3 : 0); };
  const hollowAt = (x, y) => inPool(x, y) || caveList.some(h => inHole(h, x, y)); let caveList = [];
  function far(c, y0, tone, seed, big) {
    c.fillStyle = tone; c.beginPath(); c.moveTo(0, Y(6)); for (let x = 0; x <= W; x += 2) c.lineTo(x, y0 + wave(x * 1.3 + seed * 70, seed) * 13); c.lineTo(W, Y(6)); c.fill();
    for (let i = 0; i < W / 46; i++) { const x = (i + hash(i, seed)) * 46, h = big * (.4 + hash(i, seed + 5)), b = y0 + wave(x * 1.3 + seed * 70, seed) * 13 + 3, k = hash(i, seed + 9), d = k > .5 ? 1 : -1;
      if (k < .42) { line(c, [[x, b], [x + d * 2, b - h * .6], [x, b - h]], tone, 2.2); line(c, curl(x + d * h * .22, b - h, h * .22, 1.7, d > 0 ? Math.PI : 0, d), tone, 2); }
      else if (k < .72) { line(c, [[x, b], [x + 1, b - h * .8]], tone, 1.8); c.fillStyle = tone; c.beginPath(); c.ellipse(x + 1, b - h * .8, h * .3, h * .2, 0, Math.PI, 0); c.fill(); for (let j = -2; j < 3; j++) line(c, [[x + 1 + j * h * .12, b - h * .8], [x + 1 + j * h * .12, b - h * .8 + 3 + hash(i, j + 20) * 7]], tone, .9); }
      else { line(c, [[x, b], [x + d, b - h * .7]], tone, 1.6); rose(c, x + d, b - h * .8, h * .2, tone, seed > 1 ? '#c3e0d3' : '#e2daf0'); } }
  }
  // 一朵毛球花：几圈花瓣，中间一点亮。
  function rose(c, x, y, r, a, b) { for (let k = 0; k < 3; k++) { const q = r * (1 - k * .33), n = 9 - k * 2; for (let i = 0; i < n; i++) { const g = i / n * 6.283 + k; oval(c, x + Math.cos(g) * q * .72, y + Math.sin(g) * q * .72, q * .36, q * .36, k % 2 ? b : a); } oval(c, x, y, q * .7, q * .7, k % 2 ? b : a); } oval(c, x, y, Math.max(.8, r * .16), Math.max(.8, r * .16), I.gold4); }
  // —— 小火车轨道：从水池通到各处。影片往左，图往右，两样都要的往下。
  let tubes = [];
  function plumb() {
    const at = id => { const s = spots.find(s => s.f.id === id); return s ? [s.x, s.y - 16] : [0, 0]; }, b = pool.y + pool.h, m = at('time-mold'), a = at('micro-archaeology'), l = at('living-brush'), k = at('unruly-matter'), w = at('twin'), f = at('gesture-fossil'), r = at('breath-brush'), d = at('rule-dice');
    tubes = tall ? [[[0, b - 3], [3, b + 14], f, [-3, m[1] - 60], m, [1, m[1] + 45], [1, r[1]], [2, a[1]], [1, a[1] + 40], d, w], [[1, r[1] - 6], r], [[1, r[1] + 4], l], [[2, a[1] - 4], a], [[2, a[1] + 4], k]]
      : [[[-56, 34], [-76, 40], [-86, m[1] - 14], m], [[-76, 40], [-80, 26], [-74, 4]], [[56, 34], [76, 40], [86, a[1] - 14], a], [[76, 40], [76, 26], [70, 4]], [a, l], [a, k], [k, d], [[0, b - 3], [3, b + 16], [-2, w[1] - 40], w]];
    tubes = tubes.map(p => { const o = []; for (let i = 0; i < p.length - 1; i++) { const q = p[Math.max(0, i - 1)], u = p[i], v = p[i + 1], z = p[Math.min(p.length - 1, i + 2)], n = Math.ceil(Math.hypot(v[0] - u[0], v[1] - u[1])); for (let j = 0; j < n; j++) { const e = j / n, g = d => u[d] + (v[d] - u[d]) * e + ((v[d] - q[d]) * e * (1 - e) * (1 - e) - (z[d] - u[d]) * e * e * (1 - e)) * .35; o.push([g(0), g(1)]); } } return o; });
  }
  // 轨道上的小车，坐着一只眼睛
  function cart(c, x, y, f) { c.fillStyle = I.night; c.fillRect(x - 5, y - 3, 10, 7); c.fillStyle = f; c.fillRect(x - 4, y - 2, 8, 5); oval(c, x, y - 4, 3.2, 3.2, I.night); oval(c, x, y - 4, 2.4, 2.4, I.ash4); c.fillStyle = I.night; c.fillRect(x + (t >> 3) % 2, y - 5, 1, 2); c.fillStyle = I.gold3; c.fillRect(x - 4, y + 1, 8, 1); }
  // 一串彩旗，中间坠下去一点
  function flags(c, x0, y0, x1, y1, sag, n) { const at = u => [x0 + (x1 - x0) * u, y0 + (y1 - y0) * u + Math.sin(u * Math.PI) * sag]; line(c, Array.from({ length: 13 }, (_, i) => at(i / 12)), I.plum, 1); for (let i = 0; i < n; i++) { const [x, y] = at((i + .5) / n); Art.poly(c, [[x - 2.6, y], [x + 2.6, y], [x, y + 6]], [I.clay2, I.gold3, I.teal2, I.plum2, I.clay4][i % 5]); } }
  // 远处的摩天轮，轮心是一只眼睛
  function wheel(c, x, y, r) { for (const d of [-1, 1]) line(c, [[x, y], [x + d * r * .55, gy - 4]], I.plum2, 2); const a = t * .012; for (let i = 0; i < 8; i++) { const q = a + i * Math.PI / 4; line(c, [[x, y], [x + Math.cos(q) * r, y + Math.sin(q) * r]], I.blue3, 1); } for (const [k, f] of [[r, I.plum2], [r - 4, I.clay3]]) line(c, Array.from({ length: 49 }, (_, i) => [x + Math.cos(i / 48 * 6.283) * k, y + Math.sin(i / 48 * 6.283) * k]), f, 1.4); for (let i = 0; i < 8; i++) { const q = a + i * Math.PI / 4, u = Math.round(x + Math.cos(q) * r), v = Math.round(y + Math.sin(q) * r); c.fillStyle = I.plum; c.fillRect(u - 4, v, 8, 7); c.fillStyle = [I.clay2, I.moss2, I.gold3, I.blue2][i % 4]; c.fillRect(u - 3, v + 1, 6, 5); c.fillStyle = I.ash4; c.fillRect(u - 2, v + 2, 4, 2); } Art.eye(c, x, y, 6, look, t % 90 < 3 ? 1 : 0, I.clay2, I.plum); }
  function signs() { layer.querySelectorAll('.sign').forEach(e => e.remove()); const m = spots.find(s => s.f.id === 'time-mold'); for (const [x, y, w] of tall ? [[42, pool.y + pool.h + 11, T('影片区', 'Videos')], [42, m.y + 22, T('图画区', 'Images')], [42, spots.find(s => s.f.id === 'twin').y - 57, T('双人项目', 'For two')]] : [[-82, 44, T('影片区', 'Videos')], [82, 44, T('图画区', 'Images')], [26, pool.y + pool.h + 17, T('双人项目', 'For two')]]) { const e = document.createElement('span'); e.className = 'sign'; e.textContent = w; e.style.cssText = `left:${X(x) * S}px;top:${Y(y) * S}px`; layer.append(e); } }
  function paint() {
    base = make(W, H); const c = pen(base); c.fillStyle = fall(c, 0, gy, '#b9dcdf', I.blue4, '#e6eee6', I.gold4, I.clay4, I.clay3); c.fillRect(0, 0, W, gy + 8);
    for (let i = 0; i < 9; i++) { const x = hash(i, 71) * W, y = 8 + hash(i, 72) * gy * .55, n = 3 + hash(i, 73) * 6; for (let j = 0; j < n; j++) { c.fillStyle = j % 3 ? I.ash4 : '#ffffff'; const w = 10 + hash(i * 9 + j, 4) * 26; c.fillRect(Math.round(x + (j - n / 2) * 7 - w / 2), Math.round(y + (j % 3 - 1) * 2), w, 2); } }
    far(c, gy - 26, '#cfc6e4', 1, 66); far(c, gy - 11, '#aed3c8', 2, 44); quantise(c, W, gy + 8, 30);
    // 地层：一层一层，像动作化石的切面
    const im = c.getImageData(0, 0, W, H), d = im.data, hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)), caves = caveList = holes();
    const bed = [[20, I.moss1, I.moss0], [8, I.moss, I.moss1], [3, I.moss3, I.moss2], [24, I.clay2, I.clay], [4, I.clay4, I.clay3], [28, I.plum2, I.plum], [3, I.gold3, I.gold2], [26, I.blue2, I.blue], [3, I.moss3, I.moss2], [30, I.blue, I.deep], [3, I.clay3, I.clay2]].map(([n, a, b]) => [n, hex(a), hex(b)]), sum = bed.slice(2).reduce((n, b) => n + b[0], 0);
    const put = (p, q) => { d[p] = q[0]; d[p + 1] = q[1]; d[p + 2] = q[2]; d[p + 3] = 255; }, col = Object.fromEntries(Object.entries(I).map(([k, v]) => [k, hex(v)])), zone = [[col.blue4, col.blue3], [col.blue2, col.blue], [col.blue, col.deep]];
    const hollow = (x, y) => inPool(x, y) || caves.some(h => inHole(h, x, y));
    for (let py = gy - 3; py < H; py++) for (let px = 0; px < W; px++) { const x = px - cx, y = py - gy, top = Math.round(wave(px * 1.7, 3) * 1.6), p = (py * W + px) * 4; if (y < top && !inPool(x, y)) continue;
      if (inPool(x, y)) { const u = (y - pool.y) / pool.h * 3, z = Math.min(2, u | 0), q = u - z, dots = ((px & 1) + (py & 1) * 2) / 4; put(p, zone[z][q + (hash(px >> 1, py >> 1) - .5) * .5 > dots * .7 + .2 ? 1 : 0]); if (!inPool(x - 2, y) || !inPool(x + 2, y) || !inPool(x, y + 2)) put(p, hash(px >> 2, py >> 1) > .5 ? col.ash2 : col.ash1); continue; }
      const h = caves.find(h => inHole(h, x, y)); if (h) { const e = y - h.y, edge = !inHole(h, x - 1, y) || !inHole(h, x + 1, y) || !inHole(h, x, y - 1); put(p, edge ? col.plum : e >= 0 && e < 2 ? hash(px >> 1, e) > .4 ? col.moss : col.moss1 : e < 0 && -e / h.h + (((px & 1) ^ (py & 1)) - .5) * .3 < .4 ? col.blue : col.deep); continue; }
      let k = y - top + wave(px * .7, 6) * 7 * Math.min(1, y / 14) + wave(px * 2.4, 9) * 2, i = 0; if (k > 28) { k = 28 + (k - 28) % sum; } while (i < bed.length - 1 && k >= bed[i][0]) k -= bed[i++][0]; const [n, a, b] = bed[i], m = hash(px >> 1, py >> 1); put(p, k < 1 && i ? b : m > .94 + (1 - k / n) * .1 ? b : a);
      if (hollow(x - 1, y) || hollow(x + 1, y) || hollow(x, y + 1)) put(p, col.plum); }
    c.putImageData(im, 0, 0);
    { const v = make(W, H), g = pen(v), side = (p, i, k) => { const [x, y] = p[i], [a, b] = p[Math.min(p.length - 1, i + 1)], q = Math.atan2(b - y, a - x); return [X(x) + Math.sin(q) * k, Y(y) - Math.cos(q) * k]; };
      for (const p of tubes) for (let i = 2; i < p.length - 1; i += 5) line(g, [side(p, i, 4.5), side(p, i, -4.5)], I.brass, 2); for (const [f, w] of [[I.plum, 3], [I.clay4, 1.2]]) for (const p of tubes) for (const k of [-2.4, 2.4]) line(g, p.slice(0, -1).map((_, i) => side(p, i, k)), f, w);
      const z = g.getImageData(0, 0, W, H); for (let py = gy - 3; py < H; py++) for (let px = 0; px < W; px++) if (hollow(px - cx, py - gy)) z.data[(py * W + px) * 4 + 3] = 0; g.putImageData(z, 0, 0); c.drawImage(v, 0, 0); }
    // 埋着的东西和草
    for (let i = 0; i < W * H / 3600; i++) { const px = hash(i, 31) * W, py = gy + 32 + hash(i, 32) * (H - gy - 34), x = px - cx, y = py - gy; let ok = true; for (let a = -9; a < 10; a += 3) for (let b = -9; b < 10; b += 3) if (hollow(x + a, y + b)) ok = false; if (!ok) continue; const k = hash(i, 33); if (k < .3) line(c, curl(px, py, 4 + k * 8, 1.8, i), k < .15 ? I.gold3 : I.blue4, 1); else if (k < .5) { line(c, [[px - 6, py], [px + 6, py + 1]], I.gold4, 2); oval(c, px - 7, py - 1, 1.8, 1.6, I.gold4); oval(c, px + 7, py + 2, 1.8, 1.6, I.gold4); } else if (k < .8) rose(c, px, py, 4 + k * 4, [I.clay3, I.moss2, I.blue3, I.plum2][i % 4], [I.clay4, I.moss4, I.blue4, I.clay3][i % 4]); else for (let j = 0; j < 4; j++) oval(c, px + hash(i, j) * 14 - 7, py + hash(j, i) * 8 - 4, 1.5 + hash(i, j + 9) * 1.6, 1.4, [I.ash2, I.clay2, I.moss2][j % 3]); }
    for (let x = 0; x < W; x += 1) if (!inPool(x - cx, 1)) { const h = hash(x, 41), n = h > .86 ? 8 : h > .5 ? 4 : 1; line(c, [[x, gy + 2], [x + (hash(x, 42) - .5) * n, gy - n]], hash(x, 43) > .4 ? I.moss1 : I.moss, 1); if (h > .965) line(c, curl(x + 3, gy - 12, 3.4, 1.5, Math.PI), I.moss, 1.2), line(c, [[x, gy], [x, gy - 12]], I.moss, 1.2); if (h > .9 && h < .935) { const q = i => [I.clay2, I.plum2, I.moss3, I.blue2][(x + i) % 4]; line(c, [[x, gy], [x, gy - 7]], I.moss1, 1); rose(c, x, gy - 9 - h * 3, 3.6, q(0), q(1)); } }
    for (const [p, q] of tall ? [] : [[72, 156]].map(p => p.map(x => Math.round(x * fx)))) { for (const x of [p, q]) line(c, [[X(x), Y(0)], [X(x), Y(-34)]], I.plum, 2), oval(c, X(x), Y(-35), 2, 2, I.gold3); flags(c, X(p), Y(-33), X(q), Y(-33), 7, Math.round(Math.abs(q - p) / 8)); }
    // 洞顶挂彩旗，垂着小灯，洞壁里嵌着石子
    for (const h of caves) { const w = h.a * .74, top = x => { let y = h.y - h.h; while (!inHole(h, x, y) && y < h.y) y++; return y; }; flags(c, X(h.x - w), Y(top(h.x - w)), X(h.x + w), Y(top(h.x + w)), -(top(h.x - w) - h.y + h.h) * .5 + 2, Math.round(w / 4.4)); }
    for (const h of caves) { for (let i = 0; i < 6; i++) { const x = h.x + (i - 2.5) / 3 * h.a * .8 + (hash(i, h.x + 3) - .5) * 6; let y = h.y - h.h; while (!inHole(h, x, y) && y < h.y) y++; const n = 3 + hash(i, h.y + 7) * 7, lamp = hash(i, h.x * 3) > .62; line(c, [[X(x), Y(y - 1)], [X(x) + (hash(i, 5) - .5) * 3, Y(y + n)]], lamp ? I.plum2 : I.moss, 1); if (lamp) { oval(c, X(x), Y(y + n + 1), 2.4, 2.4, I.gold2); oval(c, X(x), Y(y + n + 1), 1.3, 1.3, I.gold4); } else c.fillStyle = I.moss3, c.fillRect(X(x) - 1, Y(y + n * .6) | 0, 3, 1); }
      for (let i = 0; i < 7; i++) { c.fillStyle = [I.plum2, I.clay3, I.blue3][i % 3]; const x = h.x + (hash(i, h.x + 40) - .5) * h.a * 1.5, y = h.y - 8 - hash(i, h.y + 41) * h.h * .75; if (inHole(h, x - 3, y) && inHole(h, x + 3, y)) c.fillRect(X(x) | 0, Y(y) | 0, i % 3 ? 1 : 2, 1); } }
    for (const h of caves) for (let i = 0; i < 5; i++) { const x = h.x + (hash(i, h.x) - .5) * h.a * 1.7, r = 1.6 + hash(i, h.y) * 1.6; line(c, [[X(x), Y(h.y)], [X(x), Y(h.y) - 4 - r]], I.moss, 1); rose(c, X(x), Y(h.y) - 5 - r, r, [I.clay2, I.plum2, I.moss2][i % 3], [I.clay4, I.blue3, I.moss4][i % 3]); }
    quantise(c, W, H, 0);
  }

  // —— 摆位置
  function layout() {
    const vw = innerWidth, vh = innerHeight, dpr = devicePixelRatio || 1; tall = vw < 720 || vw / vh < .95; const full = s => Math.max(1, Math.floor(s * dpr) / dpr);
    S = tall ? full(Math.min(vw / 194, 3.4)) : Math.max(2, full(Math.min(vw / 560, vh / 356))); lab = tall ? 13 : Math.max(14, Math.ceil(37 / S)); W = Math.ceil(vw / S); cx = Math.round(W / 2); const under = tall ? 872 : 334, sky = tall ? 134 : 128;
    H = Math.max(Math.ceil(vh / S), sky + under); 
    fx = tall ? 1 : Math.max(.9, Math.min(1.25, W / 560)), fy = tall ? 1 : Math.min(1.2, 1 + (H - sky - under) * .6 / 270); gy = tall ? sky : Math.round(sky + (H - sky - under * fy) * .55); pool = tall ? { x: 0, y: 19, w: 172, h: 68 } : { x: 0, y: -1, w: 124, h: 72 };
    canvas.width = W; canvas.height = H; canvas.parentElement.style.cssText = `width:${W * S}px;height:${H * S}px;--s:${S}px;--lab:${(lab - 3) * S}px`; ctx = canvas.getContext('2d'); ctx.imageSmoothingEnabled = false;
    for (const s of spots) { [s.x, s.y] = tall ? s.f.tall : [Math.round(s.f.wide[0] * fx), Math.round(s.f.wide[1] * fy)]; const q = Creatures.all[s.f.look], w = Math.min(q.w, 130), h = Math.min(q.h, tall ? 100 : 110) + lab; s.el.style.cssText = `left:${(cx + s.x - w / 2) * S}px;top:${(gy + s.y + lab - h) * S}px;width:${w * S}px;height:${h * S}px`; }
    const p = layer.querySelector('#pond'); p.style.cssText = `left:${(cx + pool.x - pool.w / 2) * S}px;top:${(gy + pool.y) * S}px;width:${pool.w * S}px;height:${pool.h * S}px`; plumb(); paint(); signs(); arrange(); draw();
  }

  // —— 水里漂的素材
  function arrange() { const seat = tall ? 5 : 4, z = pool.h / 3; for (const st of STAGE) { const list = floats.filter(f => f.stage === st); list.forEach((f, i) => { f.hide = i >= seat; f.el.hidden = f.hide; f.x = pool.x - pool.w / 2 + 33 + (i + .5) * (pool.w - 40 - (st === 'work' ? 12 : 0)) / seat; f.y = pool.y + z * (STAGE.indexOf(st) + .5) + (st === 'raw' ? 2 : 0); f.el.style.width = 20 * S + 'px'; f.el.style.height = 16 * S + 'px'; }); } }
  function setFloats(list) { floats = list; arrange(); }

  // —— 每一拍
  function draw() {
    ctx.drawImage(base, 0, 0); const top = -canvas.getBoundingClientRect().top / S, seen = y => y > top - 120 && y < top + innerHeight / S + 120;
    // 天上那只犯困的眼睛
    const mx = X(tall ? 4 : 30), my = tall ? 38 : gy - 98, c = ctx; oval(c, mx, my, 15, 15, '#e8d79f'); oval(c, mx, my, 13, 13, I.gold4); line(c, curl(mx + look[0] * 3, my + 3 + look[1], 6.5, 1.8, t * .02), I.gold2, 1.2); c.save(); c.beginPath(); c.arc(mx, my, 14, 0, 7); c.clip(); c.fillStyle = I.gold3; c.fillRect(mx - 15, my - 15, 30, t % 80 < 4 ? 26 : 13); c.restore(); for (const k of [-1, 0, 1]) line(c, [[mx + k * 7, my + 13 - Math.abs(k) * 2], [mx + k * 9, my + 18 - Math.abs(k) * 2]], I.gold2, 2);
    if (!tall) wheel(c, X(0), gy - 52, 34);
    // 水
    for (let i = 0; i < pool.w; i += 2) { const x = pool.x - pool.w / 2 + i; if (inPool(x, pool.y + 1)) { c.fillStyle = (i + t) % 11 < 4 ? I.ash4 : I.blue4; c.fillRect(X(x), Y(pool.y) + ((i + (t >> 1)) % 7 < 3 ? 1 : 0), 2, 1); } }
    for (let i = 0; i < 14; i++) { const y = pool.y + pool.h - 4 - (t * (.3 + hash(i) * .4) + i * 17) % (pool.h - 8), x = pool.x + (hash(i, 2) - .5) * (pool.w - 36) + Math.sin(t * .1 + i) * 2; c.fillStyle = I.blue4; c.fillRect(X(x), Y(y), 1, 1); }
    for (let i = 1; i < 3; i++) for (let x = -pool.w / 2 + 6; x < pool.w / 2 - 6; x += 5) if (inPool(x - 3, pool.y + pool.h / 3 * i)) { c.fillStyle = I.blue4; c.fillRect(X(pool.x + x + ((t >> 2) % 5)), Y(pool.y + pool.h / 3 * i), 2, 1); }
    for (const [n, p] of tubes.entries()) for (let i = 0; i * 80 < p.length; i++) { const u = p[Math.floor((t * .9 + i * 80 + n * 31) % p.length)]; if (!hollowAt(u[0], u[1] - 4) && !hollowAt(u[0], u[1] + 3)) cart(c, X(u[0]), Y(u[1]), [I.clay2, I.teal2, I.gold2, I.plum2][(n + i) % 4]); }
    for (const s of spots) { const eats = hold && s.f.eats?.includes(hold), sleepy = hold && s.f.eats && !eats, aim = s.over ? 1 : eats ? .62 + Math.sin(t * .35 + s.x) * .12 : s.on ? .5 : 0; s.k += (aim - s.k) * .5; if (!seen(Y(s.y))) continue;
      const dx = ptr ? ptr[0] - X(s.x) : 0, dy = ptr ? ptr[1] - Y(s.y - 24) : 0, m = Math.hypot(dx, dy) || 1, k = Math.min(1, m / 40), g = Creatures.frame(s.f.look, { t: t + s.n * 11, k: s.k, look: [dx / m * k, dy / m * k], lid: sleepy ? 1 : (t + s.n * 19) % 74 < 2 ? 1 : 0, on: s.on || s.over }); c.globalAlpha = sleepy ? .55 : 1; c.drawImage(g.v, X(s.x) - g.ox, Y(s.y) - g.oy); c.globalAlpha = 1; }
    rings = rings.filter(r => t - r.t < 9); for (const r of rings) { const q = (t - r.t) * 4 + 3; c.fillStyle = I.ash4; for (let a = 0; a < 6.28; a += .32) { const x = r.x + Math.cos(a) * q, y = pool.y + 1 + Math.sin(a) * q * .22; if (inPool(x, Math.max(pool.y, y))) c.fillRect(X(x), Y(Math.max(pool.y, y)), 2, 1); } if (q < 20) for (let i = -2; i < 3; i++) c.fillRect(X(r.x + i * (2 + q * .3)), Y(pool.y - q * .9 + q * q * .05 + Math.abs(i) * 3), 2, 2); }
    bits = bits.filter(b => t - b.t < 10); for (const b of bits) { const u = t - b.t; c.fillStyle = b.c; c.fillRect(X(b.x + b.a * u), Y(b.y + b.b * u + u * u * .35), 2, 2); }
    for (const f of floats) if (!f.hide) { const x = X(f.x + Math.sin(t * .07 + f.n) * 1.6) - 10, y = Y(f.y + Math.sin(t * .11 + f.n * 2) * 1.4) - 8; f.el.style.transform = `translate(${x * S}px,${y * S}px)`; }
    fly(); crawl();
  }
  const sprite = (el, w, h, f) => { const v = el.querySelector('canvas'), c = pen(v); if (v.width !== w) { v.width = w; v.height = h; } c.clearRect(0, 0, w, h); f(c); quantise(c, w, h, 12); v.style.width = w * S + 'px'; };
  const wing = { x: 20, y: -60, to: null, load: false };
  function fly() { if (!moth) return; if (!wing.to || (Math.hypot(wing.to[0] - wing.x, wing.to[1] - wing.y) < 4 && !wing.stay && t % 60 === 0)) wing.to = [(hash(t, 1) - .5) * (tall ? 150 : 330), tall ? -30 - hash(t, 2) * 60 : -34 - hash(t, 2) * 62]; wing.x += (wing.to[0] - wing.x) * .09; wing.y += (wing.to[1] - wing.y) * .09; const x = wing.x + Math.sin(t * .4) * 3, y = wing.y + Math.sin(t * .7) * 3; sprite(moth, 26, 26, c => Creatures.moth(c, 13, 12, t, wing.load)); moth.style.transform = `translate(${(X(x) - 13) * S}px,${(Y(y) - 13) * S}px)`; }
  const slug = { x: -20, d: 1 };
  function crawl() { if (!worm) return; const e = tall ? 88 : W / 2 - 20; slug.x += slug.d * (Math.sin(t * .5) > 0 ? .7 : .1); if (!tall && Math.abs(slug.x) < 68) slug.x = slug.d > 0 ? 68 : -68; if (slug.x > e) slug.d = -1; if (slug.x < -e) slug.d = 1; sprite(worm, 44, 16, c => Creatures.worm(c, slug.d > 0 ? 36 : 8, 15, t, slug.d)); worm.style.transform = `translate(${(X(slug.x) - 22) * S}px,${(Y(1) - 15) * S}px)`; }

  function loop(now) { requestAnimationFrame(loop); if (paused || document.hidden || now - last < (calm.matches ? 500 : BEAT)) return; last = now; t++; draw(); }
  function start(o) { canvas = o.canvas; layer = o.layer; moth = o.moth; worm = o.worm; spots = o.spots.map((s, n) => ({ ...s, n, k: 0, on: false, over: false }));
    for (const s of spots) { s.el.addEventListener('pointerenter', e => { if (e.pointerType !== 'touch') s.on = true; }); s.el.addEventListener('pointerleave', () => { s.on = false; }); s.el.addEventListener('focus', () => { s.on = true; }); s.el.addEventListener('blur', () => { s.on = false; }); }
    addEventListener('pointermove', e => { const r = canvas.getBoundingClientRect(); ptr = [(e.clientX - r.left) / S, (e.clientY - r.top) / S]; look = [Math.max(-1, Math.min(1, (ptr[0] - W / 2) / 90)), Math.max(-1, Math.min(1, (ptr[1] - 40) / 90))]; }, { passive: true });
    let w = innerWidth, h = innerHeight, wait; addEventListener('resize', () => { if (innerWidth === w && tall && Math.abs(innerHeight - h) < 160) return; clearTimeout(wait); wait = setTimeout(() => { w = innerWidth; h = innerHeight; layout(); }, 120); }); layout(); requestAnimationFrame(loop); }
  return { start, setFloats, layout, inPool,
    hold(kind) { hold = kind; }, over(id) { for (const s of spots) s.over = s.f.id === id; }, pause(v) { paused = v; },
    splash(x = (Math.random() - .5) * 60) { rings.push({ x, t }); },
    /** 吃下去：嘴边溅出几粒颜色。 */
    chew(id) { const s = spots.find(s => s.f.id === id); if (s) for (let i = 0; i < 18; i++) bits.push({ x: s.x, y: s.y - 14, a: (Math.random() - .5) * 4, b: -Math.random() * 4, t, c: [I.gold3, I.clay3, I.blue4, I.moss3][i % 4] }); },
    mothTo(id, load) { const s = spots.find(s => s.f.id === id); wing.stay = !!s; wing.load = !!load; wing.to = s ? [s.x + 22, s.y - (s.y > 0 ? 30 : 54)] : null; },
    at(id) { const s = spots.find(s => s.f.id === id); return s && { x: (cx + s.x) * S, y: (gy + s.y - 14) * S }; }, get S() { return S; }, get tall() { return tall; } };
})();
