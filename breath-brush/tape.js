'use strict';
/* 声音要不要留。打开麦克风画画的时候，声音边录边写进这台设备的硬盘（shared/disk.js），内存里不攒，听两小时电影也撑得住；关掉麦克风时，自己选存下还是删掉。
   网页断了，录到哪留到哪，再打开时在这里等着。
   也管相机录像的声音：单独存一份，或者把影片里的声音抹掉。
   只写中文，英文在 lang.js 里。 */
const Tape = (() => {
  const $ = s => document.querySelector(s), mmss = n => `${Math.floor(n / 60)}:${String(Math.floor(n % 60)).padStart(2, '0')}`, touch = matchMedia('(pointer:coarse)').matches;
  const TYPES = ['audio/mp4;codecs=mp4a.40.2', 'audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg'], type = () => TYPES.find(t => window.MediaRecorder?.isTypeSupported(t));

  /** 把声音接过去。iPhone 关掉人声处理以后，声音可能只在左边：右边一直没有，就把左边也送到右边。返回的函数要隔一会儿叫一次。 */
  const even = (ctx, src, to) => {
    const cut = ctx.createChannelSplitter(2), mono = ctx.createChannelMerger(2), both = ctx.createGain(), left = ctx.createGain(), A = new Float32Array(1024); left.gain.value = 0; src.connect(both).connect(to); src.connect(cut); cut.connect(mono, 0, 0); cut.connect(mono, 0, 1); mono.connect(left).connect(to); let lone = 0;
    const sides = [0, 1].map(i => { const a = ctx.createAnalyser(); a.fftSize = 1024; cut.connect(a, i); return a; }); return dt => { if (lone < 0) return; const [l, r] = sides.map(a => { a.getFloatTimeDomainData(A); let t = 0; for (const v of A) t += v * v; return t; }); lone = l > 2e-7 && r < l * 1e-4 ? lone + dt : 0; if (lone > .4) { both.gain.value = 0; left.gain.value = 1; lone = -1; } }; };

  // 存过的，下次打开时再清掉：下载可能还没走完
  const old = (() => { try { return JSON.parse(localStorage.getItem('breath-brush-saved') || '[]'); } catch { return []; } })(), saved = [...old], mark = name => { if (!name) return; saved.push(name); try { localStorage.setItem('breath-brush-saved', JSON.stringify(saved)); } catch {} };
  /** 往硬盘里写一份。kind：voice 麦克风，both 有线的影片，film 原视频，tape 影片的声音。end() 交出 { blob, ext, name }。 */
  const sink = (kind, type) => { const ext = type.startsWith('video/mp4') ? 'mp4' : type.includes('mp4') ? 'm4a' : type.includes('ogg') ? 'ogg' : 'webm', w = Disk.open(`bb-${kind}-${Date.now()}.${ext}`); navigator.storage?.persist?.().catch(() => {}); return { push: b => w.push(b), get full() { return w.full; }, end: async () => ({ blob: await w.end(type.split(';')[0]), ext, name: w.name }) }; };

  /** 录一条声音。stop() 给回 { blob, ext, secs, name }。 */
  const reel = (track, kind = 'voice') => { const t = type(); if (!t) throw Error('no audio recorder'); const r = new MediaRecorder(new MediaStream([track]), { mimeType: t, audioBitsPerSecond: 192e3 }), to = sink(kind, t), t0 = performance.now(); r.ondataavailable = e => to.push(e.data); const done = new Promise(ok => { r.onstop = ok; r.onerror = e => { console.warn(e); ok(); }; }); r.start(1000);
    return { get secs() { return (performance.now() - t0) / 1000; }, async stop() { const secs = (performance.now() - t0) / 1000; try { if (r.state !== 'inactive') r.stop(); } catch {} await Promise.race([done, new Promise(k => setTimeout(k, 5000))]); track.stop(); return { ...await to.end(), secs }; } }; };

  const naming = (note, ext) => { const d = new Date(), z = n => String(n).padStart(2, '0'); return `${Lang.say('呼吸画笔_')}${Lang.say(note)}${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}_${z(d.getHours())}${z(d.getMinutes())}${z(d.getSeconds())}.${ext}`; };
  /** 交到人手里。手机走分享，别的走下载。返回存没存成。 */
  const give = async (blob, note, ext) => { const name = naming(note, ext), f = new File([blob], name, { type: blob.type }); if (touch && self === top && navigator.canShare?.({ files: [f] })) { try { await navigator.share({ files: [f] }); return true; } catch (e) { if (e?.name === 'AbortError') return false; } }
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 60000); return true; };

  /** 把 mp4、mov 里的声音抹掉：声音那几条轨从目录里拿走，声音的数据全部盖成零。画面一个字节不动，不用重新压。 */
  const silent = async blob => {
    const word = (v, p) => String.fromCharCode(v.getUint8(p), v.getUint8(p + 1), v.getUint8(p + 2), v.getUint8(p + 3)), read = async (a, n) => new DataView(await blob.slice(a, a + n).arrayBuffer()), big = (v, p) => v.getUint32(p) * 2 ** 32 + v.getUint32(p + 4), FREE = [102, 114, 101, 101], free = (v, b) => FREE.forEach((c, i) => v.setUint8(b.at + 4 + i, c));
    const kids = (v, from, to) => { const l = []; for (let p = from; p + 8 <= to;) { let n = v.getUint32(p), h = 8; const t = word(v, p + 4); if (n === 1) { n = big(v, p + 8); h = 16; } else if (n === 0) n = to - p; if (n < h || p + n > to) break; l.push({ t, at: p, in: p + h, end: p + n }); p += n; } return l; }, find = (v, b, ...path) => path.reduce((b, t) => b && kids(v, b.in, b.end).find(k => k.t === t), b);
    const top = []; for (let p = 0; p + 8 <= blob.size;) { const v = await read(p, 16); let n = v.getUint32(0), h = 8; const t = word(v, 4); if (n === 1 && v.byteLength >= 16) { n = big(v, 8); h = 16; } else if (n === 0) n = blob.size - p; if (n < h) throw Error('bad box'); top.push({ t, at: p, size: Math.min(n, blob.size - p), h }); p += n; }
    const head = top.find(b => b.t === 'moov'); if (!head) throw Error('no moov'); const cuts = [], zero = [], mute = new Map(), M = await read(head.at, head.size), moov = { in: head.h, end: head.size };
    for (const b of kids(M, moov.in, moov.end)) { if (b.t !== 'trak') continue; const hd = find(M, b, 'mdia', 'hdlr'), tk = find(M, b, 'tkhd'); if (!hd || !tk || word(M, hd.in + 8) !== 'soun') continue; const id = M.getUint32(tk.in + (M.getUint8(tk.in) === 1 ? 20 : 12)); mute.set(id, 0);
      const s = find(M, b, 'mdia', 'minf', 'stbl'), got = s ? Object.fromEntries(kids(M, s.in, s.end).map(k => [k.t, k])) : {}, off = got.stco || got.co64, sz = got.stsz, sc = got.stsc; if (off && sz && sc) { const one = M.getUint32(sz.in + 4), many = M.getUint32(sz.in + 8), chunks = M.getUint32(off.in + 4), runs = M.getUint32(sc.in + 4); if (got.stz2) throw Error('stz2'); let i = 0, q = 0;
        for (let c = 0; c < chunks; c++) { while (q + 1 < runs && M.getUint32(sc.in + 8 + 12 * (q + 1)) <= c + 1) q++; const n = M.getUint32(sc.in + 8 + 12 * q + 4); let len = 0; for (let j = 0; j < n && i < many; j++, i++) len += one || M.getUint32(sz.in + 12 + 4 * i); zero.push([got.stco ? M.getUint32(off.in + 8 + 4 * c) : big(M, off.in + 8 + 8 * c), len]); }
        // 没压缩的声音，表里记的是“每个采样多大”，常常写成 1，算不准真正的长度：这种就不冒充抹干净了
        if (many && one === 1) throw Error('pcm'); } else if (off || got.stz2) throw Error('no sizes');
      free(M, b); }
    if (!mute.size) return blob; const mv = find(M, moov, 'mvex'); if (mv) for (const b of kids(M, mv.in, mv.end)) if (b.t === 'trex' && mute.has(M.getUint32(b.in + 4))) { mute.set(M.getUint32(b.in + 4), M.getUint32(b.in + 16)); free(M, b); } cuts.push([head.at, new Uint8Array(M.buffer)]);
    for (const f of top) { if (f.t !== 'moof') continue; const v = await read(f.at, f.size); let hit = false, prev = f.at; for (const b of kids(v, f.h, f.size)) { if (b.t !== 'traf') continue; const h = find(v, b, 'tfhd'), fl = v.getUint32(h.in) & 0xffffff, id = v.getUint32(h.in + 4); let p = h.in + 8, base = fl & 0x20000 ? f.at : prev, size = mute.get(id) || 0; if (fl & 1) { base = big(v, p); p += 8; } if (fl & 2) p += 4; if (fl & 8) p += 4; if (fl & 16) size = v.getUint32(p); let at = base;
        for (const r of kids(v, b.in, b.end)) { if (r.t !== 'trun') continue; const g = v.getUint32(r.in) & 0xffffff, n = v.getUint32(r.in + 4); let q = r.in + 8; if (g & 1) { at = base + v.getInt32(q); q += 4; } if (g & 4) q += 4; const step = (g & 256 ? 4 : 0) + (g & 512 ? 4 : 0) + (g & 1024 ? 4 : 0) + (g & 2048 ? 4 : 0); let len = 0; if (g & 512) for (let i = 0; i < n; i++) len += v.getUint32(q + i * step + (g & 256 ? 4 : 0)); else if (size) len = n * size; else if (mute.has(id)) throw Error('no size'); if (mute.has(id)) zero.push([at, len]); at += len; }
        prev = at; if (mute.has(id)) { free(v, b); hit = true; } } if (hit) cuts.push([f.at, new Uint8Array(v.buffer)]); }
    // 声音的数据只能落在 mdat 里面，落到别处说明没读对，宁可不做
    const store = top.filter(b => b.t === 'mdat'); for (const [a, n] of zero) if (n && !store.some(b => a >= b.at + b.h && a + n <= b.at + b.size)) throw Error('outside'); const Z = new Uint8Array(1 << 16), list = [...cuts, ...zero.filter(z => z[1])].sort((a, b) => a[0] - b[0]), out = []; let p = 0;
    for (const [a, d] of list) { if (a < p) throw Error('overlap'); out.push(blob.slice(p, a)); if (typeof d === 'number') { for (let n = d; n > 0; n -= Z.length) out.push(n >= Z.length ? Z : Z.subarray(0, n)); p = a + d; } else { out.push(d); p = a + d.length; } } out.push(blob.slice(p)); return new Blob(out, { type: blob.type }); };

  // —— 麦克风开着的时候留一份，关了再问
  const row = $('#tapes'), clock = $('#tape-time'), keep = $('#tape-keep'); let ear = null, now = null, list = [], busy = false; try { keep.checked = localStorage.getItem('breath-brush-tape') !== '0'; } catch {} keep.onchange = () => { try { localStorage.setItem('breath-brush-tape', keep.checked ? '1' : '0'); } catch {} };
  const begin = e => { try { const ctx = new (window.AudioContext || window.webkitAudioContext)(), to = ctx.createMediaStreamDestination(); ctx.resume(); const tick = even(ctx, ctx.createMediaStreamSource(e.stream), to); now = { ctx, tick, r: reel(to.stream.getAudioTracks()[0]) }; } catch (e) { console.warn(e); now = null; } };
  const end = async () => { const n = now; now = null; const t = await n.r.stop(); n.ctx.close(); if (n.drop || t.secs < 1.5 || !t.blob.size) { Disk.drop(t.name); return; } list.push({ ...t, url: URL.createObjectURL(t.blob) }); draw(); };
  const lose = (t, kept) => { t.player?.pause(); if (kept) mark(t.name); else { URL.revokeObjectURL(t.url); Disk.drop(t.name); } t.blob = null; list = list.filter(q => q !== t); draw(); };
  const draw = () => { row.hidden = !list.length; row.replaceChildren(...list.map(t => { const mk = (text, go) => { const b = document.createElement('button'); b.textContent = Lang.say(text); b.onclick = () => go(b); return b; }, d = document.createElement('div'), p = document.createElement('p'); p.textContent = t.back ? `${Lang.say(t.video ? (t.kind === 'film' ? '上次录的原视频' : '上次录的影片') : '上次留下的声音')} ${size(t.blob.size)}` : `${Lang.say('刚才的声音')} ${mmss(t.secs)}`;
      d.append(p, ...(t.video ? [] : [mk(t.player && !t.player.paused ? '停下' : '听', b => { if (!t.player) { t.player = new Audio(t.url); t.player.onplay = t.player.onpause = t.player.onended = draw; } t.player.paused ? t.player.play().catch(() => {}) : t.player.pause(); })]), mk(t.video ? '存影片' : '存声音', async () => { if (await give(t.blob, t.video ? (t.kind === 'film' ? '只有视频_' : '录像_') : '声音_', t.ext)) lose(t, true); }), mk(t.sure ? '真的删掉' : '删掉', () => { if (t.sure) return lose(t); t.sure = true; draw(); setTimeout(() => { t.sure = false; if (list.includes(t)) draw(); }, 4000); })); return d; })); };
  const size = n => (n / 1e6 < .1 ? '0.1' : (n / 1e6).toFixed(n < 1e7 ? 1 : 0)) + ' MB';
  // 上次断掉或者忘了存的：都在硬盘上，拿回来让人选
  let safe = false; Disk.ready().then(async ok => { safe = ok; if (!ok) return; for (const f of await Disk.list()) { const m = /^bb-(\w+)-\d+\.(\w+)$/.exec(f.name); if (!m) continue; if (old.includes(f.name) || !f.size) { Disk.drop(f.name); continue; } const video = m[1] === 'both' || m[1] === 'film', blob = new Blob([await Disk.get(f.name)], { type: (video ? 'video/' : 'audio/') + (m[2] === 'm4a' ? 'mp4' : m[2]) }); list.push({ blob, ext: m[2], name: f.name, kind: m[1], video, back: true, url: URL.createObjectURL(blob) }); } if (list.length) draw(); try { localStorage.setItem('breath-brush-saved', JSON.stringify(saved.filter(n => !old.includes(n)))); } catch {} }).catch(console.warn);
  setInterval(() => { const e = window.breath?.ear; if (now && e !== ear) end(); if (e !== ear) { ear = e; if (e?.stream && !e.song && !e.inside && keep.checked) begin(e); } if (now && !keep.checked) { now.drop = true; end(); } if (now) now.tick(.2); clock.hidden = !now; if (now) clock.textContent = `${Lang.say('留着声音')} ${mmss(now.r.secs)}`; }, 200);
  addEventListener('beforeunload', e => { if (list.length && !safe) e.preventDefault(); }); $('#lang').addEventListener('click', () => setTimeout(draw));
  return { even, reel, sink, mark, give, silent, type };
})();
