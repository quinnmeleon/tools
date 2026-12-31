// 霉：一张粗格子。每一格记着谁占着它、多厚、什么时候长到的。只管长，不管画。
const Mold = () => {
  const KINDS = 7, SKINS = 6, MAX = 15, { random, floor, min, max, abs, round } = Math;
  // —— 它记得的事，只存在这个浏览器里。luck 是每个人不同的底子
  let mind = { luck: floor(random() * 1e6), sow: 0, feed: 0, cut: 0, past: [], spots: Array(48).fill(0) };
  try { const m = JSON.parse(localStorage.getItem('time-mold')); if (m?.spots?.length === 48) mind = m; } catch {}
  const remember = () => { try { localStorage.setItem('time-mold', JSON.stringify(mind)); } catch {} };
  const fixed = n => { const x = Math.sin((mind.luck % 9973) * 12.9898 + n * 78.233) * 43758.5453; return x - floor(x); };

  let W = 0, H = 0, N = 0, own, mass, born, rest, scar, L, E, M, rgb, grain, bytes, now = 0, owe = 0, colonies = [], onNew = () => {}, hunger = 1;
  const make = (w, h) => { W = w; H = h; N = w * h; own = new Uint8Array(N); mass = new Float32Array(N); born = new Float32Array(N); rest = new Float32Array(N); scar = new Float32Array(N); L = new Float32Array(N); E = new Float32Array(N); M = new Float32Array(N); rgb = new Uint8ClampedArray(N * 4); bytes = new Uint8Array(N * 4);
    grain = new Float32Array(N); for (const [s, a] of [[23, 0.45], [9, 0.35], [4, 0.2]]) { const gw = floor(w / s) + 3, g = Float32Array.from({ length: gw * (floor(h / s) + 3) }, random); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const X = x / s, Y = y / s, i = floor(X), j = floor(Y), f = X - i, k = Y - j, q = j * gw + i; grain[y * w + x] += a * ((g[q] * (1 - f) + g[q + 1] * f) * (1 - k) + (g[q + gw] * (1 - f) + g[q + gw + 1] * f) * k); } } };
  const resize = (w, h) => { // 换了视频，霉留下，跟着新画面的大小挪一挪
    if (!W) return make(w, h); if (w === W && h === H) return; const o = { W, H, own, mass, born, rest, scar }; make(w, h);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = y * w + x, j = floor((y * o.H) / h) * o.W + floor((x * o.W) / w); own[i] = o.own[j]; mass[i] = o.mass[j]; born[i] = o.born[j]; rest[i] = o.rest[j]; scar[i] = o.scar[j]; } };

  // 动的东西碰到霉，会把它带走一点：小块小块地找它刚才在哪、现在在哪
  const drift = [], B = 8, REACH = 10, lum = (d, i) => (d[i * 4] * 0.3 + d[i * 4 + 1] * 0.59 + d[i * 4 + 2] * 0.11) / 255;
  const carry = d => { for (let by = 0; by + B <= H; by += B) for (let bx = 0; bx + B <= W; bx += B) {
      let near = 0, change = 0, lo = 1, hi = 0; for (let y = 1; y < B; y += 2) for (let x = 1; x < B; x += 2) { const i = (by + y) * W + bx + x, l = L[i]; if (own[i]) near++; change += abs(lum(d, i) - l); lo = min(lo, l); hi = max(hi, l); } if (near < 3 || change < 0.9 || hi - lo < 0.09) continue;
      let best = 1e9, still = 0, U = 0, V = 0; for (let v = -REACH; v <= REACH; v += 2) for (let u = -REACH; u <= REACH; u += 2) { if (bx + u < 0 || by + v < 0 || bx + u + B > W || by + v + B > H) continue; let e = (abs(u) + abs(v)) * 0.012; for (let y = 1; y < B; y += 2) for (let x = 1; x < B; x += 2) e += abs(L[(by + y) * W + bx + x] - lum(d, (by + y + v) * W + bx + x + u)); if (!u && !v) still = e; if (e < best) { best = e; U = u; V = v; } }
      if ((U || V) && best < still * 0.55) drift.push([bx, by, U, V]); }
    const by = []; colonies.forEach(c => (by[c.id] = c));
    for (const [x0, y0, U, V] of drift) for (let y = 0; y < B; y++) for (let x = 0; x < B; x++) { const i = (y0 + y) * W + x0 + x, o = own[i], c = by[o]; if (!c || mass[i] < 0.3 || c.energy < -1200) continue; const n = max(abs(U), abs(V)); for (let s = 2; s <= n; s += 2) { const X = x0 + x + round((U * s) / n), Y = y0 + y + round((V * s) / n), j = Y * W + X; if (X < 0 || Y < 0 || X >= W || Y >= H || own[j] || rest[j] > 0 || grain[j] < 0.36 || random() > room * 1.6) continue; own[j] = o; mass[j] = 0.45; born[j] = now; c.energy -= 0.5; } } };
  const see = (d, first) => { // 看一眼现在的画面：明暗、边、哪里在动
    drift.length = 0; if (!first && colonies.length) carry(d); rgb.set(d); for (let i = 0, p = 0; i < N; i++, p += 4) { const l = (d[p] * 0.3 + d[p + 1] * 0.59 + d[p + 2] * 0.11) / 255; M[i] = first ? 0 : max(M[i] * 0.88, min(1, max(0, abs(l - L[i]) - 0.02) * 6)); L[i] = l; }
    for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) { const i = y * W + x; E[i] = min(1, (abs(L[i + 1] - L[i - 1]) + abs(L[i + W] - L[i - W])) * 2.6); } };

  const spot = (x, y) => min(5, floor((y / H) * 6)) * 8 + min(7, floor((x / W) * 8));
  const temper = kind => { const r = n => fixed(kind * 10 + n), j = () => 0.75 + random() * 0.5, night = [22, 23, 0, 1, 2, 3, 4].includes(new Date().getHours()) ? 1.5 : 1;
    return { dark: (r(1) < 0.45 ? 0.75 * night : r(1) > 0.8 ? -0.35 : 0) * j(), edge: (0.15 + r(2)) * j(), move: (0.2 + r(3) * 1.1) * j(), same: (0.1 + r(4) * 0.9) * j(),
      lace: (r(5) * 5 + 0.6) * j() / (1 + mind.feed / 60), life: (22 + r(6) * 60) * j(), wild: 0.35 + r(7) * 0.65, wall: 4 + r(9) * 14, speed: 0.75 + r(8) * 0.6 }; };
  const choose = i => { // 长出哪一种，看那里多暗、动不动、以前点过几次，剩下的靠运气；刚出现过的先不来
    const k = [0, 1, 2, 3, 4, 5, 6].map(n => 0.25 + random() + fixed(200 + n) * 0.4); k[4] += (L[i] > 0.45 ? 0.5 : -0.4); k[5] += L[i] < 0.45 ? 0.5 : -0.4; k[2] += M[i] * 0.6; k[0] += M[i] * 0.4;
    k[floor(fixed(300 + (mind.sow % 11)) * KINDS)] += 0.5; mind.past.forEach(p => (k[p] *= 0.35)); return k.indexOf(max(...k)); };
  let wear = -1, worn = []; // 花纹：-1 是随它，不会连着来同一种
  const dress = () => { if (wear >= 0) return wear; const l = [0, 1, 2, 3, 4, 5].filter(k => !worn.includes(k)), k = l[floor(random() * l.length)]; worn = [k, ...worn].slice(0, 3); return k; };
  const found = (x, y, kind, energy, tone, skin = dress()) => {
    if (colonies.length >= MAX) return null; let id = 1; while (colonies.some(c => c.id === id)) id++; const i = y * W + x, c = { id, kind, x: x / W, y: y / H, skin, salt: random() * 90, start: now, energy, size: 0, tone: tone ?? random(), a: 0.12 + random() * 0.4, b: random() < 0.5 ? -1 : 1, g: temper(kind), col: [rgb[i * 4], rgb[i * 4 + 1], rgb[i * 4 + 2]], next: now + 9 + random() * 16, slot: -1, len: 0 };
    colonies.push(c); mind.past = [kind, ...mind.past].slice(0, 2); onNew(c); return c; };
  const blot = (c, x, y, r) => { for (let v = -r; v <= r; v++) for (let u = -r; u <= r; u++) { const X = floor(x) + u, Y = floor(y) + v; if (X < 0 || Y < 0 || X >= W || Y >= H || u * u + v * v > r * r + random() * 3) continue; const i = Y * W + X; own[i] = c.id; mass[i] = max(mass[i], 0.75); born[i] = now; rest[i] = 0; } };
  const cell = (x, y) => [min(W - 1, max(0, floor(x * W))), min(H - 1, max(0, floor(y * H)))];

  const sow = (x, y, held) => { // 种。按住拖就顺着手长；点太多次的地方会越来越长不动
    const [X, Y] = cell(x, y); if (held && colonies.includes(held)) { blot(held, X, Y, 2); held.energy += 6; return held; }
    const s = spot(X, Y), tired = mind.spots[s]; mind.sow++; mind.spots[s] = min(40, tired + 1); if (mind.sow % 6 === 0) mind.spots = mind.spots.map(v => max(0, v - 1)); remember();
    if (colonies.length >= MAX) { const c = colonies.reduce((a, b) => (a.size < b.size ? a : b)); wipe(c); }
    const c = found(X, Y, choose(Y * W + X), 1500 / (1 + tired * 0.07)); if (tired > 6) c.g.lace += 2; blot(c, X, Y, 3); return c; };
  const wipe = c => { for (let i = 0; i < N; i++) if (own[i] === c.id) { own[i] = 0; mass[i] = 0; } colonies = colonies.filter(o => o !== c); };
  const feed = (x, y, dt) => { // 喂：附近的都变胖、变快
    const [X, Y] = cell(x, y), r = W * 0.055, hit = new Set(); for (let v = -r | 0; v <= r; v++) for (let u = -r | 0; u <= r; u++) { const a = X + u, b = Y + v; if (a < 0 || b < 0 || a >= W || b >= H || u * u + v * v > r * r) continue; const i = b * W + a; rest[i] = 0; scar[i] = max(scar[i], 0.8); if (own[i]) { hit.add(own[i]); born[i] += dt * 0.5; } }
    for (const c of colonies) if (hit.has(c.id)) { c.energy += (1400 * dt) / hit.size; c.fed = now; } mind.feed += dt * 0.5; return hit.size > 0; };
  let wounded = false;
  const cut = (x0, y0, x1, y1) => { // 切：刀口先空着，记得疼
    const n = Math.ceil(max(abs(x1 - x0) * W, abs(y1 - y0) * H)) + 1, r = 3; let hit = false; for (let s = 0; s <= n; s++) { const X = (x0 + ((x1 - x0) * s) / n) * W, Y = (y0 + ((y1 - y0) * s) / n) * H; for (let v = -r; v <= r; v++) for (let u = -r; u <= r; u++) { const a = floor(X + u), b = floor(Y + v); if (a < 0 || b < 0 || a >= W || b >= H || u * u + v * v > 10) continue; const i = b * W + a; if (own[i]) hit = true; own[i] = 0; mass[i] = 0; rest[i] = 2.5 + random() * 1.5; scar[i] = 1.6 + min(1.5, mind.cut / 40); } }
    wounded ||= hit; return hit; };
  const healed = () => { // 刀放下。被切断的那一块从此过自己的时间
    if (!wounded) return; wounded = false; mind.cut++; remember(); const seen = new Uint8Array(N), st = new Int32Array(N), parts = new Map();
    for (let i = 0; i < N; i++) { if (!own[i] || seen[i]) continue; const o = own[i], list = []; let n = 0; st[n++] = i; seen[i] = 1; while (n) { const p = st[--n], x = p % W; list.push(p); for (let v = -1; v <= 1; v++) for (let u = -1; u <= 1; u++) { const q = p + v * W + u; if (x + u < 0 || x + u >= W || q < 0 || q >= N || seen[q] || own[q] !== o) continue; seen[q] = 1; st[n++] = q; } } if (!parts.has(o)) parts.set(o, []); parts.get(o).push(list); }
    for (const [o, all] of parts) { const c = colonies.find(k => k.id === o); all.sort((a, b) => b.length - a.length); for (const l of all.slice(1)) { if (l.length < 60 || !c) continue; const m = l[l.length >> 1], d = found(m % W, floor(m / W), (c.kind + 1 + floor(random() * (KINDS - 1))) % KINDS, 500, c.tone + 0.15 + random() * 0.2, wear >= 0 ? wear : undefined); if (!d) break; d.start = c.start; for (const i of l) own[i] = d.id; } } };

  let room = 1; const step = dt => {
    now += dt; room = max(0, 1 - colonies.reduce((s, c) => s + c.size, 0) / N / (min(1.2, 0.3 + 0.25 * hunger) * (0.78 + 0.3 * Math.sin(now / 17 + mind.luck)))); // 太满就长不动，留地方给现在；这个限度自己会涨落，像潮水
    const by = []; for (const c of colonies) { by[c.id] = c; c.size = 0; c.gain = 0; c.r = (c.energy > 0 ? 1 : 0.03) * c.g.speed * hunger * min(1, room * 2.2 + (now - (c.fed ?? -9) < 1 ? 0.5 : 0)) * (now - (c.fed ?? -9) < 1 ? 1.9 : 1) * (now - c.start < 2.5 ? 1.7 : 1); }
    for (let i = 0; i < N; i++) {
      if (rest[i] > 0) rest[i] -= dt; if (scar[i] > 0) scar[i] -= dt * 0.12; const o = own[i]; if (!o) continue; const c = by[o]; if (!c) { own[i] = 0; mass[i] = 0; continue; } c.size++; c.gain += M[i];
      const age = now - born[i], g = c.g, end = g.life * (0.55 + grain[i]) * (room > 0 ? 1 : 0.6);
      if (age > end) { mass[i] -= dt * 0.9; if (mass[i] <= 0) { mass[i] = 0; own[i] = 0; rest[i] = 5 + grain[i] * 16; } continue; } // 老了，从中间烂出洞，现在从洞里露出来
      if (mass[i] < 1) mass[i] = min(1, mass[i] + dt * 1.8); if (mass[i] < 0.4) continue;
      const x = i % W, y = (i / W) | 0;
      for (let k = 0; k < 2; k++) {
        const u = floor(random() * 3) - 1, v = floor(random() * 3) - 1, X = x + u, Y = y + v; if ((!u && !v) || X < 0 || Y < 0 || X >= W || Y >= H) continue; const j = Y * W + X, q = own[j]; if (q === o || rest[j] > 0) continue;
        const p4 = j * 4, far = (abs(rgb[p4] - c.col[0]) + abs(rgb[p4 + 1] - c.col[1]) + abs(rgb[p4 + 2] - c.col[2])) / 300;
        let s = g.dark * (0.7 - L[j]) + g.edge * E[j] + g.move * M[j] + g.same * max(0, 0.8 - far * 2) + scar[j] * 0.7, a = (0.022 + max(0, s) ** 2 * 2) * (1 - g.wild + g.wild * 4 * max(0, grain[j] - 0.33)) * Math.exp(-abs(L[i] - L[j]) * g.wall) * c.r;
        if (q) { const e = by[q]; if (!e) continue; const f = fixed(500 + c.kind * 7 + e.kind) - fixed(500 + e.kind * 7 + c.kind) + (c.energy > e.energy ? 0.25 : -0.15); if (f > 0 && random() < a * f * 1.6) { own[j] = o; mass[j] = 0.5; born[j] += (now - born[j]) * 0.6; c.energy += 0.4; e.energy -= 0.3; } continue; } // 吞掉别的时间，但留着它一部分年纪
        let near = 0; if (Y > 0 && Y < H - 1 && X > 0 && X < W - 1) near = !!own[j - 1] + !!own[j + 1] + !!own[j - W] + !!own[j + W] + !!own[j - W - 1] + !!own[j - W + 1] + !!own[j + W - 1] + !!own[j + W + 1];
        if (near > 2 && age < g.lace * (0.5 + grain[j] * 1.6)) continue; if (near < 3) a *= 1.7; // 先伸出去，过一会儿才填满
        if (random() < a) { own[j] = o; mass[j] = 0.06; born[j] = now; c.energy--; }
      }
    }
    for (const c of [...colonies]) { if (!c.size) { colonies = colonies.filter(o => o !== c); continue; } c.energy += (c.gain * 0.16 + 12) * hunger * dt; c.energy = min(c.energy, 4000);
      if (now > c.next) { c.next = now + (10 + random() * 22) / hunger; if (c.size > 350 && colonies.length < 9 && (room > 0.15 || colonies.length < 4)) spore(c); } }
  };
  const spore = c => { // 孢子：落到暗处或刚动过的地方，有时候会变种
    let best = -1, at = 0; for (let n = 0; n < 40; n++) { const x = 4 + floor(random() * (W - 8)), y = 4 + floor(random() * (H - 8)), i = y * W + x; if (own[i] || rest[i] > 0) continue; const s = random() * 0.6 + M[i] * max(0.2, c.g.move) + (1 - L[i]) * c.g.dark + E[i] * c.g.edge; if (s > best) { best = s; at = i; } }
    if (best < 0) return; const kind = random() < 0.35 + min(0.4, mind.cut / 80) ? floor(random() * KINDS) : c.kind, d = found(at % W, floor(at / W), kind, 350 + max(0, c.energy) * 0.35, c.tone + (random() - 0.5) * 0.25, kind === c.kind ? c.skin : undefined); if (!d) return; c.energy *= 0.6; if (kind === c.kind) d.a = c.a * (0.7 + random() * 0.6); blot(d, at % W, floor(at / W), 2); };
  const turn = (x, y, dx) => { const [X, Y] = cell(x, y), c = colonies.find(o => o.id === (O?.[Y * W + X] || own[Y * W + X])); if (c) { c.turn = (c.turn || 0) + dx * 110; c.spin = (c.spin || 0) * 0.6 + dx * 1400; } return c; }; // 拨：手拖多远，它的时间就走多远，松手还会转一会儿
  const run = dt => { for (const c of colonies) if (c.spin) { c.turn += c.spin * dt; c.spin *= Math.exp(-dt * 1.6); if (abs(c.spin) < 0.4) c.spin = 0; } owe = min(owe + dt, 0.2); while (owe >= 0.05) { owe -= 0.05; step(0.05); } };
  // 交给显卡以前先抹匀：边是软的，细节全由花纹来画，不露格子
  let S = null, T = null, Q = null;
  const smear = (a, t, R) => { const k = 1 / (2 * R + 1); for (let y = 0; y < H; y++) { const o = y * W; let s = a[o] * (R + 1); for (let x = 1; x <= R; x++) s += a[o + x]; for (let x = 0; x < W; x++) { t[o + x] = s * k; s += a[o + min(W - 1, x + R + 1)] - a[o + max(0, x - R)]; } }
    for (let x = 0; x < W; x++) { let s = t[x] * (R + 1); for (let y = 1; y <= R; y++) s += t[x + y * W]; for (let y = 0; y < H; y++) { a[x + y * W] = s * k; s += t[x + min(H - 1, y + R + 1) * W] - t[x + max(0, y - R) * W]; } } };
  const pack = () => { calm(); if (S?.length !== N) { S = new Float32Array(N); T = new Float32Array(N); Q = new Float32Array(N); } const by = []; colonies.forEach(c => (by[c.id] = c.start));
    for (let i = 0; i < N; i++) { const o = own[i], m = o ? mass[i] : 0; S[i] = m; Q[i] = o ? m * (born[i] - by[o]) : 0; } for (const R of [3, 2]) { smear(S, T, R); smear(Q, T, R); }
    for (let i = 0, p = 0; i < N; i++, p += 4) { const o = O[i] || near(i), v = S[i] > 0.004 ? min(65535, max(0, (Q[i] / S[i]) * 1092)) : 0; bytes[p] = S[i] * 255; bytes[p + 1] = v >> 8; bytes[p + 2] = o; bytes[p + 3] = v & 255; } return bytes; };
  // 两块霉打架的地方很碎，画之前按周围谁多就算谁的，交界才顺
  let O = null; const calm = () => { if (O?.length !== N) O = new Uint8Array(N); O.set(own); const n = new Uint8Array(MAX + 2); for (let y = 3; y < H - 3; y++) for (let x = 3; x < W - 3; x++) { const i = y * W + x, o = own[i]; if (!o) continue; const a = own[i - 3], b = own[i + 3], c = own[i - 3 * W], d = own[i + 3 * W]; if ((!a || a === o) && (!b || b === o) && (!c || c === o) && (!d || d === o) && own[i + 1] === o && own[i - W] === o) continue;
    let best = o, top = 0; n.fill(0); for (let v = -3; v <= 3; v++) for (let u = -3; u <= 3; u++) { const q = own[i + v * W + u]; if (q && ++n[q] > top) { top = n[q]; best = q; } } O[i] = best; } };
  const near = i => { if (S[i] < 0.004) return 0; for (let d = 1; d < 9; d++) for (const j of [i - d, i + d, i - d * W, i + d * W, i - d * W - d, i - d * W + d, i + d * W - d, i + d * W + d]) if (own[j]) return own[j]; return 0; };
  const clear = () => { own.fill(0); mass.fill(0); rest.fill(0); scar.fill(0); colonies = []; };
  // 自动存用：整片霉，连同每一格的年纪
  const save = () => ({ W, H, now, wear, worn, own: own.slice(), mass: mass.slice(), born: born.slice(), rest: rest.slice(), scar: scar.slice(), grain: grain.slice(), colonies: colonies.map(c => ({ ...c, g: { ...c.g } })) });
  const load = d => { const w = W, h = H; make(d.W, d.H); own.set(d.own); mass.set(d.mass); born.set(d.born); rest.set(d.rest); scar.set(d.scar); grain.set(d.grain); now = d.now; wear = d.wear; worn = d.worn; colonies = d.colonies; owe = 0; if (w) resize(w, h); };
  return { save, load, turn, resize, see, sow, feed, cut, healed, run, pack, clear, remember, KINDS, get W() { return W; }, get H() { return H; }, get now() { return now; }, get list() { return colonies; }, get cover() { let n = 0; for (let i = 0; i < N; i++) if (own[i]) n++; return n / N; }, set onNew(f) { onNew = f; }, set hunger(v) { hunger = v; }, set wear(v) { wear = v; }, SKINS, get mind() { return mind; } };
};
