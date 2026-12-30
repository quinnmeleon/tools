// 中英切换。默认中文；网址加 ?lang=en 直接打开英文；手动选过就记在 quinn-lang 里，网址优先。
// 改字：左边是页面上的中文（要和页面里一模一样），右边是英文。
const EN = {
  "活体画笔": "Living Brush",
  "画布": "Canvas",
  "刺的大小": "Spine size",
  "全身长满": "Cover it all",
  "拔掉": "Pluck them",
  "折在哪里": "Fold position",
  "我的库": "Library",
  "收起": "Close",
  "存视频": "Save video",
  "不用": "No thanks",
  "画": "Draw",
  "刺": "Spines",
  "分": "Split",
  "抽": "Pull",
  "烂": "Rot",
  "对折": "Fold",
  "开花": "Bloom",
  "停": "Pause",
  "慢慢变": "Slow",
  "快变": "Fast",
  "撤一笔": "Undo",
  "随便来一张": "Surprise me",
  "变回原样": "Restore",
  "白纸": "Blank",
  "存图": "Save",
  "存到哪里": "Save to…",
  "这个浏览器画不了。换新版 Chrome、Edge 或 Safari 就行。": "This browser can’t run it. A recent Chrome, Edge or Safari will.",
  "画：铅笔。画上去的线会成为它身体的一部分。": "Draw: a pencil. Every line you add becomes part of its body.",
  "抽：按住一处拖，把笔触拉长。松手后它会慢慢缩回去。": "Pull: press and drag to stretch the marks. Let go and they creep back.",
  "分：按住一处往外拖，那一块会拉长、收腰，分成两个。": "Split: press and drag outwards. That part stretches, pinches at the waist and becomes two.",
  "烂：碰哪里，哪里开始烂，沿着笔触传开，之后会长好。": "Rot: it starts where you touch, spreads along the marks, then heals.",
  "刺：沿着边缘刷过去，刺会立起来。大小随时能改。": "Spines: brush along an edge and they stand up. You can resize them at any time.",
  "画点什么，它会活过来。": "Draw something. It will come alive.",
  "这张图打不开。": "This image won’t open.",
  "放图进来": "Add images",
  "第 {0} 张": "Image {0}",
  "删掉": "Delete",
  "删掉第 {0} 张": "Delete image {0}",
  "确定删": "Confirm delete",
  "开始那张": "The first drawing",
  "你的图只存在这台设备的这个浏览器里，别人看不到。": "Your images stay in this browser on this device. Nobody else can see them.",
  "这里存不住图，关掉网页就没了。": "This browser can’t keep images. They disappear when you close the page.",
  "这不是图片。": "That isn’t an image.",
  "有 {0} 张打不开。换成 JPG 或 PNG 再试。": "{0} couldn’t be opened. Try JPG or PNG.",
  "存到：{0}": "Saving to: {0}",
  "以后图和视频都直接存进“{0}”。": "Images and videos will now go straight into “{0}”.",
  "这个文件夹用不了，换一个试试。": "That folder can’t be used. Try another one.",
  "没有存下来，再点一次试试。": "It wasn’t saved. Try once more.",
  "存好了：{0} / {1}": "Saved: {0} / {1}",
  "没能存进“{0}”，这次改成下载。": "Couldn’t save into “{0}”, so it was downloaded instead.",
  "变化的过程也存成视频吗？{0} 秒": "Save how it changed as a video too? {0} s",
  "正在做视频 {0}%": "Making the video {0}%",
  "做好了": "Done",
  "这个浏览器做不了视频。换新版 Chrome 或 Edge 试试。": "This browser can’t make videos. Try a recent Chrome or Edge.",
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
