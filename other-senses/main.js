{
  const $ = id => document.getElementById(id);
  const canvas = $('c'), touch = matchMedia('(pointer:coarse)').matches;
  let eye = null; try { eye = Engine(canvas); } catch (e) { console.warn(e); } eye ||= Plain(canvas); // 浏览器不支持 WebGL2 时用 plain.js 的简单画法
  const video = document.createElement('video'), still = document.createElement('canvas'), inset = $('human').getContext('2d');
  video.className = 'src'; video.muted = video.playsInline = video.loop = true; video.setAttribute('playsinline', ''); video.setAttribute('muted', ''); document.body.append(video);
  const S = { being: 2, veil: -1, form: -1, plain: false, mirror: false };
  // 名字，它和人差在哪，怎么玩
  const BEINGS = [null,
    ['缝', '它只有一条缝，没有左右，只有先后。', '中间是现在，往两边是过去。不动的被拉成条纹，经过的才有形状。'],
    ['翻', '它看见的里外是反的。', '画面中间那个东西变成天，把整个世界包在里面。'],
    ['千眼', '它有几千只眼，每只只看得见一点颜色。', '而且各在各的时刻。东西一动就散开：有的眼里还没来，有的已经走了。'],
    ['钉', '它不知道自己会动，以为是世界在动。', '动的东西钉在正中间，世界绕着它转。离它越远，看到的越旧。'],
    ['空', '在场的，它看不见。只看得见已经走了的。', '等东西离开，或者把它拿走，影子才浮出来。'],
    ['反', '它觉得不动的才是活的，会动的都是石头。', '墙和地在蠕动，走过的东西一格一格冻成灰的。'],
    ['多', '它越在意什么，那东西就越多。', '找出画面里最少见的，让它长满。多看一会儿。'],
    ['堆', '它不知道东西在哪里，只知道有多少。', '世界碎成一粒粒，按颜色排队：最少的在中心，最多的在外圈。']];
  const LAYERS = [['veil', 0, '失明', '看得越多的颜色，越快消失。'], ['veil', 2, '变化', '只剩正在变的地方。'], ['form', 3, '迟到', '红的先到，蓝的最晚。'], ['form', 5, '软', '动的东西拖着周围走，看久了往下淌。'], ['form', 7, '变色', '看久了的地方长出另一层皮。']];
  let peek = false, compare = false, stream = null, facing = 'environment', url = '', last = 0, seenAt = -1;
  let kind = 'collection', slow = 0, frozen = false, sourceRequest = 0;
  // 拍到的、录到的，先在浏览器里留一份，再给人看。网页断了、下载没成、点错了“不要”，都还能在“找回”里拿到
  const K = Keep('other-senses', { files: 16, button: '#lang', before: true, give: (b, n) => give([b, n]) });
  let rec = null, sayT = 0, raf = 0;
  const t = Lang.t, say = (text, ms = 4200) => {
    $('say').textContent = t(text); $('say').classList.add('on'); clearTimeout(sayT);
    if (ms) sayT = setTimeout(() => $('say').classList.remove('on'), ms);
  };
  const paint = () => { if (eye?.ready) eye.draw(S, canvas.width, canvas.height); };
  const mark = () => {
    document.querySelectorAll('[data-b]').forEach(b => b.setAttribute('aria-pressed', +b.dataset.b === S.being));
    document.querySelectorAll('[data-l]').forEach(b => { const [k, v] = LAYERS[b.dataset.l]; b.setAttribute('aria-pressed', S[k] === v); });
    const [, big, small] = BEINGS[S.being]; $('what').replaceChildren(Object.assign(document.createElement('b'), { textContent: t(big) }), Object.assign(document.createElement('span'), { textContent: t(small) }));
    try { localStorage.setItem('other-senses-v4', JSON.stringify([S.being, S.veil, S.form])); } catch {}
    fit(); request();
  };
  document.querySelectorAll('[data-b]').forEach(b => (b.onclick = () => { S.being = +b.dataset.b; mark(); }));
  document.querySelectorAll('[data-l]').forEach(b => (b.onclick = () => { const [k, v, , t] = LAYERS[b.dataset.l], on = S[k] !== v; S[k] = on ? v : -1; mark(); say(on ? t : '这一层拿掉了。'); }));
  $('dice').onclick = () => { let b; do b = 1 + Math.floor(Math.random() * 8); while (b === S.being); S.being = b; S.veil = S.form = -1; if (eye.rich && Math.random() < 0.6) { const [k, v] = LAYERS[Math.floor(Math.random() * LAYERS.length)]; S[k] = v; } mark(); };
  $('human').onclick = () => { compare = !compare; $('human').setAttribute('aria-pressed', compare); S.plain = compare || peek; paint(); say(compare ? '这是人看到的。再点小图回去。' : '回到它的眼睛里。'); };

  const fit = () => {
    if (rec) return;
    const w = canvas.clientWidth || 1, h = canvas.clientHeight || 1;
    const k = Math.min(devicePixelRatio || 1, 1440 / Math.max(w, h), touch ? 1.4 : 1.5);
    canvas.width = Math.max(2, Math.round(w * k / 2) * 2); canvas.height = Math.max(2, Math.round(h * k / 2) * 2);
    paint();
  };
  function request() {
    if (!raf && !document.hidden) raf = requestAnimationFrame(step);
  }
  const show = src => { const W = src.videoWidth || src.width, H = src.videoHeight || src.height, c = $('human'), k = Math.min(1, 240 / Math.max(W, H)), a = Math.round(W * k), b = Math.round(H * k); if (c.width !== a || c.height !== b) { c.width = a; c.height = b; } inset.setTransform(S.mirror ? -1 : 1, 0, 0, 1, S.mirror ? a : 0, 0); inset.drawImage(src, 0, 0, a, b); };
  function step(now) {
    raf = 0;
    if (document.hidden || frozen) return;
    request();
    const gap = last ? (now - last) / 1000 : 1 / 24;
    if (gap < 1 / 25) return;
    const dt = Math.min(.12, gap); last = now;
    const t0 = performance.now();
    if (kind === 'still') { eye.feed(still, dt, S); show(still); }
    else if (video.readyState >= 2 && video.videoWidth && video.currentTime !== seenAt) { seenAt = video.currentTime; eye.feed(video, dt, S); show(video); rec?.raw?.paint(); }
    else return;
    S.plain = compare || peek;
    paint(); rec?.raw?.lag(gap);
    slow = slow * .92 + (performance.now() - t0 > 29 ? .08 : 0);
    if (slow > .38) { slow = 0; eye.shrink(); }
  }

  const words = () => { $('cam').textContent = t(kind === 'camera' ? '关掉摄像头' : '打开摄像头'); if (got) names(got); };
  const names = G => { $('save').textContent = t(G.film ? (G.clear ? '两段都存' : '存影片') : '存图'); $('clear').textContent = t(G.film ? '只存原视频' : '存透明底'); $('clear').hidden = !G.clear; };
  $('lang').onclick = () => { Lang.flip(); words(); mark(); $('say').classList.remove('on'); };

  const stop = () => {
    stream?.getTracks().forEach(t => t.stop()); stream = null;
    video.pause(); video.srcObject = null; video.removeAttribute('src');
    if (url) URL.revokeObjectURL(url); url = '';
  };
  const begin = what => {
    kind = what; seenAt = -1; last = 0; eye.source(what !== 'collection');
    S.mirror = what === 'camera' && facing === 'user';
    $('turn').hidden = what !== 'camera' || !touch;
    words();
    request();
  };
  const demo = async () => {
    try {
      const id = sourceRequest, response = window.DEMO ? null : await fetch('demo.mp4');
      if (response && !response.ok) throw Error('Example unavailable'); const blob = response ? await response.blob() : new Blob([Uint8Array.from(atob(window.DEMO), c => c.charCodeAt(0))], { type: 'video/mp4' });
      if (id === sourceRequest) await loadBlob(blob, 'collection');
    } catch (e) { console.warn(e); say('示例打不开。放一段影片、一张图，或者打开摄像头。', 0); }
  };
  const loadVideo = () => new Promise((resolve, reject) => {
    const clear = () => { clearTimeout(timer); video.removeEventListener('loadeddata', loaded); video.removeEventListener('error', failed); };
    const loaded = () => { clear(); resolve(); };
    const failed = () => { clear(); reject(Error('No playable picture')); };
    const timer = setTimeout(failed, 12000);
    video.addEventListener('loadeddata', loaded); video.addEventListener('error', failed);
  });
  const loadBlob = async (blob, kind) => {
    const id = ++sourceRequest; stop();
    url = URL.createObjectURL(blob); video.src = url;
    const ready = loadVideo(); video.load();
    try { await ready; }
    catch (error) { if (id !== sourceRequest) return; throw error; }
    if (id !== sourceRequest) return;
    await video.play().catch(() => {}); if (id !== sourceRequest) return;
    begin(kind);
  };
  const camera = async () => {
    if (!navigator.mediaDevices?.getUserMedia) return say('这里开不了摄像头，可以用「放影片或图」。');
    const id = ++sourceRequest;
    try {
      stream?.getTracks().forEach(t => t.stop());
      const got = await navigator.mediaDevices.getUserMedia({audio:false, video:{facingMode:{ideal:facing}, width:{ideal:1280}, frameRate:{ideal:30,max:30}}});
      if (id !== sourceRequest) { got.getTracks().forEach(t => t.stop()); return; }
      stop(); stream = got; video.srcObject = got;
      const ready = loadVideo(); video.play().catch(() => {}); await ready;
      if (id !== sourceRequest) return;
      got.getVideoTracks()[0].onended = () => { if (stream === got) demo(); };
      begin('camera'); say('对着一个会动的东西，等几秒。');
    } catch (error) {
      if (id !== sourceRequest) return;
      demo();
      say(error?.name === 'NotFoundError' ? '没有找到摄像头，可以用「放影片或图」。' : '摄像头未能打开。可以检查权限，或用「放影片或图」。', 8000);
    }
  };
  const picture = async file => { const id = ++sourceRequest, u = URL.createObjectURL(file); try { const i = new Image(); i.src = u; await i.decode(); if (id !== sourceRequest) return; stop(); const k = Math.min(1, 1600 / Math.max(i.naturalWidth, i.naturalHeight)); still.width = Math.max(2, Math.round(i.naturalWidth * k)); still.height = Math.max(2, Math.round(i.naturalHeight * k)); still.getContext('2d').drawImage(i, 0, 0, still.width, still.height); begin('still'); if ([1, 5].includes(S.being)) say('「缝」和「空」要会动的画面，图片换别的种类看。', 7000); } finally { URL.revokeObjectURL(u); } };
  const put = file => {
    if (!file) return; const pic = file.type.startsWith('image/') || /\.(jpe?g|png|webp|gif|heic)$/i.test(file.name);
    (pic ? picture(file) : loadBlob(file, 'film')).catch(() => { say(pic ? '打不开这张图，试 JPG 或 PNG。' : '打不开这段影片，试一段 MP4。', 7000); if (!url && !stream) demo(); });
  };
  $('demo').onclick = demo;
  $('cam').onclick = () => kind === 'camera' ? demo() : camera();
  $('turn').onclick = () => { facing = facing === 'user' ? 'environment' : 'user'; camera(); };
  $('file').onchange = e => { put(e.target.files[0]); e.target.value = ''; };
  document.querySelector('.pick').onkeydown = e => {
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); $('file').click(); }
  };
  addEventListener('dragover', e => e.preventDefault());
  addEventListener('drop', e => { e.preventDefault(); put([...e.dataTransfer.files].find(f => /^(video|image)\//.test(f.type) || /\.(mp4|mov|webm|m4v|jpe?g|png|webp)$/i.test(f.name))); });
  canvas.onpointerdown = e => { peek = true; S.plain = true; canvas.setPointerCapture(e.pointerId); paint(); };
  canvas.onpointerup = canvas.onpointercancel = canvas.onlostpointercapture = () => { peek = false; S.plain = compare; paint(); };
  canvas.oncontextmenu = e => e.preventDefault();
  const how = open => {
    $('how').hidden = !open;
    if (open) { $('how').scrollTop = 0; $('how').querySelector('.x').focus({preventScroll:true}); }
    else $('ask').focus({preventScroll:true});
  };
  $('ask').onclick = () => how(true); $('how').querySelector('.x').onclick = () => how(false);
  $('forget').onclick = () => { eye.forget(); how(false); say('都忘了，从头看起。'); request(); };
  addEventListener('keydown', e => { if (e.key === 'Escape') { if (!$('how').hidden) how(false); else if (!$('out').hidden) shut(); } });

  // —— 拍照、录影
  let dl = null, got = null, tick = 0; const inClaude = !!window.claude?.use; if (inClaude) window.claude.use('downloads').then(d => (dl = d));
  const stamp = () => { const d = new Date(), z = n => String(n).padStart(2, '0'); return `${[BEINGS[S.being][0], ...LAYERS.filter(([k, v]) => S[k] === v).map(l => l[2])].map(t).join(Lang.en ? '-' : '').replace(/ /g, '-')}_${d.getFullYear()}${z(d.getMonth() + 1)}${z(d.getDate())}_${z(d.getHours())}${z(d.getMinutes())}${z(d.getSeconds())}`; };
  const give = async (...list) => { // 每个是 [文件, 名字]。手机上一次分享出去，电脑上一个个下载
    if (inClaude) { if (!dl) return say('这里存不了。截个屏，或者换到浏览器里打开。', 6000); try { for (const [blob, name] of list) await dl.save({ filename: name, data: blob }); return true; } catch (e) { if (e?.code !== 'declined') say('没有存下来，再点一次试试。'); return false; } }
    const fs = list.map(([blob, name]) => new File([blob], name, { type: blob.type })); if (touch && navigator.canShare?.({ files: fs })) try { await navigator.share({ files: fs }); return true; } catch (e) { if (e.name === 'AbortError') return false; }
    for (const [i, [blob, name]] of list.entries()) { if (i) await new Promise(r => setTimeout(r, 900)); const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 60000); } return true; };
  const view = (el, G) => { got = G; const s = document.querySelector('.see'); s.replaceChildren(el); names(G); $('out').hidden = false; $('save').focus({ preventScroll: true }); };
  const shut = () => { $('out').hidden = true; const el = document.querySelector('.see').firstChild; if (el?.src) URL.revokeObjectURL(el.src); document.querySelector('.see').replaceChildren(); got = null; frozen = false; request(); };
  const png = (c, t = 'image/png', q) => new Promise(r => c.toBlob(r, t, q));
  $('shot').onclick = async () => { if (!eye.ready || rec) return; frozen = true; const name = stamp(), P = { ...S, plain: compare || peek }, full = eye.shot(P, canvas.width, canvas.height, false), cut = eye.shot(P, canvas.width, canvas.height, true); const [a, b] = await Promise.all([png(full, 'image/jpeg', 0.94), png(cut)]); if (!a) { frozen = false; request(); return; } const file2 = name + `_${t('透明底')}.png`; await Promise.race([Promise.all([K.made(b, file2), K.made(a, name + '.jpg')]), new Promise(r => setTimeout(r, 2500))]); const i = new Image(); i.src = URL.createObjectURL(a); i.alt = t('拍到的画面'); view(i, { full: [a, name + '.jpg'], clear: b && [b, file2] }); };
  $('save').onclick = async () => { if (got && (await give(...(got.film && got.clear && !K.inside ? [got.full, got.clear] : [got.full])))) say('存好了。'); }; $('clear').onclick = async () => { if (got && (await give(got.clear))) say('存好了。'); }; $('drop').onclick = shut;
  const type = window.MediaRecorder && canvas.captureStream && ['video/mp4;codecs=avc1.640028', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm'].find(t => MediaRecorder.isTypeSupported(t)); if (!type) $('rec').hidden = true;
  $('rec').onclick = () => {
    if (rec) return rec.stop(); if (!eye.ready) return; const name = stamp(), ext = type.includes('mp4') ? '.mp4' : '.webm', name2 = name + (Lang.en ? '_original' : '_原视频') + ext, cs = canvas.captureStream(24); let t0 = performance.now(), r;
    try { r = K.recorder(cs, { type, bps: 9e6, name: name + ext }); } catch { cs.getTracks().forEach(track => track.stop()); return say('这个浏览器录不了影。'); }
    // 没加效果的原画面同时录一份，同时开始、同时停。手机跟不上就先放下它
    rec = r; if (kind !== 'still') r.raw = K.raw({ stream, el: video, type, name: name2, small: touch });
    const show = () => { const s = Math.floor((performance.now() - t0) / 1000); $('rec').textContent = `${t('停')} ${s}`; if (s >= 30) r.stop(); }; show(); tick = setInterval(show, 250);
    r.ended.then(async b => { clearInterval(tick); const early = r.raw?.quit, plain = await r.raw?.stop(); rec = null; cs.getTracks().forEach(t => t.stop()); $('rec').textContent = t('录影'); fit(); if (!b) return say('没有录到，再试一次。');
      const v = document.createElement('video'); v.src = URL.createObjectURL(b); v.controls = v.loop = v.muted = v.playsInline = v.autoplay = true; view(v, { film: true, full: [b, name + ext], clear: plain && [plain, name2] }); if (early) say(plain ? '手机跟不上，原视频只录到前面一段。' : '手机跟不上，这次没录到原视频。', 7000); }); };


  if (!eye) { say('浏览器未能创建画布。请重新打开这个页面。', 0); }
  else {
    addEventListener('resize', fit); document.body.classList.toggle('plain', !eye.rich);
    try { const l = JSON.parse(localStorage.getItem('other-senses-v4')); if (BEINGS[l?.[0]]) [S.being, S.veil, S.form] = l; } catch {}
    mark(); demo(); K.begin();
    document.addEventListener('visibilitychange', () => { last = 0; if (!document.hidden) { if (kind !== 'still') video.play().catch(() => {}); request(); } });
    document.addEventListener('pointerdown', () => { if (url + stream && video.paused) video.play().catch(() => {}); });
  }
  window.__cam = {K, S, eye, video, show};
}
