'use strict';
// 素材池：索引、文件、经历，都在这个浏览器的 IndexedDB 里。库名和格式沿用 v0.1，旧素材还在。
const Pool = (() => {
  const NAME = 'quinn-odd-things-playground', STORES = ['pieces', 'blobs', 'activity', 'gates'], memory = Object.fromEntries(STORES.map(s => [s, new Map()]));
  let kept = true; const pieces = new Map();
  const connect = (name, stores) => new Promise((ok, no) => { try { const q = indexedDB.open(name, 1); q.onupgradeneeded = () => stores.forEach(s => q.result.createObjectStore(s)); q.onsuccess = () => ok(q.result); q.onerror = q.onblocked = () => no(q.error); } catch (e) { no(e); } });
  let db = connect(NAME, STORES).catch(() => { kept = false; return null; });
  const once = (d, stores, mode, work) => new Promise((ok, no) => { const t = d.transaction(stores, mode, mode === 'readwrite' ? { durability: 'strict' } : undefined), r = work(s => t.objectStore(s)); t.oncomplete = () => ok(r?.result); t.onerror = t.onabort = () => no(t.error || Error(T('存不进去', 'Could not save it'))); });
  // 手机切到后台再回来，连接有时会断。断了重新接上再来一次
  async function run(stores, mode, work) { const d = await db; if (!d) return work(s => ({ put: (v, k) => memory[s].set(k, v), delete: k => memory[s].delete(k), get: k => ({ result: memory[s].get(k) }), getAll: () => ({ result: [...memory[s].values()] }) }))?.result;
    try { return await once(d, stores, mode, work); } catch (e) { if (/Quota/.test(e?.name)) throw e; const n = await connect(NAME, STORES); db = Promise.resolve(n); return once(n, stores, mode, work); } }
  /** 刚吐出来、还没决定去处的，先放这里。另开一个库，旧素材的库不用动。 */
  const nest = (() => { let d = null; const go = async (mode, work) => { try { d ??= await connect(NAME + '-nest', ['nest']); return await once(d, ['nest'], mode, work); } catch (e) { if (/Quota/.test(e?.name)) throw e; d = await connect(NAME + '-nest', ['nest']); return once(d, ['nest'], mode, work); } };
    return { async put(id, o) { const buf = await o.blob.arrayBuffer(); return go('readwrite', s => s('nest').put({ ...o, id, blob: buf, type: o.blob.type }, id)); }, cut: id => go('readwrite', s => s('nest').delete(id)), async all() { return (await go('readonly', s => s('nest').getAll())).map(o => ({ ...o, blob: new Blob([o.blob], { type: o.type }) })); } }; })();
  const id = () => Array.from(crypto.getRandomValues(new Uint8Array(16)), v => v.toString(16).padStart(2, '0')).join('');
  const TYPES = { jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp', gif: 'image/gif', svg: 'image/svg+xml', avif: 'image/avif', heic: 'image/heic', mp4: 'video/mp4', m4v: 'video/mp4', mov: 'video/quicktime', webm: 'video/webm', mp3: 'audio/mpeg', wav: 'audio/wav', m4a: 'audio/mp4', aac: 'audio/aac', flac: 'audio/flac', ogg: 'audio/ogg' };
  const typeOf = (name, blob) => blob.type && blob.type !== 'application/octet-stream' ? blob.type.split(';')[0] : TYPES[name.split('.').pop().toLowerCase()] || 'application/octet-stream';
  const kind = p => { const k = p.type.split('/')[0]; return ['image', 'video', 'audio'].includes(k) ? k : 'file'; };
  const log = (what, data) => { const k = id(); return run(['activity'], 'readwrite', s => s('activity').put({ id: k, when: Date.now(), kind: what, ...data }, k)).catch(() => {}); };

  async function load() { for (const p of await run(['pieces'], 'readonly', s => s('pieces').getAll())) pieces.set(p.id, p); return kept; }
  /** 每件东西的来处：from 是一或两份上家，留名字，上家没了也说得出来。旧版只有 parentId。 */
  const parents = p => p.from || (p.parentId ? [{ id: p.parentId, name: p.sourceName || '' }] : []);
  const children = p => [...pieces.values()].filter(q => parents(q).some(f => f.id === p.id)).sort((a, b) => a.when - b.when);
  function free(name) { const names = new Set([...pieces.values()].map(p => p.name)); if (!names.has(name)) return name; const m = name.match(/^(.*?)(\.[^.]+)?$/); for (let i = 2; ; i++) { const n = `${m[1]} ${i}${m[2] || ''}`; if (!names.has(n)) return n; } }

  /** 存一件。先写文件再认账；浏览器存不下时只留在这次打开里，并如实标出来。 */
  async function add(blob, name, stage, more = {}) {
    const type = typeOf(name, blob), p = { id: id(), name: free(name), type, size: blob.size, stage, when: Date.now(), ...more }, file = new Blob([blob], { type });
    try { await run(['pieces', 'blobs'], 'readwrite', s => { s('blobs').put(file, p.id); s('pieces').put(p, p.id); }); navigator.storage?.persist?.().catch(() => {}); }
    catch { p.loose = true; memory.blobs.set(p.id, file); }
    pieces.set(p.id, p); return p;
  }
  async function change(p, patch) { Object.assign(p, patch); if (!p.loose) await run(['pieces'], 'readwrite', s => s('pieces').put(p, p.id)); }
  async function blob(p) { const b = memory.blobs.get(p.id) || await run(['blobs'], 'readonly', s => s('blobs').get(p.id)); if (!b) throw Error(T('这份文件读不到了', 'That file can no longer be read')); return b; }
  async function drop(p) { pieces.delete(p.id); memory.blobs.delete(p.id); if (!p.loose) await run(['pieces', 'blobs'], 'readwrite', s => { s('pieces').delete(p.id); s('blobs').delete(p.id); }); }
  const all = s => run([s], 'readonly', f => f(s).getAll());
  const put = (s, k, v) => run([s], 'readwrite', f => f(s).put(v, k));
  const cut = (s, k) => run([s], 'readwrite', f => f(s).delete(k));

  // —— 整池带走：一个不压缩的 zip，里面有 pool.json 和每份原文件；放回来就恢复
  const CRC = Uint32Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xEDB88320 ^ n >>> 1 : n >>> 1; return n >>> 0; });
  const crc = d => { let c = ~0; for (let i = 0; i < d.length; i++) c = CRC[(c ^ d[i]) & 255] ^ c >>> 8; return ~c >>> 0; };
  async function pack(tell = () => {}) {
    const list = [...pieces.values()], parts = [], dir = [], enc = new TextEncoder(); let at = 0;
    const index = { park: 2, pieces: list, activity: await all('activity'), gates: await all('gates') };
    const file = (name, data, whole) => { const n = enc.encode(name), sum = crc(data), h = new DataView(new ArrayBuffer(30)); h.setUint32(0, 0x04034b50, true); h.setUint16(4, 20, true); h.setUint16(6, 0x800, true); h.setUint16(12, 33, true); h.setUint32(14, sum, true); h.setUint32(18, data.length, true); h.setUint32(22, data.length, true); h.setUint16(26, n.length, true); parts.push(h.buffer, n, whole || new Blob([data])); // 用原来那份文件，不再抄一遍，池子大了内存才撑得住
     
      const e = new DataView(new ArrayBuffer(46)); e.setUint32(0, 0x02014b50, true); e.setUint16(4, 20, true); e.setUint16(6, 20, true); e.setUint16(8, 0x800, true); e.setUint16(14, 33, true); e.setUint32(16, sum, true); e.setUint32(20, data.length, true); e.setUint32(24, data.length, true); e.setUint16(28, n.length, true); e.setUint32(42, at, true); dir.push(e.buffer, n); at += 30 + n.length + data.length; };
    file('pool.json', enc.encode(JSON.stringify(index)));
    for (let i = 0; i < list.length; i++) { tell(i / list.length); const p = list[i], b = await blob(p); file(`${STAGES[p.stage]}/${p.id.slice(0, 6)} ${p.name.replace(/[\\/:*?"<>|]/g, '_')}`, new Uint8Array(await b.arrayBuffer()), b); }
    const size = dir.reduce((n, d) => n + (d.byteLength ?? d.length), 0), end = new DataView(new ArrayBuffer(22)); end.setUint32(0, 0x06054b50, true); end.setUint16(8, list.length + 1, true); end.setUint16(10, list.length + 1, true); end.setUint32(12, size, true); end.setUint32(16, at, true);
    if (at > 4e9) throw Error(T('整池超过 4 GB，请分件下载', 'The pool is over 4 GB. Please download things one by one')); return new Blob([...parts, ...dir, end.buffer], { type: 'application/zip' });
  }
  /** 是整池包就放回去，返回放回几件；不是就返回 null。已经有的不重复。 */
  async function unpack(zip) {
    const files = []; let at = 0; const dec = new TextDecoder();
    while (at + 30 <= zip.size) { const h = new DataView(await zip.slice(at, at + 30).arrayBuffer()); if (h.getUint32(0, true) !== 0x04034b50 || h.getUint16(8, true)) break; const n = h.getUint16(26, true), x = h.getUint16(28, true), z = h.getUint32(18, true), name = dec.decode(await zip.slice(at + 30, at + 30 + n).arrayBuffer()); files.push({ name, data: zip.slice(at + 30 + n + x, at + 30 + n + x + z) }); at += 30 + n + x + z; if (files.length === 1 && name !== 'pool.json') return null; }
    if (files[0]?.name !== 'pool.json') return null; let index; try { index = JSON.parse(await files[0].data.text()); } catch { return null; } if (!Array.isArray(index.pieces)) return null; let n = 0;
    for (let i = 0; i < index.pieces.length; i++) { const p = index.pieces[i], f = files[i + 1]; if (!f || typeof p?.id !== 'string' || pieces.has(p.id)) continue; const q = { ...p, name: String(p.name), type: String(p.type), stage: STAGES[p.stage] ? p.stage : 'raw', thumb: /^data:image\//.test(p.thumb || '') ? p.thumb : '' }; delete q.loose; const b = new Blob([f.data], { type: q.type }); await run(['pieces', 'blobs'], 'readwrite', s => { s('blobs').put(b, q.id); s('pieces').put(q, q.id); }); pieces.set(q.id, q); n++; }
    for (const a of index.activity || []) if (typeof a?.id === 'string') await put('activity', a.id, a); for (const g of index.gates || []) if (typeof g?.id === 'string') await put('gates', g.id, g); return n;
  }
  return { nest, load, add, change, blob, drop, all, put, cut, log, id, kind, typeOf, parents, children, pieces, pack, unpack, get kept() { return kept; } };
})();
