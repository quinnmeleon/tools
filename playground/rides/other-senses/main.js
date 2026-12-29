{
  const $ = id => document.getElementById(id);
  const canvas = $('c'), eye = Sense(canvas), touch = matchMedia('(pointer:coarse)').matches;
  const video = document.createElement('video'), hand = document.createElement('canvas');
  hand.width = 480; hand.height = 270;
  video.className = 'src'; video.muted = video.playsInline = video.loop = true; document.body.append(video);
  const S = {effects:new Set([2]), amount:Array(8).fill(1), plain:false, mirror:false};
  const NAMES = ['失明', '缺席', '变化', '迟到', '复眼', '软', '繁殖', '变色'];
  const TIPS = ['把手停住，等它慢慢消失。', '把手停一会儿，再移开看留下的影子。', '动一下再停住，只看正在变的地方。', '挥手，看看颜色怎么追上它。', '手拿走后，找找哪只眼还看得见。', '挥手拖弯身边的画面。', '把一件有颜色的东西移进来，看它在周围复制。', '对着一处多看一会儿，等颜色从那里变起。'];
  const KNOBS = ['忘记速度', '影子时长', '动作灵敏度', '颜色时差', '各眼时差', '拉扯力度', '复制数量', '变色速度'];
  const PRESETS = {absence:[1,2], eyes:[4,5], echo:[1,3]};
  let peek = false, compare = false, stream = null, facing = 'environment', url = '', last = 0, seenAt = -1;
  let kind = 'hand', slow = 0, demoTime = 0, frozen = false, sourceRequest = 0;
  let rec = null, sayT = 0, raf = 0;
  const say = (text, ms = 4200) => {
    $('say').textContent = text; $('say').classList.add('on'); clearTimeout(sayT);
    if (ms) sayT = setTimeout(() => $('say').classList.remove('on'), ms);
  };
  const paint = () => { if (eye?.ready) eye.draw(S, canvas.width, canvas.height); };
  const tell = () => {
    const last = [...S.effects].at(-1);
    say(last == null ? '现在是原片。' : TIPS[last]);
  };
  const mark = () => {
    document.querySelectorAll('[data-s]').forEach(b => b.setAttribute('aria-pressed', S.effects.has(+b.dataset.s)));
    $('active-summary').textContent = S.effects.size ? '已启用 · ' + [...S.effects].map(i => NAMES[i]).join('＋') : '感官组合';
    $('active-select').replaceChildren();
    for (const i of S.effects) {
      const row = document.createElement('label'), span = document.createElement('span'), slider = document.createElement('input'), remove = document.createElement('button');
      span.textContent = NAMES[i] + ' · ' + KNOBS[i];
      slider.type = 'range'; slider.min = .45; slider.max = 2; slider.step = .05; slider.value = S.amount[i];
      slider.setAttribute('aria-label', NAMES[i] + ' ' + KNOBS[i]);
      slider.oninput = () => { S.amount[i] = +slider.value; request(); };
      remove.textContent = '关掉'; remove.setAttribute('aria-label','关掉' + NAMES[i]);
      remove.onclick = () => { choose(i); document.querySelector(`[data-s="${i}"]`).focus({preventScroll:true}); };
      row.append(span, slider); const controls = document.createElement('div');
      controls.className = 'sense-control'; controls.append(row, remove); $('active-select').append(controls);
    }
    if (S.effects.size) {
      const clear = document.createElement('button'); clear.textContent = '清空效果';
      clear.onclick = () => { S.effects.clear(); $('sense-preset').value = ''; mark(); tell(); };
      $('active-select').append(clear);
    }
    try { localStorage.setItem('park-other-senses-stack', JSON.stringify({effects:[...S.effects], amount:S.amount})); } catch {}
    request();
  };
  const choose = i => {
    const off = S.effects.delete(i);
    if (!off) S.effects.add(i);
    $('sense-preset').value = ''; mark();
    say(off ? NAMES[i] + '已关。' : TIPS[i]);
  };
  for (const button of document.querySelectorAll('[data-s]')) button.onclick = () => choose(+button.dataset.s);
  $('sense-preset').onchange = () => {
    const preset = PRESETS[$('sense-preset').value];
    if (preset) { S.effects = new Set(preset); mark(); tell(); }
  };
  $('dice').onclick = () => {
    const order = [...Object.values(PRESETS)];
    S.effects = new Set(order[Math.floor(Math.random() * order.length)]);
    $('sense-preset').value = ''; mark(); tell();
  };
  $('compare').onclick = () => {
    compare = !compare;
    $('compare').setAttribute('aria-pressed', compare);
    $('compare').textContent = compare ? '回到效果' : '看原片';
    S.plain = compare || peek; paint();
  };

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
  function step(now) {
    raf = 0;
    if (document.hidden || frozen) return;
    request();
    const gap = last ? (now - last) / 1000 : 1 / 24;
    if (gap < 1 / 25) return;
    const dt = Math.min(.12, gap); last = now;
    const t0 = performance.now();
    if (kind === 'hand') {
      demoTime += dt;
      if (demoTime > 6.5) { demoTime = 0; eye.wipe(); }
      drawSenseDemo(hand, demoTime); eye.feed(hand, dt);
    } else if (video.readyState >= 2 && video.videoWidth && video.currentTime !== seenAt) {
      if (seenAt >= 0 && (video.currentTime + .04 < seenAt || video.currentTime - seenAt > .8)) eye.wipe();
      seenAt = video.currentTime; eye.feed(video, dt);
    } else return;
    S.plain = compare || peek;
    paint();
    slow = slow * .92 + (performance.now() - t0 > 29 ? .08 : 0);
    if (slow > .38) { slow = 0; eye.shrink(); }
  }

  const stop = () => {
    stream?.getTracks().forEach(t => t.stop()); stream = null;
    video.pause(); video.srcObject = null; video.removeAttribute('src');
    if (url) URL.revokeObjectURL(url); url = '';
  };
  const begin = what => {
    kind = what; seenAt = -1; last = 0; eye.wipe();
    S.mirror = what === 'camera' && facing === 'user';
    $('turn').hidden = what !== 'camera' || !touch;
    $('cam').textContent = what === 'camera' ? '关掉摄像头' : '打开摄像头';
    request();
  };
  const demo = () => {
    sourceRequest++; stop(); demoTime = 0; begin('hand');
    drawSenseDemo(hand, 0); eye.feed(hand, 0); paint(); tell();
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
    begin(kind); tell();
  };
  const camera = async () => {
    if (!navigator.mediaDevices?.getUserMedia) return say('这里开不了摄像头，可以用「放影片」。');
    const id = ++sourceRequest;
    try {
      stream?.getTracks().forEach(t => t.stop());
      const got = await navigator.mediaDevices.getUserMedia({audio:false, video:{facingMode:{ideal:facing}, width:{ideal:1280}, frameRate:{ideal:30,max:30}}});
      if (id !== sourceRequest) { got.getTracks().forEach(t => t.stop()); return; }
      stop(); stream = got; video.srcObject = got;
      const ready = loadVideo(); video.play().catch(() => {}); await ready;
      if (id !== sourceRequest) return;
      got.getVideoTracks()[0].onended = () => { if (stream === got) demo(); };
      begin('camera'); tell();
    } catch (error) {
      if (id !== sourceRequest) return;
      demo();
      say(error?.name === 'NotFoundError' ? '没有找到摄像头，可以用「放影片」。' : '摄像头未能打开。可以检查权限，或用「放影片」。', 8000);
    }
  };
  const put = file => {
    if (file) loadBlob(file, 'film').catch(() => { demo(); say('打不开这段影片，试一段 MP4。'); });
  };
  $('demo').onclick = demo;
  $('cam').onclick = () => kind === 'camera' ? demo() : camera();
  $('turn').onclick = () => { facing = facing === 'user' ? 'environment' : 'user'; camera(); };
  $('file').onchange = e => { put(e.target.files[0]); e.target.value = ''; };
  document.querySelector('.pick').onkeydown = e => {
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); $('file').click(); }
  };
  addEventListener('dragover', e => e.preventDefault());
  addEventListener('drop', e => { e.preventDefault(); put([...e.dataTransfer.files].find(f => f.type.startsWith('video/') || /\.(mp4|mov|webm|m4v)$/i.test(f.name))); });
  canvas.onpointerdown = e => { peek = true; S.plain = true; canvas.setPointerCapture(e.pointerId); paint(); };
  canvas.onpointerup = canvas.onpointercancel = canvas.onlostpointercapture = () => { peek = false; S.plain = compare; paint(); };
  canvas.oncontextmenu = e => e.preventDefault();
  const how = open => {
    $('how').hidden = !open;
    if (open) { $('how').scrollTop = 0; $('how').querySelector('.x').focus({preventScroll:true}); }
    else $('ask').focus({preventScroll:true});
  };
  $('ask').onclick = () => how(true); $('how').querySelector('.x').onclick = () => how(false);
  $('forget').onclick = () => { eye.wipe(); how(false); say('记忆已清空。'); request(); };
  $('collection').onclick = async () => {
    how(false);
    try {
      const request = ++sourceRequest;
      const file = await ParkDemo.file();
      if (request !== sourceRequest) return;
      await loadBlob(file, 'collection');
    } catch { say('藏品示例暂时打不开，可以试手势。'); }
  };
  addEventListener('keydown', e => { if (e.key === 'Escape') { if (!$('how').hidden) how(false); else if (!$('out').hidden) shut(); } });

  // —— 拍照、录影
  let dl = null, got = null, tick = 0; const inClaude = !!window.claude?.use; if (inClaude) window.claude.use('downloads').then(d => (dl = d));
  const stamp = () => { const d = new Date(), z = n => String(n).padStart(2, '0'); return `${[...S.effects].map(i => NAMES[i]).join('') || '普通'}_${d.getFullYear()}${z(d.getMonth() + 1)}${z(d.getDate())}_${z(d.getHours())}${z(d.getMinutes())}${z(d.getSeconds())}`; };
  const give = async (blob, name) => {
    if (window.parkBridge?.offer(name, blob)) return true;
    if (inClaude) { if (!dl) return say('这里存不了。截个屏，或者换到浏览器里打开。', 6000); try { await dl.save({ filename: name, data: blob }); return true; } catch (e) { if (e?.code !== 'declined') say('没有存下来，再点一次试试。'); return false; } }
    const f = new File([blob], name, { type: blob.type }); if (touch && navigator.canShare?.({ files: [f] })) try { await navigator.share({ files: [f] }); return true; } catch (e) { if (e.name === 'AbortError') return false; }
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 60000); return true; };
  const view = (el, G) => { got = G; const s = document.querySelector('.see'); s.replaceChildren(el); $('clear').hidden = !G.clear; $('save').textContent = G.clear ? '存图' : '存影片'; $('out').hidden = false; $('save').focus({ preventScroll: true }); };
  const shut = () => { $('out').hidden = true; const el = document.querySelector('.see').firstChild; if (el?.src) URL.revokeObjectURL(el.src); document.querySelector('.see').replaceChildren(); got = null; frozen = false; request(); };
  const png = (c, t = 'image/png', q) => new Promise(r => c.toBlob(r, t, q));
  $('shot').onclick = async () => { if (!eye.ready || rec) return; frozen = true; const name = stamp(), P = { ...S, plain: compare || peek }, full = eye.shot(P, canvas.width, canvas.height, false), cut = eye.shot(P, canvas.width, canvas.height, true); const [a, b] = await Promise.all([png(full, 'image/jpeg', 0.94), png(cut)]); if (!a) { frozen = false; request(); return; } const i = new Image(); i.src = URL.createObjectURL(a); i.alt = '拍到的画面'; view(i, { full: [a, name + '.jpg'], clear: [b, name + '_透明底.png'] }); };
  $('save').onclick = async () => { if (got && (await give(...got.full))) say('存好了。'); }; $('clear').onclick = async () => { if (got && (await give(...got.clear))) say('存好了。'); }; $('drop').onclick = shut;
  const type = window.MediaRecorder && canvas.captureStream && ['video/mp4;codecs=avc1.640028', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm'].find(t => MediaRecorder.isTypeSupported(t)); if (!type) $('rec').hidden = true;
  $('rec').onclick = () => {
    if (rec) return rec.stop(); if (!eye.ready) return; const name = stamp(), bits = [], cs = canvas.captureStream(24); let t0 = performance.now(); try { rec = new MediaRecorder(cs, { mimeType: type, videoBitsPerSecond: 9e6 }); } catch { cs.getTracks().forEach(track => track.stop()); rec = null; return say('这个浏览器录不了影。'); }
    const show = () => { const s = Math.floor((performance.now() - t0) / 1000); $('rec').textContent = `停 ${s}`; if (s >= 30) rec?.stop(); }; rec.ondataavailable = e => e.data.size && bits.push(e.data);
    rec.onstop = () => { clearInterval(tick); rec = null; cs.getTracks().forEach(t => t.stop()); $('rec').textContent = '录影'; fit(); const b = new Blob(bits, { type: type.split(';')[0] }); if (!b.size) return say('没有录到，再试一次。'); const v = document.createElement('video'); v.src = URL.createObjectURL(b); v.controls = v.loop = v.muted = v.playsInline = v.autoplay = true; view(v, { full: [b, name + (b.type.includes('mp4') ? '.mp4' : '.webm')] }); };
    rec.start(500); show(); tick = setInterval(show, 250); };


  if (!eye) { say('浏览器未能创建画布。请重新打开这个页面。', 0); }
  else {
    addEventListener('resize', fit); fit();
    try {
      const saved = JSON.parse(localStorage.getItem('park-other-senses-stack'));
      const previous = JSON.parse(localStorage.getItem('park-other-senses-pair'));
      const enabled = saved?.effects || previous;
      if (Array.isArray(enabled)) S.effects = new Set(enabled.filter(i => Number.isInteger(i) && i >= 0 && i < NAMES.length));
      if (Array.isArray(saved?.amount)) S.amount = S.amount.map((v, i) => Math.max(.45, Math.min(2, Number(saved.amount[i]) || v)));
    } catch {}
    mark(); demo();
    document.addEventListener('visibilitychange', () => { last = 0; if (!document.hidden) { if (kind !== 'hand') video.play().catch(() => {}); request(); } });
    document.addEventListener('pointerdown', () => { if (kind !== 'hand' && video.paused) video.play().catch(() => {}); });
  }
  if (eye) window.parkBridge?.connect(async file => {
    try { await loadBlob(file, 'film'); return true; }
    catch { demo(); say('打不开这段影片，试一段 MP4。'); return false; }
  }, '#demo, #cam, #turn, #collection');
  window.__cam = {S, eye, video};
}
