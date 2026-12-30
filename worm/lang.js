// 中英切换。默认中文；网址加 ?lang=en 直接打开英文；手动选过就记在 quinn-lang 里，网址优先。
// 改字：左边是页面上的中文（要和页面里一模一样），右边是英文。
const EN = {
  "桌面上的虫": "Desktop Bug",
  "一只史前模样的虫，肚子是玻璃的，里面是一个小世界": "A prehistoric-looking bug with a glass belly and a small world inside it",
  "打开它的世界": "Open its world",
  "可以拖它、点它、右键它。双击它，打开它肚子里的世界。": "Drag it, click it, right-click it. Double-click to open the world in its belly.",
  "人工生命世界": "Artificial Life",
  "很小": "XS",
  "小": "S",
  "中": "M",
  "大": "L",
  "很大": "XL",
  "打开它的世界（双击也行）": "Open its world (or double-click)",
  "喂它": "Feed it",
  "叫醒它": "Wake it up",
  "哄它睡觉": "Put it to sleep",
  "叫它过来": "Call it over",
  "继续走": "Keep walking",
  "停下来": "Stay still",
  "大小": "Size",
  "图片没载到，刷新再试。": "The pictures didn’t load. Refresh and try again.",
};
const Lang = (() => {
  const from = new URLSearchParams(location.search).get('lang'), ok = l => l === 'zh' || l === 'en';
  let kept = null; try { kept = localStorage.getItem('quinn-lang'); } catch {}
  let now = ok(from) ? from : ok(kept) ? kept : 'zh';
  const words = [], heard = [];
  // T('中文 {0}', 值)：按现在的语言给出一句话
  const T = (zh, ...v) => (now === 'en' ? EN[zh] ?? zh : zh).replace(/\{(\d)\}/g, (_, i) => v[i]);
  const paint = () => {
    document.documentElement.lang = now === 'en' ? 'en' : 'zh-CN';
    for (const [set, zh] of words) set(T(zh));
    document.querySelectorAll('.lang button').forEach(b => b.setAttribute('aria-pressed', b.dataset.lang === now));
  };
  const pick = l => {
    if (l === now) return; now = l;
    try { localStorage.setItem('quinn-lang', l); } catch {}
    try { const u = new URL(location.href); if (l === 'en') u.searchParams.set('lang', 'en'); else u.searchParams.delete('lang'); history.replaceState(null, '', u); } catch {}
    paint(); heard.forEach(f => f(l));
  };
  // 记下页面上写死的中文
  const walk = document.createTreeWalker(document.documentElement, NodeFilter.SHOW_TEXT);
  for (let n; (n = walk.nextNode());) { const zh = n.data.trim(); if (EN[zh] && !n.parentNode.closest('script,style,.lang')) words.push([s => (n.data = s), zh]); }
  document.querySelectorAll('[aria-label]').forEach(e => { const zh = e.getAttribute('aria-label'); if (EN[zh]) words.push([s => e.setAttribute('aria-label', s), zh]); });
  document.querySelectorAll('.lang button').forEach(b => b.addEventListener('click', () => pick(b.dataset.lang)));
  paint();
  // to：给自己别的网页带上语言
  return { T, on: f => heard.push(f), get now() { return now; }, to: u => u + (u.includes('?') ? '&' : '?') + 'lang=' + now };
})(), T = Lang.T;
