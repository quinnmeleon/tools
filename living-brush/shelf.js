// 每个人自己的图库，存在浏览器的 IndexedDB 里，不上传。浏览器不让存时，就只在这次打开时记着。
const Shelf = () => {
  let mem = null, last = 0;
  const db = new Promise((ok, no) => { try { const q = indexedDB.open('living-brush', 2); q.onupgradeneeded = e => { if (e.oldVersion < 1) q.result.createObjectStore('pics', { keyPath: 'id' }); q.result.createObjectStore('notes'); }; q.onsuccess = () => ok(q.result); q.onerror = q.onblocked = () => no(q.error); } catch (e) { no(e); } }).catch(() => { mem = new Map(); return null; });
  const run = async (mode, f, name = 'pics') => { const d = await db; if (!d) return null; return new Promise((ok, no) => { const t = d.transaction(name, mode), q = f(t.objectStore(name)); t.oncomplete = () => ok(q.result); t.onerror = t.onabort = () => no(t.error); }); };
  const shrink = (img, side, type, q) => new Promise((ok, no) => { const k = Math.min(1, side / Math.max(img.width, img.height)), c = document.createElement('canvas'), x = c.getContext('2d'); c.width = Math.max(1, Math.round(img.width * k)); c.height = Math.max(1, Math.round(img.height * k)); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.imageSmoothingQuality = 'high'; x.drawImage(img, 0, 0, c.width, c.height); c.toBlob(b => (b ? ok(b) : no(Error('empty'))), type, q); });
  return {
    kept: () => !mem,
    async add(file) { const url = URL.createObjectURL(file), img = new Image(); img.src = url; try { await img.decode(); const p = { id: (last = Math.max(Date.now(), last + 1)), pic: await shrink(img, 2400, 'image/jpeg', 0.93), thumb: await shrink(img, 320, 'image/jpeg', 0.85) };
      await db; if (!mem) try { await run('readwrite', s => s.put(p)); navigator.storage?.persist?.().catch(() => {}); return p.id; } catch (e) { console.warn(e); mem = new Map((await run('readonly', s => s.getAll()).catch(() => [])).map(o => [o.id, o])); } mem.set(p.id, p); return p.id; } finally { URL.revokeObjectURL(url); } },
    async list() { await db; return (mem ? [...mem.values()] : await run('readonly', s => s.getAll())).sort((a, b) => b.id - a.id); },
    async get(id) { await db; return (mem ? mem.get(id) : await run('readonly', s => s.get(id)))?.pic; },
    note: (k, v) => (v === undefined ? run('readonly', s => s.get(k), 'notes') : run('readwrite', s => s.put(v, k), 'notes')).catch(() => null), // 记一件小事，比如选过的文件夹
    async drop(id) { await db; if (mem) mem.delete(id); await run('readwrite', s => s.delete(id)).catch(() => {}); },
  };
};
