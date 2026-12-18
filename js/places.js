// Start page: one card per place (home, office, mom's house…) and a card to add a new one.
import { listHouses, saveHouse, getHouse } from './store.js';
import { PLACE_TYPES, starterHouse, uid } from './model.js';
import { t, translatePage, languagePicker } from './i18n.js';
import { configured, getUser, signInWithGoogle, signOut, displayName, avatarURL } from './auth.js';
import { adoptDevicePlaces } from './store.js';

translatePage();
document.title = t('meta.title');
document.getElementById('lang-bar').append(languagePicker('lang-select'));
const $id = id => document.getElementById(id);

const grid = document.getElementById('places');
const dialog = document.getElementById('new-place');
const form = document.getElementById('new-place-form');
const nameIn = document.getElementById('np-name');
const kinds = document.getElementById('np-kinds');
let kind = PLACE_TYPES[0];
let editing = null; // the place being renamed, or null when creating one
const dialogTitle = dialog.querySelector('h2');
const submitBtn = form.querySelector('[type=submit]');

const SVG = 'http://www.w3.org/2000/svg';
const link = id => `app.html?place=${encodeURIComponent(id)}`;

async function render() {
  let places = [];
  try {
    places = await listHouses();
  } catch (err) {
    console.error(err);
  }
  places.sort((a, b) => String(b.updatedAt || '').localeCompare(String(a.updatedAt || '')));
  // first visit: the home exists as soon as it is opened
  if (!places.length) places = [{ id: 'home', name: t('myHome'), icon: '🏠', rooms: [], fresh: true }];

  grid.replaceChildren(...places.map(card), newCard());
}

function card(p) {
  const wrap = document.createElement('div');
  wrap.className = 'place-wrap';
  const pen = document.createElement('button');
  pen.type = 'button';
  pen.className = 'place-edit';
  pen.textContent = '✏️';
  pen.title = t('rename');
  pen.setAttribute('aria-label', `${t('rename')}: ${p.name || t('places.untitled')}`);
  pen.addEventListener('click', () => openDialog(p));
  const a = document.createElement('a');
  a.className = 'place';
  a.href = link(p.id);
  const art = document.createElement('div');
  art.className = 'place-art';
  art.append(p.rooms?.length ? plan(p.rooms) : Object.assign(document.createElement('span'), { className: 'big', textContent: p.icon || '🏠' }));
  const spaces = p.rooms?.length || 0;
  const pieces = (p.rooms || []).reduce((n, r) => n + (r.furniture?.length || 0), 0);
  const items = p.items?.length || 0;
  const info = document.createElement('div');
  info.className = 'place-info';
  info.innerHTML = '<div class="place-name"></div><div class="place-meta"></div>';
  info.firstChild.textContent = `${p.icon || '🏠'} ${p.name || t('places.untitled')}`;
  info.lastChild.textContent = p.fresh ? t('places.tapToStart')
    : [t('spaces', { n: spaces }), items ? t('items', { n: items }) : t('pieces', { n: pieces })].join(' · ');
  a.append(art, info);
  wrap.append(a, pen);
  return wrap;
}

function newCard() {
  const b = document.createElement('button');
  b.type = 'button';
  b.className = 'place place-new';
  b.innerHTML = '<span class="plus" aria-hidden="true">+</span><strong></strong><span></span>';
  b.children[1].textContent = t('places.new');
  b.children[2].textContent = t('places.newHint');
  b.addEventListener('click', openDialog);
  return b;
}

// tiny floor plan of the place, from its spaces
function plan(rooms) {
  const x0 = Math.min(...rooms.map(r => r.x)), z0 = Math.min(...rooms.map(r => r.z));
  const x1 = Math.max(...rooms.map(r => r.x + r.width)), z1 = Math.max(...rooms.map(r => r.z + r.depth));
  const pad = 0.3;
  const svg = document.createElementNS(SVG, 'svg');
  svg.setAttribute('viewBox', `${x0 - pad} ${z0 - pad} ${x1 - x0 + 2 * pad} ${z1 - z0 + 2 * pad}`);
  svg.setAttribute('aria-hidden', 'true');
  const stroke = Math.max(x1 - x0, z1 - z0) / 70;
  for (const r of rooms) {
    const rect = document.createElementNS(SVG, 'rect');
    for (const [k, v] of Object.entries({ x: r.x, y: r.z, width: r.width, height: r.depth, rx: stroke })) rect.setAttribute(k, v);
    rect.setAttribute('fill', r.floorColor || '#d9b48a');
    rect.setAttribute('stroke', r.outdoor ? 'none' : '#8a7458');
    rect.setAttribute('stroke-width', stroke);
    svg.append(rect);
  }
  return svg;
}


// ---------- new place ----------

function openDialog(place = null) {
  editing = place;
  kind = (place && PLACE_TYPES.find(pt => pt.icon === place.icon)) || PLACE_TYPES[0];
  nameIn.value = place?.name || '';
  dialogTitle.textContent = t(place ? 'dialog.editTitle' : 'dialog.title');
  submitBtn.textContent = t(place ? 'save' : 'dialog.create');
  drawKinds();
  dialog.showModal();
  nameIn.focus();
}

function drawKinds() {
  kinds.replaceChildren(...PLACE_TYPES.map(pt => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'kind';
    b.setAttribute('aria-pressed', String(pt === kind));
    b.innerHTML = '<span></span>';
    b.firstChild.textContent = pt.icon;
    b.append(pt.label);
    b.addEventListener('click', () => {
      const prevDefault = !editing && (!nameIn.value || PLACE_TYPES.some(x => x.label === nameIn.value));
      kind = pt;
      if (prevDefault && pt.key !== 'other') nameIn.value = pt.label;
      drawKinds();
    });
    return b;
  }));
}

document.getElementById('np-cancel').addEventListener('click', () => dialog.close());

form.addEventListener('submit', async e => {
  e.preventDefault();
  const name = nameIn.value.trim() || kind.label;
  if (editing) {
    try {
      const saved = await getHouse(editing.id);
      await saveHouse(saved ? { ...saved, name, icon: kind.icon } : starterHouse({ id: editing.id, name, icon: kind.icon }));
    } catch (err) {
      console.error(err);
      alert(t('dialog.cantSave'));
      return;
    }
    dialog.close();
    render();
    return;
  }
  const id = uid(name);
  try {
    await saveHouse(starterHouse({ id, name, icon: kind.icon }));
  } catch (err) {
    console.error(err);
    alert(t('dialog.cantSave'));
    return;
  }
  location.href = link(id);
});

boot();
// coming back with the browser's back button: show fresh numbers
window.addEventListener('pageshow', e => { if (e.persisted && signedIn) render(); });

// ---------- account ----------

let signedIn = false;

async function boot() {
  const msg = $id('signin-msg');
  const btn = $id('btn-google');
  btn.addEventListener('click', async () => {
    btn.disabled = true;
    try { await signInWithGoogle(); } catch (err) {
      console.error(err);
      msg.textContent = t('auth.failed');
      btn.disabled = false;
    }
  });
  if (!configured) {
    $id('signin').hidden = false;
    btn.disabled = true;
    msg.textContent = t('auth.notConfigured');
    return;
  }
  const user = await getUser();
  if (!user) {
    $id('signin').hidden = false;
    const err = new URLSearchParams(location.search).get('error_description');
    if (err) msg.textContent = t('auth.failed');
    return;
  }
  signedIn = true;
  history.replaceState(null, '', location.pathname); // drop the sign-in code from the address
  showAccount(user);
  $id('places-section').hidden = false;
  try { await adoptDevicePlaces(); } catch (err) { console.error(err); }
  render();
}

function showAccount(user) {
  const box = $id('account');
  const pic = avatarURL(user);
  const img = pic ? Object.assign(document.createElement('img'), { src: pic, alt: '', referrerPolicy: 'no-referrer' }) : '';
  const out = Object.assign(document.createElement('button'), { type: 'button', className: 'link-btn', textContent: t('auth.signOut') });
  out.addEventListener('click', signOut);
  box.replaceChildren(...[img, out].filter(Boolean));
  box.title = displayName(user);
  box.hidden = false;
}
