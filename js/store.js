// Local storage of the home in IndexedDB (no library).
// Kept behind a tiny async API so a sync backend (e.g. Supabase) can sit here later.

const DB_NAME = 'homeloci';
const DB_VERSION = 1;

let dbPromise = null;

function db() {
  dbPromise ??= new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const d = req.result;
      if (!d.objectStoreNames.contains('houses')) d.createObjectStore('houses', { keyPath: 'id' });
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
  return dbPromise;
}

function tx(store, mode, fn) {
  return db().then(d => new Promise((resolve, reject) => {
    const t = d.transaction(store, mode);
    const req = fn(t.objectStore(store));
    t.oncomplete = () => resolve(req?.result);
    t.onerror = () => reject(t.error);
    t.onabort = () => reject(t.error);
  }));
}

// A "place" is one home (or office, mom's house…) with its own spaces.
export const getHouse = (id = 'home') => tx('houses', 'readonly', s => s.get(id));
export const listHouses = () => tx('houses', 'readonly', s => s.getAll());
export const deleteHouse = id => tx('houses', 'readwrite', s => s.delete(id));
export const saveHouse = house =>
  tx('houses', 'readwrite', s => s.put({ ...cleanHouse(house), updatedAt: new Date().toISOString() }));

// Drop fields the loader derives, so what is stored matches the JSON format.
export function cleanHouse(house) {
  return JSON.parse(JSON.stringify(house, (k, v) => (k === 'roomId' ? undefined : v)));
}
