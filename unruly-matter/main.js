/* 手、按钮、开场 */
{
  const $ = q => document.querySelector(q), $$ = q => [...document.querySelectorAll(q)], canvas = $('#c'), ring = $('#ring');
  const say = (s, ms = 5000) => { const p = $('#say'); p.textContent = s; p.classList.add('on'); clearTimeout(say.t); say.t = setTimeout(() => p.classList.remove('on'), ms); };
  const LONG = Math.min(innerWidth, innerHeight) < 560 ? 416 : 512, asp = Math.max(.42, Math.min(2.4, innerWidth / innerHeight));
  const W = (asp > 1 ? LONG : Math.round(LONG * asp)) & ~3, H = (asp > 1 ? Math.round(LONG / asp) : LONG) & ~3;
  let lab = null; try { lab = Matter(canvas, W, H); } catch (e) { console.error(e); }
  if (!lab) { say(T('这个浏览器跑不动它，换新版的 Chrome、Edge 或 Safari 试试。', 'This browser can’t run it. Try a recent Chrome, Edge or Safari.'), 1e9); throw new Error('no webgl2'); }
  let age = 0, grain = 0, temper, what = 9, still = false, size = +$('#size').value, sharp = 1, dirty = true, stir = 0;
  // —— 自动存：台面上每一层材料、贴着的图、这块台面的脾气。断了再打开接着揉
  let mine = false, seed0 = 0; const K = Keep('unruly-matter', { every: 12000, canvas, button: '#lang', busy: () => !!rec, skip: () => mine, give: (b, n) => give(b, n.split('.').pop(), n),
    pack: () => { if (!mine) return null; const d = lab.save(); if (!d) return null; const parts = {}, pics = d.pics.map(p => { if (!p) return null; const n = 'pic' + p.id, c = p.src; parts[n] = () => new Promise(r => c.toBlob(r)); return n; }); return { thumb: lab.picture(240 / Math.max(W, H), true), parts, data: { lab: { ...d, pics: null }, pics, seed: seed0, grain, still, what, knob: [0, 1, 2].map(i => $('#k' + i).value) } }; },
    open: async ({ data: d, parts }) => { const [a, b] = await Promise.all(d.pics.map(n => (n && parts[n] ? createImageBitmap(parts[n]) : null))); d.knob.forEach((v, i) => ($('#k' + i).value = v)); begin(d.seed); mine = true; lab.load(d.lab, a, b); while (lab.marks) lab.forget(); marks(); take(d.what); if (still !== d.still) stop(); dirty = true; },
    fresh: () => { mine = false; begin(Math.floor(Math.random() * 1e9)); } });

  // —— 画面大小 ——
  let cw, ch, view, cell, rec = null;
  const fit = () => { if (rec) return; // 录的时候画面大小不变
    const cap = Math.sqrt(1.5e6 / (innerWidth * innerHeight)), d = Math.min(devicePixelRatio || 1, 2, cap) * sharp; cw = canvas.width = Math.max(1, Math.round(innerWidth * d)); ch = canvas.height = Math.max(1, Math.round(innerHeight * d));
    const s = Math.min(cw / W, ch / H); view = [-(cw / s - W) / 2, -(ch / s - H) / 2, 1 / s, 1 / s]; cell = innerWidth / (cw / s); dirty = true; };
  const spot = e => [view[0] + e.clientX / cell, view[1] + e.clientY / cell];

  // —— 开场：台面上已经有东西了 ——
  const curve = (w, pts, r) => { const q = r * Math.sqrt(W * H) / 400, g = i => pts[Math.max(0, Math.min(pts.length - 1, i))], n = Math.max(2, 7 * (pts.length - 1)), k = pts[0][0] * 50; let a = null; // 粗细自己会变，不是一根香肠
    for (let i = 0; i <= n; i++) { const f = i / n * (pts.length - 1), j = Math.min(pts.length - 2, Math.floor(f)), t = f - j, c = d => { const [p0, p1, p2, p3] = [g(j - 1)[d], g(j)[d], g(j + 1)[d], g(j + 2)[d]]; return .5 * (2 * p1 + (p2 - p0) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t + (3 * p1 - p0 - 3 * p2 + p3) * t * t * t); };
      const b = [c(0) * W, c(1) * H]; if (a) lab.lay(w, [...a, ...b], [q * (w > 1 ? .3 + .7 * Math.sin(Math.PI * Math.min(1, (i - .3) / n)) : 1) * (.85 + .3 * Math.sin(k + i * .8) + .14 * Math.sin(k * 2 + i * 1.7)), 3 + Math.floor(i / 5), 1]); a = b; } };
  const begin = seed => { seed0 = seed;
    temper = Temper(seed); grain = seed % 83; temper.knob = [0, 1, 2].map(i => +$('#k' + i).value); lab.setTemper({ ...temper.uni, look: [W * .5, H * .4, 0], t: seed % 500 }); lab.clear();
    const v = Math.floor(seed / 7) % 4, m = p => p.map(([x, y]) => [v & 1 ? 1 - x : x, v & 2 ? 1 - y : y]);
    const drag = (p, r) => { p = m(p); const k = 9; for (let i = 0; i < k; i++) { const at = j => [0, 1].map(d => (p[0][d] + (p[1][d] - p[0][d]) * j / k) * (d ? H : W)); lab.push([...at(i), ...at(i + 1)], [r * Math.sqrt(W * H) / 400, 0, 1]); } };
    curve(1, m([[.44, .44], [.56, .40], [.68, .44], [.75, .54]]), 72);
    curve(0, m([[.20, .36], [.27, .48], [.25, .62]]), 66);
    curve(7, m([[.30, .74], [.42, .62], [.52, .52], [.62, .62]]), 62); curve(7, m([[.85, .22], [.88, .27]]), 24);
    curve(4, m([[.30, .62], [.40, .72], [.50, .60], [.42, .50], [.58, .46], [.66, .64]]), 9); curve(4, m([[.84, .18], [.90, .28]]), 8);
    { const y = innerWidth < 900 ? .76 : .86; curve(11, [[.38, y], [.50, y - .03], [.62, y + .01]], 15); } curve(14, m([[.33, .28], [.36, .31]]), 13); curve(12, m([[.47, .66], [.50, .64]]), 7); curve(13, m([[.63, .24], [.66, .25]]), 6);
    drag([[.18, .36], [.28, .28]], 30); drag([[.30, .56], [.20, .66]], 24); drag([[.74, .30], [.86, .40]], 26);
    swatches(); marks(); lab.glass = [0, 0, 1, 0]; age = 0; lab.remember(); lab.remember(); dirty = true;
  };

  // —— 材料的小样：跟着这块台面的颜色变 ——
  const swatches = () => { const L = temper.look, dot = (w, f) => { const q = $(`[data-w="${w}"] canvas`).getContext('2d'); q.setTransform(1, 0, 0, 1, 0, 0); q.clearRect(0, 0, 88, 88); f(q); };
    const blob = (q, c, k = 0) => { q.fillStyle = c; q.beginPath(); for (let i = 0; i <= 40; i++) { const a = i / 40 * 6.2832, r = 30 + 4 * Math.sin(a * 2 + k) + 3 * Math.sin(a * 3 + k * 2); q.lineTo(44 + r * Math.cos(a), 44 + r * Math.sin(a)); } q.fill(); };
    const light = (q, a = .5) => { const g = q.createRadialGradient(32, 28, 2, 44, 46, 40); g.addColorStop(0, `rgba(255,255,255,${a})`); g.addColorStop(.6, 'rgba(255,255,255,0)'); g.addColorStop(1, 'rgba(0,0,0,.35)'); q.globalCompositeOperation = 'source-atop'; q.fillStyle = g; q.fillRect(0, 0, 88, 88); };
    dot(0, q => { blob(q, L.cc); light(q); q.globalCompositeOperation = 'source-over'; q.strokeStyle = '#15161a'; q.globalAlpha = .5; q.beginPath(); q.arc(50, 48, 34, -.9, 1.5); q.stroke(); q.globalAlpha = 1; });
    dot(2, q => { blob(q, L.ca, 1); light(q, .22); }); dot(3, q => { blob(q, L.cb, 3); light(q, .3); });
    dot(1, q => { blob(q, L.cf, 5); q.globalCompositeOperation = 'destination-out'; q.lineWidth = 3; q.lineJoin = 'round'; for (const p of [[14, 30, 34, 40, 42, 58, 60, 80], [34, 40, 54, 30, 60, 10], [42, 58, 26, 78]]) { q.beginPath(); for (let i = 0; i < p.length; i += 2) q.lineTo(p[i], p[i + 1]); q.stroke(); } });
    dot(4, q => { q.fillStyle = L.ca; q.beginPath(); q.arc(44, 44, 24, 0, 7); q.fill(); for (let i = 0; i < 19; i++) { const a = i / 19 * 6.283, r = 25 + (i * 7 % 5); q.fillStyle = i % 3 ? L.cp : L.cq; q.beginPath(); q.arc(44 + r * Math.cos(a), 44 + r * Math.sin(a), 5 + i * 5 % 4, 0, 7); q.fill(); } });
    dot(11, q => { q.fillStyle = L.cn; q.beginPath(); q.moveTo(12, 74); for (const [x, y] of [[14, 40], [22, 52], [28, 14], [36, 46], [44, 8], [52, 42], [61, 22], [67, 50], [75, 36], [76, 74]]) q.lineTo(x, y); q.fill(); q.strokeStyle = L.cn; q.lineWidth = 7; q.lineJoin = 'round'; q.stroke(); });
    dot(12, q => { q.strokeStyle = '#8d97a8'; q.lineCap = 'round'; for (let i = 0; i < 6; i++) { q.setTransform(1, 0, 0, 1, 44, 44); q.rotate(i * 1.0472 + .2); q.lineWidth = 3; q.beginPath(); q.moveTo(0, 0); q.lineTo(36, 0); for (const x of [12, 21, 29]) { q.moveTo(x, 0); q.lineTo(x + 8, -9); q.moveTo(x, 0); q.lineTo(x + 8, 9); } q.stroke(); } });
    dot(13, q => { blob(q, L.cr, 2); q.globalCompositeOperation = 'destination-out'; for (let i = 0; i < 26; i++) { const a = i * 2.4, r = 5 + i * 1.25; q.beginPath(); q.arc(44 + r * Math.cos(a), 44 + r * Math.sin(a), 1.5 + i * 7 % 5, 0, 7); q.fill(); } });
    dot(14, q => { for (let i = 0; i < 17; i++) { const a = i * 2.4, r = 7 * Math.sqrt(i); q.fillStyle = L.cm; q.strokeStyle = 'rgba(40,25,40,.45)'; q.lineWidth = 1.6; q.beginPath(); q.arc(44 + r * Math.cos(a), 44 + r * Math.sin(a), 8 + i * 3 % 5, 0, 7); q.fill(); q.stroke(); } }); };

  // —— 拿东西 ——
  const take = w => { what = w; for (const b of $$('[data-w]')) b.setAttribute('aria-pressed', +b.dataset.w === w); };
  for (const b of $$('[data-w]')) b.addEventListener('click', () => take(+b.dataset.w));
  const marks = () => ($('#undo').disabled = !lab.marks);
  $('#size').addEventListener('input', e => { size = +e.target.value; });

  // —— 动手 ——
  const R = () => size * Math.sqrt(W * H) / 400;
  let lean = null, from = [0, 0];
  const move = (a, b) => { if (what === 10) { lab.glass = [...b, R() * 1.9, 1]; dirty = true; return; } if (what === 5 && lab.glass[3] && Math.hypot(b[0] - lab.glass[0], b[1] - lab.glass[1]) < lab.glass[2]) { lab.glass = [0, 0, 1, 0]; dirty = true; } if (what === 8) { const d = [b[0] - from[0], b[1] - from[1]], l = Math.hypot(...d); if (l > 3) lean = d.map(x => x / l * Math.min(1, l / 50)); return; } const n = [...a, ...b], r = R(), k = Math.random() * 9;
    if (what === 9) { const d = Math.hypot(b[0] - a[0], b[1] - a[1]), c = Math.min(24, Math.ceil(d / (r * .45))); for (let i = 0; i < c; i++) { const f = j => a[j] + (b[j] - a[j]) * i / c, g = j => a[j] + (b[j] - a[j]) * (i + 1) / c; lab.push([f(0), f(1), g(0), g(1)], [r * 1.25, 0, 1]); } temper.pushed(d); }
    else if (what === 6) { lab.lay(6, n, [2, k, 1]); lab.push(n, [2, 0, .7], 1); }
    else lab.lay(what, n, [r * (what === 4 ? .7 : 1), Math.floor(clock * .6), what === 5 ? .7 : 1]);
    dirty = true; };
  const held = new Map(); let clock = 0;
  const cursor = e => { const touch = e.pointerType === 'touch', d = (what === 6 ? 7 : what === 10 ? R() * 1.9 : R() * (what === 4 ? 1.4 : 2) * cell); ring.style.cssText = `width:${d}px;height:${d}px;transform:translate(${e.clientX - d / 2}px,${e.clientY - d / 2}px);opacity:${touch ? 0 : .7}`; };
  const down = e => { if (e.button) return; mine = true; K.dirty(); closeAll(); $('#say').classList.remove('on'); try { canvas.setPointerCapture(e.pointerId); } catch {} lab.mark(); marks(); const p = spot(e); from = p; held.set(e.pointerId, p); document.body.classList.add('busy'); if (what < 6 || what >= 10) move(p, [p[0] + .01, p[1]]); };
  canvas.addEventListener('pointerdown', down);
  canvas.addEventListener('pointermove', e => { cursor(e); lab.setTemper({ look: [...spot(e), 0] }); if (still) dirty = true; const a = held.get(e.pointerId); if (!a) return; let q = a; for (const x of (e.getCoalescedEvents?.().length > 1 && what !== 9 ? e.getCoalescedEvents().filter((_, i, l) => i % 3 === 0 || i === l.length - 1) : [e])) { const p = spot(x); if (Math.hypot(p[0] - q[0], p[1] - q[1]) < .4) continue; move(q, p); q = p; } held.set(e.pointerId, q); });
  const up = e => { held.delete(e.pointerId); lean = null; if (!held.size) document.body.classList.remove('busy'); };
  canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up); canvas.addEventListener('pointerleave', () => (ring.style.opacity = 0));

  // —— 按钮 ——
  const guide = $('#guide'), as = $('#as'), keep = $('#keep');
  const knobs = $('#knobs'), closeAll = () => { guide.hidden = as.hidden = keep.hidden = knobs.hidden = true; $('#mind').setAttribute('aria-expanded', false); $('#how').setAttribute('aria-expanded', false); };
  $('#how').addEventListener('click', () => { closeAll(); guide.hidden = false; $('#how').setAttribute('aria-expanded', true); $('#shut').focus({ preventScroll: true }); });
  for (const q of ['#shut', '#noas', '#nokeep']) $(q).addEventListener('click', closeAll);
  const turn = () => { temper.knob = [0, 1, 2].map(i => +$('#k' + i).value); };
  for (const i of [0, 1, 2]) $('#k' + i).addEventListener('input', turn);
  $('#k9').addEventListener('click', () => { for (const i of [0, 1, 2]) $('#k' + i).value = 1; turn(); });
  $('#mind').addEventListener('click', () => { const was = knobs.hidden; closeAll(); knobs.hidden = !was; $('#mind').setAttribute('aria-expanded', was); });
  const undo = () => { if (lab.back()) { marks(); dirty = true; } };
  $('#undo').addEventListener('click', undo);
  const stop = () => { still = !still; $('#stop').setAttribute('aria-pressed', still); word(); };
  const word = () => { $('#stop').textContent = still ? T('继续', 'Resume') : T('停住', 'Pause'); if (!rec) $('#film').textContent = T('录像', 'Record'); }; Lang.on(word);
  $('#stop').addEventListener('click', stop);
  $('#fresh').addEventListener('click', () => { closeAll(); K.fresh(); mine = false; lab.mark(); begin(Math.floor(Math.random() * 1e9)); if (still) stop(); });
  $('#bare').addEventListener('click', () => { closeAll(); K.fresh(); lab.mark(); marks(); lab.clear(); lab.glass = [0, 0, 1, 0]; take(0); dirty = true; });
  addEventListener('keydown', e => { if (e.key === 'Escape') closeAll(); if ((e.ctrlKey || e.metaKey) && e.key === 'z') { e.preventDefault(); undo(); } if (e.key === ' ' && e.target === document.body) { e.preventDefault(); stop(); } });

  // —— 图变成材料 ——
  let sheet = null, tone = .5;
  const load = async f => { if (!f?.type?.startsWith('image/')) return say(T('这个不是图片。', 'That isn’t an image.')); let im; try { im = await createImageBitmap(f); } catch { return say(T('这张图打不开，换成 JPG 或 PNG 试试。', 'This image won’t open. Try a JPG or PNG.')); }
    const K = 1792 / Math.max(W, H), c = document.createElement('canvas'); c.width = Math.round(W * K); c.height = Math.round(H * K); const q = c.getContext('2d', { willReadFrequently: true }), k = Math.min(c.width * .74 / im.width, c.height * .74 / im.height), w = im.width * k, h = im.height * k; q.imageSmoothingQuality = 'high'; q.drawImage(im, (c.width - w) / 2, (c.height * .92 - h) / 2, w, h); im.close();
    const t = document.createElement('canvas'); t.width = t.height = 64; const z = t.getContext('2d'); z.drawImage(c, (c.width - w) / 2, (c.height * .92 - h) / 2, w, h, 0, 0, 64, 64); const d = z.getImageData(0, 0, 64, 64).data, l = []; for (let i = 0; i < d.length; i += 4) if (d[i + 3] > 128) l.push((d[i] * .3 + d[i + 1] * .59 + d[i + 2] * .11) / 255); l.sort((a, b) => a - b); tone = l[l.length >> 1] ?? .5;
    sheet = c; closeAll(); as.hidden = false; as.querySelector('button').focus({ preventScroll: true }); };
  $('#pic').addEventListener('click', () => { closeAll(); $('#file').click(); });
  $('#file').addEventListener('change', e => { load(e.target.files[0]); e.target.value = ''; });
  for (const b of $$('[data-as]')) b.addEventListener('click', () => { closeAll(); if (!sheet) return; mine = true; K.dirty(); lab.mark(); marks(); lab.place(sheet, +b.dataset.as, tone); take(9); if (still) stop(); dirty = true; });
  addEventListener('dragover', e => { e.preventDefault(); document.body.classList.add('drop'); }); addEventListener('dragleave', () => document.body.classList.remove('drop'));
  addEventListener('drop', e => { e.preventDefault(); document.body.classList.remove('drop'); if (e.dataTransfer.files[0]) load(e.dataTransfer.files[0]); });

  addEventListener('paste', e => { const f = [...(e.clipboardData?.files || [])].find(f => f.type.startsWith('image/')); if (f) load(f); });

  // —— 存 ——
  let dl = null; const kinds = ['video/mp4;codecs=avc1.42E01E', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm'], kindOf = () => window.MediaRecorder && canvas.captureStream && kinds.find(k => MediaRecorder.isTypeSupported(k));
  const ready = () => { $('#save').hidden = false; $('#film').hidden = !kindOf(); };
  const nameIt = ext => `unruly-matter-${new Date().toTimeString().slice(0, 8).replace(/:/g, '')}.${ext}`;
  const give = async (blob, ext, filename) => { if (!blob) return say(T('没有存下来，再点一次试试。', 'It didn’t save. Try once more.')); if (!filename) { filename = nameIt(ext); await Promise.race([K.made(blob, filename), new Promise(r => setTimeout(r, 2500))]); }
    if (dl) { try { await dl.save({ filename, data: blob }); } catch (e) { if (e?.code !== 'declined') say(T('没有存下来，再点一次试试。', 'It didn’t save. Try once more.')); } return; }
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = filename; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 6e4); };
  // 录像：再点一次就停，最长一分钟
  $('#film').addEventListener('click', () => { closeAll(); if (rec) return rec.stop(); if (still) stop(); const type = kindOf(), ext = type.includes('mp4') ? 'mp4' : 'webm', name = nameIt(ext), b = $('#film'), t0 = Date.now(); if (mine) K.now(); try { rec = K.recorder(canvas.captureStream(30), { type, bps: 12e6, name }); } catch { return say(T('这个浏览器录不了，换新版 Chrome 或 Edge 试试。', 'This browser can’t record. Try a recent Chrome or Edge.')); }
    const beat = setInterval(() => { const s = Math.round((Date.now() - t0) / 1000); b.textContent = `${T('停录', 'Stop')} ${s}`; if (s >= 60) rec?.stop(); }, 250); b.textContent = `${T('停录', 'Stop')} 0`; b.setAttribute('aria-pressed', true);
    rec.ended.then(blob => { clearInterval(beat); rec = null; b.textContent = T('录像', 'Record'); b.setAttribute('aria-pressed', false); give(blob, ext, name); }); });
  if (window.claude?.use) window.claude.use('downloads').then(d => { if (d) { dl = d; ready(); } }); else ready();
  $('#save').addEventListener('click', () => { closeAll(); keep.hidden = false; keep.querySelector('button').focus({ preventScroll: true }); });
  const trim = c => { const q = c.getContext('2d'), { width: w, height: h } = c, a = new Uint32Array(q.getImageData(0, 0, w, h).data.buffer); let x0 = w, x1 = 0, y0 = h, y1 = 0; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (a[y * w + x] >>> 24 > 8) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; y1 = y; } if (x1 <= x0) return null; const o = document.createElement('canvas'); o.width = x1 - x0 + 1; o.height = y1 - y0 + 1; o.getContext('2d').drawImage(c, -x0, -y0); return o; };
  for (const b of $$('[data-keep]')) b.addEventListener('click', async () => { closeAll(); if (mine) await Promise.race([K.now(), new Promise(r => setTimeout(r, 2500))]); const ground = b.dataset.keep === '1'; let c = lab.picture(3000 / Math.max(W, H), ground); dirty = true; if (!ground) c = trim(c); if (!c) return say(T('台面是空的。', 'The table is empty.'));
    await give(await new Promise(r => c.toBlob(r)), 'png'); });

  // —— 走 ——  一秒三十下；跟不上就先把画面放粗一点
  const tick = () => { clock += 1 / 30; if (mine) K.dirty(); lab.setTemper(temper.live(1 / 30)); if (lean) lab.pour(lean, grain); lab.step(); if (++age % 240 === 0) lab.remember(); dirty = true; };
  const paint = () => { lab.draw(cw, ch, view); dirty = false; };
  let last = 0, slow = 0, n = 0, odd = false, lazy = false, touched = 0; // 四分钟没人碰就歇着，一碰就醒
  addEventListener('pointermove', () => (touched = performance.now())); addEventListener('pointerdown', () => (touched = performance.now()));
  const loop = now => { requestAnimationFrame(loop); if (now - last < 31) return; const gap = now - last; last = now; odd = !odd; if (!still && now - touched < 24e4 && !(lazy && odd)) tick(); if (dirty) paint();
    if (gap < 400 && ++n > 20) { slow = slow * .95 + gap * .05; if (slow > 46 && sharp > .5) { sharp *= .82; slow = 30; n = 0; fit(); } else if (slow > 55) lazy = true; } };
  addEventListener('resize', fit); fit(); take(9);
  canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); say(T('显卡休息了一下，刷新页面再来。', 'The graphics card took a break. Reload the page.'), 1e9); });
  window.__u = { K, lab, get seed() { return seed0; } };
  const test = new URLSearchParams(location.search);
  begin(test.has('seed') ? +test.get('seed') : Math.floor(Math.random() * 1e9));
  say(T('按住，拖一下试试', 'Press and drag'), 9000);
  if (test.has('test')) window.__t = { lab, tick, paint, take, move, begin, load, pour: d => (lean = d), get temper() { return temper; }, W, H, size: v => (size = v) }; else requestAnimationFrame(loop);
  if (!test.has('seed') && !test.has('test')) K.begin();
}
