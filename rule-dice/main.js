'use strict';
// 两种玩法共用一张画、一排按钮。切换时，画跟着过去，接着玩。
{
  const MODES = { move: Move, again: Again }, HELLO = { move: PICTURE_MOVE, again: PICTURE_AGAIN }; let name = 'move', mine = false;
  const now = () => MODES[name], touched = () => mine || now().step > 0 && worked, demo = n => { const i = new Image(); i.onload = () => { if (!mine && name === n) MODES[n].demo(i); }; i.src = HELLO[n]; };
  let worked = false; // 开场自己动的那几步不算，人碰过才算
  const mark = e => { if (e.target.closest('nav,#strip,#c')) worked = true; }; addEventListener('click', mark, true); addEventListener('change', mark, true);
  function to(n) { if (n === name) return; const old = now(), carry = touched(), v = old.img; old.leave(); let c = null; if (carry && v) { c = Kit.board(); c.width = v.width; c.height = v.height; c.getContext('2d').drawImage(v, 0, 0); mine = true; }
    name = n; document.body.dataset.mode = n; $$('[data-to]').forEach(b => b.setAttribute('aria-pressed', b.dataset.to === n)); if (c) now().take(c); else demo(n); }
  $$('[data-to]').forEach(b => { b.onclick = () => to(b.dataset.to); });
  $('#go').onclick = () => { const m = now(); m.on ? m.stop() : m.go(); }; $('#dice').onclick = () => now().dice(); $('#again').onclick = () => now().reset(); $('#c').onclick = e => now().pick?.(e);
  $('#k-now').onclick = async () => { const m = now(); Kit.give(await Kit.png(await m.now()), m.title(), 'png'); }; $('#k-film').onclick = () => now().movie();
  addEventListener('keydown', e => { if (e.code === 'Space' && !e.target.closest('button,input')) { e.preventDefault(); worked = true; $('#go').click(); } }); addEventListener('pagehide', () => now().leave());
  Kit.start({ take: i => { mine = true; now().take(i); }, redraw: () => now().redraw() }); demo('move');
  window.dice = { Move, Again, get mode() { return name; } };
}
