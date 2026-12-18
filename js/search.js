// Search a place for items, furniture and spaces by name and notes.
// Accents and case don't matter ("chave" finds "Chaves", "cafe" finds "Café").

export const fold = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

// Every word typed must match. A match in the name counts more than one in the notes or place.
function score(terms, name, extra) {
  const n = fold(name), e = fold(extra);
  let s = 0;
  for (const t of terms) {
    if (n.startsWith(t) || n.includes(` ${t}`)) s += 3;
    else if (n.includes(t)) s += 2;
    else if (e.includes(t)) s += 1;
    else return 0;
  }
  return s;
}

const ORDER = { item: 0, furniture: 1, room: 2 };

export function searchPlace(house, query, limit = 20) {
  const terms = fold(query).trim().split(/\s+/).filter(Boolean);
  if (!terms.length) return [];
  const rooms = new Map(house.rooms.map(r => [r.id, r]));
  const furniture = new Map(house.rooms.flatMap(r => r.furniture.map(f => [f.id, f])));
  const out = [];

  for (const it of house.items) {
    const r = rooms.get(it.where.room), f = furniture.get(it.where.furniture);
    const path = [r?.name, f?.name].filter(Boolean);
    const s = score(terms, it.name, `${it.notes} ${path.join(' ')}`);
    if (s) out.push({ kind: 'item', id: it.id, name: it.name, path, photo: it.photos[0] || null, score: s });
  }
  for (const r of house.rooms) {
    const s = score(terms, r.name, r.notes);
    if (s) out.push({ kind: 'room', id: r.id, name: r.name, path: [], score: s });
    for (const f of r.furniture) {
      const fs = score(terms, f.name, `${f.notes} ${r.name}`);
      if (fs) out.push({ kind: 'furniture', id: f.id, name: f.name, path: [r.name], score: fs });
    }
  }
  return out
    .sort((a, b) => b.score - a.score || ORDER[a.kind] - ORDER[b.kind] || a.name.localeCompare(b.name))
    .slice(0, limit);
}
