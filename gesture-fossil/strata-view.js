// Canvas 2D is sufficient for a warped sheet and a true vertical section.
const StrataView = (() => {
  function triangle(g, image, a, b, c, p, q, r) {
    const ux = b.x - a.x, uy = b.y - a.y, vx = c.x - a.x, vy = c.y - a.y;
    const det = ux * vy - uy * vx;
    if (!det) return;
    const ax = ((q.x - p.x) * vy - (r.x - p.x) * uy) / det;
    const ay = ((q.y - p.y) * vy - (r.y - p.y) * uy) / det;
    const bx = ((r.x - p.x) * ux - (q.x - p.x) * vx) / det;
    const by = ((r.y - p.y) * ux - (q.y - p.y) * vx) / det;
    g.save();
    g.beginPath(); g.moveTo(p.x, p.y); g.lineTo(q.x, q.y); g.lineTo(r.x, r.y); g.closePath(); g.clip();
    g.setTransform(ax, ay, bx, by, p.x - ax * a.x - bx * a.y, p.y - ay * a.x - by * a.y);
    g.drawImage(image, 0, 0);
    g.restore();
  }

  function sheet(draw, image, i, field, pressure, angle, fast = true) {
    const w = draw.canvas.width, h = draw.canvas.height, cols = fast ? 6 : 8, rows = fast ? 3 : 5;
    const cosine = Math.cos(angle), sine = Math.sin(angle);
    const planeW = w * .75, planeH = Math.min(h * .76, planeW * image.height / image.width);
    const {dx, dy} = field.offsets[i];
    const points = [];
    for (let j = 0; j <= rows; j++) for (let k = 0; k <= cols; k++) {
      const u = k / cols, v = j / rows, x = u - dx / field.cols, y = v - dy / field.rows;
      const X = (x - .5) * planeW, Y = (y - .5) * planeH;
      points.push({s: {x:u * image.width, y:v * image.height}, p: {
        x:w * .5 + X * cosine - Y * sine, y:h * .69 + (X * sine + Y * cosine) * .39 -
          field.depth(i, x, y, pressure) * h * .47
      }});
    }
    for (let j = 0; j < rows; j++) for (let k = 0; k < cols; k++) {
      const n = j * (cols + 1) + k;
      const a = points[n], b = points[n + 1], c = points[n + cols + 1], d = points[n + cols + 2];
      triangle(draw, image, a.s, b.s, c.s, a.p, b.p, c.p);
      triangle(draw, image, b.s, d.s, c.s, b.p, d.p, c.p);
    }
  }

  function crossSection(target, plan, field, position, pressure, makeSheet, transparent, cache) {
    const w = target.width, h = target.height, g = target.getContext('2d');
    const left = w * .06, width = w * .88, floor = h * .87, depth = h * .70;
    const pixelWidth = Math.floor(width), height = Math.ceil(depth);
    const plate = document.createElement('canvas');
    plate.width = pixelWidth; plate.height = height;
    const pg = plate.getContext('2d'), image = pg.createImageData(pixelWidth, height);
    const levels = new Float32Array(plan.retained.length);
    const samples = cache?.position === position && cache.samples ? cache.samples : plan.retained.map(i => {
      const c = makeSheet(i), {dx, dy} = field.offsets[i];
      const y = Math.floor((position + dy / field.rows) * c.height);
      return {i, dx, opacity:plan.settings[i].alpha, width:c.width, row:y >= 0 && y < c.height ? c.getContext('2d').getImageData(0,y,c.width,1).data : null};
    });
    if (cache) { cache.position = position; cache.samples = samples; }
    for (let x = 0; x < pixelWidth; x++) {
      const u = x / Math.max(1, pixelWidth - 1);
      for (let q = 0; q < samples.length; q++) levels[q] = field.depth(samples[q].i, u, position, pressure);
      let layer = 0;
      for (let y = 0; y < height; y++) {
        const z = (y + .5) / depth;
        while (layer < levels.length && levels[layer] < z) layer++;
        if (layer === levels.length) break;
        const sample = samples[layer], p = Math.floor((u + sample.dx / field.cols) * sample.width) * 4;
        if (!sample.row || p < 0 || p >= sample.row.length || !sample.row[p + 3]) continue;
        const i = ((height - 1 - y) * pixelWidth + x) * 4;
        const edge = z - (levels[layer - 1] || 0) < 1.35 / depth;
        const tint = edge ? .71 : .92;
        for (let c = 0; c < 3; c++) image.data[i + c] = sample.row[p + c] * tint;
        image.data[i + 3] = sample.row[p + 3] * sample.opacity;
      }
    }
    pg.putImageData(image, 0, 0);
    return {
      draw(i) {
        g.clearRect(0, 0, w, h);
        if (!transparent) { g.fillStyle = '#e9e9e9'; g.fillRect(0, 0, w, h); }
        g.drawImage(plate, left, floor - height);
        g.strokeStyle = '#ab4e41'; g.lineWidth = 1.4; g.beginPath();
        for (let x = 0; x <= 64; x++) {
          const u = x / 64, a = left + u * width, b = floor - depth * field.depth(i, u, position, pressure);
          if (x) g.lineTo(a, b); else g.moveTo(a, b);
        }
        g.stroke();
      },
      pick(x, y) {
        const u = (x * w - left) / width, z = (floor - y * h) / depth;
        if (u < 0 || u > 1 || z < 0 || z > field.depth(field.count - 1, u, position, pressure) + .025) return null;
        return field.pick(u, position, z, pressure, field.count - 1);
      }
    };
  }
  return {sheet, crossSection};
})();
