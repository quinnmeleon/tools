// 自动存：边画边把线写进这个浏览器的 IndexedDB。网页闪退、刷新、关掉，再打开画还在。
// 每张画一个编号 sid。线的点切成一段一段存，画长了也只写新长出来的那一段。留最近两张：现在这张和上一张。
const Keep = () => {
  const CH = 512, STORES = ['sheets', 'lines', 'dots', 'files', 'made']; let db = null, same = '', sid = 0, let_go = null, uid = 0, had = new Set(), last = Promise.resolve();
  const req = q => new Promise((ok, no) => { q.onsuccess = () => ok(q.result); q.onerror = () => no(q.error); }), done = t => new Promise((ok, no) => { t.oncomplete = () => ok(true); t.onabort = t.onerror = () => no(t.error || Error('abort')); });
  const span = (...k) => IDBKeyRange.bound(k, [...k, []]), tx = (s, m) => db.transaction(s, m);
  // 同一张画只许一个网页开着，免得两边互相盖掉
  const hold = n => { if (!navigator.locks) return Promise.resolve(() => {}); return new Promise(ok => { try { navigator.locks.request('breath-brush-' + n, { ifAvailable: true }, l => { if (!l) { ok(null); return; } return new Promise(r => ok(r)); }).catch(() => ok(() => {})); } catch { ok(() => {}); } }); };
  const wipe = n => { const t = tx(STORES, 'readwrite'); t.objectStore('sheets').delete(n); t.objectStore('files').delete(n); t.objectStore('files').delete(n + '/look'); t.objectStore('made').delete(n); t.objectStore('lines').delete(span(n)); t.objectStore('dots').delete(span(n)); return done(t); };
  const all = async () => (db ? (await req(tx('sheets').objectStore('sheets').getAll())).sort((a, b) => b.at - a.at) : []);
  const prune = async () => { let spare = 1; for (const s of await all()) { if (s.sid === sid || (s.n && spare-- > 0)) continue; const free = await hold(s.sid); if (free) { await wipe(s.sid).catch(() => {}); free(); } } };
  const use = async (n, free) => { let_go?.(); sid = n; let_go = free; };
  const self = {
    get on() { return !!db; }, get sid() { return sid; },
    async start() { try { const q = indexedDB.open('breath-brush', 1); q.onupgradeneeded = () => STORES.forEach(s => q.result.createObjectStore(s)); db = await Promise.race([req(q), new Promise((_, no) => setTimeout(() => no(Error('slow')), 4000))]); db.onversionchange = () => db.close(); } catch (e) { console.warn(e); db = null; } self.fresh(); },
    /** 开一张新的。旧的那张留着。 */
    fresh() { const n = Math.max(Date.now(), sid + 1); had = new Set(); let_go?.(); let_go = null; sid = n; if (db) hold(n).then(f => { if (sid === n) let_go = f; else f?.(); }); },
    /** 上一张还在的画：[最新的, …]，不算现在这张。 */
    async others() { try { return (await all()).filter(s => s.n && s.sid !== sid); } catch { return []; } },
    /** 把还没存的线写下去。一次写要么全成，要么全不算。 */
    save({ lines, ...sheet }) {
      if (!db) return Promise.resolve(false); const as = JSON.stringify([sid, sheet]); if (as === same && lines.length === had.size && lines.every(l => had.has(l.id) && !l.touched && l.kept === l.x.length)) return last; same = as; let t; /* 没有变就不写，也不算“刚画过” */ try { t = tx(['sheets', 'lines', 'dots'], 'readwrite'); } catch (e) { return Promise.reject(e); } const L = t.objectStore('lines'), P = t.objectStore('dots'), now = new Set(), wrote = [];
      for (const l of lines) { l.id ??= ++uid; now.add(l.id); const n = l.x.length; if (n < 2 || (l.kept === n && !l.touched)) continue;
        for (let c = l.touched ? 0 : Math.floor((l.kept || 0) / CH); c * CH < n; c++) { const a = c * CH, m = Math.min(CH, n - a), d = new Float32Array(5 * m); for (let i = 0; i < m; i++) { d[i] = l.x[a + i]; d[m + i] = l.y[a + i]; d[2 * m + i] = l.e[a + i]; d[3 * m + i] = l.o[a + i]; d[4 * m + i] = l.t[a + i]; } P.put(d, [sid, l.id, c]); }
        L.put({ seed: l.seed, many: l.many, ink: l.ink, pale: l.pale, turn: l.turn, n }, [sid, l.id]); l.kept = n; l.touched = false; wrote.push(l); }
      for (const id of had) if (!now.has(id)) { L.delete([sid, id]); P.delete(span(sid, id)); }
      const was = had; had = now; t.objectStore('sheets').put({ ...sheet, sid, at: Date.now(), n: lines.length }, sid);
      return (last = done(t).catch(e => { same = ''; wrote.forEach(l => (l.kept = 0)); had = new Set([...was, ...now]); throw e; })); },
    /** 打开一张存过的画。别的网页正开着它就打不开，返回 null。 */
    async load(n, wait = 0) {
      let free = await hold(n); for (const end = Date.now() + wait; !free && Date.now() < end;) { await new Promise(r => setTimeout(r, 250)); free = await hold(n); } // 刚闪退的网页，要过一会儿才松手
      if (!free) return null;
      try { await last.catch(() => {}); const t = tx(['sheets', 'lines', 'dots', 'files']), q = [t.objectStore('sheets').get(n), t.objectStore('lines').getAllKeys(span(n)), t.objectStore('lines').getAll(span(n)), t.objectStore('dots').getAllKeys(span(n)), t.objectStore('dots').getAll(span(n)), t.objectStore('files').get(n), t.objectStore('files').get(n + '/look')], [sheet, ids, metas, keys, dots, file, look] = await Promise.all(q.map(req)); if (!sheet) throw Error('gone');
        const lines = ids.map(([, id], i) => { const m = metas[i], a = () => new Float32Array(m.n); uid = Math.max(uid, id); return { ...m, id, x: a(), y: a(), e: a(), o: a(), t: a(), s: a(), kept: m.n, done: true, fixed: true, air: 0 }; }), by = new Map(lines.map(l => [l.id, l]));
        keys.forEach(([, id, c], i) => { const l = by.get(id), d = dots[i], m = d.length / 5, at = c * CH; if (!l || at + m > l.n) return; ['x', 'y', 'e', 'o', 't'].forEach((k, j) => l[k].set(d.subarray(j * m, (j + 1) * m), at)); });
        for (const l of lines) { for (let i = 1; i < l.n; i++) l.s[i] = l.s[i - 1] + Math.hypot(l.x[i] - l.x[i - 1], l.y[i] - l.y[i - 1]); delete l.n; }
        await use(n, free); had = new Set(lines.map(l => l.id)); return { ...sheet, lines, file, look };
      } catch (e) { free(); throw e; } },
    async file(f) { if (!db) return; const n = sid, t = tx('files', 'readwrite'); t.objectStore('files').put(f, n); return done(t); },
    /** 整张图，配着每条线画到了哪里。很长的画重新打开时先贴它，不用全部重画。 */
    async look(n, v) { if (!db || n !== sid) return; const t = tx('files', 'readwrite'); t.objectStore('files').put(v, n + '/look'); return done(t); },
    /** 做好的视频也留一份，下载没成还能再拿。 */
    async made(v) { if (!db) return; const n = sid, t = tx('made', 'readwrite'), s = t.objectStore('made'); if (!v) return req(s.get(n)); s.clear(); s.put(v, n); return done(t); },
    prune: () => (db ? prune().catch(() => {}) : null),
    async room() { for (const s of await self.others()) { const f = await hold(s.sid); if (f) { await wipe(s.sid).catch(() => {}); f(); } } if (db) { const t = tx('made', 'readwrite'); t.objectStore('made').clear(); await done(t).catch(() => {}); } }, // 地方不够了：先让出上一张和旧视频
  };
  return self;
};
