{
  const $ = i => document.getElementById(i), canvas = $('c'), eye = Sense(canvas), steady = Steady(), touch = matchMedia('(pointer:coarse)').matches;
  const video = document.createElement('video'); video.className = 'src'; video.muted = video.playsInline = video.loop = true; video.setAttribute('playsinline', ''); video.setAttribute('muted', ''); document.body.append(video);
  const S = { veil: 0, form: 6, prey: [0.5, 0.5, 0.17], bred: 0, plain: 0, mirror: false, edge: [0, 0], bored: 0 }; let peek = false, stream = null, facing = 'environment', url = '', last = 0, seenAt = -1, kind = '', slow = 0, side = touch ? 720 : 640, frozen = false;
  let rec = null, sayT = 0; const say = (t, ms = 4200) => { $('say').textContent = t; $('say').classList.add('on'); clearTimeout(sayT); if (ms) sayT = setTimeout(() => $('say').classList.remove('on'), ms); };
  const NAMES = ['失明', '缺席', '变化', '迟到', '复眼', '软', '繁殖', '变色'], LINES = ['看得越久，看不见的越多。', '在场的看不见。等它离开。', '只有正在变的才看得见。', '红的先到，蓝的最晚。', '每只小眼看见的不是同一刻。', '动的东西会拖着世界走。', '最少见的那样东西，会越来越多。', '看久了的地方，会长出另一层皮。'];
  const mark = () => { document.querySelectorAll('[data-s]').forEach(b => b.setAttribute('aria-pressed', +b.dataset.s === S.veil || +b.dataset.s === S.form)); try { localStorage.setItem('other-senses-pair', JSON.stringify([S.veil, S.form])); } catch {} };
  const tell = () => { const l = [S.veil, S.form].filter(i => i >= 0); say(l.length ? l.map(i => LINES[i]).join('') : '现在是普通的眼睛。'); };
  const choose = i => { const k = i < 3 ? 'veil' : 'form'; S[k] = S[k] === i ? -1 : i; mark(); say(S[k] < 0 ? `${NAMES[i]}关上了。` : LINES[i]); }; // 前三种管看不看得见，后五种管变成什么样，两边各能开一种
  document.querySelectorAll('[data-s]').forEach(b => (b.onclick = () => choose(+b.dataset.s)));
  $('dice').onclick = () => { const was = S.veil * 10 + S.form; do { S.veil = Math.floor(Math.random() * 4) - 1; S.form = 3 + Math.floor(Math.random() * 5); } while (S.veil * 10 + S.form === was); mark(); say([S.veil, S.form].filter(i => i >= 0).map(i => NAMES[i]).join(' + ')); };

  const fit = () => { const w = canvas.clientWidth || 1, h = canvas.clientHeight || 1, k = Math.min(devicePixelRatio || 1, 1600 / Math.max(w, h), touch ? 2 : 1.5), a = Math.round((w * k) / 2) * 2, b = Math.round((h * k) / 2) * 2; if (rec) return; // 录影时不改大小
    canvas.width = a; canvas.height = b; paint(); };
  const paint = () => { if (eye?.ready) eye.draw(S, canvas.width, canvas.height); };
  const step = now => {
    requestAnimationFrame(step); if (frozen || document.hidden || video.readyState < 2 || !video.videoWidth) return; const gap = (now - last) / 1000; if (gap < 1 / 34 || video.currentTime === seenAt) { if (S.plain !== +peek && gap > 1 / 34) { S.plain = +peek; paint(); } return; }
    const dt = Math.min(0.12, gap); last = now; seenAt = video.currentTime; const t0 = performance.now(), L = steady.look(video, dt); steady.learn(dt, L.cut); eye.learn(steady.tex, steady.N); eye.feed(video, dt, L, side);
    S.plain += (peek - S.plain) * Math.min(1, dt * 14); if (Math.abs(peek - S.plain) < 0.01) S.plain = +peek; S.edge = steady.edge; S.bored = steady.bored; S.prey = steady.prey; S.bred = steady.bred; paint();
    slow = slow * 0.95 + (gap > 0.075 || performance.now() - t0 > 40 ? 1 : 0) * 0.05; if (slow > 0.6 && side > 360) { side = Math.round(side * 0.72); slow = 0; eye.shrink(); } // 跟不上就把记忆画小一点
  };

  const begin = async what => { kind = what; eye.wipe(); steady.source(what !== 'demo'); S.mirror = what === 'camera' && facing === 'user'; $('turn').hidden = what !== 'camera' || !touch; $('cam').textContent = what === 'camera' ? '关掉摄像头' : '打开摄像头'; seenAt = -1; await video.play().catch(() => {}); };
  const stop = () => { stream?.getTracks().forEach(t => t.stop()); stream = null; video.srcObject = null; if (url) URL.revokeObjectURL(url); url = ''; };
  const film = async (blob, what) => { stop(); url = URL.createObjectURL(blob); video.src = url; await new Promise((ok, no) => { video.onloadeddata = ok; video.onerror = no; video.load(); setTimeout(no, 15000); }); if (!video.videoWidth) throw Error('no picture'); await begin(what); };
  const demo = async () => { try { await film(window.DEMO ? new Blob([Uint8Array.from(atob(window.DEMO), c => c.charCodeAt(0))], { type: 'video/mp4' }) : await (await fetch('demo.mp4')).blob(), 'demo'); } catch (e) { console.warn(e); say('放一段影片，或者打开摄像头。', 0); } };
  const camera = async quiet => {
    if (!navigator.mediaDevices?.getUserMedia) return say('这里开不了摄像头。换到 Safari 或 Chrome 里打开，或者用“放影片”现拍一段。', 9000);
    try { try { sessionStorage.setItem('other-senses-want', Date.now()); } catch {}
      if (stream) stream.getTracks().forEach(t => t.stop()); // iPhone 同时只能开一个镜头
      const s = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: { ideal: facing }, width: { ideal: touch ? 1920 : 1280 }, height: { ideal: touch ? 1080 : 720 }, frameRate: { ideal: 30, max: 30 } } });
      stop(); stream = s; video.removeAttribute('src'); video.srcObject = s; await new Promise((ok, no) => { video.onloadeddata = ok; setTimeout(no, 10000); video.play().catch(() => {}); }); s.getVideoTracks()[0].onended = () => stream === s && demo(); await begin('camera'); tell();
    } catch (e) { console.warn(e); if (!video.srcObject && !url) demo(); else if (kind === 'camera') demo(); if (!quiet) say(e?.name === 'NotFoundError' ? '没有找到摄像头。可以用“放影片”。' : '这里开不了摄像头。换到 Safari 或 Chrome 里打开，或者用“放影片”现拍一段。', 9000); }
    finally { if (kind === 'camera') try { sessionStorage.removeItem('other-senses-want'); } catch {} } };
  $('cam').onclick = () => (kind === 'camera' ? demo() : camera()); $('turn').onclick = () => { facing = facing === 'user' ? 'environment' : 'user'; camera(); };
  const put = f => { if (f) film(f, 'film').then(() => tell()).catch(() => { say('这个浏览器放不了这段影片，换一段 mp4 试试。', 7000); demo(); }); };
  $('file').onchange = e => { put(e.target.files[0]); e.target.value = ''; }; document.querySelector('.pick').onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); $('file').click(); } };
  addEventListener('dragover', e => e.preventDefault()); addEventListener('drop', e => { e.preventDefault(); put([...e.dataTransfer.files].find(f => f.type.startsWith('video/'))); });

  canvas.onpointerdown = e => { peek = true; try { canvas.setPointerCapture(e.pointerId); } catch {} }; canvas.onpointerup = canvas.onpointercancel = canvas.onlostpointercapture = () => (peek = false); canvas.oncontextmenu = e => e.preventDefault();

  // —— 说明
  const how = open => { $('how').hidden = !open; if (open) { $('how').scrollTop = 0; $('how').querySelector('.x').focus({ preventScroll: true }); } else $('ask').focus({ preventScroll: true }); };
  $('ask').onclick = () => how(true); $('how').querySelector('.x').onclick = () => how(false); $('forget').onclick = () => { steady.forget(); eye.wipe(); how(false); say('都忘了，从头看起。'); };
  addEventListener('keydown', e => { if (e.key === 'Escape') { if (!$('how').hidden) how(false); else if (!$('out').hidden) shut(); } });

  // —— 拍照、录影
  let dl = null, got = null, tick = 0; const inClaude = !!window.claude?.use; if (inClaude) window.claude.use('downloads').then(d => (dl = d));
  const stamp = () => { const d = new Date(), z = n => String(n).padStart(2, '0'); return `${[S.veil, S.form].filter(i => i >= 0).map(i => NAMES[i]).join('') || '普通'}_${d.getFullYear()}${z(d.getMonth() + 1)}${z(d.getDate())}_${z(d.getHours())}${z(d.getMinutes())}${z(d.getSeconds())}`; };
  const give = async (blob, name) => {
    if (inClaude) { if (!dl) return say('这里存不了。截个屏，或者换到浏览器里打开。', 6000); try { await dl.save({ filename: name, data: blob }); return true; } catch (e) { if (e?.code !== 'declined') say('没有存下来，再点一次试试。'); return false; } }
    const f = new File([blob], name, { type: blob.type }); if (touch && navigator.canShare?.({ files: [f] })) try { await navigator.share({ files: [f] }); return true; } catch (e) { if (e.name === 'AbortError') return false; }
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 60000); return true; };
  const view = (el, G) => { got = G; const s = document.querySelector('.see'); s.replaceChildren(el); $('clear').hidden = !G.clear; $('save').textContent = G.clear ? '存图' : '存影片'; $('out').hidden = false; $('save').focus({ preventScroll: true }); };
  const shut = () => { $('out').hidden = true; const el = document.querySelector('.see').firstChild; if (el?.src) URL.revokeObjectURL(el.src); document.querySelector('.see').replaceChildren(); got = null; frozen = false; };
  const png = (c, t = 'image/png', q) => new Promise(r => c.toBlob(r, t, q));
  $('shot').onclick = async () => { if (!eye.ready || rec) return; frozen = true; const name = stamp(), P = { ...S, plain: 0 }, full = eye.shot(P, canvas.width, canvas.height, false), cut = eye.shot(P, canvas.width, canvas.height, true); const [a, b] = await Promise.all([png(full, 'image/jpeg', 0.94), png(cut)]); if (!a) return (frozen = false); const i = new Image(); i.src = URL.createObjectURL(a); i.alt = '拍到的画面'; view(i, { full: [a, name + '.jpg'], clear: [b, name + '_透明底.png'] }); };
  $('save').onclick = async () => { if (got && (await give(...got.full))) say('存好了。'); }; $('clear').onclick = async () => { if (got && (await give(...got.clear))) say('存好了。'); }; $('drop').onclick = shut;
  const type = window.MediaRecorder && canvas.captureStream && ['video/mp4;codecs=avc1.640028', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm'].find(t => MediaRecorder.isTypeSupported(t)); if (!type) $('rec').hidden = true;
  $('rec').onclick = () => {
    if (rec) return rec.stop(); if (!eye.ready) return; const name = stamp(), bits = [], cs = canvas.captureStream(30); let t0 = performance.now(); try { rec = new MediaRecorder(cs, { mimeType: type, videoBitsPerSecond: 9e6 }); } catch { rec = null; return say('这个浏览器录不了影。'); }
    const show = () => { const s = Math.floor((performance.now() - t0) / 1000); $('rec').textContent = `停 ${s}`; if (s >= 30) rec?.stop(); }; rec.ondataavailable = e => e.data.size && bits.push(e.data);
    rec.onstop = () => { clearInterval(tick); rec = null; cs.getTracks().forEach(t => t.stop()); $('rec').textContent = '录影'; fit(); const b = new Blob(bits, { type: type.split(';')[0] }); if (!b.size) return say('没有录到，再试一次。'); const v = document.createElement('video'); v.src = URL.createObjectURL(b); v.controls = v.loop = v.muted = v.playsInline = v.autoplay = true; view(v, { full: [b, name + (b.type.includes('mp4') ? '.mp4' : '.webm')] }); };
    rec.start(500); show(); tick = setInterval(show, 250); };

  if (!eye) { say('这个浏览器太旧，打不开这台相机。', 0); }
  else { addEventListener('resize', fit); fit(); try { const l = JSON.parse(localStorage.getItem('other-senses-pair')); if (l) [S.veil, S.form] = l; } catch {} mark(); tell(); requestAnimationFrame(step);
    let want = 0; try { want = +sessionStorage.getItem('other-senses-want'); sessionStorage.removeItem('other-senses-want'); } catch {}
    if (Date.now() - want < 90000) camera(true); else demo();
    document.addEventListener('visibilitychange', () => { if (!document.hidden) video.play().catch(() => {}); }); addEventListener('pointerdown', () => video.paused && video.play().catch(() => {})); }
  window.__cam = { S, steady, eye, video };
}
