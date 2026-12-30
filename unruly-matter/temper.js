/* 每块台面的脾气。开新的一块就重新抽一次，不告诉人。想改材料的性格，改这里。 */
const Temper = (() => {
  const LOOKS = [ // 黏土、干膜、颜料一、颜料二、寄生两色、墨、锈、泡
    { cc: '#c6c4c2', cf: '#1b1a1c', ca: '#2226a8', cb: '#bcc48c', cp: '#9fb9ae', cq: '#4a2f78', cn: '#3d1f4e', cr: '#a8573a', cm: '#dcb9c4' },
    { cc: '#8d8a90', cf: '#2a1d22', ca: '#d8d5cf', cb: '#6e2233', cp: '#93a8a4', cq: '#2b2f63', cn: '#1d3a45', cr: '#b0713f', cm: '#c9b7d6' },
    { cc: '#d3d2d0', cf: '#23262a', ca: '#5d3f73', cb: '#a9c0b4', cp: '#c9cfa8', cq: '#1f5a58', cn: '#22356e', cr: '#9c4a35', cm: '#e0c3b4' },
    { cc: '#3b3a40', cf: '#b3aaa2', ca: '#8a3324', cb: '#b9c4cc', cp: '#7f9a8a', cq: '#5a2a66', cn: '#2f4a3a', cr: '#8f4a2c', cm: '#d5a9b0' },
    { cc: '#c7b6cc', cf: '#2f3f3d', ca: '#d98a96', cb: '#8fb9a4', cp: '#e3d3a0', cq: '#7a4f96', cn: '#4b2a6b', cr: '#b8654f', cm: '#b5d3cb' }, // 粉、薄荷、淡紫，旧旧的
    { cc: '#a9c3b8', cf: '#4a3350', ca: '#8d7bbd', cb: '#e0a79c', cp: '#c6d79a', cq: '#2f7a80', cn: '#1f4f63', cr: '#a65a4c', cm: '#e6c6da' },
    { cc: '#e0c4c6', cf: '#39476a', ca: '#5fa08d', cb: '#b79bcf', cp: '#e9b9a0', cq: '#a03f63', cn: '#5a2244', cr: '#9a6a3a', cm: '#c3d6e0' }
  ];
  const CRUST = [[.054, .0615], [.037, .0605], [.050, .0620], [.042, .0590], [.046, .0630]]; // 珊瑚、斑、迷宫、孔、虫
  const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255);
  return function (seed) {
    let s = seed >>> 0; const r = () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    const pick = a => a[Math.floor(r() * a.length)], look = LOOKS[seed % LOOKS.length], crust = pick(CRUST);
    const manner = pick(['躲', '躲', '追', '懒']); // 两种颜料怎么相处
    const k = manner === '躲' ? [7, 7] : manner === '追' ? [r() < .5 ? [11, -6] : [-6, 11]][0] : [r() < .5 ? [13, 1.5] : [1.5, 13]][0];
    const taste = r() < .5 ? [.003, .0004] : [.0004, .003], bite = r() < .5 ? [.9, -.4] : [-.4, .9];
    const uni = { k1: [k[0], k[1], .4, 0], k2: [...taste, ...crust], k3: [...bite, .17 + r() * .06, r() * 90], stitch: r() < .55 ? 1 : 0, mood: 1, recall: .006, dry: .07, knob: [1, 1, 1], cg: rgb('#e9e9e9') };
    for (const n in look) uni[n] = rgb(look[n]);
    let knob = [1, 1, 1], mood = 1, goal = 1, until = 20 + r() * 25, clock = 0, tired = 0, snap = 0;
    return { crust, uni, look, manner,
      get knob() { return knob; }, set knob(k) { knob = k; uni.knob = k; },
      pushed(d) { tired += d; }, // 黏土被推烦了，会突然一下子弹回去
      live(dt) { clock += dt; if (clock > until) { until = clock + 12 + r() * 40; goal = r() < .18 ? -.7 : .45 + r() * 1.1; if (goal < 0) until = clock + 5 + r() * 6; }
        mood += (goal - mood) * dt * .7; tired = Math.max(0, tired - dt * 14); if (tired > 900 && snap <= 0) { snap = 1.6; tired = 0; } snap -= dt;
        uni.mood = mood; uni.recall = snap > 0 ? .075 : .006; uni.dry = .07 + .05 * Math.min(1, clock / 150); return uni; } };
  };
})();
