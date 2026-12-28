// Preview and export use the same layer plan. Older layers are composited once
// during forward playback, with checkpoints for jumps along the timeline.
const fossilReplayPlan = (length, base, patches) => {
  const settings = Array.from({ length }, (_, i) => patches.find(p => i >= p.from && i <= p.to) || base);
  const retained = [];
  const positions = new Int32Array(length);
  let regionStart = 0;
  for (let i = 0; i < length; i++) {
    if (i && settings[i] !== settings[i - 1]) regionStart = i;
    if ((i - regionStart) % settings[i].stride === 0 || i === length - 1) retained.push(i);
    positions[i] = retained.length - 1;
  }
  return { settings, retained, positions };
};

const fossilRenderer = (scene, plan, target, view, { alpha = false } = {}) => {
  const w = target.width, h = target.height, output = target.getContext('2d');
  const sheetW = view === 'stone' ? Math.round(w * .76) : w;
  const sheetH = view === 'stone' ? Math.round(sheetW * scene.h / scene.w) : h;
  const make = (width, height) => { const c = document.createElement('canvas'); c.width = width; c.height = height; return c; };
  const trace = make(w, h), traceCtx = trace.getContext('2d');
  const sheets = new Map(), checkpoints = new Map();
  const maxSheets = Math.max(4, Math.min(48, Math.floor(24 * 1024 * 1024 / (sheetW * sheetH * 4))));
  const maxCheckpoints = Math.max(2, Math.min(8, Math.floor(24 * 1024 * 1024 / (w * h * 4))));
  let traceThrough = -1;

  const makeSheet = i => {
    if (sheets.has(i)) {
      const c = sheets.get(i);
      sheets.delete(i); sheets.set(i, c);
      return c;
    }
    const settings = plan.settings[i], line = settings.style === 'line';
    const c = make(sheetW, sheetH), g = c.getContext('2d', line ? { willReadFrequently: true } : undefined);
    const region = settings.region;
    if (region && settings.source === 'region') {
      g.beginPath();
      g.rect(region.x * sheetW, region.y * sheetH, region.w * sheetW, region.h * sheetH);
      g.clip();
    }
    const sx = sheetW / scene.w / scene.box.s, sy = sheetH / scene.h / scene.box.s;
    for (const q of scene.layers[i].cuts) {
      g.drawImage(q.cv, q.x * sx + scene.box.x * sheetW / scene.w, q.y * sy + scene.box.y * sheetH / scene.h,
        q.cv.width * q.s * sx, q.cv.height * q.s * sy);
    }
    if (line) {
      const source = g.getImageData(0, 0, sheetW, sheetH).data;
      const ink = g.createImageData(sheetW, sheetH), pixels = ink.data;
      const difference = (a, b) => {
        const opacity = Math.abs(source[a + 3] - source[b + 3]);
        if (opacity > 80) return opacity;
        if (Math.min(source[a + 3], source[b + 3]) < 32) return 0;
        return Math.abs((source[a] - source[b]) + 2 * (source[a + 1] - source[b + 1]) + (source[a + 2] - source[b + 2])) / 4;
      };
      for (let y = 1; y < sheetH - 1; y++) {
        for (let x = 1; x < sheetW - 1; x++) {
          const p = (y * sheetW + x) * 4;
          const d = Math.max(difference(p - 4, p + 4), difference(p - sheetW * 4, p + sheetW * 4));
          if (d < 26) continue;
          pixels[p] = 29; pixels[p + 1] = 35; pixels[p + 2] = 62;
          pixels[p + 3] = Math.min(236, (d - 22) * 6);
        }
      }
      g.putImageData(ink, 0, 0);
    }
    sheets.set(i, c);
    if (sheets.size > maxSheets) sheets.delete(sheets.keys().next().value);
    return c;
  };

  const drawLayer = (g, i, opacity) => {
    const sheet = makeSheet(i), s = plan.settings[i];
    g.save();
    g.globalAlpha = opacity * s.alpha * (s.style === 'veil' ? .43 : 1);
    if (view === 'stone') {
      const z = i / Math.max(1, scene.layers.length - 1);
      g.setTransform(1, .12, -.23, .32, w * .17, h * (.60 - .40 * z));
      g.drawImage(sheet, 0, 0);
    } else g.drawImage(sheet, 0, 0);
    g.restore();
  };

  const extend = (end, deadline) => {
    if (end < traceThrough) {
      let best = -1;
      for (const key of checkpoints.keys()) if (key <= end && key > best) best = key;
      traceCtx.clearRect(0, 0, w, h);
      if (best >= 0) traceCtx.drawImage(checkpoints.get(best), 0, 0);
      traceThrough = best;
    }
    while (traceThrough < end) {
      const j = ++traceThrough;
      drawLayer(traceCtx, plan.retained[j], view === 'film' ? .25 : .64);
      if ((j + 1) % 12 === 0 && !checkpoints.has(j)) {
        const snapshot = make(w, h);
        snapshot.getContext('2d').drawImage(trace, 0, 0);
        checkpoints.set(j, snapshot);
        if (checkpoints.size > maxCheckpoints) checkpoints.delete(checkpoints.keys().next().value);
      }
      if (performance.now() >= deadline && traceThrough < end) return false;
    }
    return true;
  };

  return (i, deadline = Infinity) => {
    const current = plan.settings[i], p = plan.positions[i];
    if (current.mode === 'stack' && !extend(p - 1, deadline)) return false;
    output.clearRect(0, 0, w, h);
    if (!alpha) { output.fillStyle = '#e9e9e9'; output.fillRect(0, 0, w, h); }
    if (current.mode === 'stack') output.drawImage(trace, 0, 0);
    if (current.mode === 'fade') {
      const first = Math.max(0, i - current.tail);
      let j = p;
      while (j > 0 && plan.retained[j - 1] >= first) j--;
      for (; j < p; j++) drawLayer(output, plan.retained[j], .7 * (1 - (i - plan.retained[j]) / (current.tail + 1)));
    }
    drawLayer(output, plan.retained[p], 1);
    return true;
  };
};

{
  const el = id => document.getElementById(id), get = key => el('replay-' + key);
  const panel = el('replay'), canvas = panel.querySelector('canvas'), ctx = canvas.getContext('2d');
  const position = get('position'), label = panel.querySelector('output'), status = get('status');
  const editKeys = ['style', 'alpha', 'density', 'mode', 'tail', 'source'];
  const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
  let region;
  const config = () => ({
    style: get('style').value, alpha: clamp(+get('alpha').value || 78, 5, 100) / 100,
    stride: +get('density').value, mode: get('mode').value, tail: clamp(+get('tail').value || 12, 1, 100),
    source: get('source').value, region
  });
  let scene, source, base = config(), patches = [], duration, plan, paint;
  let cursor = 0, rendered = -1, frameId = 0, playing = false, started = 0, exporting = false, stopExport = false;
  let selecting = false, anchor, end;
  const total = () => scene.layers.length;
  const seconds = i => (i / Math.max(1, total() - 1) * duration).toFixed(1);
  const indexAt = fraction => clamp(Math.floor(fraction * total()), 0, total() - 1);
  const size = (target, side, view) => {
    const aspect = view === 'stone' ? 1.28 : scene.w / scene.h;
    target.width = Math.max(2, Math.round(Math.min(side, side * aspect) / 2) * 2);
    target.height = Math.max(2, Math.round(target.width / aspect / 2) * 2);
  };
  const drawSelection = (a, b) => {
    ctx.save();
    ctx.strokeStyle = '#f5f2ed'; ctx.lineWidth = 2;
    ctx.setLineDash([5, 5]);
    ctx.strokeRect(a.x * canvas.width, a.y * canvas.height, (b.x - a.x) * canvas.width, (b.y - a.y) * canvas.height);
    ctx.restore();
  };
  const request = () => { if (!frameId && !panel.hidden) frameId = requestAnimationFrame(update); };
  function update(time) {
    frameId = 0;
    if (playing) {
      if (!started) started = time;
      cursor = indexAt((time - started) / (duration * 1000));
    }
    if (cursor !== rendered || selecting) {
      if (!paint(cursor, performance.now() + 7)) { request(); return; }
      position.value = cursor;
      label.value = `${seconds(cursor)} s · ${cursor + 1}/${total()}`;
      rendered = cursor;
      if (selecting && anchor && end) drawSelection(anchor, end);
    }
    if (playing && time - started < duration * 1000) request();
    else if (playing) stopPlayback();
  }
  const stopPlayback = () => { playing = false; started = 0; get('play').textContent = '从头播放'; };
  const rebuild = () => {
    plan = fossilReplayPlan(total(), base, patches);
    size(canvas, innerWidth < 600 ? 360 : 520, get('view').value);
    paint = fossilRenderer(scene, plan, canvas, get('view').value);
    rendered = -1;
    request();
  };
  const seek = i => { stopPlayback(); cursor = i; request(); };
  const showControls = () => {
    const local = get('scope').value === 'part';
    get('bounds').hidden = get('apply').hidden = !local;
    get('tail-setting').hidden = get('mode').value !== 'fade';
    get('reset').hidden = !patches.length;
    get('clear-region').hidden = !region;
    get('position').max = total() - 1;
  };
  const restore = settings => {
    region = settings.region;
    for (const key of ['style', 'mode', 'tail', 'source']) get(key).value = settings[key];
    get('alpha').value = Math.round(settings.alpha * 100);
    get('density').value = settings.stride;
    showControls();
  };
  const displayPatches = () => {
    const list = get('patches');
    list.replaceChildren();
    const names = { image: '实色', veil: '半透明', line: '线描' };
    for (const patch of patches) {
      const row = document.createElement('div'); row.className = 'row';
      const select = document.createElement('button'), remove = document.createElement('button');
      select.textContent = `${patch.from + 1}–${patch.to + 1} 层 · ${names[patch.style]} · 每 ${patch.stride} 层取一层`;
      select.onclick = () => {
        get('scope').value = 'part'; get('from').value = patch.from + 1; get('to').value = patch.to + 1;
        restore(patch); seek(patch.from);
      };
      remove.textContent = '移除';
      remove.setAttribute('aria-label', `移除第 ${patch.from + 1} 到 ${patch.to + 1} 层的局部设置`);
      remove.onclick = () => { patches = patches.filter(p => p !== patch); displayPatches(); showControls(); rebuild(); };
      row.append(select, remove); list.append(row);
    }
  };

  const memory = new WeakMap();
  const remember = () => source && memory.set(source, { base, patches });
  el('open-replay').onclick = () => {
    if (exporting) return;
    if (!panel.hidden) { get('close').click(); return; }
    const current = GF.S;
    if (!current?.film || !current.layers.some(l => l.cuts?.length)) {
      const notice = el('say');
      notice.textContent = '切回「影像」，再打开化石成片。';
      notice.classList.add('on');
      setTimeout(() => notice.classList.remove('on'), 3500);
      return;
    }
    const project = GF.now?.pics;
    if (project !== source) {
      remember();
      source = project;
      const saved = project && memory.get(project);
      base = saved?.base || { style: 'image', alpha: .78, stride: 1, mode: 'stack', tail: 12, source: 'cut' };
      patches = saved?.patches || []; region = base.region;
      get('scope').value = 'all';
      get('from').value = 1; get('to').value = current.layers.length;
      cursor = 0;
    }
    scene = { ...current, layers: current.layers.map(l => ({cuts: l.cuts.slice()})) };
    duration = Math.max(.25, project?.duration || total() / 10);
    get('from').max = get('to').max = total();
    panel.hidden = false;
    el('open-replay').setAttribute('aria-expanded', 'true');
    if (get('scope').value === 'all') restore(base);
    showControls(); displayPatches(); rebuild();
    status.textContent = current.take.whole ? '整块 · 可框选画面' : '沿用化石的「只留动的」';
    get('play').focus();
  };
  get('close').onclick = () => {
    if (exporting) return;
    stopPlayback(); cancelAnimationFrame(frameId); frameId = 0;
    selecting = false; anchor = end = null; delete canvas.dataset.selecting;
    panel.hidden = true; remember(); paint = null;
    el('open-replay').setAttribute('aria-expanded', 'false');
    el('open-replay').focus();
  };
  panel.addEventListener('keydown', e => {
    if (e.key === 'Escape') get('close').click();
    e.stopPropagation();
  });
  el('c').addEventListener('pointerdown', () => { if (!panel.hidden && !exporting) get('close').click(); }, true);
  get('view').onchange = () => {
    selecting = false; anchor = end = null; delete canvas.dataset.selecting;
    stopPlayback(); rebuild();
  };
  get('scope').onchange = () => {
    if (get('scope').value === 'all') restore(base);
    else { get('from').value = get('to').value = cursor + 1; restore(plan.settings[cursor]); }
  };
  editKeys.forEach(key => get(key).onchange = () => {
    showControls();
    if (get('scope').value === 'all') { base = config(); stopPlayback(); rebuild(); }
  });
  get('at').onclick = () => { get('from').value = get('to').value = cursor + 1; };
  get('apply').onclick = () => {
    const a = clamp(Math.round(+get('from').value || 1), 1, total()) - 1;
    const b = clamp(Math.round(+get('to').value || 1), 1, total()) - 1;
    const from = Math.min(a, b), to = Math.max(a, b);
    patches = patches.flatMap(p => {
      if (p.to < from || p.from > to) return [p];
      return [...(p.from < from ? [{...p, to: from - 1}] : []), ...(p.to > to ? [{...p, from: to + 1}] : [])];
    });
    patches.push({ ...config(), from, to }); patches.sort((p, q) => p.from - q.from);
    seek(from); rebuild(); displayPatches(); showControls();
  };
  get('reset').onclick = () => { patches = []; rebuild(); displayPatches(); showControls(); };
  position.oninput = () => seek(+position.value);
  get('play').onclick = () => {
    if (playing) { stopPlayback(); return; }
    cursor = 0; started = 0; playing = true;
    get('play').textContent = '暂停';
    request();
  };
  get('select').onclick = () => {
    stopPlayback(); get('view').value = 'film'; selecting = true; canvas.dataset.selecting = '';
    status.textContent = '在画面上拖出要留下的区域。';
    rebuild();
  };
  const point = e => {
    const r = canvas.getBoundingClientRect();
    const scale = Math.min(r.width / canvas.width, r.height / canvas.height);
    const w = canvas.width * scale, h = canvas.height * scale;
    return { x: clamp((e.clientX - r.left - (r.width - w) / 2) / w, 0, 1),
      y: clamp((e.clientY - r.top - (r.height - h) / 2) / h, 0, 1) };
  };
  canvas.onpointerdown = e => { if (selecting) { canvas.setPointerCapture(e.pointerId); anchor = end = point(e); } };
  canvas.onpointermove = e => { if (selecting && anchor) { end = point(e); request(); } };
  canvas.onpointercancel = () => { anchor = end = null; rendered = -1; request(); };
  canvas.onpointerup = e => {
    if (!selecting || !anchor) return;
    end = point(e);
    const w = Math.abs(end.x - anchor.x), h = Math.abs(end.y - anchor.y);
    if (w < .015 || h < .015) { anchor = end = null; rendered = -1; request(); return; }
    region = { x: Math.min(anchor.x, end.x), y: Math.min(anchor.y, end.y), w, h };
    selecting = false; anchor = end = null; delete canvas.dataset.selecting;
    get('source').value = 'region';
    if (get('scope').value === 'all') base = config();
    status.textContent = get('scope').value === 'all' ? '已应用选区。' : '已框选，点「应用这一段」生效。';
    rebuild(); showControls();
  };
  get('clear-region').onclick = () => {
    region = null; get('source').value = 'cut';
    if (get('scope').value === 'all') { base = config(); rebuild(); }
    showControls();
  };

  const save = (blob, ext) => {
    if (!blob?.size) throw Error('Empty export');
    const url = URL.createObjectURL(blob), link = document.createElement('a');
    link.href = url; link.download = 'gesture-fossil-' + Date.now() + '.' + ext; link.click();
    setTimeout(() => URL.revokeObjectURL(url), 60000);
  };
  get('still').onclick = () => {
    const shot = document.createElement('canvas');
    size(shot, 960, get('view').value);
    fossilRenderer(scene, plan, shot, get('view').value, { alpha: true })(cursor);
    shot.toBlob(blob => { if (blob) save(blob, 'png'); }, 'image/png');
  };
  get('export').onclick = async () => {
    if (exporting) { stopExport = true; get('export').disabled = true; return; }
    stopPlayback(); exporting = true; stopExport = false;
    const locked = [...panel.querySelectorAll('button, input, select'), ...document.querySelectorAll('nav button')].filter(e => e !== get('export'));
    const disabled = locked.map(e => e.disabled);
    locked.forEach(e => e.disabled = true);
    get('export').textContent = '取消导出';
    const target = document.createElement('canvas'), view = get('view').value;
    size(target, innerWidth < 600 ? 600 : 900, view);
    let draw = fossilRenderer(scene, plan, target, view);
    const fps = Film(target).FPS;
    const frames = Math.max(1, Math.round(duration * fps));
    const tell = i => { if (i % 6 === 0 || i === frames - 1) status.textContent = `导出 ${Math.round((i + 1) * 100 / frames)}%`; };
    const cancelled = () => stopExport || panel.hidden;
    try {
      const result = await encodeFossil(target, frames, fps, i => draw(indexAt(i / Math.max(1, frames - 1))), tell, cancelled);
      if (!cancelled()) { save(result.blob, result.ext); status.textContent = '影片已导出。'; }
    } catch (error) {
      if (!cancelled()) { console.warn(error); status.textContent = '这个浏览器没能编码影片。'; }
    } finally {
      if (stopExport) status.textContent = '已取消导出。';
      draw = null; exporting = false;
      locked.forEach((e, i) => e.disabled = disabled[i]);
      get('export').disabled = false; get('export').textContent = '导出影片';
    }
  };
}

async function encodeFossil(canvas, frames, fps, draw, tell, cancelled) {
  const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
  const check = () => { if (cancelled()) throw Error('Export cancelled'); };
  const width = canvas.width, height = canvas.height;
  let config;
  if (window.VideoEncoder) {
    for (const codec of ['avc1.640028', 'avc1.4d0028', 'avc1.42e028']) {
      const candidate = { codec, width, height, bitrate: 5000000, framerate: fps, avc: { format: 'avc' } };
      try {
        if ((await VideoEncoder.isConfigSupported(candidate)).supported) { config = candidate; break; }
      } catch {}
    }
  }
  if (config) {
    const chunks = [];
    let description, failure;
    const encoder = new VideoEncoder({
      output(chunk, meta) {
        const d = new Uint8Array(chunk.byteLength); chunk.copyTo(d);
        chunks.push({ d, key: chunk.type === 'key', i: Math.round(chunk.timestamp * fps / 1e6) });
        const data = meta?.decoderConfig?.description;
        if (data) description = ArrayBuffer.isView(data)
          ? new Uint8Array(data.buffer, data.byteOffset, data.byteLength).slice() : new Uint8Array(data).slice();
      },
      error(error) { failure = error; }
    });
    try {
      encoder.configure(config);
      for (let i = 0; i < frames; i++) {
        check(); if (failure) throw failure;
        draw(i);
        const frame = new VideoFrame(canvas, { timestamp: Math.round(i * 1e6 / fps), duration: Math.round(1e6 / fps) });
        try { encoder.encode(frame, {keyFrame: i % (fps * 2) === 0}); }
        finally { frame.close(); }
        while (encoder.encodeQueueSize > 4 && !failure) { check(); await wait(4); }
        tell(i);
        if ((i + 1) % 4 === 0) await wait(0);
      }
      await encoder.flush(); check();
      if (!description || !chunks.length) throw Error('Missing encoded frames');
      return {blob: Film(canvas).mp4(chunks, description, width, height), ext: 'mp4'};
    } catch (error) {
      if (cancelled()) throw error;
      console.warn('Falling back to MediaRecorder', error);
    } finally {
      if (encoder.state !== 'closed') encoder.close();
    }
  }

  const type = ['video/mp4', 'video/webm;codecs=vp9', 'video/webm'].find(t => window.MediaRecorder?.isTypeSupported(t));
  if (!type) throw Error('No video recorder');
  draw(0);
  const stream = canvas.captureStream(fps), recorder = new MediaRecorder(stream, {mimeType: type, videoBitsPerSecond: 5000000});
  const bits = [];
  recorder.ondataavailable = e => { if (e.data.size) bits.push(e.data); };
  const done = new Promise(resolve => {
    recorder.onstop = () => resolve();
    recorder.onerror = e => resolve(e.error || Error('Recording failed'));
  });
  try {
    recorder.start();
    for (let i = 0; i < frames; i++) {
      check();
      const start = performance.now();
      if (i > 0) draw(i);
      tell(i);
      await wait(Math.max(1, 1000 / fps - (performance.now() - start)));
    }
    if (recorder.state !== 'inactive') recorder.stop();
    const failure = await done;
    if (failure) throw failure;
    check();
    if (!bits.length) throw Error('Missing recorded frames');
    return {blob: new Blob(bits, {type: type.split(';')[0]}), ext: type.includes('mp4') ? 'mp4' : 'webm'};
  } finally {
    if (recorder.state !== 'inactive') recorder.stop();
    stream.getTracks().forEach(track => track.stop());
  }
}
