// 视频：不录屏，也不攒小图。每个点都记着自己是什么时候画的，存视频时照着时间把这张画重新长一遍，边画边编码。
// 所以画两个小时也不占地方。画的时间比选的最长时长短，就按实际时长；更长，就把全程均匀压进去。
const Film = (() => {
  const u = (n, v) => { const a = new Uint8Array(n); for (let i = n - 1; i >= 0; i--) { a[i] = v & 255; v = Math.floor(v / 256); } return a; };
  const join = l => { const o = new Uint8Array(l.reduce((s, a) => s + a.length, 0)); let p = 0; for (const a of l) { o.set(a, p); p += a.length; } return o; };
  const txt = s => Uint8Array.from(s, c => c.charCodeAt(0)), box = (t, ...c) => { const d = join(c); return join([u(4, d.length + 8), txt(t), d]); }, z = n => new Uint8Array(n);
  const table = l => { const a = new Uint8Array(l.length * 4), v = new DataView(a.buffer); l.forEach((n, i) => v.setUint32(i * 4, n)); return a; };
  /** 一段 H.264 装进 mp4。chunks：[{ size, key, i }]，data：按顺序的画面数据。 */
  const mp4 = (chunks, data, avcc, w, h, FPS) => {
    const n = chunks.length, same = [0x10000, 0, 0, 0, 0x10000, 0, 0, 0, 0x40000000].map(v => u(4, v)), keys = chunks.flatMap((c, i) => (c.key ? [i + 1] : [])), late = chunks.map((c, i) => c.i - i), least = -late.reduce((a, b) => Math.min(a, b), 0);
    const head = box('ftyp', txt('isom'), u(4, 512), txt('isomiso2avc1mp41'));
    const moov = at => box('moov', box('mvhd', z(12), u(4, FPS), u(4, n), u(4, 0x10000), u(2, 0x100), z(10), ...same, z(24), u(4, 2)),
      box('trak', box('tkhd', u(4, 3), z(8), u(4, 1), z(4), u(4, n), z(16), ...same, u(4, w * 65536), u(4, h * 65536)),
        ...(least ? [box('edts', box('elst', z(4), u(4, 1), u(4, n), u(4, least), u(4, 0x10000)))] : []),
        box('mdia', box('mdhd', z(12), u(4, FPS), u(4, n), u(2, 0x55c4), z(2)), box('hdlr', z(8), txt('vide'), z(12), txt('video\0')),
          box('minf', box('vmhd', u(4, 1), z(8)), box('dinf', box('dref', z(4), u(4, 1), box('url ', u(4, 1)))),
            box('stbl', box('stsd', z(4), u(4, 1), box('avc1', z(6), u(2, 1), z(16), u(2, w), u(2, h), u(4, 0x480000), u(4, 0x480000), z(4), u(2, 1), z(32), u(2, 24), u(2, 65535), box('avcC', avcc))),
              box('stts', z(4), u(4, 1), u(4, n), u(4, 1)), ...(late.some(Boolean) ? [box('ctts', z(4), u(4, n), table(late.flatMap(v => [1, v + least])))] : []),
              box('stss', z(4), u(4, keys.length), table(keys)), box('stsc', z(4), u(4, 1), u(4, 1), u(4, n), u(4, 1)), box('stsz', z(8), u(4, n), table(chunks.map(c => c.size))), box('stco', z(4), u(4, 1), u(4, at)))))));
    const size = chunks.reduce((s, c) => s + c.size, 0), top = moov(head.length + moov(0).length + 8);
    return new Blob([head, top, u(4, size + 8), txt('mdat'), ...data], { type: 'video/mp4' });
  };

  // —— 哪些时候真的有线在长。没在长的空档（停着、撤掉的）跳过去
  const STEP = 0.25;
  const busy = lines => { let end = 0; for (const l of lines) end = Math.max(end, l.t[l.t.length - 1]); const on = new Uint8Array(Math.ceil(end / STEP) + 4); for (const l of lines) for (let i = Math.floor(l.t[0] / STEP), b = Math.ceil(l.t[l.t.length - 1] / STEP) + 1; i <= b; i++) on[i] = 1; const at = []; on.forEach((v, i) => v && at.push(i)); return at; };
  const good = lines => lines.filter(l => l.x.length > 1);
  /** 这张画一共画了多少秒。 */
  const length = lines => busy(good(lines)).length * STEP;

  /** 从头把画重新长一遍的人。at(t)：长到第 t 秒，画到 g 上。speed：比原来快多少倍。 */
  const Grower = (lines, zoom, ox, oy, w, h, under, over, speed, fps) => {
    const at = busy(lines), queue = lines.slice().sort((a, b) => a.t[0] - b.t[0]), dry = document.createElement('canvas'), d = dry.getContext('2d'); dry.width = w; dry.height = h; d.setTransform(1, 0, 0, 1, ox, oy); under(d);
    const fast = speed > 6, TAIL = fast ? 180 : 640, fade = fast ? 0.5 : 0.955 ** (60 / fps); let next = 0, live = [], clock = 0;
    const sway = s => { const { l, i, from, air } = s, all = l.s[i]; return j => { const back = all - l.s[j], fall = Line.clamp(1 - back / TAIL) * Line.clamp((l.s[j] - l.s[from]) / 60 + (from ? 0 : 1)); return air * fall * fall * Line.clamp(back / 40) * 15 * (Line.hill(l.s[j] / 85 - clock * 1.5, l.seed + 7) - 0.5); }; };
    return (g, share) => { // share：0 到 1
      const p = share * at.length, q = Math.min(at.length - 1, Math.floor(p)), T = share >= 1 ? Infinity : (at[q] + p - q) * STEP; clock += 1 / fps;
      while (next < queue.length && queue[next].t[0] <= T) live.push({ l: queue[next++], i: 0, from: 0, air: 0 });
      live = live.filter(s => { const { l } = s, n = l.x.length - 1; while (s.i < n && l.t[s.i + 1] <= T) s.i++; const end = s.i >= n; s.air = end ? s.air * fade : s.air + (0.6 - s.air) * Math.min(1, 5 / fps);
        if (end && (s.air < 0.02 || T === Infinity)) { Line.draw(d, zoom, l, s.from, n); return false; }
        let j = s.from; while (j < s.i - 3 && l.s[s.i] - l.s[j] > TAIL) j++; if (j > s.from + 10) { Line.draw(d, zoom, l, s.from, j); s.from = j; } return true; });
      g.fillStyle = '#e9e9e9'; g.fillRect(0, 0, w, h); g.drawImage(dry, 0, 0); g.setTransform(1, 0, 0, 1, ox, oy); for (const s of live) if (s.i > s.from) Line.draw(g, zoom, s.l, s.from, s.i, sway(s)); over(g); g.setTransform(1, 0, 0, 1, 0, 0);
    }; };

  const rest = (() => { const c = new MessageChannel(), l = []; c.port1.onmessage = () => l.shift()(); return () => new Promise(r => { l.push(r); c.port2.postMessage(0); }); })();
  /** area：画哪一块 [左, 上, 宽, 高]。cap：最长多少秒。side：长边多少像素。under、over(g, 倍数)：线底下、线上面的东西。gone()：要不要停。 */
  const make = async ({ lines, area, cap, side, under, over, tell = () => {}, gone = () => false }) => {
    lines = good(lines); if (!lines.length) throw Error('empty'); const all = length(lines), secs = Math.min(all, cap), fps = secs > 200 ? 15 : 24, zoom = side / Math.max(area[2], area[3]), w = Math.round((area[2] * zoom) / 2) * 2, h = Math.round((area[3] * zoom) / 2) * 2, N = Math.max(2, Math.ceil(secs * fps)), M = N + fps; // 最后一张多停一秒
    const c = document.createElement('canvas'), x = c.getContext('2d'); c.width = w; c.height = h; const film = () => Grower(lines, zoom, -area[0] * zoom, -area[1] * zoom, w, h, g => under(g, zoom), g => over(g, zoom), all / secs, fps);
    const bitrate = Math.round(Math.min(8e6, (90e6 * 8) / (M / fps))), every = fps * (secs > 90 ? 8 : 2); // 整个文件最多九十兆左右，手机拿得住
    let setup = null; if (window.VideoEncoder) for (const codec of ['avc1.640028', 'avc1.4d0028', 'avc1.42e028']) { const s = { codec, width: w, height: h, bitrate, framerate: fps, avc: { format: 'avc' } }; try { if ((await VideoEncoder.isConfigSupported(s)).supported) { setup = s; break; } } catch {} }
    if (setup) {
      let bits = [], heavy = 0, avcc = null, bad = null; const list = [], data = []; const pack = () => { data.push(new Blob(bits)); bits = []; heavy = 0; };
      const enc = new VideoEncoder({ output: (k, m) => { const d = new Uint8Array(k.byteLength); k.copyTo(d); list.push({ size: d.length, key: k.type === 'key', i: Math.round((k.timestamp * fps) / 1e6) }); bits.push(d); if ((heavy += d.length) > 4e6) pack(); const s = m?.decoderConfig?.description; if (s) avcc = ArrayBuffer.isView(s) ? new Uint8Array(s.buffer, s.byteOffset, s.byteLength).slice() : new Uint8Array(s).slice(); }, error: e => (bad = e) });
      try { enc.configure(setup); const grow = film(); let t = performance.now();
        for (let i = 0; i < M && !bad; i++) { if (gone()) return null; if (i < N) grow(x, (i + 1) / N); const f = new VideoFrame(c, { timestamp: Math.round((i * 1e6) / fps), duration: Math.round(1e6 / fps) }); enc.encode(f, { keyFrame: i % every === 0 }); f.close(); while (enc.encodeQueueSize > 3 && !bad) await new Promise(r => setTimeout(r, 4)); if (performance.now() - t > 30) { tell(i / M); await rest(); t = performance.now(); } }
        if (bad) throw bad; await enc.flush(); if (bad) throw bad; if (!avcc || !list.length) throw Error('empty'); if (bits.length) pack(); return { blob: mp4(list, data, avcc, w, h, fps), ext: 'mp4', secs: M / fps };
      } finally { if (enc.state !== 'closed') enc.close(); c.width = c.height = 0; }
    }
    // 浏览器不会直接编 mp4 时，照着实际时间放一遍录下来
    const type = ['video/mp4;codecs=avc1.640028', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm'].find(t => window.MediaRecorder?.isTypeSupported(t)); if (!type) throw Error('no video');
    const grow = film(); grow(x, 0); const rec = new MediaRecorder(c.captureStream(fps), { mimeType: type, videoBitsPerSecond: bitrate }), bits = []; rec.ondataavailable = e => bits.push(e.data); rec.start(500); const t0 = performance.now();
    for (let i = 0; i < M; i++) { if (gone()) { rec.stop(); return null; } if (i < N) grow(x, (i + 1) / N); tell(i / M); await new Promise(r => setTimeout(r, Math.max(0, t0 + ((i + 1) * 1000) / fps - performance.now()))); }
    await new Promise(r => { rec.onstop = r; rec.stop(); }); return { blob: new Blob(bits, { type: type.split(';')[0] }), ext: type.includes('mp4') ? 'mp4' : 'webm', secs: M / fps };
  };
  return { make, length, mp4 };
})();
