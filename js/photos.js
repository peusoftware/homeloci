// Photos for items: shrunk in the browser before saving, shown through cached object URLs.
import { savePhoto, getPhoto } from './store.js';

const MAX_SIDE = 1280;
const QUALITY = 0.82;

// Phone photos are big: scale to at most 1280 px and re-encode as JPEG (about 150–300 KB).
export async function shrinkImage(file) {
  let src;
  try {
    src = await createImageBitmap(file, { imageOrientation: 'from-image' });
  } catch {
    src = await new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = reject;
      img.src = URL.createObjectURL(file);
    });
  }
  const w = src.width, h = src.height;
  const scale = Math.min(1, MAX_SIDE / Math.max(w, h));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(w * scale);
  canvas.height = Math.round(h * scale);
  canvas.getContext('2d').drawImage(src, 0, 0, canvas.width, canvas.height);
  src.close?.();
  const blob = await new Promise(r => canvas.toBlob(r, 'image/jpeg', QUALITY));
  if (!blob) throw new Error('Could not encode the photo');
  return blob;
}

const urls = new Map();

export async function storePhoto(id, blob) {
  await savePhoto(id, blob);
  urls.set(id, URL.createObjectURL(blob));
}

// Object URL for a stored photo, or null when it is missing.
export async function photoURL(id) {
  if (urls.has(id)) return urls.get(id);
  const blob = await getPhoto(id).catch(() => null);
  if (!blob) return null;
  const url = URL.createObjectURL(blob);
  urls.set(id, url);
  return url;
}

// An <img> that fills in once the photo is read.
export function photoImg(id, cls = '') {
  const img = document.createElement('img');
  img.className = cls;
  img.alt = '';
  img.decoding = 'async';
  photoURL(id).then(u => { if (u) img.src = u; else img.remove(); });
  return img;
}

// For export: photos as data URLs, and back.
export async function photosToData(ids) {
  const out = {};
  for (const id of ids) {
    const blob = await getPhoto(id).catch(() => null);
    if (!blob) continue;
    out[id] = await new Promise(r => {
      const fr = new FileReader();
      fr.onload = () => r(fr.result);
      fr.readAsDataURL(blob);
    });
  }
  return out;
}

export async function photosFromData(data) {
  for (const [id, url] of Object.entries(data || {})) {
    if (typeof url !== 'string' || !url.startsWith('data:image/')) continue;
    await storePhoto(id, await (await fetch(url)).blob());
  }
}
