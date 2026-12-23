// The virtual file system: path -> Blob in IndexedDB. Shared by the page and the service worker.
const open = () => new Promise((ok, no) => {
  const r = indexedDB.open('anicraft-vfs', 1);
  r.onupgradeneeded = () => r.result.createObjectStore('files');
  r.onsuccess = () => ok(r.result);
  r.onerror = () => no(r.error);
});
async function tx(mode, fn) {
  const db = await open();
  return new Promise((ok, no) => {
    const t = db.transaction('files', mode);
    const req = fn(t.objectStore('files'));
    t.oncomplete = () => { db.close(); ok(req.result); };
    t.onerror = () => no(t.error);
  });
}
export const put = (path, blob) => tx('readwrite', s => s.put(blob, path));
export const get = path => tx('readonly', s => s.get(path));
export const del = path => tx('readwrite', s => s.delete(path));
export const clear = () => tx('readwrite', s => s.clear());
export const keys = () => tx('readonly', s => s.getAllKeys());
