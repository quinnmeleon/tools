'use strict';
// 双头虫的胃：两份图或影片，一格一格算成第三份。加一种搅法，就在 WAYS 里加一行。
const Mix = (() => {
  const L = (r, g, b) => r * .3 + g * .59 + b * .11;
  /** f(a, b, k, x, y) 收到两个像素 [r,g,b,透明] 和左右比例 k(0–1)，返回新像素。 */
  const WAYS = [
    { id: 'side', name: T('摆在一起', 'Side by side') },
    { id: 'tile', name: T('一块一块换', 'Swap in patches'), f: (a, b, k, x, y, n) => Art.hash(x / n | 0, y / n | 0) < k ? b : a },
    { id: 'light', name: T('亮处归左，暗处归右', 'Light from left, dark from right'), f: (a, b, k) => L(...a) > k * 255 ? a : b },
    { id: 'skin', name: T('左的形，右的色', 'Left shape, right colour'), f: (a, b, k) => { const d = L(...a) - L(...b), q = .35 + k * .65; return [0, 1, 2].map(i => a[i] + (b[i] + d - a[i]) * q); } },
    { id: 'odd', name: T('只留不一样的', 'Keep only the difference'), f: (a, b, k) => [0, 1, 2].map(i => 233 - Math.abs(a[i] - b[i]) * (.5 + k * 1.4)) },
    { id: 'strip', name: T('切成条插着放', 'Sliced and shuffled'), f: (a, b, k, x, y, n) => ((x + L(...a) * .16) / n | 0) % 10 < k * 10 ? b : a }
  ];
  const heads = [null, null]; let way = WAYS[0], much = .5, run = 0, live = false;
  const work = [0, 1].map(() => { const c = document.createElement('canvas'); return { c, x: c.getContext('2d', { willReadFrequently: true }) }; });
  async function media(blob, kind) { const u = URL.createObjectURL(blob);
    if (kind === 'image') { const i = new Image(); i.src = u; await i.decode(); return { el: i, w: i.naturalWidth || 800, h: i.naturalHeight || 800, url: u }; }
    const v = document.createElement('video'); v.muted = v.loop = v.playsInline = true; v.src = u; await new Promise((ok, no) => { v.onloadeddata = ok; v.onerror = () => no(Error(T('这段影片这个浏览器打不开', 'This browser cannot open that video'))); v.play().catch(() => {}); }); v.play().catch(() => {}); return { el: v, w: v.videoWidth, h: v.videoHeight, url: u, secs: isFinite(v.duration) ? v.duration : 5 }; }
  async function put(i, piece) { const old = heads[i]; heads[i] = null; if (old) { old.el.pause?.(); URL.revokeObjectURL(old.url); } if (piece) heads[i] = { ...await media(await Pool.blob(piece), Pool.kind(piece)), piece }; }
  const cover = (q, m, w, h) => { const k = Math.max(w / m.w, h / m.h); q.drawImage(m.el, (w - m.w * k) / 2, (h - m.h * k) / 2, m.w * k, m.h * k); };
  function draw(out, side) {
    const [a, b] = heads, c = out.getContext('2d'); if (!a && !b) return false; const one = a || b, k = Math.min(1, side / Math.max(one.w, one.h)), w = Math.round(one.w * k / 2) * 2, h = Math.round(one.h * k / 2) * 2;
    if (way.id === 'side' || !a || !b) { const gap = Math.round(w * .02) * 2, W = a && b ? w * 2 + gap : w; if (out.width !== W || out.height !== h) { out.width = W; out.height = h; } c.clearRect(0, 0, W, h); [a, b].filter(Boolean).forEach((m, i) => { const k = Math.min(w / m.w, h / m.h); c.drawImage(m.el, i * (w + gap) + (w - m.w * k) / 2, (h - m.h * k) / 2, m.w * k, m.h * k); }); return true; }
    if (out.width !== w || out.height !== h) { out.width = w; out.height = h; } const d = work.map((o, i) => { if (o.c.width !== w || o.c.height !== h) { o.c.width = w; o.c.height = h; } o.x.fillStyle = '#e9e9e9'; o.x.fillRect(0, 0, w, h); cover(o.x, heads[i], w, h); return o.x.getImageData(0, 0, w, h); });
    const [p, q] = d.map(i => i.data), n = Math.max(4, Math.round(Math.max(w, h) / 40)), A = [0, 0, 0], B = [0, 0, 0];
    for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i += 4) { A[0] = p[i]; A[1] = p[i + 1]; A[2] = p[i + 2]; B[0] = q[i]; B[1] = q[i + 1]; B[2] = q[i + 2]; const r = way.f(A, B, much, x, y, n); p[i] = r[0]; p[i + 1] = r[1]; p[i + 2] = r[2]; } c.putImageData(d[0], 0, 0); return true;
  }
  function show(out) { live = true; const me = ++run; let last = 0; draw(out, 720); const go = t => { if (!live || me !== run) return; requestAnimationFrame(go); if (t - last < 60 || !heads.some(m => m?.el.tagName === 'VIDEO')) return; last = t; draw(out, 480); }; requestAnimationFrame(go); }
  function stop() { live = false; run++; }
  async function still() { const c = document.createElement('canvas'); draw(c, 1800); return new Promise((ok, no) => c.toBlob(b => b ? ok(b) : no(Error(T('没吐出来', 'Nothing came out'))), 'image/png')); }
  /** 一格一格定住两段影片再画，所以慢机器也不会丢帧。 */
  async function film(tell) { stop(); const c = document.createElement('canvas'), F = Film(c), v = heads.filter(m => m?.el.tagName === 'VIDEO'), secs = Math.min(8, Math.max(...v.map(m => m.secs))), n = Math.max(12, Math.round(secs * F.FPS)); v.forEach(m => m.el.pause());
    try { for (let i = 0; i < n; i++) { await Promise.all(v.map(m => new Promise(ok => { const t = (i / F.FPS) % m.secs; if (Math.abs(m.el.currentTime - t) < .001) return ok(); const end = () => { clearTimeout(w); m.el.onseeked = null; ok(); }, w = setTimeout(end, 1500); m.el.onseeked = end; m.el.currentTime = t; }))); draw(c, 960); await F.snap(0, true); tell(i / n * .8); } return await F.make(F.take(), p => tell(.8 + p * .2)); } finally { v.forEach(m => m.el.play().catch(() => {})); } }
  return { WAYS, heads, put, draw, show, stop, still, film, get way() { return way; }, set way(w) { way = w; }, get much() { return much; }, set much(v) { much = v; } };
})();
