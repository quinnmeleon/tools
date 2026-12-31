// 地里埋着的石头：只存在这个浏览器里，不上传。最多 60 块，再多最早的就没了。
const Shelf = (() => { const MAX = 60; let mem = null;
  const db = new Promise(ok => { try { const q = indexedDB.open('gesture-fossil-2', 1); q.onupgradeneeded = () => q.result.createObjectStore('stones', { keyPath: 'id' }); q.onsuccess = () => ok(q.result); q.onerror = q.onblocked = () => { mem = new Map(); ok(null); }; } catch { mem = new Map(); ok(null); } });
  const run = async (mode, f) => { const d = await db; return new Promise((ok, no) => { const t = d.transaction('stones', mode), q = f(t.objectStore('stones')); t.oncomplete = () => ok(q.result); t.onerror = t.onabort = () => no(t.error); }); };
  const all = async () => { await db; return (mem ? [...mem.values()] : await run('readonly', s => s.getAll())).sort((a, b) => b.id - a.id); };
  const drop = async id => { await db; if (mem) mem.delete(id); else await run('readwrite', s => s.delete(id)); };
  return { all, drop, get lost() { return !!mem; }, async put(p) { await db; if (!mem) try { await run('readwrite', s => s.put(p)); } catch (e) { console.warn(e); mem = new Map((await all().catch(() => [])).map(o => [o.id, o])); } if (mem) mem.set(p.id, p); for (const o of (await all()).slice(MAX)) await drop(o.id); } };
})();
