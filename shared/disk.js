'use strict';
/* 录音、录像边录边写进这台设备的硬盘（浏览器自己的私有文件夹，OPFS），内存里不攒。录两小时也不会把手机撑崩，
   网页断了，写到哪留到哪。keep.js 和呼吸画笔的 tape.js 都用它。只在这台设备里，不上传。
     await Disk.ready()            这个浏览器行不行
     const w = Disk.open(名字)     w.push(blob) 接着往后写；await w.end() 交出整个文件（在硬盘上，不进内存）
     Disk.get(名字)  Disk.drop(名字)  Disk.list()   名字由你起，Disk.list 只给出没有人正在写的
   写不下去了（比如空间满了），后面的就留在内存里，end() 照样交出完整的一份；w.full 会变成 true。 */
const Disk = (() => {
  const DIR = 'tapes', code = `const open = {}; onmessage = async ({ data: m }) => { try { let r; const at = open[m.name];
    if (m.do === 'open') { const d = await (await navigator.storage.getDirectory()).getDirectoryHandle('${DIR}', { create: true }), h = await (await d.getFileHandle(m.name, { create: true })).createSyncAccessHandle(); h.truncate(0); open[m.name] = { h, n: 0 }; }
    else if (m.do === 'push') { const b = new Uint8Array(m.buf); let k = 0; while (k < b.length) { const w = at.h.write(k ? b.subarray(k) : b, { at: at.n + k }); if (!w) throw Error('full'); k += w; } at.n += b.length; at.h.flush(); }
    else if (m.do === 'end' && at) { delete open[m.name]; at.h.truncate(at.n); at.h.flush(); at.h.close(); r = at.n; }
    postMessage({ id: m.id, r }); } catch (e) { postMessage({ id: m.id, bad: String(e?.message || e) }); } };`;
  let worker = null, id = 0, able = null; const wait = new Map();
  const ask = (m, move = []) => new Promise((ok, no) => { m.id = ++id; wait.set(m.id, [ok, no]); worker.postMessage(m, move); });
  const wake = () => { if (worker) return; worker = new Worker(URL.createObjectURL(new Blob([code], { type: 'text/javascript' }))); worker.onmessage = ({ data }) => { const w = wait.get(data.id); wait.delete(data.id); data.bad ? w?.[1](Error(data.bad)) : w?.[0](data.r); }; worker.onerror = e => { console.warn(e.message); for (const w of wait.values()) w[1](Error('worker')); wait.clear(); }; };
  const dir = async () => (await navigator.storage.getDirectory()).getDirectoryHandle(DIR, { create: true });
  const ready = () => (able ??= (async () => { const probe = 'probe-' + Date.now() + Math.random(); try { if (!navigator.storage?.getDirectory || !window.Worker) return false; wake(); const go = (async () => { await ask({ do: 'open', name: probe }); await ask({ do: 'push', name: probe, buf: new Uint8Array([1]).buffer }); await ask({ do: 'end', name: probe }); await (await dir()).removeEntry(probe); return true; })(); return await Promise.race([go, new Promise(r => setTimeout(() => r(false), 5000))]); } catch (e) { console.warn(e); return false; } })());
  // 正在写的那份上着锁。别的网页看到锁着，就知道它没断
  const lock = n => (navigator.locks ? new Promise(ok => { navigator.locks.request('disk-' + n, { ifAvailable: true }, l => (l ? new Promise(r => ok(r)) : ok(null))).catch(() => ok(() => {})); }) : Promise.resolve(() => {}));
  const get = async name => (await (await dir()).getFileHandle(name)).getFile(), drop = async name => { try { await (await dir()).removeEntry(name); } catch (e) { if (e?.name !== 'NotFoundError') console.warn(e); } };
  const list = async () => { const out = []; try { for await (const [name, h] of (await dir()).entries()) { if (h.kind !== 'file' || name.startsWith('probe-')) continue; const free = await lock(name); if (!free) continue; try { const f = await h.getFile(); out.push({ name, size: f.size, at: f.lastModified }); } catch {} free(); } } catch (e) { console.warn(e); } return out.sort((a, b) => b.at - a.at); };
  const open = name => { const rest = []; let free = null, bytes = 0, bad = false, line = (async () => { free = await lock(name); if (!(await ready())) throw Error('no disk'); await ask({ do: 'open', name }); })().catch(e => { console.warn(e); bad = true; });
    return { name, get full() { return bad; }, get bytes() { return bytes; },
      push(b) { if (!b?.size) return; bytes += b.size; line = line.then(async () => { if (bad) { rest.push(b); return; } try { const buf = await b.arrayBuffer(); await ask({ do: 'push', name, buf }, [buf]); } catch (e) { console.warn(e); bad = true; rest.push(b); } }); },
      /** 写完。type 给最后的文件用。 */
      async end(type = '') { await line; let f = null; try { const n = await ask({ do: 'end', name }); if (n) f = await get(name); else await drop(name); } catch (e) { if (worker) console.warn(e); } free?.(); return new Blob([...(f ? [f] : []), ...rest], { type }); } }; };
  return { ready, open, get, drop, list };
})();
