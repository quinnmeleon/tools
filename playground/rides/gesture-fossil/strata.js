// Depth is accumulated from consecutive resemblance, with one coordinate
// system per stack. The original time and unaligned image stay available.
const Strata = (() => {
  const clamp = (x, lo, hi) => Math.min(hi, Math.max(lo, x));
  const pause = () => new Promise(resolve => setTimeout(resolve, 0));
  const raster = (data, w, h, cols, rows) => {
    const out = new Uint8Array(cols * rows * 3);
    for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
      const p = (y * cols + x) * 3;
      for (let b = 0; b < 2; b++) for (let a = 0; a < 2; a++) {
        const i = Math.floor((x + .25 + a * .5) * w / cols);
        const j = Math.floor((y + .25 + b * .5) * h / rows);
        const q = (j * w + i) * 3;
        for (let k = 0; k < 3; k++) out[p + k] += data[q + k] >> 2;
      }
    }
    return out;
  };
  const distance = (a, p, b, q) =>
    (Math.abs(a[p] - b[q]) + Math.abs(a[p + 1] - b[q + 1]) * 2 + Math.abs(a[p + 2] - b[q + 2])) / 4;

  const align = (first, frame, cols, rows, anchor, radius = 7) => {
    const x0 = clamp(Math.floor(anchor.x * cols), 0, cols - 2), y0 = clamp(Math.floor(anchor.y * rows), 0, rows - 2);
    const x1 = clamp(Math.ceil((anchor.x + anchor.w) * cols), x0 + 2, cols);
    const y1 = clamp(Math.ceil((anchor.y + anchor.h) * rows), y0 + 2, rows);
    let best, unshifted;
    for (let dy = -Math.min(5, radius); dy <= Math.min(5, radius); dy++) for (let dx = -radius; dx <= radius; dx++) {
      let sum = 0, count = 0;
      for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) {
        if (x + dx < 0 || x + dx >= cols || y + dy < 0 || y + dy >= rows) continue;
        sum += distance(first, (y * cols + x) * 3, frame, ((y + dy) * cols + x + dx) * 3);
        count++;
      }
      if (count < (x1 - x0) * (y1 - y0) * .68) continue;
      const cost = sum / count + (Math.abs(dx) + Math.abs(dy)) * .22;
      if (!dx && !dy) unshifted = cost;
      if (!best || cost < best.cost) best = {dx, dy, cost};
    }
    if (!best || best.cost > 28) return {dx: 0, dy: 0, uncertain: true};
    return best.cost < unshifted - 1.8 ? best : {dx: 0, dy: 0};
  };

  async function analyse(pictures, anchor, alive = () => true) {
    const cols = 44, rows = clamp(Math.round(cols * pictures.h / pictures.w), 20, 44);
    const area = cols * rows, count = pictures.list.length;
    const levels = new Float32Array(count * area), motion = new Uint8Array(count * area);
    const age = new Uint16Array(area), previous = new Uint8Array(area * 3), deposit = new Uint8Array(area * 3);
    const offsets = [];
    const first = raster(pictures.list[0], pictures.w, pictures.h, cols, rows);
    let uncertain = 0, priorRaster = first, trusted = true;
    for (let i = 0; i < count; i++) {
      if (!alive()) return null;
      const frame = i ? raster(pictures.list[i], pictures.w, pictures.h, cols, rows) : first;
      let offset = anchor && i ? align(first, frame, cols, rows, anchor) : {dx: 0, dy: 0};
      if (offset.uncertain && trusted) {
        const previous = offsets[i - 1], x = anchor.x + previous.dx / cols, y = anchor.y + previous.dy / rows;
        if (x >= 0 && y >= 0 && x + anchor.w <= 1 && y + anchor.h <= 1) {
          const step = align(priorRaster, frame, cols, rows, {...anchor, x, y}, 3);
          if (!step.uncertain) offset = {dx:previous.dx + step.dx, dy:previous.dy + step.dy};
        }
      }
      trusted = !offset.uncertain;
      if (!trusted) {
        uncertain++;
        // Carry forward the last usable position instead of snapping the model.
        const fallback = offsets.at(-1);
        if (fallback) offset = {...fallback, uncertain:true};
      }
      offsets.push(offset);
      priorRaster = frame;
      const start = i * area;
      for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
        const n = y * cols + x, p = n * 3;
        const ix = x + offset.dx, iy = y + offset.dy;
        const valid = ix >= 0 && iy >= 0 && ix < cols && iy < rows;
        const q = (clamp(iy, 0, rows - 1) * cols + clamp(ix, 0, cols - 1)) * 3;
        const delta = valid && age[n] ? Math.max(distance(frame, q, previous, p), distance(frame, q, deposit, p) * .8) : 0;
        const activity = valid ? clamp((delta - 5) / 29, 0, 1) : 0;
        if (!valid) age[n] = 0;
        else if (!age[n] || delta > 17) {
          age[n] = 1;
          deposit.set(frame.subarray(q, q + 3), p);
        } else age[n]++;
        previous.set(frame.subarray(q, q + 3), p);
        const soft = age[n] > 0 ? .035 + .965 / (1 + .58 * (age[n] - 1)) ** 1.25 : .07;
        const compact = Math.max(soft, activity * .75);
        levels[start + n] = (i ? levels[start - area + n] : 0) + compact / count;
        motion[start + n] = Math.round(activity * 255);
      }
      if ((i + 1) % 12 === 0) await pause();
    }

    const sample = (values, i, x, y) => {
      const gx = clamp(x * cols - .5, 0, cols - 1), gy = clamp(y * rows - .5, 0, rows - 1);
      const a = Math.floor(gx), b = Math.floor(gy), u = gx - a, v = gy - b;
      const o = i * area + b * cols + a, step = a < cols - 1 ? 1 : 0, row = b < rows - 1 ? cols : 0;
      return (values[o] * (1 - u) + values[o + step] * u) * (1 - v) +
        (values[o + row] * (1 - u) + values[o + row + step] * u) * v;
    };
    return {
      rows, cols, count, offsets, uncertain,
      depth(i, x, y, pressure) {
        if (i < 0) return 0;
        return ((i + 1) / count) * (1 - pressure) + sample(levels, i, x, y) * pressure;
      },
      activity(i, x, y) {
        const {dx, dy} = offsets[i];
        return sample(motion, i, x - dx / cols, y - dy / rows) / 255;
      },
      pick(x, y, depth, pressure, last) {
        let lo = 0, hi = last;
        while (lo < hi) {
          const mid = (lo + hi) >> 1;
          if (this.depth(mid, x, y, pressure) < depth) lo = mid + 1;
          else hi = mid;
        }
        return lo;
      }
    };
  }

  // Fixed camera study. The trunk and the pivot stay put while the leg crosses
  // the same position on two different passes.
  function example() {
    const c = document.createElement('canvas');
    c.width = 360; c.height = 220;
    const g = c.getContext('2d'), frames = [], total = 76;
    for (let i = 0; i < total; i++) {
      g.fillStyle = '#cbc9bb'; g.fillRect(0, 0, 360, 220);
      g.fillStyle = '#adad90'; g.fillRect(0, 152, 360, 68);
      g.fillStyle = '#747967'; g.fillRect(77, 20, 31, 180);
      g.strokeStyle = '#8f9479'; g.lineWidth = 3;
      for (let y = 28; y < 194; y += 6) {
        g.beginPath(); g.moveTo(79 + (y % 8), y); g.lineTo(98, y + 3); g.stroke();
      }
      const t = i < 9 ? 0 : i > 67 ? Math.PI * 4 : (i - 9) / 58 * Math.PI * 4;
      const angle = Math.sin(t) * .68, x = 189 + Math.sin(angle) * 90, y = 43 + Math.cos(angle) * 97;
      g.strokeStyle = '#515950'; g.lineWidth = 2; g.beginPath(); g.moveTo(189, 43); g.lineTo(x, y + 23); g.stroke();
      g.fillStyle = '#555853'; g.beginPath(); g.ellipse(x - 2, y - 5, 13, 24, -.4, 0, 7); g.fill();
      g.fillStyle = '#8a615b'; g.beginPath(); g.arc(x - 8, y - 25, 10, 0, 7); g.fill();
      g.strokeStyle = '#304876'; g.lineWidth = 13; g.lineCap = 'round'; g.lineJoin = 'round';
      g.beginPath(); g.moveTo(x + 4, y + 11); g.lineTo(x + 29 + 21 * Math.sin(t), y + 16); g.lineTo(x + 37 + 27 * Math.sin(t + .35), y + 47 - 14 * Math.cos(t)); g.stroke();
      frames.push(Eye.grab(c));
    }
    return {...Eye.pack(frames), duration: 6.3};
  }
  return { analyse, example };
})();
