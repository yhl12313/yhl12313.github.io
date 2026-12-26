// Browser-only storage. Downloads, fonts, music and projects stay on this device.
let dbp;
const open = () => (dbp ??= new Promise((r, j) => { const q = indexedDB.open('stagekit', 1); q.onupgradeneeded = () => ['clips', 'fonts', 'files', 'projects', 'kv'].forEach((s) => q.result.createObjectStore(s)); q.onsuccess = () => r(q.result); q.onerror = () => j(q.error); }));
const tx = async (store, mode, fn) => { const db = await open(); return new Promise((r, j) => { const t = db.transaction(store, mode), q = fn(t.objectStore(store)); t.oncomplete = () => r(q?.result); t.onerror = t.onabort = () => j(t.error || new Error('저장 공간이 부족합니다')); }); };
const mem = new Map(), safe = async (f, d) => { try { return await f(); } catch (e) { console.warn('storage', e); return d; } };
// Private windows can refuse IndexedDB; the app then keeps things in memory for the session.
export const db = {
  get: (s, k) => safe(() => tx(s, 'readonly', (o) => o.get(k)), mem.get(s + k)),
  set: (s, k, v) => { mem.set(s + k, s === 'clips' ? undefined : v); return safe(() => tx(s, 'readwrite', (o) => o.put(v, k)).then(() => true), false); },
  del: (s, k) => { mem.delete(s + k); return safe(() => tx(s, 'readwrite', (o) => o.delete(k))); },
  async all(s) { return safe(async () => { const [k, v] = await Promise.all([tx(s, 'readonly', (o) => o.getAllKeys()), tx(s, 'readonly', (o) => o.getAll())]); return k.map((x, i) => [x, v[i]]); }, []); },
  clear: (s) => safe(() => tx(s, 'readwrite', (o) => o.clear())),
};
