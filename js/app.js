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
import { t as tr, fmt, translatePage, languagePicker } from './i18n.js';

translatePage();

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
      toast(tr('toast.overlapSpot', { name: hits[0].name }));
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
      toast(tr('toast.saveFailed'), 5000);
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
    title: tr('marker.title', { side: tr(`side.${s.side}`), name: r.name }),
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
const size = o => `${fmt(o.width)} × ${fmt(o.depth)} m`;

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
    nodes.push(el('p', 'empty-card welcome', tr('house.welcomeBefore'), el('span', 'plus-chip', '+'), tr('house.welcomeAfter')));
  }
  if (!house.rooms.length) {
    nodes.push(actions(button(tr('house.addEntrance'), 'btn btn-primary', () => addSpace({ kind: 'entrance' }))));
  } else {
    nodes.push(
      sub(tr('house.spaces')),
      list(house.rooms.map(r => ({
        icon: spaceType(r.kind).icon,
        label: r.name,
        meta: tr('pieces', { n: r.furniture.length }),
        onClick: () => showRoom(r.id, { fly: true }),
      }))),
      actions(button(tr('house.addSpace'), 'btn btn-primary', () => addSpace())),
    );
  }
  nodes.push(el('div', 'more',
    el('a', 'link', tr('house.allPlaces')),
    button(tr('edit'), 'link', editHouse),
    el('details', 'more-menu',
      el('summary', 'link', tr('more')),
      el('div', 'more-items',
        house.rooms.length ? button(tr('house.export'), 'link', exportHouse) : null,
        button(tr('house.import'), 'link', () => els.file.click()),
        button(tr('house.loadSample'), 'link', loadSample),
        button(tr('house.startOver'), 'link danger', startOver),
        button(tr('house.deletePlace'), 'link danger', removePlace),
        languagePicker('lang-select'),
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
    sub(tr('room.furniture')),
    list(r.furniture.map(f => ({
      label: f.name,
      meta: tr('room.noBoxesYet'),
      onClick: () => showFurniture(f.id, { fly: true }),
    })), tr('room.empty')),
    actions(
      button(tr('room.addFurniture'), 'btn btn-primary', () => addFurniture(id)),
      button(tr('edit'), 'btn', () => editRoom(id)),
      moveButton({ kind: 'room', id }, tr('room.move')),
    ),
    el('div', 'more', button(tr('room.addNext'), 'link', () => addSpace({ nextTo: id }))),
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
    el('p', 'meta', `${size(f)} · ${tr('furn.high', { h: fmt(f.height) })}`),
    notes(f.notes),
    sub(tr('furn.boxes')),
    el('p', 'empty', tr('furn.noBoxes')),
    actions(
      button(tr('edit'), 'btn', () => editFurniture(id)),
      moveButton({ kind: 'furniture', id }, tr('furn.move')),
      button(tr('furn.rotate'), 'btn', () => rotateFurniture(id)),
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
    b.textContent = on ? tr('done') : b.dataset.label;
    b.classList.toggle('btn-on', on);
  }
  refreshMarkers();
  if (target) {
    toast(target.kind === 'room'
      ? tr('toast.dragSpace')
      : tr('toast.dragFurniture'), 4000);
  }
}

// ---------- add / edit spaces ----------

function addSpace({ kind, nextTo, side } = {}) {
  const from = current.view === 'room' ? current.id
    : current.view === 'furniture' ? index.furniture.get(current.id)?.roomId : null;
  nextTo = index.rooms.has(nextTo) ? nextTo : from ?? house.rooms.at(-1)?.id;
  const cancel = () => (nextTo ? showRoom(nextTo) : showHouse());

  if (!kind) {
    render([homeCrumb(), { label: tr('addSpace.crumb') }], [
      title(tr('addSpace.what')),
      typeGrid(SPACE_TYPES, t => addSpace({ kind: t.kind, nextTo, side })),
      actions(button(tr('cancel'), 'btn', cancel)),
    ], { view: 'form' });
    return;
  }

  const t = spaceType(kind);
  const first = !house.rooms.length;
  const nameIn = textInput(uniqueName(t.label, house.rooms.map(r => r.name)));
  const wIn = numberInput(t.width, { min: 0.5, max: 50 });
  const dIn = numberInput(t.depth, { min: 0.5, max: 50 });
  const msg = el('p', 'form-msg');
  const save = button(tr('add'), 'btn btn-primary', submit);
  for (const i of [wIn, dIn]) i.addEventListener('input', update);

  let neighborSel, sideSeg, alignSeg, doorChk;
  const neighbor = () => index.rooms.get(neighborSel.value);
  if (!first) {
    neighborSel = select(house.rooms.map(r => ({ value: r.id, label: r.name })), nextTo);
    alignSeg = segmented(
      ['start', 'center', 'end'].map(v => ({ value: v, label: tr(`align.${v}`) })),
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
    msg.textContent = hits.length ? tr('addSpace.overlaps', { name: hits[0].name }) : '';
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

  render([homeCrumb(), { label: t.label }], [
    title(`${t.icon} ${t.label}`),
    field(tr('form.name'), nameIn),
    row(field(tr('form.width'), wIn), field(tr('form.depth'), dIn)),
    first
      ? el('p', 'field-hint', tr('addSpace.firstHint'))
      : [
        field(tr('addSpace.nextTo'), neighborSel),
        field(tr('addSpace.side'), sideSeg, tr('addSpace.sideHint')),
        field(tr('addSpace.align'), alignSeg),
        el('label', 'check-row', doorChk, tr('addSpace.door')),
      ],
    msg,
    actions(save, button(tr('cancel'), 'btn', cancel)),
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
  const floorSel = select(FLOORS.map(v => ({ value: v, label: tr(`floor.${v}`) })), r.floor);
  const colorIn = colorInput(r.floorColor);
  const outdoorChk = checkbox(r.outdoor);
  const doors = structuredClone(r.doors);
  const doorList = el('div', 'doors');

  function drawDoors() {
    doorList.replaceChildren(...doors.map((d, i) => {
      const wall = select(SIDES.map(v => ({ value: v, label: tr(`side.${v}`) })), d.wall);
      const off = numberInput(d.offset, { min: 0, max: 50 });
      const wd = numberInput(d.width, { min: 0.3, max: 10 });
      wall.addEventListener('change', () => { d.wall = wall.value; });
      off.addEventListener('input', () => { d.offset = num(off); });
      wd.addEventListener('input', () => { d.width = num(wd, 0.9); });
      return el('div', 'door-row',
        field(tr('form.wall'), wall), field(tr('form.fromCorner'), off), field(tr('form.doorWidth'), wd),
        button('×', 'icon-btn', () => { doors.splice(i, 1); drawDoors(); }, { title: tr('form.removeDoor') }));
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
    if (hits.length) return toast(tr('toast.sizeOverlap', { name: hits[0].name }));
    if (await commit(next)) showRoom(id);
  }

  async function remove() {
    const n = r.furniture.length;
    if (!confirm(n ? tr('confirm.deleteSpaceWith', { name: r.name, n }) : tr('confirm.deleteSpace', { name: r.name }))) return;
    const next = structuredClone(house);
    next.rooms = next.rooms.filter(o => o.id !== id);
    if (await commit(next)) showHouse();
  }

  render([homeCrumb(), roomCrumb(r), { label: tr('edit') }], [
    title(tr('form.editTitle', { name: r.name })),
    field(tr('form.name'), nameIn),
    field(tr('form.notes'), notesIn),
    row(field(tr('form.width'), wIn), field(tr('form.depth'), dIn)),
    row(field(tr('form.floor'), floorSel), field(tr('form.floorColor'), colorIn)),
    el('label', 'check-row', outdoorChk, tr('form.outdoor')),
    sub(tr('form.doors')),
    el('p', 'field-hint', tr('form.doorsHint')),
    doorList,
    button(tr('form.addDoor'), 'link', () => { doors.push({ wall: 'south', offset: 0.3, width: 0.9 }); drawDoors(); }),
    actions(button(tr('save'), 'btn btn-primary', submit), button(tr('cancel'), 'btn', () => showRoom(id))),
    el('div', 'more', button(tr('form.deleteSpace'), 'link danger', remove)),
  ], { view: 'form' });
}

// ---------- add / edit furniture ----------

function addFurniture(roomId) {
  const r = index.rooms.get(roomId);
  render([homeCrumb(), roomCrumb(r), { label: tr('addFurniture.crumb') }], [
    title(tr('addFurniture.what')),
    typeGrid(FURNITURE_PRESETS, p => createFurniture(roomId, p)),
    actions(button(tr('cancel'), 'btn', () => showRoom(roomId))),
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
  const typeSel = select(FURNITURE_TYPES.map(v => ({ value: v, label: tr(`shape.${v}`) })), f.type);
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
    if (!confirm(tr('confirm.deleteFurniture', { name: f.name }))) return;
    const next = structuredClone(house);
    const room = findRoom(next, r.id);
    room.furniture = room.furniture.filter(x => x.id !== id);
    if (await commit(next)) showRoom(r.id);
  }

  render([homeCrumb(), roomCrumb(r), { label: f.name, onClick: () => showFurniture(id) }, { label: tr('edit') }], [
    title(tr('form.editTitle', { name: f.name })),
    field(tr('form.name'), nameIn),
    field(tr('form.notes'), notesIn),
    row(field(tr('form.shape'), typeSel), field(tr('form.color'), colorIn)),
    row(field(tr('form.width'), wIn), field(tr('form.depth'), dIn), field(tr('form.height'), hIn)),
    row(field(tr('form.elevation'), eIn), field(tr('form.facing'), rotSel)),
    el('p', 'field-hint', tr('form.facingHint')),
    actions(button(tr('save'), 'btn btn-primary', submit), button(tr('cancel'), 'btn', () => showFurniture(id))),
    el('div', 'more', button(tr('form.deleteFurniture'), 'link danger', remove)),
  ], { view: 'form' });
}

// ---------- home: edit, export, import, reset ----------

function editHouse() {
  const nameIn = textInput(house.name);
  const notesIn = textArea(house.notes);
  const hIn = numberInput(house.wallHeight, { min: 1.8, max: 6 });
  const iconSel = select(PLACE_TYPES.map(t => ({ value: t.icon, label: `${t.icon} ${t.label}` })), house.icon);
  render([homeCrumb(), { label: tr('edit') }], [
    title(tr('form.editPlace')),
    row(field(tr('form.name'), nameIn), field(tr('form.kind'), iconSel)),
    field(tr('form.notes'), notesIn),
    field(tr('form.ceiling'), hIn),
    actions(
      button(tr('save'), 'btn btn-primary', async () => {
        const next = structuredClone(house);
        Object.assign(next, { name: nameIn.value.trim() || house.name, icon: iconSel.value, notes: notesIn.value, wallHeight: num(hIn, 2.5) });
        if (await commit(next)) showHouse();
      }),
      button(tr('cancel'), 'btn', showHouse),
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
    return toast(err instanceof HouseError ? `${err.message} ${err.list[0]}` : tr('toast.badFile'), 5000);
  }
  if (house.rooms.length > 1 && !confirm(tr('confirm.replaceFile', { name: house.name }))) return;
  if (await commit({ ...next, id: house.id }, { reframe: true })) showHouse();
}

async function startOver() {
  if (!confirm(tr('confirm.startOver'))) return;
  if (await commit(starterHouse(identity()), { reframe: true })) showHouse();
}

async function removePlace() {
  if (!confirm(tr('confirm.deletePlace', { name: house.name }))) return;
  try { await deleteHouse(house.id); } catch (err) { console.error(err); }
  location.href = './';
}

async function loadSample() {
  if (house.rooms.length > 1 && !confirm(tr('confirm.replaceSample', { name: house.name }))) return;
  try {
    const res = await fetch('data/house.json', { cache: 'no-cache' });
    if (await commit({ ...(await res.json()), ...identity() }, { reframe: true })) showHouse();
  } catch (err) {
    console.error(err);
    toast(tr('toast.sampleFailed'));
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
    toast(tr('toast.noStorage'), 5000);
  }
  let fresh = !stored;
  try {
    if (stored) house = normalizeHouse(stored);
  } catch (err) {
    console.error(err);
    fresh = true;
    toast(tr('toast.unreadable'), 5000);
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
    toast(tr('toast.tapHint'), 5000);
    localStorage.setItem('hl-hint-seen', '1');
  }
}

start();
