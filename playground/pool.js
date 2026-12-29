// The index, binary objects and activity are separate stores in one local database.
const PoolStore = (() => {
  const dbName = 'quinn-odd-things-playground';
  const stores = ['pieces', 'blobs', 'activity', 'gates'];
  const memory = Object.fromEntries(stores.map(name => [name, new Map()]));
  let local = true;

  const open = new Promise(resolve => {
    try {
      const request = indexedDB.open(dbName, 1);
      request.onupgradeneeded = () => {
        for (const name of stores) request.result.createObjectStore(name);
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = request.onblocked = () => { local = false; resolve(null); };
    } catch {
      local = false;
      resolve(null);
    }
  });

  async function read(store, key) {
    const db = await open;
    if (!db) return key === undefined ? [...memory[store].values()] : memory[store].get(key);
    return new Promise((resolve, reject) => {
      const tx = db.transaction(store, 'readonly');
      const bucket = tx.objectStore(store);
      const result = key === undefined ? bucket.getAll() : bucket.get(key);
      tx.oncomplete = () => resolve(result.result);
      tx.onabort = () => reject(tx.error);
    });
  }

  async function write(entries) {
    const db = await open;
    if (!db) {
      for (const [store, key, value] of entries) memory[store].set(key, value);
      return;
    }
    return new Promise((resolve, reject) => {
      const tx = db.transaction([...new Set(entries.map(([store]) => store))], 'readwrite');
      for (const [store, key, value] of entries) tx.objectStore(store).put(value, key);
      tx.oncomplete = resolve;
      tx.onabort = () => reject(tx.error);
    });
  }

  function record(kind, data) {
    const id = newId();
    return ['activity', id, { id, when: Date.now(), kind, ...data }];
  }

  function addPiece(piece, blob, kind, details) {
    return write([['pieces', piece.id, piece], ['blobs', piece.id, blob], record(kind, details)]);
  }

  function updatePiece(piece, kind, details) {
    return write([['pieces', piece.id, piece], record(kind, details)]);
  }

  return { read, write, record, addPiece, updatePiece, async persistent() { await open; return local; } };
})();

function newId() {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  return Array.from(bytes, value => value.toString(16).padStart(2, '0')).join('');
}

const mediaTypes = {
  jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp', gif: 'image/gif',
  svg: 'image/svg+xml', avif: 'image/avif', heic: 'image/heic', heif: 'image/heif',
  mp4: 'video/mp4', m4v: 'video/mp4', mov: 'video/quicktime', webm: 'video/webm', ogv: 'video/ogg',
  mp3: 'audio/mpeg', wav: 'audio/wav', m4a: 'audio/mp4', aac: 'audio/aac', flac: 'audio/flac', ogg: 'audio/ogg'
};

function mimeOf(name, blob) {
  return !blob.type || blob.type === 'application/octet-stream'
    ? mediaTypes[name.split('.').at(-1).toLowerCase()] || 'application/octet-stream'
    : blob.type;
}

function pieceOf(blob, name, stage, extra = {}) {
  return {
    id: newId(), name, type: mimeOf(name, blob), size: blob.size,
    stage, when: Date.now(), ...extra
  };
}

function mediaKind(piece) {
  return ['image', 'video', 'audio'].includes(piece.type.split('/')[0]) ? piece.type.split('/')[0] : 'file';
}
