// Presets and the geometry rules for placing spaces next to each other.
import { t } from './i18n.js';

export const SPACE_TYPES = [
  { kind: 'entrance', label: t('space.entrance'), icon: '🚪', width: 2, depth: 2, floor: 'wood', floorColor: '#c79c70' },
  { kind: 'living', label: t('space.living'), icon: '🛋️', width: 4.5, depth: 4, floor: 'wood', floorColor: '#d6ad7e' },
  { kind: 'bedroom', label: t('space.bedroom'), icon: '🛏️', width: 3.5, depth: 3.5, floor: 'carpet', floorColor: '#e9dccb' },
  { kind: 'kitchen', label: t('space.kitchen'), icon: '🍳', width: 3, depth: 3.5, floor: 'tile', floorColor: '#ece6da' },
  { kind: 'bathroom', label: t('space.bathroom'), icon: '🛁', width: 2, depth: 2.2, floor: 'tile', floorColor: '#cfe3e6' },
  { kind: 'hallway', label: t('space.hallway'), icon: '🚶', width: 1.2, depth: 3.5, floor: 'wood', floorColor: '#c79c70' },
  { kind: 'dining', label: t('space.dining'), icon: '🍽️', width: 3.5, depth: 3, floor: 'wood', floorColor: '#d6ad7e' },
  { kind: 'office', label: t('space.office'), icon: '💻', width: 3, depth: 3, floor: 'wood', floorColor: '#d9b48a' },
  { kind: 'laundry', label: t('space.laundry'), icon: '🧺', width: 2, depth: 2, floor: 'tile', floorColor: '#dfe3e0' },
  { kind: 'storage', label: t('space.storage'), icon: '📦', width: 2, depth: 1.8, floor: 'plain', floorColor: '#cdbfa6' },
  { kind: 'garage', label: t('space.garage'), icon: '🚗', width: 3.2, depth: 5.5, floor: 'plain', floorColor: '#bfbab0' },
  { kind: 'leisure', label: t('space.leisure'), icon: '🌳', width: 5, depth: 4, floor: 'grass', floorColor: '#9cc27f', outdoor: true },
  { kind: 'balcony', label: t('space.balcony'), icon: '🌿', width: 3, depth: 1.5, floor: 'stone', floorColor: '#d8cfc2', outdoor: true },
  { kind: 'room', label: t('space.room'), icon: '✏️', width: 3, depth: 3, floor: 'wood', floorColor: '#d9b48a' },
];

export const spaceType = kind => SPACE_TYPES.find(t => t.kind === kind) || SPACE_TYPES.at(-1);

export const FURNITURE_PRESETS = [
  { key: 'wardrobe', label: t('preset.wardrobe'), icon: '🚪', type: 'box', width: 1.6, depth: 0.6, height: 2.1, color: '#d9c7a8' },
  { key: 'cabinet', label: t('preset.cabinet'), icon: '🗄️', type: 'box', width: 0.8, depth: 0.45, height: 0.9 },
  { key: 'drawers', label: t('preset.drawers'), icon: '🧷', type: 'box', width: 0.9, depth: 0.45, height: 0.85, color: '#b08d6a' },
  { key: 'bookshelf', label: t('preset.bookshelf'), icon: '📚', type: 'shelf', width: 0.9, depth: 0.35, height: 1.9 },
  { key: 'shelving', label: t('preset.shelving'), icon: '🧰', type: 'shelf', width: 1.2, depth: 0.45, height: 1.9, color: '#8a8f96' },
  { key: 'counter', label: t('preset.counter'), icon: '🍳', type: 'box', width: 2, depth: 0.6, height: 0.9, color: '#cfc8bb' },
  { key: 'fridge', label: t('preset.fridge'), icon: '🧊', type: 'box', width: 0.65, depth: 0.65, height: 1.8, color: '#f2f2f0' },
  { key: 'table', label: t('preset.table'), icon: '🪑', type: 'table', width: 1.4, depth: 0.8, height: 0.75 },
  { key: 'desk', label: t('preset.desk'), icon: '💻', type: 'table', width: 1.2, depth: 0.6, height: 0.75, color: '#cdb894' },
  { key: 'round-table', label: t('preset.round-table'), icon: '⭕', type: 'round', width: 0.9, depth: 0.9, height: 0.75 },
  { key: 'bed', label: t('preset.bed'), icon: '🛏️', type: 'bed', width: 1.6, depth: 2.0, height: 0.55 },
  { key: 'single-bed', label: t('preset.single-bed'), icon: '🛌', type: 'bed', width: 0.9, depth: 1.9, height: 0.55, color: '#a9c4d8' },
  { key: 'sofa', label: t('preset.sofa'), icon: '🛋️', type: 'sofa', width: 2, depth: 0.9, height: 0.85 },
  { key: 'plant', label: t('preset.plant'), icon: '🪴', type: 'plant', width: 0.5, depth: 0.5, height: 1.2 },
  { key: 'rug', label: t('preset.rug'), icon: '🟫', type: 'rug', width: 1.8, depth: 1.2, height: 0.02 },
  { key: 'other', label: t('preset.other'), icon: '✏️', type: 'box', width: 0.8, depth: 0.5, height: 0.8 },
];

export const SIDES = ['north', 'east', 'south', 'west'];
const OPPOSITE = { north: 'south', south: 'north', east: 'west', west: 'east' };

export function uid(prefix) {
  const slug = String(prefix).toLowerCase().normalize('NFD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'item';
  return `${slug}-${Math.random().toString(36).slice(2, 6)}`;
}

export function uniqueName(base, taken) {
  const names = new Set(taken);
  if (!names.has(base)) return base;
  for (let i = 2; ; i++) if (!names.has(`${base} ${i}`)) return `${base} ${i}`;
}

const r2 = v => Math.round(v * 100) / 100;

// Position of a w×d space attached to one side of `n`.
// align: 'start' (north/west ends line up), 'center' or 'end'.
export function placeNextTo(n, side, align, w, d) {
  const along = (start, len, size) =>
    align === 'center' ? start + (len - size) / 2 : align === 'end' ? start + len - size : start;
  switch (side) {
    case 'north': return { x: r2(along(n.x, n.width, w)), z: r2(n.z - d) };
    case 'south': return { x: r2(along(n.x, n.width, w)), z: r2(n.z + n.depth) };
    case 'east': return { x: r2(n.x + n.width), z: r2(along(n.z, n.depth, d)) };
    default: return { x: r2(n.x - w), z: r2(along(n.z, n.depth, d)) };
  }
}

export function overlapping(rect, rooms, exceptId) {
  const e = 0.02;
  return rooms.filter(o => o.id !== exceptId &&
    rect.x < o.x + o.width - e && rect.x + rect.width > o.x + e &&
    rect.z < o.z + o.depth - e && rect.z + rect.depth > o.z + e);
}

// A door in the middle of the wall shared by `rect` and its neighbour `n`
// (rect sits on `side` of n). Declared on the new space's facing wall.
export function doorTo(rect, n, side, width = 0.9) {
  const horizontal = side === 'north' || side === 'south';
  const a0 = horizontal ? Math.max(rect.x, n.x) : Math.max(rect.z, n.z);
  const a1 = horizontal ? Math.min(rect.x + rect.width, n.x + n.width) : Math.min(rect.z + rect.depth, n.z + n.depth);
  const room = a1 - a0;
  if (room < 0.7) return null;
  const dw = Math.min(width, room - 0.2);
  const start = (a0 + a1) / 2 - dw / 2;
  return {
    wall: OPPOSITE[side],
    offset: r2(start - (horizontal ? rect.x : rect.z)),
    width: r2(dw),
  };
}

// First side of `n` where a w×d space fits without overlapping anything.
export function freeSide(n, w, d, rooms, align = 'start') {
  for (const side of ['east', 'south', 'west', 'north']) {
    const p = placeNextTo(n, side, align, w, d);
    if (!overlapping({ ...p, width: w, depth: d }, rooms).length) return side;
  }
  return 'east';
}

export const PLACE_TYPES = [
  { key: 'home', icon: '🏠' },
  { key: 'office', icon: '💼' },
  { key: 'family', icon: '👵' },
  { key: 'vacation', icon: '🏖️' },
  { key: 'storage', icon: '📦' },
  { key: 'other', icon: '✏️' },
].map(p => ({ ...p, label: t(`place.${p.key}`) }));

export function emptyHouse({ id = 'home', name = t('myHome'), icon = '🏠' } = {}) {
  return { id, name, icon, notes: '', wallHeight: 2.5, wallThickness: 0.1, rooms: [] };
}

// What a brand-new place starts with: just the entrance, so there is something to build from.
export function starterHouse(opts) {
  const t = spaceType('entrance');
  return {
    ...emptyHouse(opts),
    rooms: [{
      id: uid('entrance'), kind: 'entrance', name: t.label, x: 0, z: 0, width: t.width, depth: t.depth,
      floor: t.floor, floorColor: t.floorColor, doors: [{ wall: 'south', offset: 0.5, width: 1 }], furniture: [],
    }],
  };
}

// Where a "+" can go: the middle of each side of `r` that has room for another space.
export function freeSpots(r, rooms) {
  const spots = [];
  for (const side of SIDES) {
    const p = placeNextTo(r, side, 'center', 1.8, 1.8);
    if (overlapping({ ...p, width: 1.8, depth: 1.8 }, rooms).length) continue;
    const out = 0.8;
    const x = side === 'east' ? r.x + r.width + out : side === 'west' ? r.x - out : r.x + r.width / 2;
    const z = side === 'south' ? r.z + r.depth + out : side === 'north' ? r.z - out : r.z + r.depth / 2;
    spots.push({ side, x, z });
  }
  return spots;
}
