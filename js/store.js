// Local storage of the home in IndexedDB (no library).
// Kept behind a tiny async API so a sync backend (e.g. Supabase) can sit here later.

const DB_NAME = 'homeloci';
const DB_VERSION = 2; // 2: photos store

let dbPromise = null;

function db() {
  dbPromise ??= new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const d = req.result;
      if (!d.objectStoreNames.contains('houses')) d.createObjectStore('houses', { keyPath: 'id' });
      // photo blobs live apart from the place, keyed by id, so the place record stays small
      if (!d.objectStoreNames.contains('photos')) d.createObjectStore('photos');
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

// Photos: JPEG blobs by id. Places point to them from item.photos.
export const savePhoto = (id, blob) => tx('photos', 'readwrite', s => s.put(blob, id));
export const getPhoto = id => tx('photos', 'readonly', s => s.get(id));
export const deletePhoto = id => tx('photos', 'readwrite', s => s.delete(id));

// Delete photos that no place uses any more (deleted items, spaces or places).
export async function prunePhotos() {
  const used = new Set();
  for (const h of await listHouses()) for (const it of h.items || []) for (const p of it.photos || []) used.add(p);
  const keys = await tx('photos', 'readonly', s => s.getAllKeys());
  await Promise.all(keys.filter(k => !used.has(k)).map(deletePhoto));
}

// Drop fields the loader derives, so what is stored matches the JSON format.
export function cleanHouse(house) {
  return JSON.parse(JSON.stringify(house, (k, v) => (k === 'roomId' ? undefined : v)));
}
