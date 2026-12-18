// Loads the house layout JSON, checks it, and fills in defaults.
// Coordinates are in meters. Origin = north-west corner of the house.
// x grows to the east, z grows to the south. Room and furniture x/z are
// the north-west corner of their footprint (room-relative for furniture).

import { FURNITURE_TYPES as TYPES } from './furniture.js';
import { MODELS } from './models.js';

const WALLS = ['north', 'south', 'east', 'west'];
// what each side of a space has: a full wall, a low railing, or nothing
export const SIDE_KINDS = ['wall', 'railing', 'open'];
export const FLOORS = ['wood', 'tile', 'carpet', 'stone', 'grass', 'plain'];

export async function loadHouse(url) {
  const res = await fetch(url, { cache: 'no-cache' });
  if (!res.ok) throw new Error(`Could not load ${url} (HTTP ${res.status}).`);
  let raw;
  try {
    raw = await res.json();
  } catch (e) {
    throw new Error(`${url} is not valid JSON: ${e.message}`);
  }
  return normalizeHouse(raw);
}

export function normalizeHouse(raw) {
  const errors = [];
  const ids = new Set();
  const need = (cond, msg) => { if (!cond) errors.push(msg); return cond; };
  const num = (v, path, { min = -Infinity } = {}) =>
    need(typeof v === 'number' && Number.isFinite(v) && v >= min, `${path} must be a number${min > -Infinity ? ` ≥ ${min}` : ''}`);
  const uniqueId = (id, path) => {
    if (!need(typeof id === 'string' && id.trim() !== '', `${path}.id is required`)) return;
    need(!ids.has(id), `${path}.id "${id}" is used more than once (ids must be unique)`);
    ids.add(id);
  };

  need(raw && typeof raw === 'object', 'The file must contain a JSON object.');
  if (errors.length) throw new HouseError(errors);

  const house = {
    id: raw.id || 'home',
    name: raw.name || 'My home',
    icon: raw.icon || '🏠',
    updatedAt: raw.updatedAt || null,
    notes: raw.notes || '',
    photos: raw.photos || [],
    wallHeight: raw.wallHeight ?? 2.5,
    wallThickness: raw.wallThickness ?? 0.1,
    rooms: [],
    items: [],
  };
  num(house.wallHeight, 'wallHeight', { min: 0.5 });
  num(house.wallThickness, 'wallThickness', { min: 0.01 });

  if (!need(Array.isArray(raw.rooms ?? []), '"rooms" must be a list')) {
    throw new HouseError(errors);
  }

  (raw.rooms ?? []).forEach((r, ri) => {
    const rp = `rooms[${ri}]${r?.name ? ` (${r.name})` : ''}`;
    uniqueId(r.id, rp);
    num(r.x, `${rp}.x`); num(r.z, `${rp}.z`);
    num(r.width, `${rp}.width`, { min: 0.1 }); num(r.depth, `${rp}.depth`, { min: 0.1 });

    const room = {
      id: r.id, name: r.name || r.id, notes: r.notes || '', photos: r.photos || [],
      x: r.x, z: r.z, width: r.width, depth: r.depth,
      kind: r.kind || 'room',
      outdoor: !!r.outdoor,
      floor: r.floor || (r.outdoor ? 'grass' : 'wood'),
      floorColor: r.floorColor || (r.outdoor ? '#9cc27f' : '#d9b48a'),
      // older files have no "sides": indoor spaces are walled all round, outdoor ones open
      sides: Object.fromEntries(WALLS.map(w => [w, r.sides?.[w] ?? (r.outdoor ? 'open' : 'wall')])),
      doors: [], furniture: [],
    };
    for (const w of WALLS) need(SIDE_KINDS.includes(room.sides[w]), `${rp}.sides.${w} must be one of ${SIDE_KINDS.join(', ')}`);
    need(FLOORS.includes(room.floor), `${rp}.floor must be one of ${FLOORS.join(', ')}`);

    (r.doors || []).forEach((d, di) => {
      const dp = `${rp}.doors[${di}]`;
      need(WALLS.includes(d.wall), `${dp}.wall must be one of ${WALLS.join(', ')}`);
      num(d.offset, `${dp}.offset`, { min: 0 }); num(d.width, `${dp}.width`, { min: 0.1 });
      room.doors.push({ wall: d.wall, offset: d.offset, width: d.width });
    });

    (r.furniture || []).forEach((f, fi) => {
      const fp = `${rp}.furniture[${fi}]${f?.name ? ` (${f.name})` : ''}`;
      uniqueId(f.id, fp);
      num(f.x, `${fp}.x`); num(f.z, `${fp}.z`);
      num(f.width, `${fp}.width`, { min: 0.05 }); num(f.depth, `${fp}.depth`, { min: 0.05 });
      const type = f.type || 'box';
      const height = f.height ?? (type === 'rug' ? 0.02 : undefined);
      num(height, `${fp}.height`, { min: 0.01 });
      need(TYPES.includes(type), `${fp}.type must be one of ${TYPES.join(', ')}`);
      room.furniture.push({
        id: f.id, name: f.name || f.id, notes: f.notes || '', photos: f.photos || [],
        type, x: f.x, z: f.z, width: f.width, depth: f.depth, height,
        elevation: f.elevation ?? 0, rotation: f.rotation ?? 0,
        color: f.color || null,
        model: f.model === 'none' || MODELS[f.model] ? f.model : null,
        roomId: room.id,
      });
    });

    house.rooms.push(room);
  });

  // Things you own. Each one is somewhere: a space, and optionally a piece of furniture in it.
  // A space or piece that no longer exists is let go of instead of failing the whole file.
  const roomById = new Map(house.rooms.map(r => [r.id, r]));
  if (need(Array.isArray(raw.items ?? []), '"items" must be a list')) {
    (raw.items ?? []).forEach((it, ii) => {
      const ip = `items[${ii}]${it?.name ? ` (${it.name})` : ''}`;
      uniqueId(it?.id, ip);
      if (!need(typeof it?.name === 'string' && it.name.trim() !== '', `${ip}.name is required`)) return;
      const room = roomById.get(it.where?.room) || null;
      const furniture = room?.furniture.some(f => f.id === it.where?.furniture) ? it.where.furniture : null;
      // the exact point, relative to the space's north-west corner (y = height above the floor)
      const s = it.where?.spot;
      const fin = v => typeof v === 'number' && Number.isFinite(v);
      const spot = room && s && fin(s.x) && fin(s.y) && fin(s.z)
        ? { x: s.x, y: s.y, z: s.z, nx: fin(s.nx) ? s.nx : 0, ny: fin(s.ny) ? s.ny : 1, nz: fin(s.nz) ? s.nz : 0,
          on: ['wall', 'floor', 'furniture'].includes(s.on) ? s.on : 'floor' }
        : null;
      house.items.push({
        id: it.id, name: it.name.trim(), notes: it.notes || '',
        photos: Array.isArray(it.photos) ? it.photos.filter(p => typeof p === 'string') : [],
        where: { room: room?.id ?? null, furniture, spot },
        createdAt: it.createdAt || null,
      });
    });
  }

  if (errors.length) throw new HouseError(errors);
  return house;
}

export class HouseError extends Error {
  constructor(list) {
    super(`The house file has ${list.length} problem${list.length > 1 ? 's' : ''}.`);
    this.list = list;
  }
}

// Door openings as world-space segments, so a door declared on one room also
// cuts the neighbouring room's wall that runs along the same line.
export function doorSegments(house) {
  const segs = [];
  for (const r of house.rooms) {
    for (const d of r.doors) {
      if (d.wall === 'north' || d.wall === 'south') {
        const z = d.wall === 'north' ? r.z : r.z + r.depth;
        segs.push({ axis: 'x', line: z, from: r.x + d.offset, to: r.x + d.offset + d.width });
      } else {
        const x = d.wall === 'west' ? r.x : r.x + r.width;
        segs.push({ axis: 'z', line: x, from: r.z + d.offset, to: r.z + d.offset + d.width });
      }
    }
  }
  return segs;
}
