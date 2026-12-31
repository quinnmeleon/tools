'use strict';
// 两种玩法共用一张画、一排按钮。切换时，画跟着过去，接着玩。
{
  const MODES = { move: Move, again: Again }, HELLO = { move: PICTURE_MOVE, again: PICTURE_AGAIN }; let name = 'move', mine = false;
  const now = () => MODES[name], touched = () => mine || now().step > 0 && worked, demo = n => { const i = new Image(); i.onload = () => { if (!mine && name === n) MODES[n].demo(i); }; i.src = HELLO[n]; };
  let worked = false; // 开场自己动的那几步不算，人碰过才算
  const mark = e => { if (e.target.closest('nav,#strip,#c')) { worked = true; K.dirty(); } }; addEventListener('click', mark, true); addEventListener('change', mark, true);
  function to(n) { if (n === name) return; const old = now(), carry = touched(), v = old.img; old.leave(); K.fresh(); old.film.live = false; old.film.clear(); MODES[n].film.live = true; let c = null; if (carry && v) { c = Kit.board(); c.width = v.width; c.height = v.height; c.getContext('2d').drawImage(v, 0, 0); mine = true; }
    name = n; document.body.dataset.mode = n; $$('[data-to]').forEach(b => b.setAttribute('aria-pressed', b.dataset.to === n)); if (c) now().take(c); else demo(n); }
  $$('[data-to]').forEach(b => { b.onclick = () => to(b.dataset.to); });
  $('#go').onclick = () => { const m = now(); m.on ? m.stop() : m.go(); }; $('#dice').onclick = () => now().dice(); $('#again').onclick = () => { K.fresh(); now().reset(); }; $('#c').onclick = e => now().pick?.(e);
  $('#k-now').onclick = async () => { const m = now(); await Promise.race([K.now(), new Promise(r => setTimeout(r, 2500))]); Kit.give(await Kit.png(await m.now()), m.title(), 'png'); }; $('#k-film').onclick = () => now().movie();
  addEventListener('keydown', e => { if (e.code === 'Space' && !e.target.closest('button,input')) { e.preventDefault(); worked = true; $('#go').click(); } }); addEventListener('pagehide', () => now().leave());
  Kit.start({ take: i => { K.fresh(); mine = true; K.dirty(); now().take(i); }, redraw: () => now().redraw() });
  const mode = n => { name = n; document.body.dataset.mode = n; $$('[data-to]').forEach(b => b.setAttribute('aria-pressed', b.dataset.to === n)); for (const k in MODES) MODES[k].film.live = k === n; };
  Object.assign(Saved, { skip: () => mine || worked, film: { sync: () => now().film.sync(), clear: () => now().film.clear(), restore: r => { Saved.reel = r; } },
    pack: () => { if (!mine && !worked) return null; const q = now().pack(); return q && { ...q, data: { mode: name, mine, ...q.data } }; },
    open: async ({ data: d, parts }) => { now().leave(); now().film.clear(); worked = true; mode(d.mode); mine = d.mine; now().film.restore(Saved.reel); await now().open(d, parts); },
    fresh: () => { mine = worked = false; now().leave(); demo(name); } });
  Again.film.live = false; K.begin().then(on => { if (!on && !mine && !worked) demo(name); });
  window.dice = { K, Move, Again, get mode() { return name; } };
}
