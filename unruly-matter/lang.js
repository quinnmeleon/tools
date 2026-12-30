/* 中 / EN。默认中文；网址加 ?lang=en 直接开英文；选过的记在 quinn-lang。
   写死在页面里的字：英文放在那个元素的 data-en 里。程序里冒出来的字：用 T(中文, 英文)。 */
const Lang = (() => {
  const from = () => { const q = new URLSearchParams(location.search).get('lang'); if (q === 'en' || q === 'zh') return q; try { return localStorage.getItem('quinn-lang') === 'en' ? 'en' : 'zh'; } catch { return 'zh'; } };
  let now = from(); const heard = [], title = document.title;
  const words = el => [...el.childNodes].filter(n => n.nodeType === 3 && n.data.trim()).pop();
  const put = () => { const en = now === 'en'; document.documentElement.lang = en ? 'en' : 'zh-CN'; document.title = en ? 'Unruly Matter' : title;
    for (const el of document.querySelectorAll('[data-en]')) { const mixed = el.querySelector('svg,canvas,input') || el.id === 'how', n = mixed && words(el); el._zh ??= mixed ? n.data : el.innerHTML; const s = en ? el.dataset.en : el._zh; if (mixed) n.data = s; else el.innerHTML = s; }
    for (const el of document.querySelectorAll('[data-en-label]')) { el._zl ??= el.getAttribute('aria-label') ?? el.alt; const s = en ? el.dataset.enLabel : el._zl; if (el.tagName === 'IMG') el.alt = s; else el.setAttribute('aria-label', s); }
    for (const f of heard) f(); };
  document.querySelector('#lang').addEventListener('click', () => { now = now === 'en' ? 'zh' : 'en'; try { localStorage.setItem('quinn-lang', now); } catch {} try { const u = new URL(location.href); if (u.searchParams.has('lang')) { u.searchParams.set('lang', now); history.replaceState(null, '', u); } } catch {} put(); });
  put(); return { get en() { return now === 'en'; }, on: f => heard.push(f) };
})();
const T = (zh, en) => Lang.en ? en : zh;
