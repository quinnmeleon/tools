// 手：一个线头怎么走。气越大走得越快、越粗；动作（gesture）决定它走成什么样；留白、边缘、底图的轮廓会把它引开。
const Hand = (paper, line = Line) => {
  const { hill, clamp } = line, STEP = 2.6, PI = Math.PI, wrap = a => a - 2 * PI * Math.round(a / (2 * PI)), R = Math.random;
  const LIMIT = { sweep: 0.16, meander: 0.2, coil: 0.3, pleat: 0.34, splinter: 0.55, lens: 0.06, skip: 0.14 };
  const make = (x, y, a, l, extra = {}) => ({ x, y, a, base: a, l, e: 0, v: 0, owe: 0, s: 0, phi: R(), off: 0, next: 0, side: R() < 0.5 ? -1 : 1, wide: 1, gap: 1, gapTo: 0, g: { g: 'sweep', hand: 1, size: 1, swing: 0.5, loose: 0.5 }, seed: Math.floor(R() * 900), ...extra });
  /** 有底图：骑在线描上走，左右摆着穿过它。走到头、或这一段已经画过了，就抬笔（hop）去别处。tight 越小越常离开自己乱逛。返回 true 表示这一步走完了。 */
  const ride = (h, ds, lvl, rough, g) => {
    const tight = paper.tight;
    if (!h.on) {
      if (h.s < (h.roam || 0)) return false; const n = paper.near(h.x, h.y); if (!n) return false; const [l, j, d] = n;
      if (d > 26) { h.base += Math.max(-0.09, Math.min(0.09, wrap(Math.atan2(l.y[j] - h.y, l.x[j] - h.x) - h.base) * 0.12 * (0.2 + tight))) * ds; if (h.s > (h.lost ??= h.s + 260)) h.hop = tight > 0.3; return false; }
      const ahead = q => { let c = 0; for (let i = 1; i < 60; i++) c += l.cov[j + q * i] ?? 1.2; return c; }, dir = ahead(1) + (Math.cos(h.a - Math.atan2(l.y[Math.min(l.x.length - 1, j + 3)] - l.y[j], l.x[Math.min(l.x.length - 1, j + 3)] - l.x[j])) < 0 ? 12 : 0) <= ahead(-1) ? 1 : -1;
      h.on = l; h.j = j; h.dir = dir; h.dx = h.x - l.x[j]; h.dy = h.y - l.y[j]; h.lost = undefined; h.worn = 0; h.leave = h.s + 160 + 900 * tight * (0.4 + R()); h.lag = 0;
    }
    const l = h.on, n = l.x.length; h.j += h.dir; h.dx *= 0.92; h.dy *= 0.92;
    if (h.j < 2 || h.j > n - 3) { h.on = null; const m = paper.near(h.x + Math.cos(h.a) * 16, h.y + Math.sin(h.a) * 16); if (m && m[0] !== l && m[2] < 20 && m[0].cov[m[1]] < 1) { h.x += Math.cos(h.a) * ds; h.y += Math.sin(h.a) * ds; h.base = h.a; return true; } // 旁边正好有另一条，顺过去
      if (R() < tight * 1.1) h.hop = true; else h.roam = h.s + 40 + 500 * (1 - tight); h.base = h.a; return false; }
    h.worn = l.cov[h.j] > 1.5 ? h.worn + 1 : 0; l.cov[h.j] += 1; if (h.worn > 34 && paper.fresher()) { h.on = null; h.hop = true; h.base = h.a; return false; }
    if (h.s > h.leave) { h.on = null; if (R() > tight) h.roam = h.s + 60 + 700 * (1 - tight); else h.hop = true; h.base = h.a; return false; }
    // 动作在这里变成怎么绕：轻轻摆、来回弯、打折、散开、断续
    const t = h.g.g, z = (4.5 + 6.5 * lvl) * (0.6 + 0.9 * (1 - tight)) * h.g.size * (1 - 0.45 * (h.tone || 0)) + (h.burst = (h.burst || 0) * 0.93), p = (h.wind = (h.wind || 0) + ds * (1 + 0.7 * (h.tone || 0))) / (13 + 10 * h.g.size); let o = 0, wide = 0.7, gap = 1;
    if (t === 'meander') o = 1.7 * Math.sin(p * 0.8); else if (t === 'coil') o = 1.4 * Math.sin(p * 1.5) + 0.7 * Math.sin(p * 0.5); else if (t === 'pleat' || t === 'splinter') o = 1.5 * (2 * Math.abs(((p * 0.32) % 2) - 1) - 1); else o = 0.9 * Math.sin(p * 0.45);
    if (t === 'lens') wide = 0.7 + 3.4 * Math.max(0, Math.sin(h.s / 60)) ** 2; if (t === 'skip' && hill(h.s / 90, h.seed + 6) < 0.3) gap = 0;
    h.wide += (wide - h.wide) * 0.06 * ds; h.gap += ((h.whole ? 1 : gap) - h.gap) * 0.09 * ds; h.sway = (h.sway || 0) + (o - (h.sway || 0)) * 0.3;
    const a = Math.atan2(l.y[h.j + 2] - l.y[h.j - 2], l.x[h.j + 2] - l.x[h.j - 2]), q = h.sway * z + (1 + 9 * rough) * (hill(h.s / 6, h.seed + 5) - 0.5), x = l.x[h.j] - Math.sin(a) * q + h.dx, y = l.y[h.j] + Math.cos(a) * q + h.dy;
    h.a = Math.atan2(y - h.y, x - h.x); h.base = h.a; h.x = x; h.y = y; return true;
  };
  const move = (h, ds, lvl, rough, to) => {
    const { g, hand, size, swing, loose } = h.g, M = paper.near && paper.tight > 0.4 ? 'plain' : paper.mood; h.s += ds;
    // 往哪边去：先看哪边空
    const look = q => { const a = h.base + q; let c = 0; for (const d of [55, 120, 200]) c += paper.weight(h.x + Math.cos(a) * d, h.y + Math.sin(a) * d, M === 'kin' ? -0.8 : 1) * (d === 55 ? 1 : 0.7); return c; };
    if (!(h.n = ((h.n || 0) + 1) % 4)) { const L = look(-0.85), C = look(0), Q = look(0.85), low = Math.min(L, Q); h.pull = low < C - 0.05 ? (L < Q ? -1 : 1) * clamp((C - low) * 0.9, 0, 1.4) : 0; }
    h.base += (h.pull || 0) * 0.02 * ds + (hill(h.s / 90, h.seed) - 0.5) * 0.016 * ds;
    const toward = (a, k) => (h.base += Math.max(-0.09, Math.min(0.09, wrap(a - h.base) * k)) * ds);
    if (M === 'heavy') toward(PI / 2, 0.006); if (M === 'rising') toward(-PI / 2, 0.006);
    if (h.tone && !paper.near) toward(-PI / 2 * Math.sign(h.tone), 0.035 * Math.min(1, Math.abs(h.tone) * 1.4) * clamp(((h.tone > 0 ? h.y : paper.size[1] - h.y) - 50) / 150)); // 音高往上，线往上爬
    if (h.kick) { h.base += h.kick; h.a += h.kick * 0.6; h.kick = 0; }
    if (to) toward(Math.atan2(to[1] - h.y, to[0] - h.x), to[2]);
    if (paper.near && !h.loose) { if (ride(h, ds, lvl, rough, g)) return; }
    let want = h.base, wide = 1, gap = 1;
    if (g === 'sweep' || g === 'splinter' || g === 'skip') {
      if (h.s > h.next) { const sharp = g === 'splinter'; h.next = h.s + (sharp ? 22 + 80 * R() : 45 + 150 * R()) * size; if (R() < 0.75) h.side *= -1; h.off = h.side * (sharp ? 0.7 + 1.3 * R() : 0.15 + 0.65 * R()); if (g === 'skip' && R() < 0.35) h.gapTo = h.s + 26 + 60 * R(); }
      want += h.off; if (h.s < h.gapTo) gap = 0;
    } else if (g === 'meander') { h.phi += ds / ((95 + 130 * lvl) * size); want += (1.25 + 0.75 * swing) * Math.sin(2 * PI * h.phi) * (0.75 + 0.5 * hill(h.s / 120, h.seed + 1)); }
    else if (g === 'coil') { const r = (15 + 46 * lvl) * size * (0.35 + 1.3 * hill(h.s / 260, h.seed + 2)); h.phi += ds / (2 * PI * r); want += hand * 2 * PI * h.phi; }
    else if (g === 'pleat') { if (h.s > h.next) { h.next = h.s + (26 + 90 * lvl) * size * (0.75 + 0.5 * R()); h.side *= -1; h.off = h.side * (1.2 + 0.2 * swing); } want += h.off; }
    else if (g === 'lens') wide = 1 + (9 + 16 * loose) * Math.max(0, Math.sin(h.s / (42 + 40 * size))) ** 1.4;
    if (h.loose) { want = h.base + (want - h.base) * 0.3; wide = Math.min(wide, 2); gap = 1; }
    const k = LIMIT[g]; h.a += Math.max(-k, Math.min(k, wrap(want - h.a) * (g === 'coil' ? 0.5 : 0.16))) * ds * (g === 'coil' ? 0.5 : 1);
    if (M === 'wide') wide *= 3.2; if (paper.near) wide = Math.min(wide, 2.5);
    h.wide += (wide - h.wide) * 0.06 * ds; h.gap += ((h.whole ? 1 : gap) - h.gap) * 0.09 * ds;
    const shake = (0.12 + 1.5 * rough) * (hill(h.s / 5, h.seed + 5) - 0.5), drift = g === 'coil' ? 0.55 : 0; // 气不稳，线就抖
    h.x += (Math.cos(h.a + shake) + drift * Math.cos(h.base)) * ds; h.y += (Math.sin(h.a + shake) + drift * Math.sin(h.base)) * ds;
    const [W, H] = paper.size, m = 7; if (h.x < m || h.x > W - m || h.y < m || h.y > H - m) { h.x = clamp(h.x, m, W - m); h.y = clamp(h.y, m, H - m); h.base = Math.atan2(H / 2 - h.y, W / 2 - h.x) + (R() - 0.5); }
  };
  /** 过了 dt 秒。lvl 0…1 是这一刻的气；gone：气已经停了，让它收尖。返回线头还活着没有。 */
  const run = (h, dt, lvl, rough, thick, to, gone) => {
    const aim = gone || lvl <= 0.01 ? 0 : (1.3 + 5.8 * lvl) * thick * (h.thin || 1); h.e += (aim - h.e) * (1 - Math.exp(-dt / (aim > h.e ? 0.13 : h.hop ? 0.07 : 0.2)));
    const v = aim ? (130 + 370 * lvl) * (h.fast || 1) : h.v * (h.hop ? 0.7 : 0.96); h.v += (v - h.v) * (1 - Math.exp(-dt / 0.12)); h.owe += h.v * dt; let n = 0;
    while (h.owe >= STEP && n++ < 60) { h.owe -= STEP; move(h, STEP, lvl, rough, to); const e = h.e * h.gap; line.add(h.l, h.x, h.y, e < 0.06 ? 0 : e, h.wide); if (e > 0.3) paper.mark(h.x, h.y); }
    return !(gone && h.e < 0.05);
  };
  return { make, run };
};
