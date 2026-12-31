// One timing plan serves both spatial views and planar export.
const fossilReplayPlan = (length, base, patches) => {
  const alternatives = patches.map(p => ({...p, resolved: {...base, ...p.values}}));
  const settings = Array.from({ length }, (_, i) => alternatives.find(p => i >= p.from && i <= p.to)?.resolved || base);
  const retained = [], positions = new Int32Array(length);
  let start = 0;
  for (let i = 0; i < length; i++) {
    if (i && settings[i] !== settings[i - 1]) start = i;
    if ((i - start) % settings[i].stride === 0 || i === length - 1) retained.push(i);
    positions[i] = retained.length - 1;
  }
  return { settings, retained, positions };
};

const fossilSectionCache = new WeakMap();

const fossilRenderer = (scene, plan, target, view, {alpha = false, field, pressure = 0, angle = .35, section = .68} = {}) => {
  const w = target.width, h = target.height, output = target.getContext('2d');
  const source = scene.source, sheetW = view === 'section' ? 124 : Math.max(2, Math.min(view === 'stone' ? Math.round(w * .75) : w, w <= 540 ? 384 : 600));
  const sheetH = Math.max(2, Math.round(sheetW * scene.h / scene.w));
  const make = (width, height) => { const c = document.createElement('canvas'); c.width = width; c.height = height; return c; };
  const trace = make(w, h), traceCtx = trace.getContext('2d');
  let sectionCache = view === 'section' ? fossilSectionCache.get(plan) : null;
  if (view === 'section' && (!sectionCache || sectionCache.field !== field)) {
    sectionCache = {field, sheets:new Map()};
    fossilSectionCache.set(plan, sectionCache);
  }
  const sheets = sectionCache?.sheets || new Map(), checkpoints = new Map();
  const maxSheets = Math.max(4, Math.min(48, Math.floor(24 * 1024 * 1024 / (sheetW * sheetH * 4))));
  const maxCheckpoints = Math.max(2, Math.min(8, Math.floor(24 * 1024 * 1024 / (w * h * 4))));
  let traceThrough = -1, cut;
  const raw = make(source.w, source.h), rawCtx = raw.getContext('2d'), rawPixels = rawCtx.createImageData(source.w, source.h);
  let rawAt = -1;
  const backdrop = g => {
    g.clearRect(0, 0, w, h);
    if (!alpha) { g.fillStyle = '#e9e9e9'; g.fillRect(0, 0, w, h); }
  };
  const paintRaw = i => {
    if (i !== rawAt) {
      const pixels = source.list[i];
      for (let p = 0, q = 0; q < rawPixels.data.length; p += 3, q += 4) {
        rawPixels.data[q] = pixels[p]; rawPixels.data[q + 1] = pixels[p + 1];
        rawPixels.data[q + 2] = pixels[p + 2]; rawPixels.data[q + 3] = 255;
      }
      rawCtx.putImageData(rawPixels, 0, 0); rawAt = i;
    }
    backdrop(output); output.drawImage(raw, 0, 0, w, h);
  };

  const cacheSheet = (key, c) => {
    sheets.set(key, c);
    if (sheets.size > (sectionCache ? plan.retained.length : maxSheets)) sheets.delete(sheets.keys().next().value);
    return c;
  };
  const matte = make(27, 19), matteCtx = matte.getContext('2d'), mask = matteCtx.createImageData(27, 19);
  const maskSheet = (g, i, deposited) => {
    for (let y = 0; y < 19; y++) for (let x = 0; x < 27; x++) {
      const activity = field.activity(i, x / 26, y / 18);
      mask.data[(y * 27 + x) * 4 + 3] = 255 * (deposited ? 1 - pressure * .91 * (1 - activity) :
        Math.min(1, Math.max(0, (activity - .10) * 2.2)));
    }
    matteCtx.putImageData(mask, 0, 0);
    g.globalCompositeOperation = 'destination-in';
    g.drawImage(matte, 0, 0, sheetW, sheetH);
    g.globalCompositeOperation = 'source-over';
  };

  const makeSheet = (i, sediment = false) => {
    const key = i * 2 + +sediment;
    if (sheets.has(key)) {
      const c = sheets.get(key); sheets.delete(key); sheets.set(key, c); return c;
    }
    const s = plan.settings[i], region = s.region;
    const transform = s.ink || s.tone !== 'original';
    const c = make(sheetW, sheetH);
    const g = c.getContext('2d', transform || view === 'section' ? {willReadFrequently:true} : undefined);
    if (sediment && field) {
      g.drawImage(makeSheet(i), 0, 0);
      maskSheet(g, i, true);
      return cacheSheet(key, c);
    }
    if (s.style === 'none' && !s.ink) return cacheSheet(key, c);
    const imageOpacity = s.style === 'none' ? 0 : s.style === 'veil' ? .44 : 1;
    g.save();
    if (!transform) g.globalAlpha = imageOpacity;
    if (region && s.source !== 'cut') {
      g.beginPath(); g.rect(region.x * sheetW, region.y * sheetH, region.w * sheetW, region.h * sheetH); g.clip();
    }
    const sx = sheetW / scene.w / scene.box.s, sy = sheetH / scene.h / scene.box.s;
    for (const q of scene.layers[i].cuts) {
      g.drawImage(q.cv, q.x * sx + scene.box.x * sheetW / scene.w, q.y * sy + scene.box.y * sheetH / scene.h,
        q.cv.width * q.s * sx, q.cv.height * q.s * sy);
    }
    g.restore();
    if (transform) {
      const image = g.getImageData(0, 0, sheetW, sheetH), src = image.data;
      const result = g.createImageData(sheetW, sheetH), pixels = result.data;
      const difference = (a, b) => {
        const opacity = Math.abs(src[a + 3] - src[b + 3]);
        if (opacity > 80) return opacity;
        if (Math.min(src[a + 3], src[b + 3]) < 32) return 0;
        return Math.abs((src[a] - src[b]) + 2 * (src[a + 1] - src[b + 1]) + (src[a + 2] - src[b + 2])) / 4;
      };
      const charcoal = s.tone === 'ink', tint = s.tone === 'cool' ? [.83, .96, 1.13] : [1, 1, 1];
      const outline = [25, 32, 53];
      for (let y = 0; y < sheetH; y++) for (let x = 0; x < sheetW; x++) {
        const p = (y * sheetW + x) * 4;
        if (!src[p + 3]) continue;
        const tone = charcoal ? (src[p] + src[p + 1] * 2 + src[p + 2]) / 4 : 0;
        const a = src[p + 3] / 255 * imageOpacity;
        const d = s.ink && x && y && x < sheetW - 1 && y < sheetH - 1
          ? Math.max(difference(p - 4, p + 4), difference(p - sheetW * 4, p + sheetW * 4)) : 0;
        const ink = d > 21 ? Math.min(.93, (d - 21) / 49) : 0;
        const weight = a * (1 - ink), opacity = ink + weight;
        if (!opacity) continue;
        for (let k = 0; k < 3; k++) {
          pixels[p + k] = (outline[k] * ink + (charcoal ? tone : src[p + k] * tint[k]) * weight) / opacity;
        }
        pixels[p + 3] = 255 * opacity;
      }
      g.putImageData(result, 0, 0);
    }
    if (s.source === 'region-motion' && field) maskSheet(g, i, false);
    return cacheSheet(key, c);
  };

  const drawLayer = (g, i, opacity, deposit = false) => {
    const sheet = makeSheet(i, deposit && pressure > .05), s = plan.settings[i];
    g.save(); g.globalAlpha = opacity * s.alpha;
    if (view === 'stone') {
      if (field) StrataView.sheet(g, sheet, i, field, pressure, angle, w < 600);
      else {
        const z = (i + 1) / scene.layers.length;
        g.setTransform(w / sheetW * .75, .12, -.23, .32, w * .17, h * (.60 - .40 * z));
        g.drawImage(sheet, 0, 0);
      }
    } else g.drawImage(sheet, 0, 0, w, h);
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
      drawLayer(traceCtx, plan.retained[j], view === 'stone' ? .60 : view === 'imprint' ? .33 : .28, view !== 'stone');
      if ((j + 1) % 12 === 0 && !checkpoints.has(j)) {
        const snapshot = make(w, h); snapshot.getContext('2d').drawImage(trace, 0, 0); checkpoints.set(j, snapshot);
        if (checkpoints.size > maxCheckpoints) checkpoints.delete(checkpoints.keys().next().value);
      }
      if (performance.now() >= deadline && traceThrough < end) return false;
    }
    return true;
  };

  const render = (i, deadline = Infinity) => {
    if (view === 'original') { paintRaw(i); return true; }
    if (view === 'section') {
      if (!field) { paintRaw(i); return true; }
      cut ||= StrataView.crossSection(target, plan, field, section, pressure, makeSheet, alpha, sectionCache);
      cut.draw(i); return true;
    }
    const current = plan.settings[i], p = plan.positions[i];
    const stack = view === 'stone' || view === 'imprint' || current.mode === 'stack';
    const end = view === 'imprint' ? p : p - 1;
    if (stack && !extend(end, deadline)) return false;
    backdrop(output);
    if (stack) output.drawImage(trace, 0, 0);
    if (!stack && current.mode === 'fade') {
      const first = Math.max(0, i - current.tail);
      let j = p;
      while (j > 0 && plan.retained[j - 1] >= first) j--;
      for (; j < p; j++) drawLayer(output, plan.retained[j], .7 * (1 - (i - plan.retained[j]) / (current.tail + 1)), true);
    }
    if (view !== 'imprint') drawLayer(output, plan.retained[p], 1);
    return true;
  };
  render.pick = (x, y) => cut?.pick(x, y);
  return render;
};

{
  const el = id => document.getElementById(id), get = key => el('replay-' + key);
  const panel = el('replay'), canvas = panel.querySelector('canvas'), ctx = canvas.getContext('2d');
  const position = get('position'), label = panel.querySelector('output'), status = get('status');
  const editKeys = {style: 'style', ink: 'ink', tone: 'tone', alpha: 'alpha', density: 'stride', mode: 'mode', tail: 'tail', source: 'source'};
  const dirty = new Set();
  const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
  let region;
  const config = () => ({
    style: get('style').value, ink: get('ink').checked, tone: get('tone').value, alpha: clamp(+get('alpha').value || 78, 5, 100) / 100,
    stride: +get('density').value, mode: get('mode').value, tail: clamp(+get('tail').value || 12, 1, 100),
    source: get('source').value, region
  });
  let scene, source, base = config(), patches = [], duration, plan, paint, field, fixedRegion, analysis = 0, rebuildFrame = 0;
  let cursor = 0, rendered = -1, frameId = 0, playing = false, started = 0, exporting = false, stopExport = false;
  let selecting = '', anchor, end, openingExample = false, heldPressure;
  const total = () => scene.layers.length;
  const seconds = i => (i / Math.max(1, total() - 1) * duration).toFixed(1);
  const indexAt = fraction => clamp(Math.floor(fraction * total()), 0, total() - 1);
  const size = (target, side, view) => {
    const aspect = view === 'stone' || view === 'section' ? 1.28 : scene.w / scene.h;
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
  const rendering = (alpha = false) => ({
    alpha, field, pressure: +get('pressure').value / 100, angle: +get('rotation').value * Math.PI / 180,
    section: +get('section').value / 100
  });
  let lastPlan;
  const rebuild = () => { tell();
    if (!lastPlan || lastPlan.scene !== scene || lastPlan.base !== base || lastPlan.patches !== patches) {
      plan = fossilReplayPlan(total(), base, patches);
      lastPlan = {scene, base, patches};
    }
    const view = get('view').value;
    size(canvas, innerWidth < 600 ? 360 : 520, view);
    paint = fossilRenderer(scene, plan, canvas, view, rendering());
    rendered = -1;
    request();
  };
  const queueRebuild = () => {
    if (!rebuildFrame) rebuildFrame = requestAnimationFrame(() => {
      rebuildFrame = 0;
      if (!panel.hidden && !exporting) rebuild();
    });
  };
  const models = new WeakMap();
  const analyze = async () => {
    const ticket = ++analysis, pictures = source, fixed = fixedRegion;
    const cached = models.get(pictures);
    if (cached && cached.fixed === fixed) { field = cached.field; rebuild(); return; }
    status.textContent = '在比较原片每一处的重复和变化…';
    const model = await Strata.analyse(pictures, fixed, () => analysis === ticket && !panel.hidden);
    if (!model || ticket !== analysis) return;
    field = model; models.set(pictures, {fixed, field: model});
    status.textContent = fixed ? (model.uncertain > model.count * .2 ?
      '有几段背景对齐不稳，可换一块稳定背景或只框动作。' : '背景已按所选范围对齐。') :
      '拖压力看薄缝，再切换到拓印或平面影片。';
    rebuild();
  };
  const seek = i => { stopPlayback(); cursor = i; request(); };
  const showControls = () => {
    const local = get('scope').value === 'part';
    get('bounds').hidden = get('apply').hidden = !local;
    get('tail-setting').hidden = get('mode').value !== 'fade';
    get('reset').hidden = !patches.length;
    get('clear-region').hidden = !region;
    get('position').max = total() - 1;
    const view = get('view').value;
    get('rotation-row').hidden = view !== 'stone';
    get('section-row').hidden = view !== 'section';
    get('film-stone').hidden = view !== 'stone';
    get('clear-anchor').hidden = !fixedRegion;
    get('still').textContent = view === 'imprint' ? '存拓印' : view === 'section' ? '存切面' : '存当前图';
  };
  const restore = settings => {
    region = settings.region;
    for (const key of ['style', 'mode', 'tail', 'source', 'tone']) get(key).value = settings[key];
    get('ink').checked = !!settings.ink;
    get('alpha').value = Math.round(settings.alpha * 100);
    get('density').value = settings.stride;
    showControls();
  };
  const displayPatches = () => {
    const list = get('patches'), timeline = get('segments');
    list.replaceChildren(); timeline.replaceChildren();
    for (const patch of patches) {
      const mark = document.createElement('span');
      mark.style.left = 100 * patch.from / total() + '%';
      mark.style.width = 100 * (patch.to - patch.from + 1) / total() + '%';
      timeline.append(mark);
    }
    const names = { image: '实色', veil: '半透明', none: '影像关' };
    for (const patch of patches) {
      const row = document.createElement('div'); row.className = 'row';
      const select = document.createElement('button'), remove = document.createElement('button');
      const values = {...base, ...patch.values};
      select.textContent = `${patch.from + 1}–${patch.to + 1} 层 · ${names[values.style]}${values.ink ? '＋线描' : ''} · 每 ${values.stride} 层取一层`;
      select.onclick = () => {
        get('scope').value = 'part'; get('from').value = patch.from + 1; get('to').value = patch.to + 1;
        dirty.clear(); restore(values); seek(patch.from);
      };
      remove.textContent = '移除';
      remove.setAttribute('aria-label', `移除第 ${patch.from + 1} 到 ${patch.to + 1} 层的局部设置`);
      remove.onclick = () => { patches = patches.filter(p => p !== patch); displayPatches(); showControls(); rebuild(); };
      row.append(select, remove); list.append(row);
    }
  };

  const memory = new WeakMap();
  const remember = () => source && memory.set(source, { base, patches, fixedRegion });
  let told = ''; const tell = () => { if (panel.hidden || GF.now?.pics !== source) return; const m = { base, patches, fixedRegion }, s = JSON.stringify(m); if (s !== told) { if (told) GF.movie(m); told = s; } }; // 改过的效果跟着石头一起存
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
      const saved = project && (memory.get(project) || GF.now.movie);
      base = saved?.base || { style: 'image', ink: false, tone: 'original', alpha: .78, stride: 1, mode: 'stack', tail: 12, source: 'cut' };
      patches = saved?.patches || []; region = base.region; fixedRegion = saved?.fixedRegion; field = null; dirty.clear();
      get('scope').value = 'all';
      get('from').value = 1; get('to').value = current.layers.length;
      cursor = 0;
    }
    scene = {...current, source: project, layers: current.layers.map(l => ({cuts: l.cuts.slice()}))};
    if (openingExample) {
      get('view').value = 'section'; cursor = total() - 1; openingExample = false;
    }
    duration = Math.max(.25, project?.duration || total() / 10);
    get('from').max = get('to').max = total();
    panel.hidden = false;
    el('open-replay').setAttribute('aria-expanded', 'true');
    if (get('scope').value === 'all') restore(base);
    showControls(); displayPatches(); rebuild();
    analyze().catch(error => { console.warn(error); status.textContent = '这一段暂时无法计算压实，仍可编辑和导出平面影片。'; });
    get('play').focus();
  };
  get('close').onclick = () => {
    if (exporting) return;
    stopPlayback(); cancelAnimationFrame(frameId); frameId = 0;
    selecting = ''; anchor = end = null; delete canvas.dataset.selecting;
    panel.hidden = true; remember(); paint = null; lastPlan = null; plan = null; analysis++;
    cancelAnimationFrame(rebuildFrame); rebuildFrame = 0;
    el('open-replay').setAttribute('aria-expanded', 'false');
    el('open-replay').focus();
  };
  panel.addEventListener('keydown', e => {
    if (e.key === 'Escape') get('close').click();
    e.stopPropagation();
  });
  el('c').addEventListener('pointerdown', () => { if (!panel.hidden && !exporting) get('close').click(); }, true);
  get('view').onchange = () => {
    selecting = ''; anchor = end = null; delete canvas.dataset.selecting;
    stopPlayback(); showControls(); rebuild();
  };
  get('scope').onchange = () => {
    dirty.clear();
    if (get('scope').value === 'all') restore(base);
    else { get('from').value = get('to').value = cursor + 1; restore(plan.settings[cursor]); }
  };
  Object.entries(editKeys).forEach(([key, setting]) => get(key).onchange = () => {
    showControls();
    if (get('scope').value === 'all') { base = config(); stopPlayback(); rebuild(); }
    else dirty.add(setting);
  });
  get('at').onclick = () => { get('from').value = get('to').value = cursor + 1; };
  get('apply').onclick = () => {
    const a = clamp(Math.round(+get('from').value || 1), 1, total()) - 1;
    const b = clamp(Math.round(+get('to').value || 1), 1, total()) - 1;
    const from = Math.min(a, b), to = Math.max(a, b);
    if (!dirty.size) { status.textContent = '先调一个效果，再应用到选中的层。'; return; }
    const current = config(), values = Object.fromEntries([...dirty].map(key => [key, current[key]]));
    const boundaries = [...new Set([from, to + 1, ...patches.flatMap(p => [p.from, p.to + 1])])].sort((x, y) => x - y);
    const previous = patches;
    patches = boundaries.slice(0, -1).flatMap((start, i) => {
      const old = previous.find(p => start >= p.from && start <= p.to);
      const changed = start >= from && start <= to;
      if (!old && !changed) return [];
      return [{from: start, to: boundaries[i + 1] - 1, values: {...old?.values, ...(changed ? values : {})}}];
    });
    dirty.clear(); seek(from); rebuild(); displayPatches(); showControls();
  };
  get('reset').onclick = () => { patches = []; rebuild(); displayPatches(); showControls(); };
  position.oninput = () => seek(+position.value);
  get('play').onclick = () => {
    if (playing) { stopPlayback(); return; }
    cursor = 0; started = 0; playing = true;
    get('play').textContent = '暂停';
    request();
  };
  const select = purpose => {
    stopPlayback(); get('view').value = 'original'; selecting = purpose; canvas.dataset.selecting = '';
    if (purpose === 'anchor') cursor = 0;
    status.textContent = purpose === 'anchor' ? '在第一帧框住稳定背景，避开正在动的人。' : '拖出要保留的区域。';
    showControls(); rebuild();
  };
  get('select').onclick = () => select('region');
  get('anchor').onclick = () => select('anchor');
  get('clear-anchor').onclick = () => {
    fixedRegion = null; field = null; showControls();
    analyze().catch(console.warn);
  };
  const pressureLabel = () => {
    get('pressure-value').value = get('pressure').value + '%';
    get('pressure-compare').setAttribute('aria-pressed', heldPressure != null);
    get('pressure-compare').textContent = heldPressure == null ? '对照未压实' : '回到压实';
  };
  for (const key of ['pressure', 'rotation', 'section']) get(key).oninput = () => {
    if (key === 'pressure') heldPressure = null;
    pressureLabel(); stopPlayback(); queueRebuild();
  };
  get('pressure-compare').onclick = () => {
    if (heldPressure == null) { heldPressure = get('pressure').value === '0' ? '75' : get('pressure').value; get('pressure').value = '0'; }
    else { get('pressure').value = heldPressure; heldPressure = null; }
    pressureLabel(); stopPlayback(); queueRebuild();
  };
  el('try-strata').onclick = () => {
    const view = el('open-replay');
    if (!panel.hidden) get('close').click();
    el('help').querySelector('[data-shut]').click();
    if (!GF.press(Strata.example(), {id:0, whole:true})) return;
    openingExample = true; view.click();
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
    if (!selecting) {
      if (get('view').value === 'section') {
        const p = point(e), layer = paint.pick?.(p.x, p.y);
        if (layer != null) {
          seek(layer); const original = (source.start || 0) + (layer + .5) * duration / total();
          status.textContent = `已找到原片 ${original.toFixed(1)} 秒。切换「原片」可看这一刻。`;
        }
      }
      return;
    }
    if (!anchor) return;
    end = point(e);
    const w = Math.abs(end.x - anchor.x), h = Math.abs(end.y - anchor.y);
    if (w < .015 || h < .015) { anchor = end = null; rendered = -1; request(); return; }
    const rect = {x: Math.min(anchor.x, end.x), y: Math.min(anchor.y, end.y), w, h};
    const purpose = selecting;
    selecting = ''; anchor = end = null; delete canvas.dataset.selecting;
    if (purpose === 'anchor') {
      fixedRegion = rect; field = null; get('view').value = 'section'; showControls(); rebuild();
      analyze().catch(console.warn);
      return;
    }
    region = rect;
    get('source').value = 'region'; get('view').value = 'film';
    if (get('scope').value === 'all') base = config();
    else { dirty.add('region'); dirty.add('source'); }
    status.textContent = get('scope').value === 'all' ? '已应用选区。' : '已框选，点「应用这一段」生效。';
    rebuild(); showControls();
  };
  get('clear-region').onclick = () => {
    region = null; get('source').value = 'cut';
    if (get('scope').value === 'all') { base = config(); rebuild(); }
    else { dirty.add('region'); dirty.add('source'); }
    showControls();
  };

  const save = (blob, ext) => {
    if (!blob?.size) throw Error('Empty export');
    const url = URL.createObjectURL(blob), link = document.createElement('a');
    link.href = url; link.download = 'gesture-fossil-' + Date.now() + '.' + ext; GF.K.made(blob, link.download); link.click();
    setTimeout(() => URL.revokeObjectURL(url), 60000);
  };
  get('still').onclick = () => {
    const shot = document.createElement('canvas');
    size(shot, 960, get('view').value);
    fossilRenderer(scene, plan, shot, get('view').value, rendering(true))(cursor);
    shot.toBlob(blob => { if (blob) save(blob, 'png'); }, 'image/png');
  };
  const exportMovie = async view => {
    if (!exporting && !field && +get('pressure').value) { status.textContent = '等压实分析完成再导出，或把压力调到 0%。'; return; }
    if (exporting) { stopExport = true; get('export').disabled = true; return; }
    stopPlayback(); exporting = true; stopExport = false;
    const locked = [...panel.querySelectorAll('button, input, select'), ...document.querySelectorAll('nav button')].filter(e => e !== get('export'));
    const disabled = locked.map(e => e.disabled);
    locked.forEach(e => e.disabled = true);
    get('export').textContent = '取消导出';
    const target = document.createElement('canvas');
    size(target, innerWidth < 600 ? 600 : 900, view);
    let draw = fossilRenderer(scene, plan, target, view, rendering());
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
      get('export').disabled = false; get('export').textContent = '导出平面影片';
    }
  };
  get('export').onclick = () => exportMovie('film');
  get('film-stone').onclick = () => exportMovie('stone');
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
