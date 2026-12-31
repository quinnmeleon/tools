'use strict';
/* 把一个现成的工具请进园区，不改它的代码。
   做法：读它的网页，在最前面插一小段钩子，再放进 iframe。钩子只管三件事：
   工具要“下载”时，把文件截下来交给园区；工具里换了文件时，告诉园区；下一步该点哪个按钮，亮一圈。
   放素材进去，等于替人在它自己的文件框里选了那个文件，所以工具读到的就是池里那一份。
   只有和园区在同一个网站的工具才行，浏览器不许碰别的网站。 */
const Ride = (() => {
  let now = null, leaving = null;
  const same = url => { try { return new URL(url, location.href).origin === location.origin && location.protocol !== 'file:'; } catch { return false; } };
  function hook(win, f, tell) {
    const made = new Map(), url = win.URL.createObjectURL.bind(win.URL);
    win.URL.createObjectURL = b => { const u = url(b); if (b instanceof win.Blob) made.set(u, b); return u; };
    const catchIt = a => { if (!a.hasAttribute('download') || !/^(blob|data):/.test(a.href)) return false; const b = made.get(a.href), name = a.download || T('没名字', 'untitled');
      (b ? Promise.resolve(b) : win.fetch(a.href).then(r => r.blob())).then(b => tell.spat(new Blob([b], { type: b.type }), name)).catch(() => tell.lost(name)); return true; };
    const click = win.HTMLElement.prototype.click; win.HTMLAnchorElement.prototype.click = function () { if (!catchIt(this)) click.call(this); };
    for (const k of ['showDirectoryPicker', 'showSaveFilePicker']) try { Object.defineProperty(win, k, { value: undefined, configurable: true }); } catch {}
    try { Object.defineProperty(win.navigator, 'canShare', { value: () => false, configurable: true }); } catch {}
    try { const get = win.Storage.prototype.getItem; win.Storage.prototype.getItem = function (k) { return k === 'quinn-lang' ? LANG : get.call(this, k); }; } catch {} // 工具跟着园区说同一种话
    const doc = win.document;
    doc.addEventListener('click', e => { const a = e.target.closest?.('a[download]'); if (a && catchIt(a)) { e.preventDefault(); return; } if (e.isTrusted && f.own && e.target.closest?.(f.own)) tell.own([]); tell.click(e.target); }, true);
    doc.addEventListener('pointerup', e => tell.click(e.target), true);
    doc.addEventListener('change', e => { if (e.isTrusted && e.target.matches?.('input[type=file]') && e.target.files.length) tell.own([...e.target.files]); }, true);
    win.addEventListener('drop', e => { const l = [...e.dataTransfer?.files || []]; if (l.length) tell.own(l); }, true);
  }
  async function open(f, file, kind, box, tell) {
    close(); await leaving; const me = now = {}, base = new URL(f.url, location.href).href, r = await fetch(base); if (!r.ok) throw Error(T('打不开', 'it did not open')); const html = await r.text(); if (now !== me) return;
    const frame = document.createElement('iframe'); frame.title = f.name; frame.allow = 'camera; microphone; fullscreen; autoplay; clipboard-write'; me.frame = frame; me.f = f;
    window.__parkHook = win => hook(win, f, tell);
    const head = `<base href="${base.replace(/"/g, '%22')}"><script>parent.__parkHook(window)<\/script><style>[data-park-next]{outline:3px solid #b3934f!important;outline-offset:3px;animation:park-next 1s steps(2) infinite}@keyframes park-next{50%{outline-color:#6c7ea4}}canvas[data-park-next]{outline-offset:-3px}</style>`;
    frame.srcdoc = /<head[^>]*>/i.test(html) ? html.replace(/<head[^>]*>/i, m => m + head) : html.replace(/^(\s*<!doctype[^>]*>)?/i, m => m + head);
    box.replaceChildren(frame); await new Promise((ok, no) => { frame.onload = ok; setTimeout(() => no(Error(T('等太久了', 'it took too long'))), 40000); }); if (now !== me) return;
    if (file) { await new Promise(r => setTimeout(r, 250)); if (now !== me) return; await feed(file, kind); }
    frame.focus(); frame.contentWindow.focus();
  }
  async function feed(file, kind) {
    const win = now.frame.contentWindow, f = now.f, sel = typeof f.input === 'object' ? f.input[kind] : f.input, input = win.document.querySelector(sel || 'input[type=file]'); if (!input) throw Error(T('这里找不到放文件的地方', 'there is nowhere to put a file'));
    const bag = new win.DataTransfer(); bag.items.add(new win.File([file], file.name, { type: file.type })); input.files = bag.files; input.dispatchEvent(new win.Event('change', { bubbles: true }));
  }
  function light(sel) { const d = now?.frame?.contentDocument; if (!d) return; d.querySelectorAll('[data-park-next]').forEach(e => e.removeAttribute('data-park-next')); if (sel) { const e = d.querySelector(sel); e?.setAttribute('data-park-next', ''); } }
  /** 关之前让工具把没做完的先存一次（最多等两秒），再把它拿掉。 */
  function close() { const frame = now?.frame; now = null; if (!frame) return leaving || Promise.resolve(); const stop = () => { try { frame.contentDocument?.querySelectorAll('video,audio').forEach(v => { try { v.srcObject?.getTracks().forEach(t => t.stop()); v.pause(); } catch {} }); } catch {} };
    let kept = null; try { kept = frame.contentWindow.__keepNow?.(); } catch {} stop(); return (leaving = Promise.race([Promise.resolve(kept).catch(() => {}), new Promise(ok => setTimeout(ok, kept ? 2000 : 0))]).then(() => { frame.remove(); leaving = null; })); }
  return { open, feed, light, close, same, get window() { return now?.frame?.contentWindow; } };
})();
