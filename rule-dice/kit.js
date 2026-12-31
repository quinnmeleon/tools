'use strict';
/* 两种玩法共用：中英文、放图、存图、下面那句话、走过的小图。
   写死在页面里的字，英文放在那个元素的 data-en；程序里冒出来的字用 T(中文, 英文)。 */
const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const Lang = (() => {
  const from = () => { const q = new URLSearchParams(location.search).get('lang'); if (q === 'en' || q === 'zh') return q; try { return localStorage.getItem('quinn-lang') === 'en' ? 'en' : 'zh'; } catch { return 'zh'; } };
  let now = from(); const heard = [], title = document.title, last = el => [...el.childNodes].filter(n => n.nodeType === 3 && n.data.trim()).pop();
  const put = () => { const en = now === 'en'; document.documentElement.lang = en ? 'en' : 'zh-CN'; document.title = en ? document.body.dataset.title : title;
    for (const el of $$('[data-en]')) { const n = el.querySelector('svg,i,input,small') && last(el); el._zh ??= n ? n.data : el.innerHTML; const s = en ? el.dataset.en : el._zh; if (n) n.data = s; else el.innerHTML = s; }
    for (const el of $$('[data-en-label]')) { el._zl ??= el.getAttribute('aria-label'); el.setAttribute('aria-label', en ? el.dataset.enLabel : el._zl); }
    for (const f of heard) f(); };
  return { get en() { return now === 'en'; }, on: f => heard.push(f), put, turn() { now = now === 'en' ? 'zh' : 'en'; try { localStorage.setItem('quinn-lang', now); } catch {} try { const u = new URL(location.href); if (u.searchParams.has('lang')) { u.searchParams.set('lang', now); history.replaceState(null, '', u); } } catch {} put(); } };
})();
const T = (zh, en) => Lang.en ? en : zh;
// 自动存。存什么、怎么摆回去，写在 main.js 里
const Saved = { every: 5000, button: '#lang' }, K = Keep('rule-dice', Saved);
const Kit = (() => {
  const board = () => document.createElement('canvas'), pen = c => c.getContext('2d', { willReadFrequently: true });
  /** 画面放在上面的字和下面的按钮中间。返回画好的位置，好知道手点在哪。 */
  function show(c, list, wide = 1) {
    const d = Math.min(2, devicePixelRatio || 1), W = innerWidth, H = innerHeight, small = W <= 700, nav = $('nav').offsetHeight, top = small ? 84 : 58, right = small ? 12 : 112, low = nav + (small ? 104 : 40); document.documentElement.style.setProperty('--nav', nav + 'px');
    if (c.width !== Math.round(W * d) || c.height !== Math.round(H * d)) { c.width = Math.round(W * d); c.height = Math.round(H * d); } const x = c.getContext('2d'); x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, c.width, c.height); x.scale(d, d); x.imageSmoothingQuality = 'high';
    const a = small ? 12 : 112, w = W - a - right, h = Math.max(80, H - top - low), gap = 12, n = list.length, p = list[0]; let best = null;
    for (let k = 1; k <= n; k++) { const r = Math.ceil(n / k), s = Math.min((w - gap * (k - 1)) / k / p.width, (h - gap * (r - 1)) / r / p.height); if (!best || s > best.s) best = { s, k, r }; }
    const { s, k, r } = best, pw = p.width * s, ph = p.height * s, x0 = a + (w - pw * k - gap * (k - 1)) / 2, y0 = top + (h - ph * r - gap * (r - 1)) / 2;
    return list.map((q, i) => { const o = { x: x0 + (i % k) * (pw + gap), y: y0 + (i / k | 0) * (ph + gap), w: pw, h: ph, s }; x.drawImage(q, o.x, o.y, pw, ph); return o; });
  }
  const open = async b => { try { return await createImageBitmap(b, { imageOrientation: 'from-image' }); } catch { const i = new Image(), u = URL.createObjectURL(b); try { i.src = u; await i.decode(); return i; } finally { setTimeout(() => URL.revokeObjectURL(u), 1000); } } };
  /** 缩到长边 side 或面积 area 以内。透明的地方垫成纸色。 */
  function fit(i, { side = 1e9, area = 1e12 }) { const w = i.naturalWidth || i.width, h = i.naturalHeight || i.height, k = Math.min(1, side / Math.max(w, h), Math.sqrt(area / w / h)), c = board(); c.width = Math.max(8, Math.round(w * k)); c.height = Math.max(8, Math.round(h * k)); const x = pen(c); x.fillStyle = '#e9e9e9'; x.fillRect(0, 0, c.width, c.height); x.imageSmoothingQuality = 'high'; x.drawImage(i, 0, 0, c.width, c.height); return c; }
  const stamp = () => { const d = new Date(), z = n => String(n).padStart(2, '0'); return `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}_${z(d.getHours())}${z(d.getMinutes())}${z(d.getSeconds())}`; };
  async function give(blob, name, ext) { const file = `${name}_${stamp()}.${ext}`; await Promise.race([K.made(blob, file), new Promise(r => setTimeout(r, 2500))]); const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = file; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 60000); }
  const png = c => new Promise((ok, no) => c.toBlob(b => b ? ok(b) : no(Error('empty')), 'image/png'));
  const say = s => { const p = $('#say'); if (p.textContent !== s) p.textContent = s; };
  /** 右边那一串小图。list 里每个：{c 画布, name}。 */
  function strip(list, on, go) { const box = $('#strip'); box.replaceChildren(...list.map((q, i) => { const b = document.createElement('button'); b.setAttribute('aria-pressed', i === on); b.setAttribute('aria-label', T(`回到第 ${q.name} 步`, `Back to step ${q.name}`)); b.append(q.c, String(q.name)); b.onclick = () => go(i); return b; })); box.scrollTo(1e6, 1e6); }
  const thumb = c => { const t = board(), k = Math.min(168 / c.width, 148 / c.height); t.width = Math.max(1, Math.round(c.width * k)); t.height = Math.max(1, Math.round(c.height * k)); const x = t.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(c, 0, 0, t.width, t.height); t.style.aspectRatio = `${t.width}/${t.height}`; return t; };
  /** 说明、存、放图、换语言，这几个按钮两种玩法一样。 */
  function start({ take, redraw }) {
    const card = (b, c) => { const f = on => { $(c).hidden = !on; $(b).setAttribute('aria-expanded', on); }; $(b).onclick = () => f($(c).hidden); addEventListener('keydown', e => { if (e.key === 'Escape') f(false); }); addEventListener('pointerdown', e => { if (!$(c).hidden && !e.target.closest(c) && !e.target.closest(b)) f(false); }); return f; };
    const guide = card('#how', '#guide'), keep = card('#save', '#keep'); $('#shut').onclick = () => { guide(false); $('#how').focus(); }; $$('#keep button').forEach(b => b.addEventListener('click', () => keep(false)));
    const read = async f => { if (!f) return; let i; try { i = await open(f); } catch { return say(T('这张图打不开，换 JPG 或 PNG 试试。', 'That image would not open. Try a JPG or PNG.')); } take(i); };
    $('#pic').onclick = () => $('#file').click(); $('#file').onchange = e => { const f = e.target.files[0]; read(f); e.target.value = ''; };
    addEventListener('dragover', e => { e.preventDefault(); document.body.classList.add('drop'); }); addEventListener('dragleave', e => { if (!e.relatedTarget) document.body.classList.remove('drop'); });
    addEventListener('drop', e => { e.preventDefault(); document.body.classList.remove('drop'); read([...e.dataTransfer.files].find(f => f.type.startsWith('image/'))); }); addEventListener('paste', e => read([...e.clipboardData?.files || []].find(f => f.type.startsWith('image/'))));
    $('#lang').onclick = () => Lang.turn(); Lang.on(redraw); addEventListener('resize', redraw); new ResizeObserver(redraw).observe($('nav')); Lang.put();
  }
  /** 把记下来的过程做成影片。 */
  async function movie(film, name) { say(T('在做影片……', 'Making the video…')); await K.now().catch(() => {}); const R = film.take(); K.making(true); try { const v = await film.make(R, p => say(T(`在做影片 ${Math.round(p * 100)}%`, `Making the video, ${Math.round(p * 100)}%`))); await give(v.blob, name, v.ext); film.drop(); return true; } catch (e) { console.warn(e); film.back(R); /* 没做成，过程还回去，能再试 */ say(T('影片没有做成，再点一次试试。', 'The video did not work. Try again.')); return false; } finally { K.making(false); } }
  return { board, pen, show, fit, open, give, png, say, strip, thumb, start, movie };
})();
