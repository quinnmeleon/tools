'use strict';
// 住在园区里的东西。每只一个画法：原点在脚底正中，往上是负数。
// s.k 嘴张多大 0–1；s.t 第几拍（一秒八拍）；s.look 眼睛看哪；s.lid 眼皮；s.on 鼠标在它身上。
const Creatures = (() => {
  const { oval, poly, line, curl, ball, fall, eye, mouth, hash } = Art, I = INK, S = Math.sin;
  const sway = (s, a, b = 0, m = 1) => Math.round(S(s.t * a + b) * m * 2) / 2;
  const all = {
    // 鬼屋 · 个人网站。屋顶尖卷成变色龙尾巴，门是嘴，那扇大窗会变色。
    house: { w: 100, h: 108, edge: I.night, draw(c, s) {
      const skins = [I.teal, I.teal2, I.blue2, I.plum2, I.plum, I.plum2, I.blue2, I.teal2], skin = i => skins[((s.t >> 2) + i) % 8];
      poly(c, [[-30, 0], [-34, -44], [-26, -50], [-8, -48], [-6, 0]], fall(c, -50, 0, I.clay2, I.clay, I.clay0)); poly(c, [[14, 0], [16, -36], [38, -38], [35, 0]], fall(c, -40, 0, I.clay2, I.clay, I.clay0));
      poly(c, [[-14, 0], [-17, -62], [20, -64], [18, 0]], fall(c, -64, 0, I.clay4, I.clay3, I.clay2));
      poly(c, [[-40, -42], [-24, -74], [-20, -76], [-6, -46]], fall(c, -76, -40, I.blue2, I.blue, I.deep)); poly(c, [[12, -35], [28, -58], [44, -36]], fall(c, -58, -35, I.blue2, I.blue, I.deep));
      poly(c, [[-22, -60], [-6, -92], [4, -100], [8, -92], [26, -62]], fall(c, -98, -60, I.blue3, I.blue2, I.blue, I.deep));
      line(c, curl(13, -98, 7.5, 1.45, Math.PI, 1), I.night, 4); line(c, curl(13, -98, 7.5, 1.45, Math.PI, 1), I.teal2, 2); line(c, [[4, -92], [5.5, -98]], I.blue2, 4);
      for (let r = 0; r < 4; r++) for (let i = 0; i < 7; i++) { const y = -66 - r * 7, x = -18 + i * 7 + (r % 2) * 3 + r * 1.5; if (x < 24 - r * 5 && x > -21 + r * 4) line(c, [[x, y], [x + 2, y + 2], [x + 4, y]], I.deep, 1); }
      for (let i = 0; i < 26; i++) { const x = -31 + hash(i, 3) * 64, y = -4 - hash(i, 4) * 52; c.fillStyle = hash(i, 5) > .5 ? I.clay0 : I.clay3; if (Math.abs(x - 2) > 15 || y < -52) c.fillRect(x | 0, y | 0, 3, 1); }
      oval(c, 2, -46, 11, 11, I.clay0); eye(c, 2, -46, 9, s.look, s.lid, skin(0), I.clay0);
      const win = (x, y, w, h, n) => { c.fillStyle = I.night; c.fillRect(x - 1, y - 1, w + 2, h + 2); c.fillStyle = (s.t + n * 13) % 90 < 5 ? I.deep : I.gold3; c.fillRect(x, y, w, h); c.fillStyle = I.gold; c.fillRect(x, y + h - 2, w, 2); c.fillStyle = I.night; c.fillRect(x + (w >> 1), y, 1, h); if ((s.t + n * 29) % 120 > 104) { oval(c, x + 2 + ((s.t + n) % 3), y + h - 2, 2, 3, I.night); } };
      win(-28, -36, 7, 9, 1); win(-24, -18, 6, 8, 2); win(24, -28, 7, 8, 3); win(23, -13, 6, 6, 4); win(-21, -62, 4, 6, 5);
      poly(c, [[-10, 0], [-10, -20], [-5, -27], [8, -27], [13, -20], [13, 0]], I.clay0); poly(c, [[-8, 0], [-8, -19], [-4, -24], [7, -24], [11, -19], [11, 0]], I.night);
      const o = 3 + s.k * 4; for (let i = 0; i < 6; i++) { const x = -6.5 + i * 3.1; poly(c, [[x - 1.4, -23.5], [x + 1.4, -23.5], [x, -23.5 + o + hash(i, 1) * 4]], I.gold4); if (i % 2) poly(c, [[x - 1.3, 0], [x + 1.3, 0], [x, -3 - hash(i, 2) * 3 + s.k * 2]], I.gold4); }
      if (s.k > .5) { poly(c, [[-5, 0], [8, 0], [12, 5], [-9, 5]], I.clay2); line(c, [[1, 0], [1, 5]], I.clay, 1); }
      for (const x of [-46, -41, -36, 42, 47]) line(c, [[x, 0], [x + hash(x + 90) * 2 - 1, -8 - hash(x + 50) * 5]], I.moss1, 2);
    } },
    // 动作化石。一条躺着的脊椎就是轨道，肋骨是架子，小车在骨节上跑。
    fossil: { w: 128, h: 92, edge: I.night, way: null, draw(c, s) {
      if (!this.way) { const k = [[-46, -18], [-34, -38], [-20, -66], [-4, -70], [6, -48], [14, -26], [26, -30], [28, -52], [16, -58], [10, -44], [22, -30], [38, -36], [46, -56], [54, -50], [52, -40], [47, -44]].map(([x, y]) => [x > -34 ? -34 + (x + 34) * .87 : x, y]), o = [];
        for (let i = 0; i < k.length - 1; i++) { const a = k[Math.max(0, i - 1)], b = k[i], d = k[i + 1], e = k[Math.min(k.length - 1, i + 2)]; for (let j = 0; j < 10; j++) { const u = j / 10, f = n => .5 * (2 * b[n] + (d[n] - a[n]) * u + (2 * a[n] - 5 * b[n] + 4 * d[n] - e[n]) * u * u + (3 * b[n] - a[n] - 3 * d[n] + e[n]) * u * u * u); o.push([f(0), f(1)]); } } this.way = o; }
      const w = this.way; for (let i = 8; i < w.length - 26; i += 7) { const [x, y] = w[i]; if (i > 58 && i < 100) continue; const h = -y, b = x + S(i) * 3; line(c, [[x, y], [x + 5, y + h * .4], [b + 1, -1]], I.gold, 3); line(c, [[x, y], [x + 5, y + h * .4], [b + 1, -1]], I.gold3, 1.6); }
      for (const [x, y] of [[-30, -14], [-6, -20], [24, -12], [40, -16]]) line(c, [[x, y], [x + 10, y - 2]], I.gold, 1);
      line(c, w, I.brass, 5); line(c, w, I.gold2, 3.4);
      for (let i = 2; i < w.length - 3; i += 4) { const [x, y] = w[i], [a, b] = w[i + 2], q = Math.atan2(b - y, a - x), r = 3.3 - i / w.length * 1.6; c.save(); c.translate(x, y); c.rotate(q); c.fillStyle = I.gold4; c.fillRect(-1.2, -r, 2.6, r * 2); c.fillStyle = I.gold2; c.fillRect(-.6, -r - 2, 1.6, 2); c.restore(); }
      const u = (s.t * 1.5) % (w.length + 24), i = Math.min(w.length - 8, Math.max(6, u | 0)), [x, y] = w[i]; oval(c, x, y - 5, 5.5, 4, I.night); poly(c, [[x - 5, y - 7], [x + 5, y - 7], [x + 4, y - 2], [x - 4, y - 2]], I.clay2); oval(c, x - 1.5, y - 9, 2, 2.2, I.blue3); oval(c, x + 2.5, y - 8.6, 1.6, 2, I.teal2);
      const o = s.k * 9; poly(c, [[-38, -10], [-60, -5 + o * .35], [-61, -1 + o * .1], [-38, -4]], I.gold2); for (let j = 0; j < 5; j++) poly(c, [[-58 + j * 4, -5 + o * .3], [-55.5 + j * 4, -5.5 + o * .3], [-57 + j * 4, -9 + o * .3]], I.gold4);
      poly(c, [[-34, -13], [-37, -27], [-46, -32], [-56, -25], [-63, -16 - o * .5], [-62, -11 - o * .8], [-44, -10 - o * .4]], fall(c, -32, -9, I.gold4, I.gold3, I.gold2)); for (let j = 0; j < 6; j++) poly(c, [[-61 + j * 3.6, -12 - o * .7], [-58.5 + j * 3.6, -11.6 - o * .6], [-60 + j * 3.6, -8 - o * .5 + hash(j) * 2]], I.gold4);
      oval(c, -46, -22 - o * .3, 5.4, 5.4, I.brass); eye(c, -46, -22 - o * .3, 4, s.look, s.lid, I.clay2, I.brass); oval(c, -58, -18 - o * .5, 1.2, 1, I.night);
    } },
    // 时间霉菌。一丛菌子，最大那朵的伞下面是嘴。
    mold: { w: 122, h: 52, edge: I.night, draw(c, s) {
      const cap = (x, y, r, q, a, b, d, st) => { const v = sway(s, .13, x, .6); poly(c, [[x - st, 0], [x - st * .7 + v, y], [x + st * .7 + v, y], [x + st * 1.1, 0]], fall(c, y, 0, I.gold4, I.gold3, I.gold)); c.fillStyle = ball(c, x + v, y - r * .3, r * 1.2, a, b, d); c.beginPath(); c.ellipse(x + v, y, r, r * q, 0, Math.PI, 0); c.ellipse(x + v, y, r, r * .24, 0, 0, Math.PI); c.fill(); for (let i = 0; i < r; i++) { const u = hash(i, x | 0) * 1.7 - .85, m = hash(i, 7 + x | 0); c.fillStyle = m > .5 ? a : d; c.fillRect((x + v + u * r) | 0, (y - Math.sqrt(1 - u * u) * r * q * m * .9) | 0, m > .8 ? 2 : 1, 1); } return v; };
      for (const [x, r, d] of [[-52, 5, 1], [54, 6, -1], [44, 4, 1]]) { line(c, [[x, 0], [x + d, -9 - r]], I.moss2, 2); line(c, curl(x + d * (r + 1), -10 - r, r, 1.5, d > 0 ? Math.PI : 0, d), I.moss2, 1.6); }
      cap(-40, -17, 13, .9, I.moss4, I.moss2, I.moss1, 3); cap(35, -20, 15, .7, I.blue4, I.blue3, I.blue, 3.4); cap(20, -9, 7, 1, I.gold4, I.gold2, I.gold, 2); cap(-24, -7, 6, .8, I.clay4, I.clay2, I.clay0, 2); cap(50, -8, 6, .9, I.clay4, I.clay3, I.clay, 1.6);
      const v = cap(-3, -23, 24, .92, I.clay4, I.clay2, I.clay0, 9); for (let i = -4; i < 5; i++) line(c, [[-3 + v + i * 4.6, -19 + Math.abs(i) * -.5], [-3 + i * 2, -15]], I.clay0, 1);
      eye(c, -9 + v, -33, 5.4, s.look, s.lid, I.moss2, I.clay0); eye(c, 6 + v, -30, 3.4, s.look, s.lid, I.gold2, I.clay0); mouth(c, -3, -8, 13, 11, .12 + s.k * .9, 5, I.gold);
      for (let i = 0; i < 9; i++) { const p = (s.t * .35 + i * 7.3) % 46; c.fillStyle = [I.gold3, I.moss3, I.clay4][i % 3]; c.fillRect((-44 + i * 11 + S(p * .2 + i) * 4) | 0, (-10 - p * .85) | 0, 1, 1); }
    } },
    // 异种感官相机。茎上一堆眼睛，看的方向各不相同。
    senses: { w: 62, h: 78, edge: I.night, draw(c, s) {
      const st = [[-17, -34, 6.4, I.plum2], [15, -42, 7.6, I.teal2], [-5, -62, 8.6, I.gold2], [23, -20, 4.6, I.clay2], [-23, -15, 4, I.blue2], [8, -22, 3.6, I.moss2]];
      st.forEach(([x, y, r], i) => { const v = sway(s, .11, i * 2, 1); line(c, [[0, -4], [x * .25, y * .5], [x + v, y + r]], I.moss1, 4.4); line(c, [[0, -4], [x * .25, y * .5], [x + v, y + r]], I.moss2, 2.2); });
      c.fillStyle = fall(c, -18, 0, I.moss3, I.moss, I.moss1); c.beginPath(); c.moveTo(-20, 0); c.quadraticCurveTo(-16, -19, 0, -18); c.quadraticCurveTo(17, -18, 21, 0); c.fill(); for (let i = 0; i < 18; i++) { c.fillStyle = i % 2 ? I.moss4 : I.moss1; c.fillRect((-15 + hash(i, 1) * 30) | 0, (-2 - hash(i, 2) * 12) | 0, 1, 1); }
      st.forEach(([x, y, r, q], i) => { const v = sway(s, .11, i * 2, 1), b = (s.t + i * 23) % 70 < 3 ? 1 : s.lid, a = s.on || s.k > .3 ? s.look : [S(s.t * .06 + i * 2), S(s.t * .045 + i)]; oval(c, x + v, y, r + 1.6, r + 1.6, I.moss2); eye(c, x + v, y, r, a, b, q, I.moss1); }); mouth(c, 0, -7, 15, 9, .14 + s.k * .9, 6, I.moss1);
    } },
    // 呼吸画笔。两只肺连着喇叭，吹出来的是线。
    breath: { w: 84, h: 80, edge: I.night, draw(c, s) {
      const b = S(s.t * .16), r = 1 + b * .05 + s.k * .05; for (let i = 0; i < 4; i++) { const n = 22 + b * 6, y = -70 + i * 5.4; line(c, Array.from({ length: 14 }, (_, j) => [15 + j * n / 13, y + (j * .35) * (i - 1.5) + S(j * .8 + s.t * .5 + i * 1.4) * (.3 + j * .16)]), [I.deep, I.clay, I.blue, I.moss1][i], 1); }
      const pipe = [[0, -14], [0, -40], [-5, -48], [-3, -56], [4, -61]]; line(c, pipe, I.clay0, 6); line(c, pipe, I.clay3, 3.6); for (let y = -42; y < -14; y += 4) line(c, [[-2, y], [2, y]], I.clay, 1); poly(c, [[1, -65], [15, -75], [18, -52], [2, -57]], I.clay2); oval(c, 16, -63, 3.4, 11, I.clay0, -.06); oval(c, 16.6, -63, 2.2, 9, I.night, -.06);
      for (const d of [-1, 1]) { c.fillStyle = ball(c, d * 14, -26, 26 * r, I.blue4, I.blue3, I.blue); c.beginPath(); c.moveTo(d * 5, -40); c.bezierCurveTo(d * 9, -52 * r, d * 18, -46 * r, d * 21 * r, -30); c.bezierCurveTo(d * 25 * r, -18, d * 30 * r, -8, d * 27 * r, 0); c.quadraticCurveTo(d * 17, -7, d * 6, -5); c.quadraticCurveTo(d * 9, -20, d * 5, -40); c.fill();
        for (const [y, x, z] of [[-34, 13, -38], [-27, 18, -30], [-13, 20, -9], [-10, 13, -8]]) { line(c, [[d * 2, y + 2], [d * 8, y], [d * x, z]], I.clay2, 1.3); } }
      eye(c, -14, -21, 4.8, s.look, s.lid, I.clay2, I.blue); eye(c, 14, -20, 3.8, s.look, s.lid, I.clay2, I.blue); oval(c, 0, -8, 9, 8.4, I.clay3); mouth(c, 0, -7.5, 13, 11, .14 + s.k * .9, 4, I.clay0);
    } },
    // 活体画笔。一团刺，有东西喂才竖起来。
    brush: { w: 64, h: 44, edge: I.night, draw(c, s) {
      const n = 22; for (let i = 0; i < n; i++) { const a = Math.PI + (i + .5) / n * Math.PI, l = 12 + hash(i, 2) * 10 + s.k * 8 + sway(s, .2, i, 1), q = a + sway(s, .1, i * 1.7, .06); const p = [Math.cos(q) * (l + 9), -9 + S(q) * (l + 3)]; line(c, [[Math.cos(a) * 10, -10 + S(a) * 6], p], [I.moss1, I.moss, I.clay0][i % 3], 2.2); c.fillStyle = [I.gold3, I.clay3, I.moss4][i % 3]; c.fillRect(p[0] | 0, p[1] | 0, 1, 2); }
      oval(c, 0, -11, 15, 11.5, ball(c, 0, -12, 16, I.moss3, I.moss, I.moss0)); for (let i = 0; i < 20; i++) { c.fillStyle = i % 3 ? I.moss1 : I.moss4; c.fillRect((-12 + hash(i, 5) * 24) | 0, (-3 - hash(i, 6) * 16) | 0, 1, 2); }
      eye(c, 0, -15, 5.6, s.look, s.lid, I.clay2, I.moss0); mouth(c, 0, -4.5, 13, 8, .16 + s.k * .9, 5, I.moss0);
    } },
    // 无法驯服的材料。一坨会塌的泥。
    clay: { w: 64, h: 40, edge: I.night, draw(c, s) {
      const p = []; for (let i = 0; i <= 24; i++) { const u = i / 24, a = Math.PI * (1 + u), r = 1 + S(u * 9 + s.t * .12) * .07 + S(u * 17 - s.t * .09) * .05; p.push([Math.cos(a) * 26 * r, S(a) * (25 + s.k * 5) * r * (u > .55 ? .86 : 1.04)]); } poly(c, [...p, [28, 0], [-28, 0]], ball(c, -2, -12, 28, I.gold4, I.gold2, I.brass));
      for (const [x, l, w] of [[-18, 12, 4], [11, 16, 5], [21, 8, 4]]) { const d = (s.t * .12 + x) % 5; line(c, [[x, -l], [x + 1, -l + 5 + Math.abs(d)]], I.clay2, w); oval(c, x + 1, -l + 6 + Math.abs(d), w * .6, w * .7, I.clay3); } oval(c, -5, -25 - s.k * 4, 9, 3, I.clay3);
      eye(c, -9, -17, 3.6, s.look, s.lid, I.teal2, I.brass); eye(c, 6, -19, 5, s.look, s.lid, I.teal2, I.brass); mouth(c, -2, -6.5, 22, 9, .15 + s.k * .9, 7, I.brass);
    } },
    // 微观考古。菊石，触手伸在外面摸。
    shell: { w: 64, h: 46, edge: I.night, draw(c, s) {
      for (let i = 0; i < 6; i++) { const y = -4 - i * 1.6, l = 15 + i * 1.4 + s.k * 4; line(c, Array.from({ length: 9 }, (_, j) => [-10 - j / 8 * l, y - j * .7 * (i - 2) * .5 + S(j * .8 + s.t * .3 + i) * (.4 + j * .22)]), i % 2 ? I.clay2 : I.clay3, 2); }
      oval(c, 9, -20, 21, 20, ball(c, 7, -22, 23, I.blue4, I.blue2, I.deep)); const q = curl(9, -20, 18, 2.6, 2.4, 1); line(c, q, I.night, 2.4); for (let i = 0; i < 28; i++) { const a = 2.4 + i / 28 * 9, r = 19.5 - i * .5; line(c, [[9 + Math.cos(a) * r, -20 + S(a) * r], [9 + Math.cos(a + .12) * (r - 4), -20 + S(a + .12) * (r - 4)]], i % 3 ? I.blue3 : I.gold3, 1); }
      oval(c, -9, -9, 9, 8.6, I.clay3); eye(c, -9, -14, 4.6, s.look, s.lid, I.gold2, I.clay0); mouth(c, -10, -4.5, 9, 7, .18 + s.k * .9, 3, I.clay0);
    } },
    // 人工生命世界。一只罐子，里面有自己的地和东西在走。
    jar: { w: 62, h: 48, edge: I.night, draw(c, s) {
      oval(c, 0, -21, 23, 20, fall(c, -41, 0, I.blue4, I.blue3, I.blue2)); c.save(); c.beginPath(); c.ellipse(0, -21, 21.5, 18.6, 0, 0, 7); c.clip(); c.fillStyle = fall(c, -18, -2, I.moss2, I.moss1, I.moss0); c.fillRect(-24, -14, 48, 16); for (let i = 0; i < 12; i++) { const x = -20 + i * 3.6, h = 3 + hash(i, 3) * 11; line(c, [[x, -13], [x + sway(s, .1, i, 1.4), -13 - h]], i % 2 ? I.moss : I.moss1, 1); if (i % 3 === 0) line(c, curl(x + 2, -14 - h, 2.6, 1.2, Math.PI), I.moss, 1); }
      for (let i = 0; i < 5; i++) { const u = (s.t * (.05 + i * .017) + i * 9) % 44, d = u > 22 ? 44 - u : u, x = -13 + d * 1.2, y = -11 + i * 1.7; for (let j = 0; j < 4 + i; j++) oval(c, x - j * 1.6 * (u > 22 ? -1 : 1), y + S(j + s.t * .4) * .7, 1.3, 1.2, [I.clay3, I.gold3, I.plum2, I.clay2, I.blue4][i]); } oval(c, 12, -32, 3, 3, I.gold4); c.restore();
      line(c, [[-15, -31], [-11, -35], [-6, -37]], I.ash4, 1.6); c.fillStyle = I.clay2; c.fillRect(-10, -44, 20, 4); c.fillStyle = I.clay3; c.fillRect(-10, -44, 20, 1); poly(c, [[-18, 0], [-14, -5], [14, -5], [18, 0]], I.brass); if (s.on) line(c, [[-16, -14], [-19, -22], [-15, -30]], I.gold4, 1.4);
    } },
    // 规则骰子。三面都长着眼睛，隔一会儿换一个点数。
    dice: { w: 56, h: 56, edge: I.night, draw(c, s) {
      c.save(); c.scale(.85, .85);
      const hop = s.on || s.k > .3 ? Math.abs(S(s.t * .6)) * 3 : 0, y = -hop, roll = s.on ? s.t >> 1 : s.t >> 5, at = (o, a, b, u, v) => [o[0] + a[0] * u + b[0] * v, o[1] + a[1] * u + b[1] * v + y], L = [-27, -44], M = [0, -31], R = [27, -44], T = [0, -57], down = [0, 31];
      const top = [L, [27, -13], [27, 13]], left = [L, [27, 13], down], right = [M, [27, -13], down], face = ([o, a, b], f) => poly(c, [at(o, a, b, 0, 0), at(o, a, b, 1, 0), at(o, a, b, 1, 1), at(o, a, b, 0, 1)], f);
      face(left, fall(c, -44, 0, I.clay3, I.clay2, I.clay)); face(right, fall(c, -44, 0, I.plum2, I.plum2, I.plum)); face(top, fall(c, -57, -31, I.gold4, I.clay4));
      for (const [p, q] of [[L, M], [M, R], [M, [0, 0]]]) line(c, [[p[0], p[1] + y], [q[0], q[1] + y]], I.gold4, 1.4);
      const PIPS = [[[.5, .5]], [[.27, .27], [.73, .73]], [[.22, .22], [.5, .5], [.78, .78]], [[.27, .27], [.73, .27], [.27, .73], [.73, .73]]], put = (f, n, r, iris, skip) => PIPS[n].forEach(([u, v], i) => { const [a, b] = at(...f, u, v); if (skip) oval(c, a, b, r, r * .62, i % 2 ? I.plum : I.clay0); else eye(c, a, b, r, s.look, (s.t + i * 17) % 71 < 2 ? 1 : s.lid, iris, I.plum); });
      put(top, (roll + 2) % 4, 3.4, 0, true); { const n = roll % 3; if (n === 0) put([left[0], left[1], [0, 22]], 0, 6.4, I.teal2); else put([left[0], left[1], [0, 22]], 1, 4.4, I.teal2); } put(right, (roll + 1) % 4 || 1, 3.6, I.gold2);
      mouth(c, -13.5, -13 + y, 15, 10, .14 + s.k * .9, 5, I.clay0); c.restore();
    } },
    // 双头虫。两头各吃一份，搅在一起。
    twin: { w: 124, h: 34, edge: I.night, draw(c, s) {
      const pts = Array.from({ length: 27 }, (_, i) => { const u = i / 26 * 2 - 1; return [u * 44, -9 + Math.cos(u * 9 + s.t * .1) * 2.6 - Math.abs(u) ** 4 * 5]; }); line(c, pts, I.plum, 15); line(c, pts.map(([x, y]) => [x, y - 1]), I.plum2, 11); line(c, pts.map(([x, y]) => [x, y - 4]), I.clay3, 3.4);
      pts.forEach(([x, y], i) => { if (i % 2 === 0) { line(c, [[x, y - 6], [x + S(i) * 1, y + 5]], I.plum, 1); line(c, [[x, y + 6], [x + (i + (s.t >> 1)) % 3 - 1, 0]], I.clay0, 1.6); } }); [-1, 1].forEach((d, n) => { const k = s.both ? s.both[n] : s.k, y = -17 - S(s.t * .12 + n * 2) * 1; oval(c, d * 49, y, 12, 11, ball(c, d * 47, y, 13, I.clay4, I.plum2, I.plum)); eye(c, d * 46, y - 4, 4.6, s.look, s.lid, n ? I.gold2 : I.teal2, I.plum); mouth(c, d * 52, y + 5, 12, 10, .16 + k * .9, 5, I.plum); });
    } },
    // 空地。一棵刚冒头的东西，旁边插着牌子。
    lot: { w: 60, h: 38, edge: I.night, draw(c, s) {
      line(c, [[-13, 0], [-12, -18]], I.brass, 3); poly(c, [[-25, -28], [2, -30], [3, -15], [-24, -13]], I.gold2); line(c, [[-21, -23], [-4, -24.5]], I.brass, 1); line(c, [[-21, -19], [-9, -20]], I.brass, 1); const v = sway(s, .12, 0, 1.2); line(c, [[16, 0], [16 + v, -11]], I.moss2, 2); line(c, curl(19 + v, -12, 3.4, 1.4, Math.PI), I.moss3, 1.6); for (let i = 0; i < 9; i++) { c.fillStyle = I.moss; c.fillRect(-26 + i * 6.6 | 0, -1 - hash(i) * 3 | 0, 1, 4); } if (s.on) eye(c, 24, -5, 3, s.look, 0, I.gold2, I.moss1);
    } },
    // 未完待续。一盏灯和一本摊开的本子。
    note: { w: 58, h: 38, edge: I.night, draw(c, s) {
      const f = (s.t >> 1) % 3; line(c, [[17, 0], [18, -24], [13, -30], [8, -27]], I.ash1, 2); oval(c, 8, -21, 10 + f, 9 + f, I.brass); poly(c, [[4, -25], [12, -25], [13, -17], [3, -17]], I.gold4); poly(c, [[-22, -4], [-9, -9], [-8, 0], [-20, 2]], I.ash4); poly(c, [[-9, -9], [6, -6], [7, 2], [-8, 0]], I.ash3); for (let i = 0; i < 3; i++) { line(c, [[-19, -3 + i * 1.8], [-11, -6 + i * 1.9]], I.ash1, .8); line(c, [[-6, -6 + i * 1.9], [3, -4 + i * 1.8]], I.ash1, .8); }
    } }
  };
  const cache = {};
  /** 画一帧，返回压好颜色的小画布。 */
  function frame(kind, s) {
    const q = all[kind], pad = 8, w = q.w + pad * 2, h = q.h + pad * 2, v = cache[kind] ||= Art.make(w, h), c = Art.pen(v); c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, w, h); c.translate(w >> 1, h - pad); q.draw(c, s); Art.quantise(c, w, h, 24, q.edge); return { v, ox: w >> 1, oy: h - pad };
  }
  /** 飞虫，三拍翅膀。 */
  function moth(c, x, y, t, held) {
    const o = [1, .5, .15, .5][t % 4]; c.save(); c.translate(Math.round(x), Math.round(y)); for (const d of [-1, 1]) { oval(c, d * 5 * o, -2, 5 * o + .8, 4.6, I.night); oval(c, d * 5 * o, -2, 5 * o, 3.8, I.gold3); oval(c, d * 3.6 * o, 3, 3.4 * o + .6, 3, I.night); oval(c, d * 3.6 * o, 3, 3.4 * o, 2.2, I.clay3); oval(c, d * 5.6 * o, -2.4, 1.5 * o, 1.4, I.plum); line(c, [[d, -4], [d * 3, -9]], I.night, .9); } oval(c, 0, 0, 1.5, 4.6, I.night); if (held) { c.fillStyle = I.gold4; c.fillRect(-3, 6, 6, 5); } c.restore();
  }
  /** 地上爬的虫。 */
  function worm(c, x, y, t, dir) { for (let i = 9; i >= 0; i--) { const h = Math.max(0, S(t * .5 - i * .7)) * 3, a = x - dir * i * 3; oval(c, a, y - 3.5 - h, 3.8, 3.8, I.night); oval(c, a, y - 3.8 - h, 2.7, 2.7, i % 3 ? I.teal2 : I.gold2); } oval(c, x + dir * 2, y - 6, 3.2, 3.2, I.ash4); oval(c, x + dir * 3, y - 6, 1.3, 1.3, I.night); }
  return { all, frame, moth, worm };
})();
