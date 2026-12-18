// Places and photos of the signed-in user, kept in Supabase.
// Row level security (supabase/schema.sql) limits every query to the user's own rows,
// so a user can never read or change someone else's places or photos.
import { supabase, currentUser } from './auth.js';

const TABLE = 'places';
const BUCKET = 'photos';

function uid() {
  const u = currentUser();
  if (!u) throw new Error('Not signed in');
  return u.id;
}

function check({ data, error }) {
  if (error) throw error;
  return data;
}

// A "place" is one home (or office, mom's house…) with its own spaces.
export async function getHouse(id = 'home') {
  const rows = check(await supabase.from(TABLE).select('data').eq('user_id', uid()).eq('id', id).limit(1));
  return rows[0]?.data ?? null;
}

export async function listHouses() {
  const rows = check(await supabase.from(TABLE).select('data').eq('user_id', uid()));
  return rows.map(r => r.data);
}

export async function deleteHouse(id) {
  check(await supabase.from(TABLE).delete().eq('user_id', uid()).eq('id', id));
}

export async function saveHouse(house) {
  const data = { ...cleanHouse(house), updatedAt: new Date().toISOString() };
  check(await supabase.from(TABLE).upsert(
    { user_id: uid(), id: data.id, data, updated_at: data.updatedAt },
    { onConflict: 'user_id,id' },
  ));
}

// Photos: JPEG blobs by id, in the user's own folder. Places point to them from item.photos.
const photoPath = id => `${uid()}/${id}.jpg`;

export async function savePhoto(id, blob) {
  check(await supabase.storage.from(BUCKET).upload(photoPath(id), blob, { contentType: 'image/jpeg', upsert: true }));
}

export async function getPhoto(id) {
  const { data, error } = await supabase.storage.from(BUCKET).download(photoPath(id));
  if (error) return null;
  return data;
}

export async function deletePhoto(id) {
  check(await supabase.storage.from(BUCKET).remove([photoPath(id)]));
}

// Delete photos that no place uses any more (deleted items, spaces or places).
export async function prunePhotos() {
  const used = new Set();
  for (const h of await listHouses()) for (const it of h.items || []) for (const p of it.photos || []) used.add(p);
  const files = check(await supabase.storage.from(BUCKET).list(uid(), { limit: 1000 }));
  const unused = files.map(f => f.name.replace(/\.jpg$/, '')).filter(id => !used.has(id));
  if (unused.length) check(await supabase.storage.from(BUCKET).remove(unused.map(photoPath)));
}

// Drop fields the loader derives, so what is stored matches the JSON format.
export function cleanHouse(house) {
  return JSON.parse(JSON.stringify(house, (k, v) => (k === 'roomId' ? undefined : v)));
}

// ---------- places saved on this device before accounts existed ----------
// The first account that signs in on the device takes them over; then they are removed
// from the device, so the next person who signs in here does not get them.

const LEGACY_DB = 'homeloci';

function openLegacy() {
  return new Promise(resolve => {
    if (!('indexedDB' in window)) return resolve(null);
    let created = false;
    const req = indexedDB.open(LEGACY_DB);
    req.onupgradeneeded = () => { created = true; };
    req.onsuccess = () => {
      if (!created) return resolve(req.result);
      req.result.close(); // it did not exist: remove the empty one we just made
      indexedDB.deleteDatabase(LEGACY_DB);
      resolve(null);
    };
    req.onerror = () => resolve(null);
  });
}

function readAll(d, store, keys = false) {
  return new Promise((resolve, reject) => {
    if (!d.objectStoreNames.contains(store)) return resolve([]);
    const req = d.transaction(store).objectStore(store)[keys ? 'getAllKeys' : 'getAll']();
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

// Moves this device's old places (and their photos) into the signed-in account.
// Returns how many places were moved; nothing is removed from the device if a step fails.
export async function adoptDevicePlaces() {
  const d = await openLegacy();
  if (!d) return 0;
  let moved = 0;
  try {
    const houses = await readAll(d, 'houses');
    if (houses.length) {
      const mine = new Set((await listHouses()).map(h => h.id));
      const photoIds = await readAll(d, 'photos', true);
      const blobs = await readAll(d, 'photos');
      for (let i = 0; i < photoIds.length; i++) await savePhoto(photoIds[i], blobs[i]);
      for (const h of houses) {
        // an account that already has a place with this id keeps both
        const id = mine.has(h.id) ? `${h.id}-${Date.now().toString(36)}` : h.id;
        await saveHouse({ ...h, id });
        moved++;
      }
    }
  } finally {
    d.close();
  }
  await new Promise(r => { const q = indexedDB.deleteDatabase(LEGACY_DB); q.onsuccess = q.onerror = q.onblocked = r; });
  return moved;
}
