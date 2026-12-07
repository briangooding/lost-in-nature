/* Tiny IndexedDB wrapper for saved areas. */
window.DB = (() => {
  const NAME = "lost-in-nature";
  const STORE = "areas";
  let dbp;

  function open() {
    if (dbp) return dbp;
    dbp = new Promise((resolve, reject) => {
      const req = indexedDB.open(NAME, 1);
      req.onupgradeneeded = () => req.result.createObjectStore(STORE, { keyPath: "id" });
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
    return dbp;
  }

  async function tx(mode, fn) {
    const db = await open();
    return new Promise((resolve, reject) => {
      const t = db.transaction(STORE, mode);
      const store = t.objectStore(STORE);
      const out = fn(store);
      t.oncomplete = () => resolve(out && "result" in out ? out.result : out);
      t.onerror = () => reject(t.error);
    });
  }

  return {
    put: (area) => tx("readwrite", (s) => s.put(area)),
    get: (id) => tx("readonly", (s) => s.get(id)),
    all: () => tx("readonly", (s) => s.getAll()),
    del: (id) => tx("readwrite", (s) => s.delete(id)),
  };
})();
