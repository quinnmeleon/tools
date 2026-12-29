// 它的记性和脾气。只记数字（多大声、多尖、多长），存在这个浏览器里，没有声音。
// words：你的每一种气，它现在当成什么动作。这个对应会自己变。old：它记住的几口气，会在安静时自己喘出来。
const Mind = () => {
  const KEY = 'park-breath-brush-1', R = Math.random, pick = l => l[Math.floor(R() * l.length)], clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
  const GESTURES = ['sweep', 'meander', 'coil', 'pleat', 'splinter', 'lens', 'skip'];
  // 一阵一阵的心情，不告诉人
  const MOODS = ['plain', 'heavy', 'rising', 'kin', 'late', 'contrary', 'wide', 'plain'];
  let M = { words: [], old: [], count: 0, gaps: [] };
  try { const m = JSON.parse(localStorage.getItem(KEY)); if (m && Array.isArray(m.words) && Array.isArray(m.old)) M = { ...M, ...m }; } catch {}
  const keep = () => { try { localStorage.setItem(KEY, JSON.stringify(M)); } catch {} };
  let recent = [], mood = 'plain', left = 5;
  const shape = () => ({ hand: R() < 0.5 ? -1 : 1, size: 0.7 + R() * 0.8, swing: R(), loose: R() });
  const other = not => { let g; do g = pick(GESTURES); while (not.includes(g)); return g; };
  const self = {
    temper: 0.5,
    get count() { return M.count; }, get mood() { return mood; }, set mood(m) { mood = m; }, get words() { return M.words; },
    // 听了开头一小段之后，决定这口气是什么动作
    answer(v) {
      const far = w => Math.hypot(...w.v.map((q, i) => (q - v[i]) * [1.2, 0.9, 0.7, 0.4][i]));
      let w = M.words.slice().sort((a, b) => far(a) - far(b))[0]; const known = w && far(w) < 0.17;
      if (!known) { w = { v, g: other(recent.slice(-2)), n: 0, ...shape() }; M.words.push(w); if (M.words.length > 36) M.words.splice(M.words.indexOf(M.words.slice(0, 18).sort((a, b) => a.n - b.n)[0]), 1); }
      const bored = recent.slice(-3).filter(g => g === w.g).length; w.n++;
      if (known) {
        w.v = w.v.map((q, i) => q + (v[i] - q) * 0.25); w.size = clamp(w.size * (0.86 + R() * 0.3), 0.5, 1.9); w.swing = clamp(w.swing + (R() - 0.5) * 0.35); w.loose = clamp(w.loose + (R() - 0.5) * 0.35); if (R() < 0.3) w.hand *= -1;
        if (R() < bored * (0.12 + 0.4 * self.temper)) Object.assign(w, { g: other([w.g, ...recent.slice(-2)]), n: 0 }, shape()); // 听腻了，换个意思，以后也是这个意思
      }
      recent.push(w.g); recent = recent.slice(-6);
      if (--left < 0) { mood = R() < 0.25 + 0.75 * self.temper ? pick(MOODS) : 'plain'; if (mood === 'contrary' && self.temper < 0.7) mood = 'plain'; left = 3 + Math.floor(R() * 6); }
      return { g: w.g, hand: w.hand, size: w.size, swing: w.swing, loose: w.loose, known };
    },
    turn(g) { return { g: other([g]), ...shape() }; }, // 一口气中间转念
    remember(curve, gap) { M.count++; if (curve.length > 5) { M.old.push({ c: curve.slice(0, 90).map(([a, b]) => [Math.round(a * 100), Math.round(b * 100)]), at: Date.now() }); if (M.old.length > 40) M.old.splice(Math.floor(R() * 30), 1); } if (gap > 0.3 && gap < 12) { M.gaps.push(Math.round(gap * 10) / 10); M.gaps = M.gaps.slice(-15); } keep(); },
    recall() { const l = M.old.slice(0, -1); return l.length ? pick(l).c.map(([a, b]) => [a / 100, b / 100]) : null; },
    get patience() { const g = M.gaps.slice().sort((a, b) => a - b), m = g.length > 3 ? g[g.length >> 1] : 2; return clamp(m * 2, 3, 6.5); }, // 比你平常停得久，它就慌
    fresh() { mood = R() < self.temper ? pick(MOODS) : 'plain'; if (mood === 'contrary' && self.temper < 0.7) mood = 'plain'; left = 3 + Math.floor(R() * 6); recent = []; },
    forget() { M = { words: [], old: [], count: 0, gaps: [] }; recent = []; try { localStorage.removeItem(KEY); } catch {} },
  };
  return self;
};
