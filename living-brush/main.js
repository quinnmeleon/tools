{
  const $ = s => document.querySelector(s), canvas = $('#c'), body = Body(canvas), will = Will(), calm = matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 1;
  const say = (t, ms = 5000) => { const p = $('#say'); p.textContent = t; p.classList.add('on'); clearTimeout(say.t); say.t = setTimeout(() => p.classList.remove('on'), ms); };
  if (!body) say(T('这个浏览器画不了。换新版 Chrome、Edge 或 Safari 就行。'), 1e9);
  else {
    // 原画放在 stage 上，只有铅笔会改它
    const stage = document.createElement('canvas'), x = stage.getContext('2d'), mouse = { x: -999, y: -999, k: 0 }, pens = new Map();
    let W = 1, H = 1, D = 1, pic = null, box = null, strokes = [], thorns = [], size = 34, fresh = true, growing = 0, fold = { mode: 0, a: 0, z: 1, w: 0, cy: 0, sx: 0, sy: 0 }, where = 0.5, tool = 1, speed = 1, clock = 0, was = 0, stir = 0, making = false, owe = 0;
    // —— 自动存：隔几秒把这张画整个写进浏览器（原图、笔画、刺、变形、折法、过程小图），断了再打开接着长
    let touched = false, face = null, look = 0, land = null;
    const K = Keep('living-brush', { every: 5000, canvas, button: '.lang', first: true, busy: () => making || pens.size > 0, give: (b, name) => keep(b, name.split('.').pop(), true),
      pack: () => { if (!touched) return null; const field = body.pack(); if (!field) return null; const p = pic, f = face, end = performance.now();
        return { thumb: canvas, data: { v: 1, land, look, start: !!pic && !f && pic.dataset?.start === '1', strokes: strokes.slice(), thorns: thorns.map(t => ({ ...t, born: t.born - end })), size, mode: fold.mode, where, tool, speed, clock, buds: will.buds.filter(b => !b.held).map(b => ({ ...b })), field },
          parts: p && p.dataset?.start !== '1' ? { ['pic' + look]: () => f || new Promise(r => { const c = document.createElement('canvas'); c.width = p.naturalWidth || p.width; c.height = p.naturalHeight || p.height; c.getContext('2d').drawImage(p, 0, 0); c.toBlob(r); }) } : {} }; },
      open: async ({ data: d, parts }) => { const b = Object.values(parts)[0]; let p = null; if (b) { const url = URL.createObjectURL(b); try { p = await open(url); } finally { URL.revokeObjectURL(url); } } else if (d.start) p = await begin.pic();
        drop(true); face = b || null; look = d.look; pic = p; strokes = d.strokes; thorns = []; heal(); touched = true; size = d.size; $('#size').value = size; take(d.tool); setFold(d.mode); where = d.where; $('#place').value = where * 100; pace(d.speed); clock = d.clock; lay(); study();
        thorns = d.thorns.map(t => ({ ...t, born: t.born + performance.now() })); will.buds.push(...d.buds); settle(d.land, d.field); refold(); },
      fresh: () => begin(), skip: () => touched || !!pic });
    const film = Film(canvas, K.reel); K.film(film);
    // 窗口大小变了（手机转一下、网址栏收起来），笔画、刺和变形跟着画一起挪过去
    const settle = (from, field) => { if (!from || !land) return; const s = land.k / from.k, X = x => (x - from.X) * s + land.X, Y = y => (y - from.Y) * s + land.Y; if (Math.abs(s - 1) > 1e-3 || Math.abs(land.X - from.X) + Math.abs(land.Y - from.Y) > 0.5) {
        strokes.forEach(S => (S.p = S.p.map(([a, b, w, j]) => [X(a), Y(b), w * s, j]))); thorns.forEach(t => { t.x = X(t.x); t.y = Y(t.y); t.k /= 1; }); will.buds.forEach(b => { b.x = X(b.x); b.y = Y(b.y); b.r *= s; }); if (thorns.length) { size = Math.max(8, Math.min(150, size * s)); $('#size').value = size; } lay(); study(); }
      if (field) body.load(field, (x, y) => [(x - land.X) / s + from.X, (y - land.Y) / s + from.Y], s); growing = performance.now() + 100; compose(); };
    const touch = () => { touched = true; K.dirty(); };
    const lead = (S, from) => { // 铅笔：三股细线，慢的地方重
      for (let i = Math.max(1, from); i < S.p.length; i++) { const [ax, ay, aw] = S.p[i - 1], [bx, by, bw] = S.p[i]; if (S.p[i][3]) continue;
        for (let k = 0; k < 3; k++) { const o = j => (Math.sin(j * 0.37 + k * 2.1 + S.s) + 0.6 * Math.sin(j * 0.91 + k * 4 + S.s)) * (0.5 + 0.36 * S.p[Math.min(S.p.length - 1, j)][2]), l = Math.hypot(bx - ax, by - ay) || 1, nx = -(by - ay) / l, ny = (bx - ax) / l;
          x.globalAlpha = [0.95, 0.75, 0.55][k]; x.lineWidth = Math.max(0.5, ((aw + bw) / 2) * [0.62, 0.36, 0.24][k]); x.beginPath(); x.moveTo((ax + nx * o(i - 1)), (ay + ny * o(i - 1))); x.lineTo((bx + nx * o(i)), (by + ny * o(i))); x.stroke(); } }
      x.globalAlpha = 1;
    };
    // —— 刺：从轮廓上长出来。底宽、尖细、往一边弯，长短有起伏
    const base = document.createElement('canvas'), bx = base.getContext('2d');
    const thorn = (t, now) => {
      const g = Math.min(1, Math.max(0, (now - t.born) / 900)); if (g <= 0) return; const e = 1 - (1 - g) ** 3, L = size * t.k * e, w = Math.max(1, Math.min(L * 0.085, L * 0.045 + Math.sqrt(size) * 0.2)) * Math.min(1, 0.4 + e), c = Math.cos(t.a), s = Math.sin(t.a), b = t.b * L * (1 + size / 110);
      const P = (u, v) => [t.x + c * u - s * v, t.y + s * u + c * v];
      x.fillStyle = x.strokeStyle = t.c; x.beginPath(); x.moveTo(...P(-w * 0.35, -w * 1.7));
      x.bezierCurveTo(...P(L * 0.12, -w * 0.62), ...P(L * 0.5, b * 0.35 - w * 0.34), ...P(L, b)); x.bezierCurveTo(...P(L * 0.5, b * 0.35 + w * 0.3), ...P(L * 0.12, w * 0.7), ...P(-w * 0.35, w * 1.7)); x.quadraticCurveTo(...P(-w * 0.9, 0), ...P(-w * 0.35, -w * 1.7)); x.closePath(); x.fill();
      if (L > 26) { x.strokeStyle = 'rgba(233,233,233,.55)'; x.lineWidth = 0.6; for (let k = 0; k < Math.min(4, L / 26); k++) { const o = (k - 1) * w * 0.26, f = 0.1 + 0.07 * ((k * 7) % 3); x.beginPath(); x.moveTo(...P(L * f, o)); x.quadraticCurveTo(...P(L * (f + 0.2), b * (f + 0.2) * 0.42 + o * 0.7), ...P(L * (f + 0.34), b * 0.7 * (f + 0.34) ** 1.6 + o * 0.35)); x.stroke(); } }
      x.strokeStyle = t.c; x.lineWidth = 0.7; x.globalAlpha = 0.6; x.beginPath(); x.moveTo(...P(-w * 1.2, w * 2.6)); x.quadraticCurveTo(...P(L * 0.15, w * 1.05), ...P(L * 0.55, b * 0.42 + w * 0.42)); x.stroke(); x.globalAlpha = 1;
    };
    const wave = (px, py) => 0.5 + 0.5 * Math.sin(px * 0.021 + Math.sin(py * 0.017) * 2) * Math.cos(py * 0.019 - px * 0.006);
    const sprout = (e, late = 0) => { const k = 0.38 + 0.95 * wave(e.x, e.y) ** 1.5 + Math.random() * 0.12; thorns.push({ x: e.x, y: e.y, a: e.a + 0.22 * Math.sin(e.x * 0.012 + e.y * 0.009), k: Math.min(k, Math.max(0.32, (e.free || 99) / size)), b: 0.2 * Math.sin(e.y * 0.013 - e.x * 0.008 + 1), c: e.c, born: performance.now() + late }); growing = Math.max(growing, performance.now() + late + 1000); };
    const dark = c => { const m = c[0] * 0.3 + c[1] * 0.59 + c[2] * 0.11; return box ? `rgb(${c.map(v => Math.round((v * 0.5 + m * 0.25) * 0.5))})` : '#121317'; };
    const bristle = (px, py, r, late) => { // 在笔下的轮廓上，隔开一点一根
      let n = 0; const gap = Math.max(7, size * 0.3); for (const e of will.edge) { const d = Math.hypot(e.x - px, e.y - py); if (d > r || e.free < 9 || thorns.length > 900) continue; if (thorns.some(t => Math.abs(t.x - e.x) < gap && Math.hypot(t.x - e.x, t.y - e.y) < gap)) continue; sprout({ ...e, c: dark(e.c) }, late ? late(e) : Math.random() * 120); n++; } return n; };
    const compose = () => { x.setTransform(1, 0, 0, 1, 0, 0); x.drawImage(base, 0, 0); x.setTransform(D, 0, 0, D, 0, 0); const now = performance.now(); x.save(); if (box) { x.beginPath(); x.rect(box[0], box[1], box[2] - box[0], box[3] - box[1]); x.clip(); } thorns.forEach(t => thorn(t, now)); x.restore(); x.strokeStyle = '#15161a'; fresh = true; };

    // —— 对折、开花：折的是看画的方式，原画不动
    const refold = () => {
      const [l, t, r, b] = will.frame, room = H - $('nav').offsetHeight - 26, w = r - l, h = b - t; fold.cy = room / 2; fold.z = 1; stir = performance.now();
      if (fold.mode === 1) { fold.a = l + w * (0.35 + 0.65 * where); fold.sy = (t + b) / 2; const half = fold.a - l; fold.z = Math.max(half / (W * 0.46), (h * 1.05) / (room * 0.94)); }
      if (fold.mode === 2) { // 从画的一头穿到另一头，绕着转六次
        fold.a = 6; const a = where * 6.283, L = Math.min(w / Math.max(0.01, Math.abs(Math.cos(a))), h / Math.max(0.01, Math.abs(Math.sin(a)))) * 0.94; fold.sx = (l + r) / 2 - (Math.cos(a) * L) / 2; fold.sy = (t + b) / 2 - (Math.sin(a) * L) / 2; fold.w = a - Math.PI / 12; fold.R = Math.min(room, W) * 0.485; fold.z = L / fold.R; }
    };
    const unfold = (px, py) => { // 屏幕上的点落在画的哪里
      if (!fold.mode) return [px, py]; if (fold.mode === 1) return [fold.a - Math.abs(px - W / 2) * fold.z, fold.sy + (py - fold.cy) * fold.z];
      const dx = px - W / 2, dy = py - fold.cy, n = Math.PI / fold.a; let a = (Math.atan2(dy, dx) + Math.PI / 2) % (2 * n); if (a < 0) a += 2 * n; a = Math.abs(a - n) + fold.w; const d = Math.hypot(dx, dy) * fold.z; return [fold.sx + d * Math.cos(a), fold.sy + d * Math.sin(a)]; };
    const lay = () => { // 重铺整张
      x.setTransform(D, 0, 0, D, 0, 0); x.fillStyle = '#fff'; x.fillRect(0, 0, W, H);
      const room = H - $('nav').offsetHeight - 34;
      if (pic) { const k = Math.min((W * 0.9) / pic.width, (room * 0.9) / pic.height, 2.2), w = pic.width * k, h = pic.height * k; x.imageSmoothingQuality = 'high'; const X = (W - w) / 2, Y = (room - h) / 2 + 2; land = { X, Y, k }; x.drawImage(pic, X, Y, w, h); box = full(pic) ? [X, Y, X + w, Y + h] : null; } else { box = null; land = { X: W / 2, Y: room / 2, k: Math.min(W, room) / 1000 }; }
      x.strokeStyle = '#15161a'; x.lineCap = 'round'; strokes.forEach(S => lead(S, 1)); base.width = stage.width; base.height = stage.height; bx.drawImage(stage, 0, 0); compose(); $('#undo').hidden = !strokes.length;
    };
    const full = p => { // 四边不是白的，就是照片或满幅的画
      const c = document.createElement('canvas'), q = c.getContext('2d'); c.width = c.height = 24; q.fillStyle = '#fff'; q.fillRect(0, 0, 24, 24); q.drawImage(p, 0, 0, 24, 24); const d = q.getImageData(0, 0, 24, 24).data; let dark = 0;
      for (let i = 0; i < 576; i++) { const a = i % 24, b = (i / 24) | 0; if ((a === 0 || b === 0 || a === 23 || b === 23) && d[i * 4 + 1] < 215) dark++; } return dark > 30; };
    const study = () => { will.look(base, W, H, box); // 自己画的线太细，轮廓认不出来，直接按笔迹两边补上
      strokes.forEach(S => S.p.forEach(([a, b], i) => { if (i < 2 || i > S.p.length - 3) return; const t = Math.atan2(S.p[i + 2][1] - S.p[i - 2][1], S.p[i + 2][0] - S.p[i - 2][0]); const k = ((i / 5) | 0) % 2 ? 1 : -1; will.edge.push({ x: a, y: b, a: t + k * 1.35, free: 99, c: [18, 19, 23] }); }));
      document.body.style.setProperty('--nav', $('nav').offsetHeight + 'px'); };
    const heal = () => { will.calm(); body.clear(); };
    const show = (p, b = null) => { K.fresh(); touched = false; face = b; look++; film.clear(); drop(); pic = p; strokes = []; thorns = []; heal(); lay(); study(); refold(); };
    const fit = () => { if (land && W === canvas.clientWidth && H === canvas.clientHeight && D === Math.min(2, devicePixelRatio || 1) && fit.nav === $('nav').offsetHeight) return; fit.nav = $('nav').offsetHeight; W = canvas.clientWidth; H = canvas.clientHeight; D = Math.min(2, devicePixelRatio || 1); stage.width = Math.round(W * D); stage.height = Math.round(H * D); const from = land, field = touched && from ? body.pack() : null, old = thorns, buds = will.buds.slice(); body.size(W, H, D); will.calm(); thorns = []; lay(); study(); if (field) { thorns = old; will.buds.push(...buds); settle(from, field); } refold(); };

    const advance = dt => { will.tick(dt, pens.size && tool !== 0); body.step(dt, will.agents, will.seed(), 0.03); };
    const frame = (t, one) => {
      if (making) { was = t; return requestAnimationFrame(frame); } // 做视频时画面先停，把力气让给它
      const dt = Math.max(0, Math.min(0.1, (t - was) / 1000 || 0)); was = t; clock += speed ? dt : 0; owe = Math.min(owe + dt * (speed || (pens.size ? 1 : 0)), 0.3);
      if (growing) { if (performance.now() - (frame.at || 0) > 45) { frame.at = performance.now(); compose(); if (frame.at > growing) growing = 0; } }
      if (fresh) { body.ink(stage); fresh = false; }
      while (owe >= 1 / 40) { for (const P of pens.values()) if (P.a) { P.a.vx = P.vx; P.a.vy = P.vy; P.a.x = P.x; P.a.y = P.y; P.vx *= 0.8; P.vy *= 0.8; } advance(1 / 40); owe -= 1 / 40; }
      mouse.k += ((mouse.on && !pens.size ? 1 : 0) - mouse.k) * Math.min(1, dt * 3);
      if (touched && (speed || growing)) K.dirty();
      body.draw(clock, [...unfold(mouse.x, mouse.y), mouse.k * calm], will.buds, calm, box, will.eyes, fold);
      if (speed || pens.size || growing || performance.now() - stir < 300) film.snap(dt);
      if (!one) requestAnimationFrame(frame);
    };

    // —— 手
    const weight = (e, P) => { if (e.pointerType === 'pen' && e.pressure) return 0.8 + e.pressure * 6; const v = Math.hypot(e.X - P.lx, e.Y - P.ly) / Math.max(1, e.timeStamp - P.t); P.v += (v - P.v) * 0.3; return 1 + 4 * Math.exp(-P.v / 0.6); };
    canvas.addEventListener('pointerdown', e => {
      if (e.button) return; try { canvas.setPointerCapture(e.pointerId); } catch {}
      const [X0, Y0] = unfold(e.clientX, e.clientY), P = { x: X0, y: Y0, lx: X0, ly: Y0, t: e.timeStamp, v: 0.6, vx: 0, vy: 0, tool }; pens.set(e.pointerId, P);
      if (tool === 0) { P.S = { p: [[...body.where(P.x, P.y), 1]], s: Math.random() * 9 }; strokes.push(P.S); }
      if (tool === 1) { P.a = { x: P.x, y: P.y, r: Math.max(70, will.unit * 0.2), kind: 'hand' }; will.agents.unshift(P.a); }
      if (tool === 2) { if (will.buds.length >= body.PA) will.buds.shift(); P.b = will.bud(P.x, P.y, Math.max(30, will.unit * 0.075), { held: true }); }
      if (tool === 3) will.infect(P.x, P.y, 16);
      if (tool === 4) { P.d = 0; if (!bristle(P.x, P.y, 30 + size * 0.5)) P.vine = { x: P.x, y: P.y }; }
      document.body.classList.add('drawing');
    });
    canvas.addEventListener('pointermove', e => {
      mouse.x = e.clientX; mouse.y = e.clientY; mouse.on = e.pointerType === 'mouse';
      const P = pens.get(e.pointerId); if (!P) return;
      const all = e.getCoalescedEvents?.() || [];
      for (const c of all.length ? all : [e]) {
        const [X1, Y1] = unfold(c.clientX, c.clientY), w = weight({ pointerType: c.pointerType, pressure: c.pressure, timeStamp: c.timeStamp, X: X1, Y: Y1 }, P), dx = X1 - P.lx, dy = Y1 - P.ly, d = Math.hypot(dx, dy); P.x = X1; P.y = Y1;
        if (P.S) { if (d < 2.5) continue; const [qx, qy] = body.where(P.x, P.y), l = P.S.p.at(-1), n = P.S.p.length; P.S.p.push([qx, qy, l[2] + (w * Math.min(1, n / 8) - l[2]) * 0.3, Math.hypot(qx - l[0], qy - l[1]) > d + 60]); lead(P.S, n); { const r = P.S.p.at(-1); bx.setTransform(1, 0, 0, 1, 0, 0); const R = 14 * D, X = r[0] * D - R - Math.abs(dx) * D, Y = r[1] * D - R - Math.abs(dy) * D, w2 = 2 * R + 2 * Math.abs(dx) * D, h2 = 2 * R + 2 * Math.abs(dy) * D; bx.drawImage(stage, X, Y, w2, h2, X, Y, w2, h2); } fresh = true; }
        if (P.a) { const s = Math.max(8, c.timeStamp - P.t) / 1000; P.vx = Math.max(-900, Math.min(900, dx / s)) * 0.75; P.vy = Math.max(-900, Math.min(900, dy / s)) * 0.75; }
        if (P.b) { const X = P.x - P.b.x, Y = P.y - P.b.y, l = Math.hypot(X, Y); if (l > 4) { P.b.a = Math.atan2(Y, X); P.b.h = Math.min(2.6, l / P.b.r); } }
        if (P.tool === 3) will.infect(P.x, P.y, 16);
        if (P.tool === 4 && (P.d += d) > 10) { P.d = 0; bristle(P.x, P.y, 30 + size * 0.5); }
        P.lx = P.x; P.ly = P.y; P.t = c.timeStamp;
      }
    });
    const up = e => {
      if (e.pointerType !== 'mouse') mouse.on = false; const P = pens.get(e.pointerId); if (!P) return; pens.delete(e.pointerId);
      if (P.a) { const i = will.agents.indexOf(P.a); if (i >= 0) will.agents.splice(i, 1); }
      if (P.b) Object.assign(P.b, { held: false, from: P.b.h, H: Math.max(1.3, P.b.h), a0: P.b.a, turn: 0.15, t: 0, grow: 3, stay: 40 + Math.random() * 20, again: 0 });
      if (P.S) { if (P.S.p.length < 3) strokes.pop(); lay(); study(); }
      touch(); body.turn(); if (!pens.size) document.body.classList.remove('drawing');
    };
    canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up); canvas.addEventListener('pointerleave', () => (mouse.on = false));

    // —— 按钮
    for (const s of ['#all', '#bald', '#heal', '#mix', '#undo']) $(s).addEventListener('click', touch); for (const s of ['#size', '#place']) $(s).addEventListener('input', touch);
    const about = ['画：铅笔。画上去的线会成为它身体的一部分。', '抽：按住一处拖，把笔触拉长。松手后它会慢慢缩回去。', '分：按住一处往外拖，那一块会拉长、收腰，分成两个。', '烂：碰哪里，哪里开始烂，沿着笔触传开，之后会长好。', '刺：沿着边缘刷过去，刺会立起来。大小随时能改。'];
    const tools = [...document.querySelectorAll('[data-pen]')], take = k => { tool = k; tools.forEach(t => t.setAttribute('aria-pressed', +t.dataset.pen === k)); $('#spike').hidden = k !== 4; };
    tools.forEach(t => t.addEventListener('click', () => { take(+t.dataset.pen); say(T(about[+t.dataset.pen])); }));
    const folds = [...document.querySelectorAll('[data-fold]')], setFold = m => { fold.mode = m; folds.forEach(f => f.setAttribute('aria-pressed', +f.dataset.fold === m)); $('#crease').hidden = !m; where = m === 1 ? 0.92 : 0.02; $('#place').value = where * 100; refold(); };
    folds.forEach(f => f.addEventListener('click', () => setFold(fold.mode === +f.dataset.fold ? 0 : +f.dataset.fold)));
    $('#place').addEventListener('input', e => { where = e.target.value / 100; refold(); });
    // 随便来一张：刺、对折、开花、烂，配一个好看的组合
    $('#mix').addEventListener('click', () => {
      const r = Math.random; heal(); thorns = []; size = Math.round(14 + r() ** 1.6 * 80); $('#size').value = size; setFold(r() < 0.6 ? 1 : r() < 0.75 ? 2 : 0); where = fold.mode === 1 ? [0.55, 0.7, 0.86, 0.94, 1][(r() * 5) | 0] : r(); $('#place').value = where * 100; refold();
      if (r() < 0.75 || !fold.mode) $('#all').click(); else compose(); if (r() < 0.35 && will.parts.length) { const p = will.parts[(r() * will.parts.length) | 0]; will.infect(p.x, p.y, 40); } body.turn(); });
    $('#size').addEventListener('input', e => { size = +e.target.value; compose(); });
    $('#all').addEventListener('click', () => { const [l, t, r] = will.frame; bristle((l + r) / 2, t, 1e5, e => ((e.x - l) / (r - l)) * 1500); });
    $('#bald').addEventListener('click', () => { thorns = []; compose(); });
    const paces = [...document.querySelectorAll('[data-pace]')], pace = s => { speed = s; paces.forEach(p => p.setAttribute('aria-pressed', +p.dataset.pace === s)); };
    paces.forEach(p => p.addEventListener('click', () => pace(+p.dataset.pace)));
    $('#heal').addEventListener('click', () => { heal(); thorns = []; setFold(0); compose(); });
    $('#undo').addEventListener('click', () => { strokes.pop(); lay(); study(); });
    $('#blank').addEventListener('click', () => { show(null); take(0); say(T('画点什么，它会活过来。')); });
    const open = async src => { const i = new Image(); i.src = src; await i.decode(); return i; };
    // —— 我的库：每个人自己的图，只存在这个浏览器里
    const shelf = Shelf(), lib = $('#lib'), begin = async () => { const i = await begin.pic(); show(i); }; begin.pic = async () => { const i = await open(START); i.dataset.start = '1'; return i; };
    const pull = async id => { const b = await shelf.get(id); if (!b) return; const url = URL.createObjectURL(b); try { show(await open(url), b); touch(); if (!speed) pace(1); } catch { say(T('这张图打不开。')); } URL.revokeObjectURL(url); };
    const tile = (label, act, src) => { const li = document.createElement('li'), b = document.createElement('button'); b.className = 'tile'; b.setAttribute('aria-label', label); if (src) { const i = new Image(); i.alt = ''; i.src = src; if (src.startsWith('blob:')) i.onload = () => URL.revokeObjectURL(src); b.append(i); } else b.textContent = label; b.addEventListener('click', act); li.append(b); return li; };
    const fill = async () => {
      const list = await shelf.list(), out = [tile(T('放图进来'), () => $('#file').click())];
      list.forEach((p, i) => { const li = tile(T('第 {0} 张', i + 1), () => { shut(); pull(p.id); }, URL.createObjectURL(p.thumb)), x = document.createElement('button'); x.className = 'gone'; x.textContent = T('删掉'); x.setAttribute('aria-label', T('删掉第 {0} 张', i + 1));
        x.addEventListener('click', async () => { if (!x.dataset.sure) { x.dataset.sure = 1; x.textContent = T('确定删'); setTimeout(() => { delete x.dataset.sure; x.textContent = T('删掉'); }, 2500); return; } await shelf.drop(p.id); fill(); }); li.append(x); out.push(li); });
      out.push(tile(T('开始那张'), () => { shut(); begin(); }, START)); lib.querySelector('ul').replaceChildren(...out); lib.querySelector('p').textContent = shelf.kept() ? T('你的图只存在这台设备的这个浏览器里，别人看不到。') : T('这里存不住图，关掉网页就没了。'); };
    const shut = () => { lib.hidden = true; $('#other').setAttribute('aria-expanded', false); };
    $('#other').addEventListener('click', async () => { if (!lib.hidden) return shut(); await fill(); lib.hidden = false; $('#other').setAttribute('aria-expanded', true); });
    $('#shut').addEventListener('click', () => { shut(); $('#other').focus(); }); canvas.addEventListener('pointerdown', shut); addEventListener('keydown', e => { if (e.key === 'Escape') shut(); });
    addEventListener('keydown', e => {
      if ((e.ctrlKey || e.metaKey) && e.key === 'z') { e.preventDefault(); if (strokes.length) $('#undo').click(); return; }
      if (e.ctrlKey || e.metaKey || e.altKey) return; if ('12345'.includes(e.key)) tools[e.key - 1].click();
      if (e.key === ' ' && e.target.tagName !== 'BUTTON') { e.preventDefault(); pace(speed ? 0 : 1); }
    });
    const load = async files => { // 放进来的图先收进库，再打开最后一张
      const all = [...files], good = all.filter(f => f.type.startsWith('image/')); if (!all.length) return; if (!good.length) return say(T('这不是图片。'));
      let id = null, bad = 0; for (const f of good) { try { id = await shelf.add(f); } catch { bad++; } } if (bad) say(T('有 {0} 张打不开。换成 JPG 或 PNG 再试。', bad)); if (id !== null) { shut(); await pull(id); }
    };
    $('#file').addEventListener('change', async e => { const l = [...e.target.files]; e.target.value = ''; await load(l); });
    addEventListener('dragover', e => { e.preventDefault(); document.body.classList.add('drop'); }); addEventListener('dragleave', e => { if (!e.relatedTarget) document.body.classList.remove('drop'); });
    addEventListener('drop', e => { e.preventDefault(); document.body.classList.remove('drop'); load(e.dataTransfer.files); }); addEventListener('paste', e => load(e.clipboardData?.files || []));

    // —— 存图：网页里走 Claude 的下载，自己电脑上直接下载
    const save = $('#save'); let dl = null, reel = null, play = 0;
    if (window.claude?.use) window.claude.use('downloads').then(d => { if (d) { dl = d; save.hidden = false; } }); else save.hidden = false;
    // —— 选过文件夹，以后就直接存进去，不再弹下载。只有 Chrome 和 Edge 能这样
    const spot = $('#spot'); let folder = null;
    const named = () => { spot.textContent = folder ? T('存到：{0}', folder.name) : T('存到哪里'); };
    if (window.showDirectoryPicker && !window.claude?.use) { spot.hidden = false; shelf.note('folder').then(f => { if (f && !folder) { folder = f; named(); } }); }
    const allowed = async () => { if (!folder) return false; const o = { mode: 'readwrite' }; try { return (await folder.queryPermission(o)) === 'granted' || (await folder.requestPermission(o)) === 'granted'; } catch { return false; } };
    spot.addEventListener('click', async () => { try { folder = await showDirectoryPicker({ id: 'living-brush', mode: 'readwrite', startIn: 'pictures' }); await shelf.note('folder', folder); named(); say(T('以后图和视频都直接存进“{0}”。', folder.name)); } catch (e) { if (e?.name !== 'AbortError') say(T('这个文件夹用不了，换一个试试。')); } });
    const keep = async (blob, ext, again) => { // 真的存下来了才算。先在浏览器里留一份，下载没成还能在“找回”里再拿
      const filename = `living-brush-${new Date().toTimeString().slice(0, 8).replace(/:/g, '')}_.${ext}`.replace('_.', '.'); if (!again) await Promise.race([K.made(blob, filename), new Promise(r => setTimeout(r, 2500))]);
      if (dl) { try { await dl.save({ filename, data: blob }); return true; } catch (e) { if (e?.code !== 'declined') say(T('没有存下来，再点一次试试。')); return false; } }
      if (await allowed()) try { const w = await (await folder.getFileHandle(filename, { create: true })).createWritable(); await w.write(blob); await w.close(); say(T('存好了：{0} / {1}', folder.name, filename)); return true; } catch (e) { console.warn(e); say(T('没能存进“{0}”，这次改成下载。', folder.name)); }
      const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = filename; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 6e4); return true;
    };
    // —— 存完图，问要不要视频。选完，暂存的过程就清掉
    const drop = keepReel => { if (making) return; if (reel && keepReel !== true) film.drop(); clearInterval(play); reel = null; $('#reel').hidden = true; const c = $('#reel canvas'); c.width = c.height = 1; };
    const asking = () => T('变化的过程也存成视频吗？{0} 秒', Math.round(reel.pics.length / film.FPS) + 1);
    const offer = () => {
      const c = $('#reel canvas'), q = c.getContext('2d'), end = reel.pics.at(-1), k = 440 / Math.max(end.w, end.h); let i = 0, busy = false; c.width = end.w * k; c.height = end.h * k; $('#reel p').textContent = asking(); $('#reel').hidden = false; clearInterval(play);
      play = setInterval(async () => { if (busy || !reel || making) return; busy = true; const p = reel.pics[(i += 2) % reel.pics.length]; const b = p && (await film.pic(p).catch(() => null)); if (b) { const m = await createImageBitmap(b); q.drawImage(m, 0, 0, c.width, c.height); m.close(); } busy = false; }, 2000 / film.FPS); };
    save.addEventListener('click', async () => {
      if (making) return; await allowed(); await Promise.race([K.now(), new Promise(r => setTimeout(r, 2500))]); body.draw(clock, [0, 0, 0], will.buds, calm, box, will.eyes, fold); film.snap(0, true); const blob = await new Promise(r => canvas.toBlob(r));
      if (!blob) return say(T('没有存下来，再点一次试试。')); if (!(await keep(blob, 'png'))) return; reel = film.take(reel); if (reel.pics.length > 5) offer(); else drop();
    });
    $('#film').addEventListener('click', async () => {
      if (making || !reel) return; making = true; const p = $('#reel p'), b = $('#film'), n = $('#nofilm'); b.disabled = n.disabled = true; let ok = false; await K.now().catch(() => {}); K.making(true);
      try { const v = await film.make(reel, f => (p.textContent = T('正在做视频 {0}%', Math.round(f * 100)))); p.textContent = T('做好了'); ok = await keep(v.blob, v.ext); } catch (e) { console.warn(e); say(T('这个浏览器做不了视频。换新版 Chrome 或 Edge 试试。'), 8000); }
      K.making(false); making = false; b.disabled = n.disabled = false; if (ok) drop(); else offer();
    });
    $('#nofilm').addEventListener('click', () => drop());

    Lang.on(() => { $('#say').classList.remove('on'); named(); if (!lib.hidden) fill(); if (reel && !making) $('#reel p').textContent = asking(); fit(); });
    addEventListener('resize', fit); fit(); take(1); K.begin().then(on => { if (!on && !pic && !touched) begin(); });
    window.__t = { K, film, get strokes() { return strokes; }, shelf, get reel() { return reel; }, setFold, bristle, compose, get thorns() { return thorns; }, set size(v) { size = v; }, set where(v) { where = v; refold(); }, will, body, frame, advance, show, open, fast(s) { for (let i = 0; i < s * 40; i++) advance(1 / 40); } };
    if (!location.hash.includes('test')) requestAnimationFrame(frame);
  }
}
