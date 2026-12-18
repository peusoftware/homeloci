import { normalizeHouse, HouseError, FLOORS } from './house.js';
import { createViewer } from './viewer.js';
import { getHouse, saveHouse, deleteHouse, cleanHouse, prunePhotos } from './store.js';
import { shrinkImage, storePhoto, photoImg, photosToData, photosFromData } from './photos.js';
import { searchPlace, fold } from './search.js';
import { FURNITURE_TYPES, DEFAULT_COLORS } from './furniture.js';
import { modelFor, modelColor, thumbURL } from './models.js';
import {
  SPACE_TYPES, FURNITURE_PRESETS, FURNITURE_CATEGORIES, SIDES, spaceType, uid, uniqueName,
  placeNextTo, overlapping, doorTo, freeSide, emptyHouse, starterHouse, freeSpots, PLACE_TYPES,
} from './model.js';
import {
  el, button, field, textInput, textArea, numberInput, select, colorInput, checkbox, num, row, segmented,
} from './ui.js';
import { getUser, signOut } from './auth.js';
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
  search: $('#search'),
  results: $('#search-results'),
};

// which place this page shows (app.html?place=…); the first one is "home"
const placeId = new URLSearchParams(location.search).get('place') || 'home';
let house = normalizeHouse(emptyHouse({ id: placeId }));
// keep the place's identity when its contents are replaced (import, sample, start over)
const identity = () => ({ id: house.id, name: house.name, icon: house.icon });
const index = { rooms: new Map(), furniture: new Map(), items: new Map() };
let current = { view: 'none' }; // what the panel shows
let moving = null;              // { kind, id } while move mode is on
let canSave = true;

const viewer = createViewer($('#viewport'), {
  onPick: handlePick,
  onDragEnd: handleDragEnd,
  pinPreview: id => photoImg(id, 'tip-img'),
});

// ---------- wiring ----------

$('#btn-overview').addEventListener('click', () => viewer.recenter());
$('#btn-rooms').addEventListener('click', () => showHouse());
// tapping the place's name in the top bar renames it
els.houseName.addEventListener('click', () => showHouse({ frame: false, rename: true }));
els.houseName.addEventListener('keydown', e => {
  if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); showHouse({ frame: false, rename: true }); }
});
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
  if (hit.kind === 'pin') showItem(hit.id, { fly: true });
  else if (hit.kind === 'furniture') showFurniture(hit.id, { fly: true });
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
    const f = findFurniture(next, id);
    // pins on this piece move with it
    for (const it of next.items) {
      const s = it.where.spot;
      if (it.where.furniture === id && s?.on === 'furniture') { s.x = round3(s.x + x - f.x); s.z = round3(s.z + z - f.z); }
    }
    Object.assign(f, { x, z });
  }
  await commit(next);
}

// ---------- saving ----------

function reindex() {
  index.rooms.clear(); index.furniture.clear(); index.items.clear();
  for (const it of house.items) index.items.set(it.id, it);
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
  cancelAnimationFrame(previewFrame);
  previewing = false;
  viewer.load(house, { keepCamera: !reframe });
  refreshMarkers();
  refreshPins();
  if (canSave) {
    try { await saveHouse(house); } catch (err) {
      canSave = false;
      console.error(err);
      toast(tr('toast.saveFailed'), 5000);
    }
    if (canSave) prunePhotos().catch(console.error);
  }
  return true;
}

// ---------- live preview while a form is open (nothing is saved until Save) ----------

let previewing = false;
let previewFrame = 0;

// Show a changed copy of the place in 3D without saving it. Bad values (mid-typing) are skipped.
function preview(next) {
  cancelAnimationFrame(previewFrame);
  previewFrame = requestAnimationFrame(() => {
    let h;
    try { h = normalizeHouse(cleanHouse(next)); } catch { return; }
    previewing = true;
    viewer.load(h, { keepCamera: true });
  });
}

// Put the saved place back on screen (Cancel, closing the panel, leaving the form).
function endPreview() {
  cancelAnimationFrame(previewFrame);
  if (!previewing) return;
  previewing = false;
  viewer.load(house, { keepCamera: true });
}

// The open form's `draft()`: the place as it would look with the form's values.
// Any change in the panel re-runs it and previews the result. render() clears it.
let liveDraft = null;
const livePreview = (_body, draft) => { liveDraft = draft; };
const runDraft = () => { if (liveDraft) preview(liveDraft()); };
els.body.addEventListener('input', runDraft);
els.body.addEventListener('change', runDraft);
els.body.addEventListener('click', e => { if (e.target.closest('button')) setTimeout(runDraft); });

function showName() {
  els.houseName.textContent = `${house.icon} ${house.name}`;
  document.title = `HomeLoci: ${house.name}`;
}

const findRoom = (h, id) => h.rooms.find(r => r.id === id);
const findFurniture = (h, id) => h.rooms.flatMap(r => r.furniture).find(f => f.id === id);

// ---------- panel ----------

function render(crumbs, nodes, { view, id } = {}) {
  liveDraft = null;
  endPreview();
  setMoving(null);
  viewer.setGhost(null);
  current = { view, id };
  viewer.pickPoint(null);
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
  refreshPins();
}

function closePanel() {
  liveDraft = null;
  endPreview();
  setMoving(null);
  viewer.setGhost(null);
  els.panel.hidden = true;
  document.body.classList.remove('panel-open');
  current = { view: 'none' };
  viewer.pickPoint(null);
  viewer.select(null);
  updateInsets();
  refreshMarkers();
  refreshPins();
}

// "+" on the ground next to every free side: of the open space, or of all spaces otherwise
function refreshMarkers() {
  if (['form', 'furniture', 'item', 'spot'].includes(current.view) || moving) return viewer.setMarkers([]);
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

// A panel title you can tap to rename in place (Enter or leaving the field saves, Esc cancels).
function editableTitle(text, onRename) {
  const h = el('h2', 'panel-title editable');
  const label = el('span', 'title-text', text);
  label.title = tr('rename');
  const pen = button('✏️', 'title-edit', start, { title: tr('rename') });
  pen.setAttribute('aria-label', tr('rename'));
  label.addEventListener('click', start);
  h.append(label, pen);
  function start() {
    const input = textInput(text, { maxLength: 60 });
    input.classList.add('title-input');
    input.setAttribute('aria-label', tr('rename'));
    let finished = false;
    const finish = async keep => {
      if (finished) return;
      finished = true;
      const v = input.value.trim();
      if (keep && v && v !== text) await onRename(v);
      else h.replaceChildren(label, pen);
    };
    input.addEventListener('keydown', e => {
      if (e.key === 'Enter') { e.preventDefault(); finish(true); }
      if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); finish(false); }
    });
    input.addEventListener('blur', () => finish(true));
    h.replaceChildren(input);
    input.focus();
    input.select();
  }
  h.startRename = start;
  return h;
}

async function renameHouse(name) {
  const next = structuredClone(house);
  next.name = name;
  if (await commit(next)) showHouse({ frame: false });
}

async function renameRoom(id, name) {
  const next = structuredClone(house);
  next.rooms.find(r => r.id === id).name = name;
  if (await commit(next)) showRoom(id);
}

async function renameFurniture(id, name) {
  const next = structuredClone(house);
  for (const r of next.rooms) for (const f of r.furniture) if (f.id === id) f.name = name;
  if (await commit(next)) showFurniture(id);
}
const notes = text => (text ? el('p', 'notes', text) : null);
const sub = text => el('h3', 'list-title', text);
const actions = (...b) => el('div', 'actions', ...b);
const size = o => `${fmt(o.width)} × ${fmt(o.depth)} m`;

function list(items, empty) {
  if (!items.length) return el('p', 'empty', empty);
  return el('ul', 'list', items.map(it => {
    const b = button('', 'list-item', it.onClick);
    b.append(el('span', 'li-icon', it.icon || ''), el('span', 'li-label', it.label), el('span', 'li-meta', it.meta || ''));
    if (it.cls) b.classList.add(it.cls);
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

function showHouse({ frame = true, rename = false } = {}) {
  viewer.select(null);
  const heading = editableTitle(house.name, renameHouse);
  heading.prepend(el('span', 'title-icon', house.icon));
  const nodes = [heading, notes(house.notes)];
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
      actions(
        button(tr('items.add'), 'btn btn-primary', () => itemForm()),
        button(tr('house.addSpace'), 'btn', () => addSpace()),
      ),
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
        button(tr('auth.signOut'), 'link', signOut),
        languagePicker('lang-select'),
      )),
  ));
  nodes.at(-1).firstChild.href = './';
  render([{ label: house.name }], nodes, { view: 'house' });
  if (frame) viewer.overview();
  if (rename) heading.startRename();
}

function showRoom(id, { fly = false } = {}) {
  const r = index.rooms.get(id);
  if (!r) return showHouse();
  viewer.select(null);
  const t = spaceType(r.kind);
  const items = house.items.filter(it => it.where.room === id);
  render([homeCrumb(), { label: r.name }], [
    editableTitle(r.name, name => renameRoom(id, name)),
    el('p', 'meta', `${t.icon} ${t.label} · ${size(r)}`),
    notes(r.notes),
    sub(tr('items.title')),
    itemList(items, tr('items.emptyRoom'), { showSpot: true }),
    actions(button(tr('items.add'), 'btn btn-primary', () => itemForm({ room: id }))),
    sub(tr('room.furniture')),
    list(r.furniture.map(f => ({
      label: f.name,
      meta: (n => (n ? tr('items', { n }) : ''))(house.items.filter(it => it.where.furniture === f.id).length),
      onClick: () => showFurniture(f.id, { fly: true }),
    })), tr('room.empty')),
    actions(
      button(tr('room.addFurniture'), 'btn', () => addFurniture(id)),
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
    editableTitle(f.name, name => renameFurniture(id, name)),
    el('p', 'meta', `${size(f)} · ${tr('furn.high', { h: fmt(f.height) })}`),
    notes(f.notes),
    sub(tr('items.title')),
    itemList(house.items.filter(it => it.where.furniture === id), tr('items.emptyFurniture')),
    actions(button(tr('items.add'), 'btn btn-primary', () => itemForm({ room: r.id, furniture: id }))),
    sub(tr('more')),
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
  // Wall / Railing / Open for each side
  const sides = structuredClone(r.sides);
  const sideKinds = ['wall', 'railing', 'open'].map(v => ({ value: v, label: tr(`sideKind.${v}`) }));
  const sideSegs = {};
  const sideRows = el('div', 'sides',
    ...['north', 'east', 'south', 'west'].map(w => {
      sideSegs[w] = segmented(sideKinds, sides[w], v => { sides[w] = v; });
      return el('div', 'side-row', el('span', 'side-name', tr(`side.${w}`)), sideSegs[w]);
    }));
  // outdoor spaces start open, indoor ones walled; each side can still be changed after
  outdoorChk.addEventListener('change', () => {
    for (const w of Object.keys(sides)) { sides[w] = outdoorChk.checked ? 'open' : 'wall'; sideSegs[w].set(sides[w]); }
  });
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

  // the place as it would look with this form's values
  function draft() {
    const next = structuredClone(house);
    Object.assign(findRoom(next, id), {
      name: nameIn.value.trim() || r.name, notes: notesIn.value,
      width: num(wIn, r.width), depth: num(dIn, r.depth),
      floor: floorSel.value, floorColor: colorIn.value, outdoor: outdoorChk.checked,
      sides: { ...sides },
      doors: structuredClone(doors),
    });
    return next;
  }

  async function submit() {
    const next = draft();
    const hits = overlapping(findRoom(next, id), next.rooms, id);
    if (hits.length) return toast(tr('toast.sizeOverlap', { name: hits[0].name }));
    if (await commit(next)) showRoom(id);
  }

  async function remove() {
    const n = r.furniture.length;
    const m = house.items.filter(it => it.where.room === id).length;
    const ask = (n ? tr('confirm.deleteSpaceWith', { name: r.name, n }) : tr('confirm.deleteSpace', { name: r.name }))
      + (m ? `\n\n${tr('confirm.alsoItems', { n: m })}` : '');
    if (!confirm(ask)) return;
    const next = structuredClone(house);
    next.rooms = next.rooms.filter(o => o.id !== id);
    next.items = next.items.filter(it => it.where.room !== id);
    if (await commit(next)) showHouse();
  }

  render([homeCrumb(), roomCrumb(r), { label: tr('edit') }], [
    title(tr('form.editTitle', { name: r.name })),
    field(tr('form.name'), nameIn),
    field(tr('form.notes'), notesIn),
    row(field(tr('form.width'), wIn), field(tr('form.depth'), dIn)),
    row(field(tr('form.floor'), floorSel), field(tr('form.floorColor'), colorIn)),
    el('label', 'check-row', outdoorChk, tr('form.outdoor')),
    sub(tr('form.sides')),
    el('p', 'field-hint', tr('form.sidesHint')),
    sideRows,
    sub(tr('form.doors')),
    el('p', 'field-hint', tr('form.doorsHint')),
    doorList,
    button(tr('form.addDoor'), 'link', () => { doors.push({ wall: 'south', offset: 0.3, width: 0.9 }); drawDoors(); }),
    actions(button(tr('save'), 'btn btn-primary', submit), button(tr('cancel'), 'btn', () => showRoom(id))),
    el('div', 'more', button(tr('form.deleteSpace'), 'link danger', remove)),
  ], { view: 'form' });
  livePreview(els.body, draft);
}

// ---------- add / edit furniture ----------

// a preset's picture: the model's thumbnail, or the simple shape's emoji
function presetIcon(p) {
  if (p.model === 'none' || !p.model) return el('span', 'type-icon', p.icon);
  const img = el('img', 'type-thumb');
  img.src = thumbURL(p.model);
  img.alt = '';
  img.loading = 'lazy';
  return img;
}

let catalogCat = 'all'; // remembered between visits
function addFurniture(roomId) {
  const r = index.rooms.get(roomId);
  const query = el('input', 'input catalog-search');
  query.type = 'search';
  query.placeholder = tr('catalog.search');
  const chips = el('div', 'chips-row');
  const grid = el('div', 'type-grid catalog-grid');

  function fill() {
    const q = fold(query.value.trim());
    const list = FURNITURE_PRESETS.filter(p => (q ? fold(`${p.label} ${tr(`cat.${p.cat}`)}`).includes(q) : catalogCat === 'all' || p.cat === catalogCat));
    grid.replaceChildren(...(list.length ? list.map(p => {
      const b = button('', 'type-btn', () => createFurniture(roomId, p));
      b.append(presetIcon(p), el('span', 'type-label', p.label));
      return b;
    }) : [el('p', 'empty-card', tr('catalog.none'))]));
    for (const c of chips.children) c.classList.toggle('on', !q && c.dataset.cat === catalogCat);
  }
  chips.append(...['all', ...FURNITURE_CATEGORIES].map(c => {
    const b = button(tr(`cat.${c}`), 'chip-cat', () => { catalogCat = c; query.value = ''; fill(); grid.scrollIntoView?.({ block: 'nearest' }); });
    b.dataset.cat = c;
    return b;
  }));
  query.addEventListener('input', fill);
  fill();

  render([homeCrumb(), roomCrumb(r), { label: tr('addFurniture.crumb') }], [
    title(tr('addFurniture.what')),
    query,
    chips,
    grid,
    actions(button(tr('cancel'), 'btn', () => showRoom(roomId))),
  ], { view: 'form' });
  chips.querySelector('.on')?.scrollIntoView?.({ inline: 'center', block: 'nearest' });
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
    ...(p.model ? { model: p.model } : {}),
    ...(p.elevation ? { elevation: p.elevation } : {}),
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
  // one list grouped like the catalog: every model, then the simple shapes
  const looks = [];
  const typeSel = el('select', 'input');
  for (const c of FURNITURE_CATEGORIES.filter(c => c !== 'shapes')) {
    const group = el('optgroup');
    group.label = tr(`cat.${c}`);
    for (const p of FURNITURE_PRESETS.filter(p => p.cat === c)) {
      looks.push({ value: `m:${p.model}`, model: p.model, type: p.type });
      group.append(Object.assign(el('option', null, p.label), { value: `m:${p.model}` }));
    }
    typeSel.append(group);
  }
  const shapes = el('optgroup');
  shapes.label = tr('cat.shapes');
  for (const v of FURNITURE_TYPES) {
    looks.push({ value: `s:${v}`, model: 'none', type: v });
    shapes.append(Object.assign(el('option', null, tr(`shape.${v}`)), { value: `s:${v}` }));
  }
  typeSel.append(shapes);
  const fm = modelFor(f);
  typeSel.value = fm ? `m:${fm}` : `s:${f.type}`;
  const look = () => looks.find(l => l.value === typeSel.value);
  const wIn = numberInput(f.width, { min: 0.05, max: 20 });
  const dIn = numberInput(f.depth, { min: 0.05, max: 20 });
  const hIn = numberInput(f.height, { min: 0.01, max: 5 });
  const eIn = numberInput(f.elevation, { min: 0, max: 5 });
  const rotSel = select(['0', '90', '180', '270'].map(v => ({ value: v, label: `${v}°` })), String(f.rotation));
  const colorIn = colorInput(f.color || DEFAULT_COLORS[f.type]);
  // the color is kept only once it is picked; until then models keep their own colors
  let colorSet = !!f.color;
  colorIn.addEventListener('input', () => { colorSet = true; });
  // with no color picked, the swatch shows the model's own color
  const showOwnColor = async () => {
    const l = look();
    const c = l.model !== 'none' ? await modelColor(l.model).catch(() => null) : null;
    if (!colorSet && l === look()) colorIn.value = c || DEFAULT_COLORS[l.type] || colorIn.value;
  };
  const colorReset = button(tr('form.originalColors'), 'link', () => {
    colorSet = false;
    showOwnColor();
    els.body.dispatchEvent(new Event('input', { bubbles: true }));
  });
  if (!colorSet) showOwnColor();

  function draft() {
    const next = structuredClone(house);
    Object.assign(findFurniture(next, id), {
      name: nameIn.value.trim() || f.name, notes: notesIn.value, type: look().type, model: look().model,
      width: num(wIn, f.width), depth: num(dIn, f.depth), height: num(hIn, f.height),
      elevation: num(eIn, 0), rotation: Number(rotSel.value), color: colorSet ? colorIn.value : null,
    });
    return next;
  }

  async function submit() {
    if (await commit(draft())) showFurniture(id);
  }

  async function remove() {
    const m = house.items.filter(it => it.where.furniture === id).length;
    if (!confirm(tr('confirm.deleteFurniture', { name: f.name }) + (m ? `\n\n${tr('confirm.itemsStay', { n: m, room: r.name })}` : ''))) return;
    const next = structuredClone(house);
    const room = findRoom(next, r.id);
    room.furniture = room.furniture.filter(x => x.id !== id);
    for (const it of next.items) if (it.where.furniture === id) it.where.furniture = null;
    if (await commit(next)) showRoom(r.id);
  }

  render([homeCrumb(), roomCrumb(r), { label: f.name, onClick: () => showFurniture(id) }, { label: tr('edit') }], [
    title(tr('form.editTitle', { name: f.name })),
    field(tr('form.name'), nameIn),
    field(tr('form.notes'), notesIn),
    field(tr('form.shape'), typeSel),
    row(field(tr('form.color'), colorIn), el('div', 'field color-reset', colorReset)),
    row(field(tr('form.width'), wIn), field(tr('form.depth'), dIn), field(tr('form.height'), hIn)),
    row(field(tr('form.elevation'), eIn), field(tr('form.facing'), rotSel)),
    el('p', 'field-hint', tr('form.facingHint')),
    actions(button(tr('save'), 'btn btn-primary', submit), button(tr('cancel'), 'btn', () => showFurniture(id))),
    el('div', 'more', button(tr('form.deleteFurniture'), 'link danger', remove)),
  ], { view: 'form' });
  // a new look gets its own default color, unless a color was picked
  typeSel.addEventListener('change', () => { if (!colorSet) showOwnColor(); });
  livePreview(els.body, draft);
}

// ---------- items: the things you own, and where they are ----------

const itemIcon = it => (it.photos[0] ? photoImg(it.photos[0], 'li-thumb') : '🏷️');
const itemPath = it => [
  index.rooms.get(it.where.room)?.name,
  index.furniture.get(it.where.furniture)?.name
    || (it.where.spot && it.where.spot.on !== 'furniture' ? tr(`spot.on.${it.where.spot.on}`) : null),
].filter(Boolean);

const round3 = v => Math.round(v * 1000) / 1000;

// world position of an item's pin (spots are stored relative to their space)
function spotWorld(it) {
  const r = index.rooms.get(it.where.room), s = it.where.spot;
  if (!r || !s) return null;
  return { x: r.x + s.x, y: s.y, z: r.z + s.z, nx: s.nx, ny: s.ny, nz: s.nz };
}

// small pins on every item that has an exact spot; the open one is bigger and lit
let draftPin = null; // { id, ...world point } while marking a spot
function refreshPins() {
  const open = current.view === 'item' || current.view === 'spot' ? current.id : null;
  const pins = [];
  for (const it of house.items) {
    if (draftPin && it.id === draftPin.id) continue;
    const p = spotWorld(it);
    if (p) pins.push({ id: it.id, name: it.name, photo: it.photos[0], ...p, active: it.id === open });
  }
  if (draftPin) pins.push({ ...draftPin, name: index.items.get(draftPin.id)?.name, active: true });
  viewer.setPins(pins);
}

function itemList(items, empty, { showSpot = false } = {}) {
  return list(items.map(it => ({
    icon: itemIcon(it),
    label: it.name,
    meta: showSpot ? index.furniture.get(it.where.furniture)?.name || '' : '',
    onClick: () => showItem(it.id, { fly: true }),
    cls: 'item-row',
  })), empty);
}

// Light up where the item is: its piece of furniture, else its space.
function flyToItem(it) {
  const p = spotWorld(it);
  if (p) {
    viewer.select(index.furniture.has(it.where.furniture) ? it.where.furniture : null, { quiet: true });
    viewer.focusPoint(p);
  } else if (it.where.furniture && index.furniture.has(it.where.furniture)) {
    viewer.select(it.where.furniture);
    viewer.focusFurniture(it.where.furniture);
  } else if (it.where.room) {
    viewer.select(null);
    viewer.focusRoom(it.where.room);
  }
}

function showItem(id, { fly = false } = {}) {
  const it = index.items.get(id);
  if (!it) return showHouse();
  const r = index.rooms.get(it.where.room);
  const f = index.furniture.get(it.where.furniture);
  const crumbs = [homeCrumb()];
  if (r) crumbs.push(roomCrumb(r));
  if (f) crumbs.push({ label: f.name, onClick: () => showFurniture(f.id, { fly: true }) });
  crumbs.push({ label: it.name });
  render(crumbs, [
    editableTitle(it.name, name => saveItem(id, { name })),
    el('p', 'meta item-where', `📍 ${itemPath(it).join(' › ') || tr('item.nowhere')}`),
    it.where.room ? el('div', 'actions spot-actions',
      button(it.where.spot ? tr('spot.change') : tr('spot.mark'), it.where.spot ? 'btn' : 'btn btn-accent', () => markSpot(id))) : null,
    it.photos[0] ? photoImg(it.photos[0], 'item-photo') : null,
    notes(it.notes),
    actions(
      button(tr('edit'), 'btn btn-primary', () => itemForm({ id })),
      button(tr('item.moveTo'), 'btn', () => itemForm({ id, focus: 'where' })),
    ),
    el('div', 'more', button(tr('item.delete'), 'link danger', () => removeItem(id))),
  ], { view: 'item', id });
  if (fly) flyToItem(it);
  else viewer.select(it.where.furniture || null, { quiet: true });
}

// Tap the exact place in 3D (a nail on the wall, the floor by the door, the top of a shelf).
function markSpot(id) {
  const it = index.items.get(id);
  let hit = null;
  const done = button(tr('spot.done'), 'btn btn-primary', save);
  done.disabled = !it.where.spot;
  const status = el('p', 'meta', it.where.spot ? `📍 ${itemPath(it).join(' › ')}` : tr('spot.none'));
  async function save() {
    if (!hit) return showItem(id);
    const r = index.rooms.get(hit.roomId);
    const where = {
      room: hit.roomId,
      furniture: hit.furnitureId,
      spot: {
        x: round3(hit.point.x - r.x), y: round3(hit.point.y), z: round3(hit.point.z - r.z),
        nx: round3(hit.normal.x), ny: round3(hit.normal.y), nz: round3(hit.normal.z), on: hit.on,
      },
    };
    draftPin = null;
    await saveItem(id, { where });
  }
  async function clear() {
    draftPin = null;
    await saveItem(id, { where: { ...it.where, spot: null } });
  }
  render([homeCrumb(), { label: it.name, onClick: () => showItem(id) }, { label: tr('spot.crumb') }], [
    title(tr('spot.title', { name: it.name })),
    el('p', 'field-hint spot-hint', tr('spot.hint')),
    status,
    actions(done, button(tr('cancel'), 'btn', () => { draftPin = null; showItem(id); })),
    it.where.spot ? el('div', 'more', button(tr('spot.remove'), 'link danger', clear)) : null,
  ], { view: 'spot', id });
  viewer.pickPoint(s => {
    if (s.cap) return toast(tr('spot.capHint'), 4000);
    // a wall between two spaces belongs to the side that was tapped
    if (s.on === 'wall') {
      const px = s.point.x + s.normal.x * 0.2, pz = s.point.z + s.normal.z * 0.2;
      const side = house.rooms.find(r => px > r.x && px < r.x + r.width && pz > r.z && pz < r.z + r.depth);
      if (side) s.roomId = side.id;
    }
    hit = s;
    draftPin = { id, x: s.point.x, y: s.point.y, z: s.point.z, nx: s.normal.x, ny: s.normal.y, nz: s.normal.z };
    refreshPins();
    const room = index.rooms.get(s.roomId)?.name;
    const what = s.furnitureId ? index.furniture.get(s.furnitureId)?.name : tr(`spot.on.${s.on}`);
    status.textContent = `📍 ${[room, what].filter(Boolean).join(' › ')}`;
    done.disabled = false;
  });
  // start near where the item is now
  if (spotWorld(it)) viewer.focusPoint(spotWorld(it));
  else if (it.where.furniture) viewer.focusFurniture(it.where.furniture);
  else if (it.where.room) viewer.focusRoom(it.where.room);
}

async function saveItem(id, changes) {
  const next = structuredClone(house);
  Object.assign(next.items.find(x => x.id === id), changes);
  if (await commit(next)) showItem(id);
}

async function removeItem(id) {
  const it = index.items.get(id);
  if (!confirm(tr('confirm.deleteItem', { name: it.name }))) return;
  const next = structuredClone(house);
  next.items = next.items.filter(x => x.id !== id);
  const back = it.where.furniture && index.furniture.has(it.where.furniture)
    ? () => showFurniture(it.where.furniture)
    : it.where.room ? () => showRoom(it.where.room) : showHouse;
  if (await commit(next)) back();
}

// Add or edit an item: name, where it is (space + optional piece of furniture), notes, a photo.
function itemForm({ id = null, room = null, furniture = null, name = '', focus = 'name' } = {}) {
  if (!house.rooms.length) return toast(tr('item.needSpace'));
  const it = id ? index.items.get(id) : null;
  const where = it ? { ...it.where } : { room: room ?? house.rooms[0].id, furniture };
  if (!index.rooms.has(where.room)) where.room = house.rooms[0].id;

  const nameIn = textInput(it?.name ?? name, { maxLength: 80, placeholder: tr('item.namePlaceholder'), enterKeyHint: 'done' });
  const notesIn = textArea(it?.notes ?? '');
  notesIn.placeholder = tr('item.notesPlaceholder');
  const roomSel = select(house.rooms.map(r => ({ value: r.id, label: `${spaceType(r.kind).icon} ${r.name}` })), where.room);
  const spotSel = el('select', 'input');
  const msg = el('p', 'form-msg');

  function fillSpots() {
    const r = index.rooms.get(roomSel.value);
    spotSel.replaceChildren(
      Object.assign(el('option', null, tr('item.loose')), { value: '' }),
      ...r.furniture.map(f => Object.assign(el('option', null, f.name), { value: f.id })),
    );
    spotSel.value = r.furniture.some(f => f.id === where.furniture) ? where.furniture : '';
  }
  // show in 3D where it is going
  function point() {
    where.room = roomSel.value;
    where.furniture = spotSel.value || null;
    if (where.furniture) { viewer.select(where.furniture, { quiet: true }); viewer.focusFurniture(where.furniture); }
    else { viewer.select(null); viewer.focusRoom(where.room); }
  }
  fillSpots();
  roomSel.addEventListener('change', () => { where.furniture = null; fillSpots(); point(); });
  spotSel.addEventListener('change', point);

  // photo: one per item for now; the new one is only stored on Save
  let photo = it?.photos[0] ?? null; // stored id to keep
  let newBlob = null;
  const fileIn = Object.assign(el('input'), { type: 'file', accept: 'image/*', hidden: true });
  const preview = el('div', 'photo-preview');
  const photoBtn = button('', 'btn', () => fileIn.click());
  const dropBtn = button(tr('item.removePhoto'), 'link danger', () => { photo = null; newBlob = null; drawPhoto(); });
  function drawPhoto() {
    preview.replaceChildren();
    if (newBlob) preview.append(Object.assign(el('img', 'item-photo'), { src: URL.createObjectURL(newBlob), alt: '' }));
    else if (photo) preview.append(photoImg(photo, 'item-photo'));
    const has = !!(newBlob || photo);
    photoBtn.textContent = has ? tr('item.changePhoto') : tr('item.addPhoto');
    dropBtn.hidden = !has;
  }
  fileIn.addEventListener('change', async () => {
    const file = fileIn.files[0];
    fileIn.value = '';
    if (!file) return;
    photoBtn.disabled = true;
    try { newBlob = await shrinkImage(file); } catch (err) { console.error(err); toast(tr('item.photoFailed')); }
    photoBtn.disabled = false;
    drawPhoto();
  });
  drawPhoto();

  async function submit(again = false) {
    const nm = nameIn.value.trim();
    if (!nm) { msg.textContent = tr('item.nameNeeded'); nameIn.focus(); return; }
    let photos = photo ? [photo] : [];
    if (newBlob) {
      const pid = uid('photo');
      try { await storePhoto(pid, newBlob); photos = [pid]; } catch (err) { console.error(err); toast(tr('item.photoFailed')); }
    }
    const room = roomSel.value, furn = spotSel.value || null;
    // the exact spot only still holds if the item stays where it was
    const keepSpot = it?.where.spot && it.where.room === room && it.where.furniture === furn;
    const data = {
      name: nm, notes: notesIn.value.trim(), photos,
      where: { room, furniture: furn, spot: keepSpot ? it.where.spot : null },
    };
    const next = structuredClone(house);
    const itemId = id ?? uid(nm);
    if (id) Object.assign(next.items.find(x => x.id === id), data);
    else next.items.push({ id: itemId, ...data, createdAt: new Date().toISOString() });
    if (!(await commit(next))) return;
    if (again) {
      toast(tr('item.saved', { name: nm }));
      itemForm({ room: data.where.room, furniture: data.where.furniture });
    } else showItem(itemId);
  }

  const cancel = () => (it ? showItem(id)
    : where.furniture && index.furniture.has(where.furniture) ? showFurniture(where.furniture)
    : showRoom(where.room));
  nameIn.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); submit(); } });

  const crumbs = [homeCrumb(), it ? { label: it.name, onClick: () => showItem(id) } : { label: tr('item.new') }];
  if (it) crumbs.push({ label: tr('edit') });
  render(crumbs, [
    title(it ? tr('form.editTitle', { name: it.name }) : tr('item.new')),
    field(tr('form.name'), nameIn),
    sub(tr('item.where')),
    row(field(tr('item.space'), roomSel), field(tr('item.spot'), spotSel)),
    field(tr('form.notes'), notesIn),
    sub(tr('item.photo')),
    preview,
    el('div', 'actions', photoBtn, dropBtn),
    fileIn,
    msg,
    actions(
      button(tr('save'), 'btn btn-primary', () => submit()),
      it ? null : button(tr('item.saveAnother'), 'btn', () => submit(true)),
      button(tr('cancel'), 'btn', cancel),
    ),
  ], { view: 'form' });
  point();
  (focus === 'where' ? roomSel : nameIn).focus();
}

// ---------- search ----------

let hits = [];
let active = -1;

function runSearch() {
  const q = els.search.value.trim();
  if (!q) return closeSearch(false);
  hits = searchPlace(house, q);
  active = hits.length ? 0 : -1;
  const rows = hits.map((h, i) => {
    const icon = h.kind === 'item'
      ? (h.photo ? photoImg(h.photo, 'sr-thumb') : '🏷️')
      : h.kind === 'furniture' ? '🪑' : spaceType(index.rooms.get(h.id)?.kind).icon;
    const li = el('li', 'sr', el('span', 'sr-icon', icon),
      el('span', 'sr-text', el('span', 'sr-name', h.name),
        el('span', 'sr-path', h.path.length ? `📍 ${h.path.join(' › ')}` : tr(`search.kind.${h.kind}`))));
    li.setAttribute('role', 'option');
    li.id = `sr-${i}`;
    li.addEventListener('pointerdown', e => e.preventDefault()); // keep focus until click
    li.addEventListener('click', () => openHit(h));
    return li;
  });
  if (!hits.length) {
    const add = button(tr('search.addIt', { q }), 'btn btn-primary sr-add', () => { closeSearch(); itemForm({ name: q, room: roomInView() }); });
    add.addEventListener('pointerdown', e => e.preventDefault());
    rows.push(el('li', 'sr-empty', el('p', null, tr('search.none', { q })), add));
  }
  els.results.replaceChildren(...rows);
  els.results.hidden = false;
  els.search.setAttribute('aria-expanded', 'true');
  markActive();
}

function markActive() {
  [...els.results.querySelectorAll('.sr')].forEach((li, i) => li.classList.toggle('active', i === active));
  if (active >= 0) els.search.setAttribute('aria-activedescendant', `sr-${active}`);
  else els.search.removeAttribute('aria-activedescendant');
}

function closeSearch(clear = true) {
  els.results.hidden = true;
  els.search.setAttribute('aria-expanded', 'false');
  if (clear) els.search.value = '';
  hits = []; active = -1;
}

function openHit(h) {
  closeSearch();
  els.search.blur();
  if (h.kind === 'item') showItem(h.id, { fly: true });
  else if (h.kind === 'furniture') showFurniture(h.id, { fly: true });
  else showRoom(h.id, { fly: true });
}

// the space the panel is showing, so "add it" starts there
function roomInView() {
  if (current.view === 'room') return current.id;
  if (current.view === 'furniture') return index.furniture.get(current.id)?.roomId;
  if (current.view === 'item') return index.items.get(current.id)?.where.room;
  return null;
}

els.search.addEventListener('input', runSearch);
els.search.addEventListener('focus', () => { if (els.search.value.trim()) runSearch(); });
els.search.addEventListener('blur', () => setTimeout(() => closeSearch(false), 150));
els.search.addEventListener('keydown', e => {
  if (e.key === 'ArrowDown' && hits.length) { e.preventDefault(); active = (active + 1) % hits.length; markActive(); }
  else if (e.key === 'ArrowUp' && hits.length) { e.preventDefault(); active = (active - 1 + hits.length) % hits.length; markActive(); }
  else if (e.key === 'Enter') {
    e.preventDefault();
    if (hits[active]) openHit(hits[active]);
    else if (els.search.value.trim()) els.results.querySelector('.sr-add')?.click();
  } else if (e.key === 'Escape') { e.stopPropagation(); closeSearch(); els.search.blur(); }
});
// "/" jumps to search, like many sites
document.addEventListener('keydown', e => {
  if (e.key === '/' && !e.target.closest('input, textarea, select')) { e.preventDefault(); els.search.focus(); }
});

// ---------- home: edit, export, import, reset ----------

function editHouse() {
  const nameIn = textInput(house.name);
  const notesIn = textArea(house.notes);
  const hIn = numberInput(house.wallHeight, { min: 1.8, max: 6 });
  const iconSel = select(PLACE_TYPES.map(t => ({ value: t.icon, label: `${t.icon} ${t.label}` })), house.icon);
  const draft = () => Object.assign(structuredClone(house), {
    name: nameIn.value.trim() || house.name, icon: iconSel.value, notes: notesIn.value, wallHeight: num(hIn, house.wallHeight),
  });
  render([homeCrumb(), { label: tr('edit') }], [
    title(tr('form.editPlace')),
    row(field(tr('form.name'), nameIn), field(tr('form.kind'), iconSel)),
    field(tr('form.notes'), notesIn),
    field(tr('form.ceiling'), hIn),
    actions(
      button(tr('save'), 'btn btn-primary', async () => {
        if (await commit(draft())) showHouse();
      }),
      button(tr('cancel'), 'btn', showHouse),
    ),
  ], { view: 'form' });
  livePreview(els.body, draft);
}

async function exportHouse() {
  // photos go along inside the file, so it is a complete backup
  const photoData = await photosToData(house.items.flatMap(it => it.photos));
  const data = { ...cleanHouse(house), ...(Object.keys(photoData).length ? { photoData } : {}) };
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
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
  let next, raw;
  try {
    raw = JSON.parse(await file.text());
    next = normalizeHouse(raw);
  } catch (err) {
    return toast(err instanceof HouseError ? `${err.message} ${err.list[0]}` : tr('toast.badFile'), 5000);
  }
  if ((house.rooms.length > 1 || house.items.length) && !confirm(tr('confirm.replaceFile', { name: house.name }))) return;
  try { await photosFromData(raw.photoData); } catch (err) { console.error(err); }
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
  if (!(await getUser())) return location.replace('./');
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
  refreshPins();
  if (house.rooms.length < 2) showHouse();
  else if (!localStorage.getItem('hl-hint-seen')) {
    toast(tr('toast.tapHint'), 5000);
    localStorage.setItem('hl-hint-seen', '1');
  }
}

start();
