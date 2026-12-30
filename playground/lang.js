'use strict';
/* 中文和英文。默认中文；网址后面加 ?lang=en 直接开英文；选过的记在 localStorage 的 quinn-lang。
   脚本里的字都写成 T('中文', 'English')；index.html 里的字，英文写在同一个标签的 data-en（说明文字用 data-en-label、data-en-hint）。 */
const LANG = (() => { const ok = v => v === 'en' || v === 'zh' ? v : ''; const u = ok(new URLSearchParams(location.search).get('lang')); let s = ''; try { s = ok(localStorage.getItem('quinn-lang')); } catch {} return u || s || 'zh'; })();
const PAIR = new Map();
const T = (zh, en) => { en = en.replace(/’/g, "'").replace(/[“”]/g, '"').replace(/…/g, '...'); /* 弯引号会用到中文字体的全角字 */ PAIR.set(zh, en); PAIR.set(en, zh); return LANG === 'en' ? en : zh; };
const HAN = /[\u3400-\u9fff]/;
/** 以前存下的名字（设施、示例、玩法），换成现在这种语言的说法；不认得的照原样。 */
const again = s => typeof s === 'string' && HAN.test(s) === (LANG === 'en') && PAIR.get(s) || s;
const AND = T(' 和 ', ' and '), COMMA = T('、', ', '), STOP = T('，', ', ');
const inLang = url => { const u = new URL(url, location.href); if (LANG === 'en') u.searchParams.set('lang', 'en'); return u.href; };
function switchLang() { const to = LANG === 'en' ? 'zh' : 'en', u = new URL(location.href); try { localStorage.setItem('quinn-lang', to); u.searchParams.delete('lang'); } catch {} if (u.href === location.href || (() => { try { return localStorage.getItem('quinn-lang') !== to; } catch { return true; } })()) u.searchParams.set('lang', to); location.replace(u.href); }
if (LANG === 'en') {
  document.documentElement.lang = 'en'; document.title = 'Playground for Odd Things';
  for (const e of document.querySelectorAll('[data-en]')) { const n = [...e.childNodes].find(n => n.nodeType === 3 && n.data.trim()); if (n) n.data = e.dataset.en; }
  for (const e of document.querySelectorAll('[data-en-label]')) e.setAttribute('aria-label', e.dataset.enLabel);
  for (const e of document.querySelectorAll('[data-en-hint]')) e.placeholder = e.dataset.enHint;
}
