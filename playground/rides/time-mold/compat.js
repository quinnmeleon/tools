// The same colony simulation with a smaller, CPU-rendered history of the input.
function Glass2D(canvas) {
  const view = canvas.getContext('2d');
  if (!view) return null;
  const RING = 32;
  const small = document.createElement('canvas');
  const brush = small.getContext('2d', { willReadFrequently: true });
  const film = document.createElement('canvas');
  const filmContext = film.getContext('2d');
  const ring = [];
  const held = new Map();
  let source = null, mirror = false, dirty = true, head = 0, pixels, image, w = 0, h = 0;
  const palette = [[144, 184, 159], [130, 168, 187], [192, 153, 180], [212, 190, 134]];

  function size() {
    // The resource size is determined by the simulation grid in draw().
  }

  function show(media, flipped) {
    source = media;
    mirror = flipped;
    dirty = true;
  }

  function sample(width, height) {
    if (small.width !== width || small.height !== height) { small.width = width; small.height = height; }
    brush.setTransform(mirror ? -1 : 1, 0, 0, 1, mirror ? width : 0, 0);
    brush.drawImage(source, 0, 0, width, height);
    return brush.getImageData(0, 0, width, height).data;
  }

  function keep() {
    if (!pixels) return;
    if (ring.length >= RING) ring.shift();
    ring.push(pixels);
    head++;
  }

  function pin(colony, list) {
    for (const id of held.keys()) if (!list.some(c => c.id === id)) held.delete(id);
    if (colony.kind === 1 && pixels) held.set(colony.id, { anchor: colony, frame: pixels });
  }

  function paint(mold, tint, grain, still) {
    if (!source) return;
    if (w !== mold.W || h !== mold.H) {
      w = mold.W; h = mold.H;
      ring.length = 0; held.clear();
      film.width = w; film.height = h;
      image = filmContext.createImageData(w, h);
      dirty = true;
    }
    if (dirty) { pixels = sample(w, h); dirty = false; }
    const cells = mold.pack();
    const by = new Map(mold.list.map(c => [c.id, c]));
    const G = image.data;
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const p = (y * w + x) * 4;
        const colony = by.get(cells[p + 2]);
        const mass = cells[p] / 255;
        G[p + 3] = 0;
        if (!colony || mass < 0.08) continue;
        const dx = (x - colony.x * w) / h, dy = y / h - colony.y;
        const radius = Math.hypot(dx, dy);
        const age = Math.max(0, mold.now - colony.start);
        const a = Math.atan2(dy, dx);
        const z = colony.skin === 0
          ? Math.sin(a * 19 + radius * 29 + colony.salt)
          : Math.sin(radius * (50 + 40 * grain) - age + colony.salt + Math.sin(a * (3 + colony.skin)) * 1.2);
        const delay = Math.round((.12 + radius * 2 + (z + 1) * .26) * RING + (colony.turn || 0));
        const length = ring.length || 1;
        const backwards = still ? Math.floor(still) : 0;
        const offset = ((delay + backwards) % length + length) % length;
        const frozen = held.get(colony.id);
        const frame = (frozen?.anchor === colony ? frozen.frame : ring[ring.length - 1 - offset]) || pixels;
        const color = palette[Math.floor(colony.tone * 4) & 3];
        const blend = tint * (.24 + (z + 1) * .19);
        for (let i = 0; i < 3; i++) G[p + i] = frame[p + i] * (1 - blend) + color[i] * blend;
        G[p + 3] = Math.round(Math.min(1, mass * 1.58) * (176 + 73 * (z + 1) / 2));
      }
    }
    filmContext.putImageData(image, 0, 0);
  }

  function output(ctx, alone) {
    const width = ctx.canvas.width, height = ctx.canvas.height;
    ctx.clearRect(0, 0, width, height);
    if (!alone) {
      ctx.save();
      if (mirror) ctx.setTransform(-1, 0, 0, 1, width, 0);
      ctx.drawImage(source, 0, 0, width, height);
      ctx.restore();
    }
    ctx.drawImage(film, 0, 0, width, height);
  }

  function draw(mold, part, deep, tint, fps, grain, still) {
    if (!source) return;
    paint(mold, tint, grain, still);
    output(view, false);
  }

  function shot(side, alone, mold, part, deep, tint, fps, grain, still) {
    const out = document.createElement('canvas');
    const scale = side / Math.max(canvas.width, canvas.height);
    out.width = Math.round(canvas.width * scale);
    out.height = Math.round(canvas.height * scale);
    paint(mold, tint, grain, still);
    if (source) output(out.getContext('2d'), alone);
    return out;
  }

  return { RING, size, show, keep, pin, draw, shot, compatibility: true, get head() { return head; } };
}
