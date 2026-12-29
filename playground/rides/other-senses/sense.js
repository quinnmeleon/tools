// Perception is measured once from the incoming frame. Effects share a
// bounded, time-stamped history so their timing is independent of frame rate.
const Sense = screen => {
  const target = screen.getContext('2d');
  if (!target) return null;
  const make = () => document.createElement('canvas');
  const input = make(), combined = make(), result = make();
  const read = input.getContext('2d', {willReadFrequently:true});
  const composite = combined.getContext('2d');
  const output = result.getContext('2d');
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  let width = 0, height = 0, current, previous, background, absence, motion, age, dwell, present, gone, previousMotion;
  let base, pixels, time = 0, frames = [], stamp = '', lastPush = -10, anchor = [.5, .5], patchVisible = 0;
  let maximum = 360;
  const wipe = () => { current = previous = null; frames = []; stamp = ''; time = 0; lastPush = -10; patchVisible = 0; };
  const reset = (w, h, image) => {
    combined.width = result.width = width = w;
    combined.height = result.height = height = h;
    current = image; previous = new Uint8ClampedArray(image.data);
    background = new Float32Array(image.data); absence = new Uint8ClampedArray(image.data.length);
    const n = w * h;
    motion = new Float32Array(n); age = new Float32Array(n); dwell = new Float32Array(n); present = new Float32Array(n); gone = new Float32Array(n);
    previousMotion = new Float32Array(n);
    base = composite.createImageData(w, h); pixels = output.createImageData(w, h);
    time = 0; frames = []; lastPush = -10; stamp = ''; patchVisible = 0; anchor = [.5, .5];
  };
  const allocate = (w, h) => {
    if (w !== width || h !== height) { input.width = w; input.height = h; }
  };
  const feed = (video, dt) => {
    const W = video.videoWidth || video.width, H = video.videoHeight || video.height;
    if (!W || !H) return;
    const scale = Math.min(1, maximum / Math.max(W, H));
    const w = Math.max(2, Math.round(W * scale)), h = Math.max(2, Math.round(H * scale));
    allocate(w, h); read.drawImage(video, 0, 0, w, h);
    const image = read.getImageData(0, 0, w, h);
    if (!current || w !== width || h !== height) { reset(w, h, image); return; }
    time += dt;
    const data = image.data, settle = Math.min(.28, dt * 2), decay = Math.exp(-dt * 7);
    let most = 0, where = -1;
    // A large scene change should establish a new background instead of
    // preserving an accidental, full-screen ghost.
    let changed = 0, samples = 0;
    for (let p = 0; p < data.length; p += 148) {
      const delta = Math.abs(data[p] - previous[p]) + Math.abs(data[p + 1] - previous[p + 1]) + Math.abs(data[p + 2] - previous[p + 2]);
      if (delta > 104) changed++;
      samples++;
    }
    if (changed > samples * .74) { reset(w, h, image); return; }
    for (let j = 0, p = 0; j < motion.length; j++, p += 4) {
      const r = data[p], g = data[p + 1], b = data[p + 2];
      const change = (Math.abs(r - previous[p]) + Math.abs(g - previous[p + 1]) + Math.abs(b - previous[p + 2])) / 3;
      const contrast = (Math.abs(r - background[p]) + Math.abs(g - background[p + 1]) + Math.abs(b - background[p + 2])) / 3;
      previousMotion[j] = motion[j];
      motion[j] = Math.max(clamp((change - 5) / 29, 0, 1), motion[j] * decay);
      dwell[j] = change > 13 ? 0 : Math.min(18, dwell[j] + dt);
      if (contrast > 22) {
        present[j] = Math.min(6, present[j] + dt);
        if (present[j] >= .15) {
          absence[p] = r; absence[p + 1] = g; absence[p + 2] = b; absence[p + 3] = 255;
        }
        gone[j] = 0;
      } else {
        if (present[j] >= .15) { age[j] = .001; }
        present[j] = 0;
        if (age[j]) age[j] += dt;
        if (age[j] > 8) { age[j] = 0; absence[p + 3] = 0; }
        gone[j] += dt;
        if (gone[j] > .12) {
          background[p] += (r - background[p]) * settle;
          background[p + 1] += (g - background[p + 1]) * settle;
          background[p + 2] += (b - background[p + 2]) * settle;
        }
      }
      const strength = (j % 23 === 0) && present[j] > .12 ? motion[j] * 45 + (Math.max(r, g, b) - Math.min(r, g, b)) : 0;
      if (strength > most) { most = strength; where = j; }
    }
    if (where >= 0) {
      const x = where % w / w, y = Math.floor(where / w) / h;
      anchor[0] += (x - anchor[0]) * .21; anchor[1] += (y - anchor[1]) * .21;
    }
    patchVisible = clamp(patchVisible + dt * (where >= 0 && most > 26 ? 1.1 : -.55), 0, 1);
    previous.set(data); current = image;
  };

  const renderBase = S => {
    const d = current.data, p = base.data, f = S.effects, v = S.amount;
    const blindness = f.has(0), missing = f.has(1), change = f.has(2), colour = f.has(7);
    const signature = [0, 1, 2, 7].map(i => f.has(i) ? v[i] : 0).join(',');
    if (signature !== stamp) { frames = []; lastPush = -10; stamp = signature; }
    for (let j = 0, q = 0; j < motion.length; j++, q += 4) {
      const weight = blindness ? 1 - clamp((dwell[j] - .3) / (1.5 / v[0]), 0, 1) : 1;
      const live = change ? clamp(motion[j] * v[2] * 1.9, 0, 1) * weight : missing ? 0 : weight;
      const ghost = missing && age[j] && !present[j] ? clamp(1 - age[j] / (2.7 * v[1]), 0, 1) * .92 : 0;
      const hue = colour ? clamp((dwell[j] - .48) * v[7] * .65, 0, .87) : 0;
      const total = live + ghost * (1 - live);
      p[q + 3] = total * 255;
      for (let c = 0; c < 3; c++) {
        const material = d[q + c] * (1 - hue) + d[q + (c + 1) % 3] * hue;
        p[q + c] = total ? (material * live + absence[q + c] * ghost * (1 - live)) / total : 0;
      }
    }
    if (time - lastPush >= .057) {
      frames.push({data:new Uint8ClampedArray(p), t:time});
      lastPush = time;
      while (frames.length > 58 || frames[0].t < time - 3.4) frames.shift();
    }
    return p;
  };
  const historical = (delay, immediate) => {
    if (!delay) return immediate;
    if (!frames.length) return immediate;
    const t = time - delay;
    for (let i = frames.length - 1; i >= 0; i--) if (frames[i].t <= t) return frames[i].data;
    return frames[0].data;
  };
  const write = (immediate, S, delay = 0) => {
    const f = S.effects, v = S.amount, r = historical(delay, immediate);
    const g = f.has(3) ? historical(delay + .18 * v[3], immediate) : r;
    const b = f.has(3) ? historical(delay + .56 * v[3], immediate) : r;
    const p = pixels.data, soft = f.has(5);
    for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
      const n = y * width + x, o = n * 4;
      const displacement = soft ? Math.round(v[5] * 11 * (motion[n] * Math.sin(y / 17) + (motion[n] - previousMotion[n]) * .4)) : 0;
      const i = (y * width + clamp(x - displacement, 0, width - 1)) * 4;
      p[o] = r[i]; p[o + 1] = g[i + 1]; p[o + 2] = b[i + 2];
      p[o + 3] = Math.max(r[i + 3], g[i + 3], b[i + 3]);
    }
    output.putImageData(pixels, 0, 0);
  };

  const repetitions = (g, w, h, S) => {
    if (!S.effects.has(6) || patchVisible < .15) return;
    const span = Math.round(Math.min(width, height) * .23), x = Math.round(clamp(anchor[0] * width - span / 2, 0, width - span));
    const y = Math.round(clamp(anchor[1] * height - span / 2, 0, height - span)), count = Math.floor(patchVisible * (3 + S.amount[6] * 3));
    for (let i = 1; i <= count; i++) {
      const theta = i * 2.4;
      const dx = clamp((anchor[0] + Math.cos(theta) * .08 * i) * w - w * .055, 0, w * .9);
      const dy = clamp((anchor[1] + Math.sin(theta) * .12 * i) * h - h * .08, 0, h * .88);
      g.save(); g.globalAlpha = .6 - i * .05; g.beginPath(); g.ellipse(dx + w * .05, dy + h * .075, w * .05, h * .075, 0, 0, 7); g.clip();
      g.drawImage(result, x, y, span, span, dx, dy, w * .1, h * .15); g.restore();
    }
  };

  function paint(ctx, S, w, h, clear) {
    if (!current) return;
    ctx.clearRect(0, 0, w, h);
    if (!clear) { ctx.fillStyle = '#e9e9e9'; ctx.fillRect(0, 0, w, h); }
    const wide = width / height, W = Math.min(w, h * wide), H = W / wide;
    ctx.save();
    if (S.mirror) { ctx.translate(w, 0); ctx.scale(-1, 1); }
    const draw = (x, y, a, b, canvas) => ctx.drawImage(canvas, x, y, a, b);
    // Advance the effect history even while the user holds the raw comparison.
    const immediate = renderBase(S);
    if (S.plain || !S.effects.size) draw((w - W) / 2, (h - H) / 2, W, H, input);
    else if (S.effects.has(4)) {
      const gap = w * .012, cell = Math.min((w - gap * 4) / 3, h * wide * .86);
      const ch = cell / wide, left = (w - 3 * cell - 2 * gap) / 2;
      const stages = [1.12 * S.amount[4], 0, .46 * S.amount[4]];
      for (let i = 0; i < 3; i++) {
        write(immediate, S, stages[i]);
        const x = left + i * (cell + gap), y = (h - ch) / 2;
        ctx.save(); ctx.translate(x, y);
        draw(0, 0, cell, ch, result); repetitions(ctx,cell,ch,S); ctx.restore();
      }
    } else {
      write(immediate, S);
      ctx.translate((w - W) / 2, (h - H) / 2);
      draw(0, 0, W, H, result); repetitions(ctx, W, H, S);
    }
    ctx.restore();
  }

  return {
    feed, wipe, shrink() { maximum = Math.max(240, Math.round(maximum * .82)); },
    draw(S, w, h) { paint(target, S, w, h, false); },
    shot(S, w, h, clear) {
      const photo = make(); photo.width = w; photo.height = h;
      paint(photo.getContext('2d'), S, w, h, clear); return photo;
    },
    get ready() { return !!current; }
  };
};

// A repeatable fixed-camera demonstration. The source stays ordinary;
// all eight transformations are rendered by the live pipeline.
function drawSenseDemo(canvas, time) {
  const g = canvas.getContext('2d'), w = canvas.width, h = canvas.height;
  g.fillStyle = '#c1c5b7'; g.fillRect(0, 0, w, h);
  g.fillStyle = '#aeb6a4'; g.fillRect(0, h * .62, w, h * .38);
  g.strokeStyle = '#828e84'; g.lineWidth = 2;
  g.beginPath(); g.moveTo(0, h * .62); g.lineTo(w, h * .62); g.stroke();
  g.save();
  g.scale(w / 480, h / 270);
  const entry = Math.min(1, Math.max(0, (time - .7) / .85));
  const leave = Math.min(1, Math.max(0, (time - 3.0) / .75));
  const smooth = x => x * x * (3 - 2 * x);
  g.translate(478 - 252 * smooth(entry) + 258 * smooth(leave), 97 + 39 * smooth(leave));
  g.fillStyle = '#ac6456';
  g.beginPath();
  g.moveTo(110, 68); g.lineTo(52, 67); g.quadraticCurveTo(35, 66, 24, 54);
  g.lineTo(4, 34); g.quadraticCurveTo(-3, 21, 9, 22); g.lineTo(32, 35);
  g.lineTo(16, 5); g.quadraticCurveTo(12,-5,21,-8); g.quadraticCurveTo(27,-9,32,0);
  g.lineTo(46,26); g.lineTo(35,-10); g.quadraticCurveTo(33,-20,41,-22); g.quadraticCurveTo(48,-24,53,-13);
  g.lineTo(64,23); g.lineTo(61,-13); g.quadraticCurveTo(62,-22,70,-22); g.quadraticCurveTo(78,-21,78,-12);
  g.lineTo(82,26); g.lineTo(92,0); g.quadraticCurveTo(98,-9,106,-4); g.quadraticCurveTo(111,0,108,10);
  g.lineTo(104,41); g.quadraticCurveTo(131,38,171,50); g.lineTo(480,89); g.lineTo(480,154); g.closePath();
  g.fill();
  g.strokeStyle = '#6f493f'; g.lineWidth = 1.4; g.beginPath(); g.moveTo(40,42); g.quadraticCurveTo(67,58,91,45); g.stroke();
  g.restore();
}
