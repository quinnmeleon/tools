// 标本册：存在这个浏览器里（IndexedDB），不上传。浏览器不让存时，只在这次打开时记着。
const Shelf = () => {
  let mem = null;
  const connect = () => new Promise((ok, no) => { try { const q = indexedDB.open('micro-digs', 1); q.onupgradeneeded = () => q.result.createObjectStore('finds', { keyPath: 'id' }); q.onsuccess = () => ok(q.result); q.onerror = q.onblocked = () => no(q.error); } catch (e) { no(e); } });
  let db = connect().catch(() => { mem = new Map(); return null; });
  const once = async (mode, f) => { const d = await db; return new Promise((ok, no) => { const t = d.transaction('finds', mode, mode === 'readwrite' ? { durability: 'strict' } : undefined), q = f(t.objectStore('finds')); t.oncomplete = () => ok(q.result); t.onerror = t.onabort = () => no(t.error); }); };
  // 手机切到后台再回来，连接有时会断。断了重新接上再来一次，别就此不存了
  const run = async (mode, f) => { try { return await once(mode, f); } catch (e) { if (/Quota/.test(e?.name)) throw e; const d = await connect(); db = Promise.resolve(d); return once(mode, f); } };
  return {
    kept: () => !mem,
    async list() { await db; return (mem ? [...mem.values()] : await run('readonly', s => s.getAll())).sort((a, b) => b.id - a.id); },
    async put(f) { await db; if (!mem) try { await run('readwrite', s => s.put(f)); navigator.storage?.persist?.().catch(() => {}); return; } catch (e) { mem = new Map((await run('readonly', s => s.getAll()).catch(() => [])).map(o => [o.id, o])); } mem.set(f.id, f); },
    async drop(id) { await db; if (mem) mem.delete(id); else await run('readwrite', s => s.delete(id)); },
  };
};
