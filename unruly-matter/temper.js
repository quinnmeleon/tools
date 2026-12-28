/* 每块台面的脾气。开新的一块就重新抽一次，不告诉人。想改材料的性格，改这里。 */
const Temper = (() => {
  const LOOKS = [ // 黏土、干膜、颜料一、颜料二、寄生两色
    { cc: '#c6c4c2', cf: '#1b1a1c', ca: '#2226a8', cb: '#bcc48c', cp: '#9fb9ae', cq: '#4a2f78' },
    { cc: '#8d8a90', cf: '#2a1d22', ca: '#d8d5cf', cb: '#6e2233', cp: '#93a8a4', cq: '#2b2f63' },
    { cc: '#d3d2d0', cf: '#23262a', ca: '#5d3f73', cb: '#a9c0b4', cp: '#c9cfa8', cq: '#1f5a58' },
    { cc: '#3b3a40', cf: '#b3aaa2', ca: '#8a3324', cb: '#b9c4cc', cp: '#7f9a8a', cq: '#5a2a66' }
  ];
  const CRUST = [[.054, .0615], [.037, .0605], [.050, .0620], [.042, .0590], [.046, .0630]]; // 珊瑚、斑、迷宫、孔、虫
  const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255);
  return function (seed) {
    let s = seed >>> 0; const r = () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    const pick = a => a[Math.floor(r() * a.length)], look = LOOKS[seed % LOOKS.length], crust = pick(CRUST);
    const manner = pick(['躲', '躲', '追', '懒']); // 两种颜料怎么相处
    const k = manner === '躲' ? [7, 7] : manner === '追' ? [r() < .5 ? [11, -6] : [-6, 11]][0] : [r() < .5 ? [13, 1.5] : [1.5, 13]][0];
    const taste = r() < .5 ? [.003, .0004] : [.0004, .003], bite = r() < .5 ? [.9, -.4] : [-.4, .9];
    const uni = { k1: [k[0], k[1], .4, 0], k2: [...taste, ...crust], k3: [...bite, .17 + r() * .06, r() * 90], stitch: r() < .55 ? 1 : 0, mood: 1, recall: .006, dry: .07, cg: rgb('#e9e9e9') };
    for (const n in look) uni[n] = rgb(look[n]);
    let mood = 1, goal = 1, until = 20 + r() * 25, clock = 0, tired = 0, snap = 0;
    return { crust, uni, look, manner,
      pushed(d) { tired += d; }, // 黏土被推烦了，会突然一下子弹回去
      live(dt) { clock += dt; if (clock > until) { until = clock + 12 + r() * 40; goal = r() < .18 ? -.7 : .45 + r() * 1.1; if (goal < 0) until = clock + 5 + r() * 6; }
        mood += (goal - mood) * dt * .7; tired = Math.max(0, tired - dt * 14); if (tired > 900 && snap <= 0) { snap = 1.6; tired = 0; } snap -= dt;
        uni.mood = mood; uni.recall = snap > 0 ? .075 : .006; uni.dry = .07 + .05 * Math.min(1, clock / 150); return uni; } };
  };
})();
