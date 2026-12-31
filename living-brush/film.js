// 变化的过程：边玩边存小图。给了 reel（shared/keep.js），小图就写进浏览器的存储，内存里只留一张清单，网页断了也还在；没给就放在内存里。
// 满了就隔一张丢一张，所以再久也不会一直变大，视频最长 30 秒。
const Film = (canvas, reel = null) => {
  const FPS = 24, MAX = 720, SIDE = 1440, small = document.createElement('canvas'), q = small.getContext('2d');
  let pics = [], gap = 1 / 15, owe = 0, busy = 0, turn = 0, held = null, news = false, clock = 0, live = true;
  // 拿走的那段和正在记的这段连着写，断了以后接成一段
  const sync = async () => { clearTimeout(clock); clock = 0; if (!reel || !news || !live) return; news = false; await reel.sync([...(held?.pics || []), ...pics], { a: held?.pics.length || 0, ga: held?.gap || 0, gb: gap }); }, later = () => { news = true; if (reel) clock ||= setTimeout(sync, 2000); };
  const pic = async p => p.b || (reel ? reel.get(p) : null), has = p => p.b || p.sid;
  const thin = R => { R.pics = R.pics.filter((_, i) => i % 2 === 0); R.gap *= 2; };
  const snap = (dt, force) => { // 每隔 gap 秒留一张
    owe += dt; if ((!force && owe < gap) || (busy > 2 && !force)) return Promise.resolve(); owe = force ? 0 : Math.min(owe - gap, gap);
    const k = Math.min(1, SIDE / Math.max(canvas.width, canvas.height)), w = Math.round((canvas.width * k) / 2) * 2, h = Math.round((canvas.height * k) / 2) * 2; if (!w || !h) return Promise.resolve();
    if (small.width !== w || small.height !== h) { small.width = w; small.height = h; } q.imageSmoothingQuality = 'high'; q.drawImage(canvas, 0, 0, w, h); const slot = { w, h, b: null, id: reel ? reel.top() : 0 }, mine = turn; pics.push(slot); busy++;
    if (pics.length > MAX) { const R = { pics, gap }; thin(R); pics = R.pics; gap = R.gap; }
    return new Promise(ok => small.toBlob(b => { busy--; if (mine === turn || slot.kept) { slot.b = b; later(); } ok(); }, 'image/jpeg', 0.9));
  };
  const clear = () => { pics = []; gap = 1 / 15; owe = 0; turn++; held = null; later(); };
  const take = old => { // 把到现在为止的过程拿走，后面重新开始记
    const R = { pics, gap }; pics.forEach(p => (p.kept = true)); clear(); held = R; if (!old) return R;
    while (old.gap < R.gap) thin(old); while (R.gap < old.gap) thin(R); old.pics.push(...R.pics); while (old.pics.length > MAX) thin(old); held = old; return old; };
  /** 拿走的那段不要了。 */
  const drop = () => { held = null; later(); };
  /** 影片没做成，把拿走的还回来，接着记。 */
  const back = R => { const now = { pics, gap }; while (R.gap < now.gap) thin(R); while (now.gap < R.gap) thin(now); pics = [...R.pics, ...now.pics]; gap = R.gap; held = null; while (pics.length > MAX) { const O = { pics, gap }; thin(O); pics = O.pics; gap = O.gap; } later(); };
  /** 从存储里接回来。R 是 reel.sync 写下的清单。 */
  const restore = R => { clear(); if (!R) { news = false; return; } gap = R.gb; const b = R.list.slice(R.a); pics = b; if (R.a) back({ pics: R.list.slice(0, R.a), gap: R.ga }); };

  // —— 一段 H.264 装进 mp4
  const u = (n, v) => { const a = new Uint8Array(n); for (let i = n - 1; i >= 0; i--) { a[i] = v & 255; v = Math.floor(v / 256); } return a; };
  const join = l => { const o = new Uint8Array(l.reduce((s, a) => s + a.length, 0)); let p = 0; for (const a of l) { o.set(a, p); p += a.length; } return o; };
  const txt = s => Uint8Array.from(s, c => c.charCodeAt(0)), box = (t, ...c) => { const d = join(c); return join([u(4, d.length + 8), txt(t), d]); }, z = n => new Uint8Array(n);
  const mp4 = (chunks, avcc, w, h) => { chunks = chunks.map(c => ({ ...c, n: c.d.size ?? c.d.length }));
    const n = chunks.length, same = [0x10000, 0, 0, 0, 0x10000, 0, 0, 0, 0x40000000].map(v => u(4, v)), keys = chunks.flatMap((c, i) => (c.key ? [u(4, i + 1)] : [])), late = chunks.map((c, i) => c.i - i), least = -Math.min(0, ...late);
    const head = box('ftyp', txt('isom'), u(4, 512), txt('isomiso2avc1mp41'));
    const moov = at => box('moov', box('mvhd', z(12), u(4, FPS), u(4, n), u(4, 0x10000), u(2, 0x100), z(10), ...same, z(24), u(4, 2)),
      box('trak', box('tkhd', u(4, 3), z(8), u(4, 1), z(4), u(4, n), z(16), ...same, u(4, w * 65536), u(4, h * 65536)),
        ...(least ? [box('edts', box('elst', z(4), u(4, 1), u(4, n), u(4, least), u(4, 0x10000)))] : []),
        box('mdia', box('mdhd', z(12), u(4, FPS), u(4, n), u(2, 0x55c4), z(2)), box('hdlr', z(8), txt('vide'), z(12), txt('video\0')),
          box('minf', box('vmhd', u(4, 1), z(8)), box('dinf', box('dref', z(4), u(4, 1), box('url ', u(4, 1)))),
            box('stbl', box('stsd', z(4), u(4, 1), box('avc1', z(6), u(2, 1), z(16), u(2, w), u(2, h), u(4, 0x480000), u(4, 0x480000), z(4), u(2, 1), z(32), u(2, 24), u(2, 65535), box('avcC', avcc))),
              box('stts', z(4), u(4, 1), u(4, n), u(4, 1)), ...(late.some(Boolean) ? [box('ctts', z(4), u(4, n), ...late.flatMap(v => [u(4, 1), u(4, v + least)]))] : []),
              box('stss', z(4), u(4, keys.length), ...keys), box('stsc', z(4), u(4, 1), u(4, 1), u(4, n), u(4, 1)), box('stsz', z(8), u(4, n), ...chunks.map(c => u(4, c.n))), box('stco', z(4), u(4, 1), u(4, at)))))));
    const size = chunks.reduce((s, c) => s + c.n, 0), top = moov(head.length + moov(0).length + 8);
    return new Blob([head, top, u(4, size + 8), txt('mdat'), ...chunks.map(c => c.d)], { type: 'video/mp4' });
  };

  const make = async (R, tell = () => {}) => { // 小图连成视频，最后一张多停一会儿
    const list = R.pics.filter(has), end = list.at(-1); if (!end) throw Error('empty'); const less = reel?.broke ? 0.6 : 1, w = Math.round(end.w * less / 2) * 2, h = Math.round(end.h * less / 2) * 2, all = [...list, ...Array(FPS).fill(end)], c = document.createElement('canvas'), x = c.getContext('2d'); c.width = w; c.height = h;
    let shown = null; const paint = async p => { if (shown === p) return; const b = await pic(p); if (!b) return; shown = p; const i = await createImageBitmap(b), k = Math.min(w / p.w, h / p.h); x.fillStyle = '#e9e9e9'; x.fillRect(0, 0, w, h); x.drawImage(i, (w - p.w * k) / 2, (h - p.h * k) / 2, p.w * k, p.h * k); i.close(); };
    let setup = null; if (window.VideoEncoder) for (const codec of ['avc1.640028', 'avc1.4d0028', 'avc1.42e028']) { const s = { codec, width: w, height: h, bitrate: 8e6, framerate: FPS, avc: { format: 'avc' } }; try { if ((await VideoEncoder.isConfigSupported(s)).supported) { setup = s; break; } } catch {} }
    if (setup) try {
      const out = []; let avcc = null, bad = null; const enc = new VideoEncoder({ output: (k, m) => { const d = new Uint8Array(k.byteLength); k.copyTo(d); out.push({ d: new Blob([d]), key: k.type === 'key', i: Math.round((k.timestamp * FPS) / 1e6) }); const s = m?.decoderConfig?.description; if (s) avcc = ArrayBuffer.isView(s) ? new Uint8Array(s.buffer, s.byteOffset, s.byteLength).slice() : new Uint8Array(s).slice(); }, error: e => (bad = e) }); enc.configure(setup);
      for (let i = 0; i < all.length && !bad; i++) { await paint(all[i]); const f = new VideoFrame(c, { timestamp: Math.round((i * 1e6) / FPS), duration: Math.round(1e6 / FPS) }); enc.encode(f, { keyFrame: i % (FPS * 2) === 0 }); f.close(); while (enc.encodeQueueSize > 3 && !bad) await new Promise(r => setTimeout(r, 4)); tell(i / all.length); }
      if (bad) throw bad; await enc.flush(); enc.close(); if (!avcc || !out.length) throw Error('empty'); return { blob: mp4(out, avcc, w, h), ext: 'mp4' };
    } catch (e) { console.warn(e); }
    // 浏览器不会直接编 mp4 时，照着实际时间放一遍录下来
    const type = ['video/mp4;codecs=avc1.640028', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm'].find(t => window.MediaRecorder?.isTypeSupported(t)); if (!type) throw Error('no video');
    await paint(all[0]); const rec = new MediaRecorder(c.captureStream(FPS), { mimeType: type, videoBitsPerSecond: 8e6 }), bits = []; rec.ondataavailable = e => bits.push(e.data); rec.start(500); const t0 = performance.now();
    for (let i = 0; i < all.length; i++) { await paint(all[i]); tell(i / all.length); await new Promise(r => setTimeout(r, Math.max(0, t0 + ((i + 1) * 1000) / FPS - performance.now()))); }
    await new Promise(r => { rec.onstop = r; rec.stop(); }); return { blob: new Blob(bits, { type: type.split(';')[0] }), ext: type.includes('mp4') ? 'mp4' : 'webm' };
  };
  return { snap, clear, take, drop, back, restore, sync, pic, make, mp4, FPS, /** 一页里有几个 Film 时，只有正在用的那个往存储里写。 */ set live(v) { live = v; }, get weight() { return pics.reduce((s, p) => s + (p.b?.size || 0), 0); }, get length() { return pics.length; } };
};
