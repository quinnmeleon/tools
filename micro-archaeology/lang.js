// 中英文。默认中文；?lang=en 直接开英文；选过的记在 quinn-lang。加了新的字，这里也要加一行。
let EN = false; const L = (zh, en) => (EN ? en : zh);
const Lang = (() => {
  const W = [
    ['微观考古', 'Micro-Archaeology'], ['世界', 'World'], ['标本册', 'Specimens'], ['怎么玩', 'How to play'], ['放一张照片', 'Add a photo'], ['圈', 'Circle'], ['移动', 'Move'], ['缩小', 'Zoom out'], ['放大', 'Zoom in'],
    ['地面。滚轮放大，按住画一圈取样', 'The ground. Scroll to zoom in, hold and draw a circle to take a sample'], ['标本', 'Specimen'], ['名字', 'Name'], ['名字，不起也行', 'Name it, or don’t'], ['是同一种', 'Same species'],
    ['放进世界', 'Put it in the world'], ['换个长法', 'Grow it differently'], ['放回去', 'Put it back'], ['存透明底图', 'Save cut-out'], ['存标本图', 'Save plate'], ['丢掉', 'Throw away'], ['真的丢掉', 'Really throw it away'], ['关上', 'Close'],
    ['标本住的地方。拖一只放到另一只身上', 'Where the specimens live. Drag one onto another'], ['再去挖一块', 'Dig another'], ['把这里当成新地面', 'Use this as new ground'], ['天黑', 'Nightfall'], ['天亮', 'Daylight'], ['存成一张图', 'Save as image'], ['这里还没有东西。去地面上圈一块，它会掉到这里来。', 'Nothing lives here yet. Circle a patch of ground and what grows will land here.'],
    ['每只分开存', 'Save each one'], ['整册一张图', 'All on one sheet'], ['回到地面', 'Back to the ground'], ['还是空的。回到地面，圈一块试试。', 'Still empty. Go back to the ground and circle a patch.'],
    ['走进去', 'Walk in'], ['照片是一片地面。滚轮（手机用两根手指）放大，可以一直放大，越往里地形越陌生。', 'The photo is a piece of ground. Scroll to zoom in, or pinch on a phone. It never runs out, and the terrain gets stranger the deeper you go.'],
    ['圈一块', 'Circle a patch'], ['按住画一圈，松手，它就从这一块里长出来。圈得圆、圈得长、圈到裂缝、圈到平的地方，长出来的都不一样。一共十一种骨架，标本册会记你见过几种。', 'Hold, draw a loop and let go. Something grows out of that patch. A round loop, a long one, a crack or a flat spot all give different things. There are eleven body plans, and the specimen book counts how many you have met.'],
    ['认出它', 'Recognise it'], ['足是那一块里的裂纹，表皮是那一块的像素，没有另外画的零件。不满意就换个长法，或者放回去。', 'The legs are cracks from that patch and the skin is its own pixels. No part is drawn separately. If you don’t like it, grow it differently or put it back.'],
    ['它们都掉到同一个地方：虫会爬，蛾会飞，贝壳堆着，来得早的慢慢被土埋住。敲一下地面，它们会跑开。天黑以后，它们会自己发光。拿起一只放到另一只身上，会长出一只新的。堆满了，就把这里当成新地面，再走进去挖。', 'They all end up in the same place. Bugs crawl, moths fly, shells pile up, and the oldest are slowly buried. Tap the ground and they scatter. After nightfall they glow. Drop one onto another and a new one grows. When it gets crowded, use the whole place as new ground and dig again.'],
    ['照片和标本都只在你这个浏览器里，不会上传；清掉浏览器数据，标本册也会没有，喜欢的记得存图。', 'Photos and specimens stay in this browser and are never uploaded. Clearing your browser data clears the specimens too, so save the ones you love.'],
    ['存图：刚长出来的那一页就有“存透明底图”和“存标本图”；世界里点一只，或者打开标本册，也能存。透明底的能直接拿去拼贴。标本册最上面可以把每一只分开、一次全存下来。', 'To save a picture, use “Save cut-out” or “Save plate” as soon as something grows, tap one in the world, or open the specimen book. Cut-outs have a transparent background, ready for collage. “Save each one” in the book saves them all at once, as separate images.'],
    ['收过的东西，以后可能在别的照片里又冒出来，你说是同一种，它就照原来的样子再长一次。', 'Something you have kept may turn up again in another photo. Say it is the same species and it grows again in its old shape.'], ['一开始的五张照片来自 Pexels（免费可用）。', 'The five starting photos are from Pexels (free to use).'],
    ['长按图片，存到手机', 'Press and hold the image to save it'], ['要存的图', 'Image to save'], ['冰', 'Ice'], ['黑岩', 'Black rock'], ['裂地', 'Cracked earth'], ['木头', 'Wood'], ['石子', 'Pebbles'],
  ], to = new Map(W), from = new Map(W.map(([a, b]) => [b, a])), swap = s => { const t = s.trim(), r = (EN ? to : from).get(t); return r ? s.replace(t, () => r) : s; };
  const paint = () => { // 只换上面列着的字；标本的名字不碰
    document.documentElement.lang = L('zh-CN', 'en'); document.title = swap(document.title); const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT); while (w.nextNode()) { const n = w.currentNode; if (n.parentElement.closest('#grid,script')) continue; const s = swap(n.data); if (s !== n.data) n.data = s; }
    for (const e of document.querySelectorAll('[aria-label],[placeholder],[title],[alt]')) if (!e.closest('#grid')) for (const a of ['aria-label', 'placeholder', 'title', 'alt']) { const v = e.getAttribute(a); if (v && swap(v) !== v) e.setAttribute(a, swap(v)); } };
  const q = new URLSearchParams(location.search).get('lang'); let kept = null; try { kept = localStorage.getItem('quinn-lang'); } catch (e) { /* 存不了就算了 */ } EN = (q === 'en' || q === 'zh' ? q : kept) === 'en'; if (EN) paint();
  return { swap, word: zh => (EN ? to.get(zh) || zh : zh), flip() { EN = !EN; try { localStorage.setItem('quinn-lang', EN ? 'en' : 'zh'); } catch (e) { /* 同上 */ } try { const u = new URL(location.href); if (u.searchParams.has('lang')) { u.searchParams.set('lang', EN ? 'en' : 'zh'); history.replaceState(null, '', u); } } catch (e) { /* 有的地方不让改网址 */ } paint(); } };
})();
// 没起名的标本存的是“无名 3”，英文时显示成 Unnamed 3
const nameOf = n => (EN ? (n || '').replace(/^无名 (\d+)$/, 'Unnamed $1') : n);
