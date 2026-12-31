// 听：只量声音有多大、多尖，不录、不传。每个麦克风一只耳朵，一首歌也是一只。
// 放一首歌或一段影片的声音。边放边读，两个小时的电影也不会整个塞进内存；浏览器不让这样放时，短的才整段解开
const play = async (ctx, file) => {
  const v = document.createElement('video'); v.playsInline = true; v.preload = 'auto'; v.src = URL.createObjectURL(file);
  try { await new Promise((ok, no) => { v.oncanplay = ok; v.onerror = () => no(v.error || Error('media')); setTimeout(() => no(Error('slow')), 15000); }); const s = ctx.createMediaElementSource(v); await v.play(); return [s, v]; }
  catch (e) { v.pause(); URL.revokeObjectURL(v.src); if (file.size > 4e7) throw e; const s = ctx.createBufferSource(); s.buffer = await ctx.decodeAudioData(await file.arrayBuffer()); s.start(); return [s, null]; }
};
const Ear = async from => {
  const song = from instanceof Blob, inside = from instanceof MediaStream, deviceId = song || inside ? '' : from, stream = song ? null : inside ? from : await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false, ...(deviceId ? { deviceId: { exact: deviceId } } : {}) } });
  const ctx = new (window.AudioContext || window.webkitAudioContext)(), an = ctx.createAnalyser(); await ctx.resume();
  an.fftSize = 1024; an.smoothingTimeConstant = 0; let source, tape = null; if (song) try { [source, tape] = await play(ctx, from); source.connect(ctx.destination); } catch (e) { ctx.close(); throw e; } else source = ctx.createMediaStreamSource(stream); source.connect(an);
  const wave = new Float32Array(an.fftSize), half = new Float32Array(an.fftSize / 2), F = new Float32Array(an.frequencyBinCount), bin = f => Math.max(1, Math.min(F.length - 1, Math.round((f * an.fftSize) / ctx.sampleRate))), power = (a, b) => { let s = 0; for (let i = bin(a); i <= bin(b); i++) s += 10 ** (Math.max(-120, F[i]) / 10); return s + 1e-12; };
  let usual = null, before = -90, quiet = 0; // usual：你平常的音高；before：刚才有多响
  const tone = () => { // 音高：波形隔多久重复一次
    an.getFloatTimeDomainData(wave); const n = half.length; let all = 1e-9; for (let i = 0; i < n; i++) all += (half[i] = (wave[2 * i] + wave[2 * i + 1]) / 2) ** 2;
    const rate = ctx.sampleRate / 2, a = Math.floor(rate / 900), b = Math.min(n - 160, Math.ceil(rate / 85)); let best = 0, lag = 0, last = 1, down = false; for (let t = a >> 1; t < b; t++) { let s = 0, e = 1e-9; for (let i = 0; i + t < n; i += 2) { s += half[i] * half[i + t]; e += (half[i] ** 2 + half[i + t] ** 2) / 2; } const c = s / e; if (c < 0.5) down = true; if (down && c > best * 1.06 && t >= a) { best = c; lag = t; } } return best > 0.87 ? Math.log2(rate / lag) : null; };
  let floor = song || inside ? -62 : null, first = [], level = 0, busy = 0, top = 16; // top：你平常最响比安静时高多少，它自己学，小声的人、弱的麦克风也能画满
  const ear = {
    level: 0, bright: 0.5, pitch: 0, hit: 0, sense: 0.5, lost: false, song, inside, stream,
    hear(dt) {
      an.getFloatFrequencyData(F); if (!Number.isFinite(F[4])) return ear;
      const low = power(150, 1200), high = power(1800, 7000), dB = 10 * Math.log10(low + high);
      if (floor === null) { first.push(dB); if (first.length < 24) return ear; floor = first.sort((a, b) => a - b)[8]; } // 先听一会儿屋里有多吵
      const gate = 8.5 - 5 * ear.sense, over = dB - floor - gate; if (over > 0) top += (Math.max(9, Math.min(46, over)) - top) * Math.min(1, dt * (over > top ? 1.5 : 0.12));
      const now = over <= 0 ? 0 : Math.min(1, 0.16 + 0.84 * (over / (top * (1.65 - 0.8 * ear.sense))) ** 0.8);
      busy = now > 0.05 ? busy + dt : Math.max(0, busy - dt * 6);
      floor += dB < floor ? (dB - floor) * Math.min(1, dt * 3) : busy ? (busy > 40 && !song && !inside ? dt * 1.5 : 0) : Math.min(dB - floor, dt * 2); // 风扇这类一直响的声音，慢慢当作安静
      level += (now - level) * Math.min(1, dt * (now > level ? 26 : 5)); ear.level = level < 0.004 ? 0 : level;
      quiet -= dt; ear.hit = 0; if (now > 0.3 && dB - before > 7 && quiet < 0) { ear.hit = Math.min(1, (dB - before) / 18); quiet = 0.22; ear.hits = (ear.hits || 0) + 1; } before += (dB - before) * Math.min(1, dt * 7);
      const p = now > 0.15 && quiet < 0.05 ? tone() : null; if (p !== null) { usual ??= p; usual += (p - usual) * Math.min(1, dt * 0.6); ear.pitch += (Math.max(-1, Math.min(1, (p - usual) * 2.2)) - ear.pitch) * Math.min(1, dt * 9); } else ear.pitch *= Math.max(0, 1 - dt * 4);
      if (now > 0.05) ear.bright += (Math.max(0, Math.min(1, 0.5 + (10 * Math.log10(high / low) + 9) / 26)) - ear.bright) * Math.min(1, dt * 8);
      return ear;
    },
    close() { stream?.getTracks().forEach(t => t.stop()); if (tape) { tape.pause(); URL.revokeObjectURL(tape.src); tape.removeAttribute('src'); tape.load(); } ctx.close(); },
  };
  (stream?.getAudioTracks()[0] || tape || source).addEventListener('ended', () => (ear.lost = true));
  return ear;
};
/** 电脑里正在放的声音：浏览器会让人选分享哪个标签页或整个屏幕。只要声音，画面不看也不留。 */
Ear.inside = async () => {
  const s = await navigator.mediaDevices.getDisplayMedia({ video: { width: 320, frameRate: 1 }, audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false, suppressLocalAudioPlayback: false }, systemAudio: 'include', surfaceSwitching: 'exclude', selfBrowserSurface: 'exclude' });
  if (!s.getAudioTracks().length) { s.getTracks().forEach(t => t.stop()); throw Object.assign(Error('no audio'), { name: 'Silent' }); }
  s.getVideoTracks().forEach(t => (t.enabled = false)); return Ear(s);
};
Ear.list = async () => { const seen = new Set(); return (await navigator.mediaDevices.enumerateDevices()).filter(d => d.kind === 'audioinput' && !['default', 'communications', ''].includes(d.deviceId) && !seen.has(d.deviceId) && seen.add(d.deviceId)); };
