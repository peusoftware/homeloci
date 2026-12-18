import { normalizeHouse, HouseError, FLOORS } from './house.js';
import { createViewer } from './viewer.js';
import { getHouse, saveHouse, deleteHouse, cleanHouse } from './store.js';
import { FURNITURE_TYPES, DEFAULT_COLORS } from './furniture.js';
import {
  SPACE_TYPES, FURNITURE_PRESETS, SIDES, spaceType, uid, uniqueName,
  placeNextTo, overlapping, doorTo, freeSide, emptyHouse, starterHouse, freeSpots, PLACE_TYPES,
} from './model.js';
import {
  el, button, field, textInput, textArea, numberInput, select, colorInput, checkbox, num, row, segmented,
} from './ui.js';

const $ = sel => document.querySelector(sel);
const els = {
  houseName: $('#house-name'),
  panel: $('#panel'),
  crumbs: $('#crumbs'),
  body: $('#panel-body'),
  toast: $('#hint'),
  walls: $('#btn-walls'),
  fab: $('#fab'),
  file: $('#import-file'),
};

// which place this page shows (app.html?place=…); the first one is "home"
const placeId = new URLSearchParams(location.search).get('place') || 'home';
let house = normalizeHouse(emptyHouse({ id: placeId }));
// keep the place's identity when its contents are replaced (import, sample, start over)
const identity = () => ({ id: house.id, name: house.name, icon: house.icon });
const index = { rooms: new Map(), furniture: new Map() };
let current = { view: 'none' }; // what the panel shows
let moving = null;              // { kind, id } while move mode is on
let canSave = true;

const viewer = createViewer($('#viewport'), { onPick: handlePick, onDragEnd: handleDragEnd });

// ---------- wiring ----------

$('#btn-overview').addEventListener('click', () => viewer.recenter());
$('#btn-rooms').addEventListener('click', () => showHouse());
$('#panel-close').addEventListener('click', closePanel);
els.fab.addEventListener('click', () => addSpace());
els.walls.addEventListener('click', () => {
  const full = viewer.wallMode !== 'full';
  viewer.setWalls(full ? 'full' : 'cutaway');
  els.walls.setAttribute('aria-pressed', String(full));
});
document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && !e.target.closest('input, textarea, select')) closePanel();
});
els.file.addEventListener('change', importFile);

function handlePick(hit) {
  if (current.view === 'form') return; // don't lose a half-filled form
  if (moving) return;                  // taps while moving things are part of the drag
  if (hit.kind === 'furniture') showFurniture(hit.id, { fly: true });
  else if (hit.kind === 'room') showRoom(hit.id, { fly: true });
  else closePanel();
}

async function handleDragEnd({ kind, id, x, z }) {
  const next = structuredClone(house);
  if (kind === 'room') {
    const r = findRoom(next, id);
    const hits = overlapping({ ...r, x, z }, house.rooms, id);
    if (hits.length) {
      toast(`That spot overlaps “${hits[0].name}”.`);
      viewer.load(house, { keepCamera: true });
      return;
    }
    Object.assign(r, { x, z });
  } else {
    Object.assign(findFurniture(next, id), { x, z });
  }
  await commit(next);
}

// ---------- saving ----------

function reindex() {
  index.rooms.clear(); index.furniture.clear();
  for (const r of house.rooms) {
    index.rooms.set(r.id, r);
    for (const f of r.furniture) index.furniture.set(f.id, f);
  }
}

async function commit(next, { reframe = false } = {}) {
  try {
    house = normalizeHouse(cleanHouse(next));
  } catch (err) {
    toast(err.list?.[0] || err.message, 5000);
    return false;
  }
  reindex();
  showName();
  viewer.load(house, { keepCamera: !reframe });
  refreshMarkers();
  if (canSave) {
    try { await saveHouse(house); } catch (err) {
      canSave = false;
      console.error(err);
      toast('Could not save in this browser. Changes will be lost when you close the page.', 5000);
    }
  }
  return true;
}

function showName() {
  els.houseName.textContent = `${house.icon} ${house.name}`;
  document.title = `HomeLoci: ${house.name}`;
}

const findRoom = (h, id) => h.rooms.find(r => r.id === id);
const findFurniture = (h, id) => h.rooms.flatMap(r => r.furniture).find(f => f.id === id);

// ---------- panel ----------

function render(crumbs, nodes, { view, id } = {}) {
  setMoving(null);
  viewer.setGhost(null);
  current = { view, id };
  els.crumbs.replaceChildren(...crumbs.flatMap((c, i) => {
    const node = c.onClick ? button(c.label, 'crumb', c.onClick) : el('span', 'crumb current', c.label);
    return i ? [el('span', 'sep', '›'), node] : [node];
  }));
  els.body.replaceChildren(...nodes.filter(Boolean));
  els.panel.hidden = false;
  els.panel.scrollTop = 0;
  document.body.classList.add('panel-open');
  updateInsets();
  refreshMarkers();
}

function closePanel() {
  setMoving(null);
  viewer.setGhost(null);
  els.panel.hidden = true;
  document.body.classList.remove('panel-open');
  current = { view: 'none' };
  viewer.select(null);
  updateInsets();
  refreshMarkers();
}

// "+" on the ground next to every free side: of the open space, or of all spaces otherwise
function refreshMarkers() {
  if (current.view === 'form' || current.view === 'furniture' || moving) return viewer.setMarkers([]);
  const targets = current.view === 'room' ? [index.rooms.get(current.id)].filter(Boolean) : house.rooms;
  viewer.setMarkers(targets.flatMap(r => freeSpots(r, house.rooms).map(s => ({
    x: s.x, z: s.z,
    title: `Add a space ${s.side} of ${r.name}`,
    onClick: () => addSpace({ nextTo: r.id, side: s.side }),
  }))));
}

const sheetMode = window.matchMedia('(max-width: 720px)');
function updateInsets() {
  if (els.panel.hidden) return viewer.setInsets({});
  // offset* ignores the slide-in transform
  viewer.setInsets(sheetMode.matches
    ? { bottom: els.panel.offsetHeight }
    : { right: window.innerWidth - els.panel.offsetLeft });
}
window.addEventListener('resize', updateInsets);

const title = text => el('h2', 'panel-title', text);
const notes = text => (text ? el('p', 'notes', text) : null);
const sub = text => el('h3', 'list-title', text);
const actions = (...b) => el('div', 'actions', ...b);
const size = o => `${o.width} × ${o.depth} m`;
const count = (n, one, many) => `${n} ${n === 1 ? one : many}`;

function list(items, empty) {
  if (!items.length) return el('p', 'empty', empty);
  return el('ul', 'list', items.map(it => {
    const b = button('', 'list-item', it.onClick);
    b.append(el('span', 'li-icon', it.icon || ''), el('span', 'li-label', it.label), el('span', 'li-meta', it.meta || ''));
    return el('li', null, b);
  }));
}

function typeGrid(types, onChoose) {
  return el('div', 'type-grid', types.map(t => {
    const b = button('', 'type-btn', () => onChoose(t));
    b.append(el('span', 'type-icon', t.icon), el('span', 'type-label', t.label));
    return b;
  }));
}

const homeCrumb = () => ({ label: house.name, onClick: showHouse });
const roomCrumb = r => ({ label: r.name, onClick: () => showRoom(r.id, { fly: true }) });

// ---------- views: House > Space > Furniture ----------

function showHouse() {
  viewer.select(null);
  const nodes = [title(`${house.icon} ${house.name}`), notes(house.notes)];
  if (house.rooms.length === 1 && !house.rooms[0].furniture.length) {
    nodes.push(el('p', 'empty-card welcome', 'Tap a ', el('span', 'plus-chip', '+'), ' to add the next space.'));
  }
  if (!house.rooms.length) {
    nodes.push(actions(button('+ Add the entrance', 'btn btn-primary', () => addSpace({ kind: 'entrance' }))));
  } else {
    nodes.push(
      sub('Spaces'),
      list(house.rooms.map(r => ({
        icon: spaceType(r.kind).icon,
        label: r.name,
        meta: count(r.furniture.length, 'piece', 'pieces'),
        onClick: () => showRoom(r.id, { fly: true }),
      }))),
      actions(button('+ Add space', 'btn btn-primary', () => addSpace())),
    );
  }
  nodes.push(el('div', 'more',
    el('a', 'link', '← All places'),
    button('Edit', 'link', editHouse),
    el('details', 'more-menu',
      el('summary', 'link', 'More'),
      el('div', 'more-items',
        house.rooms.length ? button('Export', 'link', exportHouse) : null,
        button('Import', 'link', () => els.file.click()),
        button('Load the sample home', 'link', loadSample),
        button('Start over', 'link danger', startOver),
        button('Delete this place', 'link danger', removePlace),
      )),
  ));
  nodes.at(-1).firstChild.href = './';
  render([{ label: house.name }], nodes, { view: 'house' });
  viewer.overview();
}

function showRoom(id, { fly = false } = {}) {
  const r = index.rooms.get(id);
  if (!r) return showHouse();
  viewer.select(null);
  const t = spaceType(r.kind);
  render([homeCrumb(), { label: r.name }], [
    title(r.name),
    el('p', 'meta', `${t.icon} ${t.label} · ${size(r)}`),
    notes(r.notes),
    sub('Furniture'),
    list(r.furniture.map(f => ({
      label: f.name,
      meta: 'No boxes yet',
      onClick: () => showFurniture(f.id, { fly: true }),
    })), 'Nothing here yet. Add the furniture where you keep things.'),
    actions(
      button('+ Add furniture', 'btn btn-primary', () => addFurniture(id)),
      button('Edit', 'btn', () => editRoom(id)),
      moveButton({ kind: 'room', id }, 'Move space'),
    ),
    el('div', 'more', button('+ Add a space next to this one', 'link', () => addSpace({ nextTo: id }))),
  ], { view: 'room', id });
  if (fly) viewer.focusRoom(id);
}

function showFurniture(id, { fly = false, move = false } = {}) {
  const f = index.furniture.get(id);
  if (!f) return showHouse();
  const r = index.rooms.get(f.roomId);
  viewer.select(id);
  render([homeCrumb(), roomCrumb(r), { label: f.name }], [
    title(f.name),
    el('p', 'meta', `${size(f)} · ${f.height} m high`),
    notes(f.notes),
    sub('Boxes'),
    el('p', 'empty', 'No boxes here yet.'),
    actions(
      button('Edit', 'btn', () => editFurniture(id)),
      moveButton({ kind: 'furniture', id }, 'Move'),
      button('Rotate ↻', 'btn', () => rotateFurniture(id)),
    ),
  ], { view: 'furniture', id });
  if (fly) viewer.focusFurniture(id);
  if (move) setMoving({ kind: 'furniture', id });
}

// ---------- move mode ----------

function moveButton(target, label) {
  const b = button(label, 'btn', () => setMoving(moving?.id === target.id ? null : target));
  b.dataset.moveFor = target.id;
  b.dataset.label = label;
  return b;
}

function setMoving(target) {
  moving = target;
  viewer.setDraggable(target);
  for (const b of document.querySelectorAll('[data-move-for]')) {
    const on = !!target && b.dataset.moveFor === target.id;
    b.textContent = on ? 'Done' : b.dataset.label;
    b.classList.toggle('btn-on', on);
  }
  refreshMarkers();
  if (target) {
    toast(target.kind === 'room'
      ? 'Drag the space. It snaps to the edges of the others.'
      : 'Drag it on the floor. It snaps to the walls.', 4000);
  }
}

// ---------- add / edit spaces ----------

function addSpace({ kind, nextTo, side } = {}) {
  const from = current.view === 'room' ? current.id
    : current.view === 'furniture' ? index.furniture.get(current.id)?.roomId : null;
  nextTo = index.rooms.has(nextTo) ? nextTo : from ?? house.rooms.at(-1)?.id;
  const cancel = () => (nextTo ? showRoom(nextTo) : showHouse());

  if (!kind) {
    render([homeCrumb(), { label: 'Add space' }], [
      title('What kind of space?'),
      typeGrid(SPACE_TYPES, t => addSpace({ kind: t.kind, nextTo, side })),
      actions(button('Cancel', 'btn', cancel)),
    ], { view: 'form' });
    return;
  }

  const t = spaceType(kind);
  const first = !house.rooms.length;
  const nameIn = textInput(uniqueName(t.label, house.rooms.map(r => r.name)));
  const wIn = numberInput(t.width, { min: 0.5, max: 50 });
  const dIn = numberInput(t.depth, { min: 0.5, max: 50 });
  const msg = el('p', 'form-msg');
  const save = button(`Add ${t.label.toLowerCase()}`, 'btn btn-primary', submit);
  for (const i of [wIn, dIn]) i.addEventListener('input', update);

  let neighborSel, sideSeg, alignSeg, doorChk;
  const neighbor = () => index.rooms.get(neighborSel.value);
  if (!first) {
    neighborSel = select(house.rooms.map(r => ({ value: r.id, label: r.name })), nextTo);
    alignSeg = segmented(
      [{ value: 'start', label: 'Start' }, { value: 'center', label: 'Middle' }, { value: 'end', label: 'End' }],
      side ? 'center' : 'start', update);
    sideSeg = segmented(
      [{ value: 'north', label: '↑' }, { value: 'east', label: '→' }, { value: 'south', label: '↓' }, { value: 'west', label: '←' }],
      side ?? freeSide(neighbor(), t.width, t.depth, house.rooms), update);
    doorChk = checkbox(true);
    neighborSel.addEventListener('change', () => {
      sideSeg.set(freeSide(neighbor(), num(wIn), num(dIn), house.rooms, alignSeg.value));
      update();
    });
  }

  function rect() {
    const width = num(wIn, t.width), depth = num(dIn, t.depth);
    if (first) return { x: 0, z: 0, width, depth };
    return { ...placeNextTo(neighbor(), sideSeg.value, alignSeg.value, width, depth), width, depth };
  }

  function update() {
    const r = rect();
    const hits = overlapping(r, house.rooms);
    const ok = !hits.length && r.width >= 0.5 && r.depth >= 0.5;
    viewer.setGhost(r, ok);
    save.disabled = !ok;
    msg.textContent = hits.length ? `Overlaps “${hits[0].name}”. Try another side or size.` : '';
  }

  async function submit() {
    const r = rect();
    const name = nameIn.value.trim() || t.label;
    const id = uid(name);
    const space = {
      id, kind, name, outdoor: !!t.outdoor,
      ...r, floor: t.floor, floorColor: t.floorColor, doors: [], furniture: [],
    };
    if (!first && doorChk.checked) {
      const n = neighbor();
      const door = doorTo(r, n, sideSeg.value, t.outdoor || n.outdoor ? 1.4 : 0.9);
      if (door) space.doors.push(door);
    }
    const next = structuredClone(house);
    next.rooms.push(space);
    if (await commit(next, { reframe: first })) {
      showRoom(id);
      viewer.overview();
    }
  }

  render([homeCrumb(), { label: `Add ${t.label.toLowerCase()}` }], [
    title(`${t.icon} New ${t.label.toLowerCase()}`),
    field('Name', nameIn),
    row(field('Width (m)', wIn), field('Depth (m)', dIn)),
    first
      ? el('p', 'field-hint', 'This is your first space. You will add the others next to it.')
      : [
        field('Next to', neighborSel),
        field('Which side', sideSeg, 'The green preview shows where it goes.'),
        field('Line it up with the', alignSeg),
        el('label', 'check-row', doorChk, 'Add a door between them'),
      ],
    msg,
    actions(save, button('Cancel', 'btn', cancel)),
  ].flat(), { view: 'form' });
  update();
  viewer.overview();
}

function editRoom(id) {
  const r = index.rooms.get(id);
  const nameIn = textInput(r.name);
  const notesIn = textArea(r.notes);
  const wIn = numberInput(r.width, { min: 0.5, max: 50 });
  const dIn = numberInput(r.depth, { min: 0.5, max: 50 });
  const floorSel = select(FLOORS, r.floor);
  const colorIn = colorInput(r.floorColor);
  const outdoorChk = checkbox(r.outdoor);
  const doors = structuredClone(r.doors);
  const doorList = el('div', 'doors');

  function drawDoors() {
    doorList.replaceChildren(...doors.map((d, i) => {
      const wall = select(SIDES, d.wall);
      const off = numberInput(d.offset, { min: 0, max: 50 });
      const wd = numberInput(d.width, { min: 0.3, max: 10 });
      wall.addEventListener('change', () => { d.wall = wall.value; });
      off.addEventListener('input', () => { d.offset = num(off); });
      wd.addEventListener('input', () => { d.width = num(wd, 0.9); });
      return el('div', 'door-row',
        field('Wall', wall), field('From corner', off), field('Width', wd),
        button('×', 'icon-btn', () => { doors.splice(i, 1); drawDoors(); }, { title: 'Remove door' }));
    }));
  }
  drawDoors();

  async function submit() {
    const next = structuredClone(house);
    const room = findRoom(next, id);
    Object.assign(room, {
      name: nameIn.value.trim() || r.name, notes: notesIn.value,
      width: num(wIn, r.width), depth: num(dIn, r.depth),
      floor: floorSel.value, floorColor: colorIn.value, outdoor: outdoorChk.checked,
      doors,
    });
    const hits = overlapping(room, next.rooms, id);
    if (hits.length) return toast(`With that size it overlaps “${hits[0].name}”.`);
    if (await commit(next)) showRoom(id);
  }

  async function remove() {
    const n = r.furniture.length;
    if (!confirm(`Delete “${r.name}”${n ? ` and its ${count(n, 'piece', 'pieces')} of furniture` : ''}? This can't be undone.`)) return;
    const next = structuredClone(house);
    next.rooms = next.rooms.filter(o => o.id !== id);
    if (await commit(next)) showHouse();
  }

  render([homeCrumb(), roomCrumb(r), { label: 'Edit' }], [
    title(`Edit ${r.name}`),
    field('Name', nameIn),
    field('Notes', notesIn),
    row(field('Width (m)', wIn), field('Depth (m)', dIn)),
    row(field('Floor', floorSel), field('Floor color', colorIn)),
    el('label', 'check-row', outdoorChk, 'Outdoor space (no walls)'),
    sub('Doors'),
    el('p', 'field-hint', 'Measured from the north or west end of the wall. A door also opens the wall of the space next to it.'),
    doorList,
    button('+ Add door', 'link', () => { doors.push({ wall: 'south', offset: 0.3, width: 0.9 }); drawDoors(); }),
    actions(button('Save', 'btn btn-primary', submit), button('Cancel', 'btn', () => showRoom(id))),
    el('div', 'more', button('Delete this space', 'link danger', remove)),
  ], { view: 'form' });
}

// ---------- add / edit furniture ----------

function addFurniture(roomId) {
  const r = index.rooms.get(roomId);
  render([homeCrumb(), roomCrumb(r), { label: 'Add furniture' }], [
    title('What do you want to add?'),
    typeGrid(FURNITURE_PRESETS, p => createFurniture(roomId, p)),
    actions(button('Cancel', 'btn', () => showRoom(roomId))),
  ], { view: 'form' });
}

async function createFurniture(roomId, p) {
  const r = index.rooms.get(roomId);
  const t = r.outdoor ? 0 : house.wallThickness;
  const id = uid(p.label);
  const center = (len, s) => Math.max(t, Math.round(((len - s) / 2) * 20) / 20);
  const f = {
    id, name: uniqueName(p.label, r.furniture.map(x => x.name)), type: p.type,
    width: p.width, depth: p.depth, height: p.height,
    x: center(r.width, p.width), z: center(r.depth, p.depth),
    ...(p.color ? { color: p.color } : {}),
  };
  const next = structuredClone(house);
  findRoom(next, roomId).furniture.push(f);
  if (await commit(next)) showFurniture(id, { fly: true, move: true });
}

async function rotateFurniture(id) {
  const next = structuredClone(house);
  const r = next.rooms.find(o => o.furniture.some(f => f.id === id));
  const f = r.furniture.find(x => x.id === id);
  const t = r.outdoor ? 0 : next.wallThickness;
  // turn a quarter around its center, then keep it inside the room
  const rot = f.rotation || 0;
  const [fw, fd] = rot % 180 ? [f.depth, f.width] : [f.width, f.depth];
  const cx = f.x + fw / 2, cz = f.z + fd / 2;
  const keep = (v, s, len) => Math.round(Math.min(Math.max(v, t), Math.max(t, len - t - s)) * 100) / 100;
  f.rotation = (rot + 90) % 360;
  f.x = keep(cx - fd / 2, fd, r.width);
  f.z = keep(cz - fw / 2, fw, r.depth);
  const wasMoving = moving?.id === id;
  if (await commit(next)) {
    showFurniture(id);
    if (wasMoving) setMoving({ kind: 'furniture', id });
  }
}

function editFurniture(id) {
  const f = index.furniture.get(id);
  const r = index.rooms.get(f.roomId);
  const nameIn = textInput(f.name);
  const notesIn = textArea(f.notes);
  const typeSel = select(FURNITURE_TYPES, f.type);
  const wIn = numberInput(f.width, { min: 0.05, max: 20 });
  const dIn = numberInput(f.depth, { min: 0.05, max: 20 });
  const hIn = numberInput(f.height, { min: 0.01, max: 5 });
  const eIn = numberInput(f.elevation, { min: 0, max: 5 });
  const rotSel = select(['0', '90', '180', '270'].map(v => ({ value: v, label: `${v}°` })), String(f.rotation));
  const colorIn = colorInput(f.color || DEFAULT_COLORS[f.type]);

  async function submit() {
    const next = structuredClone(house);
    Object.assign(findFurniture(next, id), {
      name: nameIn.value.trim() || f.name, notes: notesIn.value, type: typeSel.value,
      width: num(wIn, f.width), depth: num(dIn, f.depth), height: num(hIn, f.height),
      elevation: num(eIn, 0), rotation: Number(rotSel.value), color: colorIn.value,
    });
    if (await commit(next)) showFurniture(id);
  }

  async function remove() {
    if (!confirm(`Delete “${f.name}”? This can't be undone.`)) return;
    const next = structuredClone(house);
    const room = findRoom(next, r.id);
    room.furniture = room.furniture.filter(x => x.id !== id);
    if (await commit(next)) showRoom(r.id);
  }

  render([homeCrumb(), roomCrumb(r), { label: f.name, onClick: () => showFurniture(id) }, { label: 'Edit' }], [
    title(`Edit ${f.name}`),
    field('Name', nameIn),
    field('Notes', notesIn),
    row(field('Shape', typeSel), field('Color', colorIn)),
    row(field('Width (m)', wIn), field('Depth (m)', dIn), field('Height (m)', hIn)),
    row(field('Off the floor (m)', eIn), field('Facing', rotSel)),
    el('p', 'field-hint', 'Facing 0° is toward the bottom of the floor plan. Rotate ↻ does the same a quarter turn at a time.'),
    actions(button('Save', 'btn btn-primary', submit), button('Cancel', 'btn', () => showFurniture(id))),
    el('div', 'more', button('Delete this furniture', 'link danger', remove)),
  ], { view: 'form' });
}

// ---------- home: edit, export, import, reset ----------

function editHouse() {
  const nameIn = textInput(house.name);
  const notesIn = textArea(house.notes);
  const hIn = numberInput(house.wallHeight, { min: 1.8, max: 6 });
  const iconSel = select(PLACE_TYPES.map(t => ({ value: t.icon, label: `${t.icon} ${t.label}` })), house.icon);
  render([homeCrumb(), { label: 'Edit' }], [
    title('Edit place'),
    row(field('Name', nameIn), field('Kind', iconSel)),
    field('Notes', notesIn),
    field('Ceiling height (m)', hIn),
    actions(
      button('Save', 'btn btn-primary', async () => {
        const next = structuredClone(house);
        Object.assign(next, { name: nameIn.value.trim() || house.name, icon: iconSel.value, notes: notesIn.value, wallHeight: num(hIn, 2.5) });
        if (await commit(next)) showHouse();
      }),
      button('Cancel', 'btn', showHouse),
    ),
  ], { view: 'form' });
}

function exportHouse() {
  const blob = new Blob([JSON.stringify(cleanHouse(house), null, 2)], { type: 'application/json' });
  const a = el('a');
  a.href = URL.createObjectURL(blob);
  a.download = `homeloci-${house.id}.json`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

async function importFile() {
  const file = els.file.files[0];
  els.file.value = '';
  if (!file) return;
  let next;
  try {
    next = normalizeHouse(JSON.parse(await file.text()));
  } catch (err) {
    return toast(err instanceof HouseError ? `${err.message} ${err.list[0]}` : 'That file is not a HomeLoci home.', 5000);
  }
  if (house.rooms.length > 1 && !confirm(`Replace “${house.name}” with the spaces from the file? What is here now will be lost.`)) return;
  if (await commit({ ...next, id: house.id }, { reframe: true })) showHouse();
}

async function startOver() {
  if (!confirm("Delete all spaces and furniture and start again from just the entrance? This can't be undone. Use Export first if you want a backup.")) return;
  if (await commit(starterHouse(identity()), { reframe: true })) showHouse();
}

async function removePlace() {
  if (!confirm(`Delete “${house.name}” with all its spaces and furniture? This can't be undone.`)) return;
  try { await deleteHouse(house.id); } catch (err) { console.error(err); }
  location.href = './';
}

async function loadSample() {
  if (house.rooms.length > 1 && !confirm(`Replace “${house.name}” with the sample home? What is here now will be lost.`)) return;
  try {
    const res = await fetch('data/house.json', { cache: 'no-cache' });
    if (await commit({ ...(await res.json()), ...identity() }, { reframe: true })) showHouse();
  } catch (err) {
    console.error(err);
    toast('Could not load the sample home.');
  }
}

// ---------- toast ----------

let toastTimer = null;
function toast(text, ms = 2800) {
  els.toast.textContent = text;
  els.toast.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { els.toast.hidden = true; }, ms);
}

// ---------- start ----------

async function start() {
  let stored = null;
  try {
    stored = await getHouse(placeId);
  } catch (err) {
    canSave = false;
    console.error(err);
    toast('This browser is not letting HomeLoci save. Changes will be lost when you close the page.', 5000);
  }
  let fresh = !stored;
  try {
    if (stored) house = normalizeHouse(stored);
  } catch (err) {
    console.error(err);
    fresh = true;
    toast('Your saved home could not be read, so this is a new one.', 5000);
  }
  if (!stored && placeId !== 'home' && canSave) return location.replace('./'); // unknown place
  if (fresh) {
    await commit(starterHouse({ id: placeId }), { reframe: true });
    return showHouse();
  }
  reindex();
  showName();
  viewer.load(house);
  refreshMarkers();
  if (house.rooms.length < 2) showHouse();
  else if (!localStorage.getItem('hl-hint-seen')) {
    toast('Tap a piece of furniture to see what is inside', 5000);
    localStorage.setItem('hl-hint-seen', '1');
  }
}

start();
