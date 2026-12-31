// 中 / EN。默认中文；网址带 ?lang=en 直接开英文（优先），自己点过的记在 quinn-lang，和其他工具共用。
// 页面和 main.js 里写中文，这里配英文。加了新字，两边都要有；英文不能重复，换回中文靠它找。怎么玩那一大段在 index.html 里两种都写好了。
const Lang = (() => {
  const EN = {
    '录好了。手机跟不上，原视频只录到前面一段。': 'Recorded. The device could not keep up, so the original video only covers the first part.', '录了两段：长了霉的，和没长霉的原视频。哪段没下载成，点它再存。': 'Two videos: the mouldy one and the untouched original. If either did not download, press it to save again.', '存长了霉的': 'Save the mouldy one', '存原视频': 'Save the original',
    '时间霉菌': 'Time Mold', '怎么玩': 'How to play', '收起': 'Close', '退出': 'Exit', '退出全屏': 'Leave full screen', '正在发霉的画面': 'The picture, going moldy', '切换语言': 'Switch language',
    '花纹': 'Pattern', '随它': 'Its choice', '菌褶': 'Gills', '年轮': 'Rings', '云芝': 'Turkey tail', '迷宫': 'Maze', '细胞': 'Cells', '霉': 'Fuzz', '纹理大小': 'Pattern size',
    '画面': 'Picture', '换画面': 'Change the picture', '示例影片': 'Sample clips', '放视频、照片': 'Open video or photo', '摄像头': 'Camera', '关摄像头': 'Camera off', '翻转': 'Flip',
    '影子': 'Shadows', '水母': 'Jellyfish', '雨水': 'Rain', '墨': 'Ink', '花': 'Flower',
    '生长快慢': 'Growth', '能记多久': 'Memory', '霉的颜色': 'Mold colour', '慢': 'Slow', '一般': 'Normal', '快': 'Fast',
    '种': 'Plant', '喂': 'Feed', '切': 'Cut', '拨': 'Turn', '停': 'Pause', '继续': 'Resume', '擦干净': 'Clear', '调一调': 'Adjust',
    '存图': 'Save image', '只存霉': 'Mold only', '录像': 'Record', '存到哪里': 'Save to…', '全屏': 'Full screen',
    '点画面，种一块霉。霉里面是刚才，外面是现在。': 'Tap to plant mold. Inside it is a moment ago, outside is now.',
    '按住一块霉不放，它会长得更快。': 'Press and hold a patch of mold. It grows faster.',
    '在霉上划一刀，把它切开。': 'Draw a line across the mold to cut it apart.',
    '按住一块霉左右拖，转它的时间。': 'Hold a patch and drag sideways to turn its time.',
    '按在霉上，左右拖。': 'Start on the mold, then drag sideways.',
    '在照片上种，长出来的是上一段视频。': 'Plant on the photo. The previous video grows out of it.',
    '霉还活着，里面装着上一段视频。': 'The mold is still alive, with the last video inside it.',
    '点一下，让它开始发霉。': 'Tap it to start the mold.',
    '用手去蹭霉试试，它会被你带走。': 'Brush the mold with your hand. It comes away with you.',
    '花纹让它自己挑。点画面，种一块看看。': 'The mold picks its own pattern now. Tap the picture to plant some.',
    '还没有霉。先用“种”点一下画面。': 'No mold yet. Choose Plant and tap the picture first.',
    '还没有霉。先种一点。': 'No mold yet. Plant some first.',
    '这不是视频，也不是照片。': 'That is neither a video nor a photo.',
    '这张照片打不开。换成 JPG 或 PNG 再试。': 'This photo won’t open. Try a JPG or PNG.',
    '这段视频浏览器打不开。换成 MP4（H.264）再试。': 'Your browser can’t open this video. Try an MP4 (H.264).',
    '示例没打开。点“放视频、照片”试试你自己的。': 'The sample didn’t load. Try a video or photo of your own.',
    '没有找到摄像头。': 'No camera found.',
    '摄像头没打开。看看浏览器有没有允许，或者先放一段视频。': 'The camera didn’t start. Check that your browser allows it, or open a video instead.',
    '这个浏览器打不开它。换新版 Chrome 或 Edge 试试。': 'This browser can’t run Time Mold. Try a recent Chrome or Edge.',
    '这个浏览器录不了。换新版 Chrome 或 Edge 试试。': 'This browser can’t record. Try a recent Chrome or Edge.',
    '显卡断了一下，刷新这一页就好。': 'The graphics card dropped out. Reload the page to carry on.',
    '没录到东西，再试一次。': 'Nothing was recorded. Try again.', '没有存下来，再试一次。': 'It didn’t save. Try again.',
    '这个文件夹用不了，换一个试试。': 'That folder can’t be used. Try another one.' };
  const ZH = Object.fromEntries(Object.entries(EN).map(([z, e]) => [e, z])), ask = new URLSearchParams(location.search).get('lang'), ok = v => v === 'zh' || v === 'en';
  let now = 'zh'; try { const v = localStorage.getItem('quinn-lang'); if (ok(v)) now = v; } catch {} if (ok(ask)) now = ask;
  const t = s => (now === 'en' ? EN[s] : ZH[s]) ?? s;
  const paint = () => {
    document.documentElement.lang = now === 'en' ? 'en' : 'zh-CN'; document.title = t(document.title);
    const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT); while (w.nextNode()) { const n = w.currentNode, s = n.data.trim(); if (s && !n.parentElement.closest('[data-l],script')) { const v = t(s); if (v !== s) n.data = v; } }
    for (const a of ['aria-label', 'title']) document.querySelectorAll(`[${a}]`).forEach(e => { const s = e.getAttribute(a), v = t(s); if (v !== s) e.setAttribute(a, v); }); };
  const swap = () => { now = now === 'en' ? 'zh' : 'en'; try { localStorage.setItem('quinn-lang', now); } catch {}
    if (ask) try { const u = new URL(location.href); u.searchParams.set('lang', now); history.replaceState(null, '', u); } catch {} paint(); };
  return { t, paint, swap, get en() { return now === 'en'; } };
})();
