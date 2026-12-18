// 3D viewer: builds the house as a little diorama from the normalized layout
// and handles camera, picking, highlighting, dragging and fly-to animations.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { doorSegments } from './house.js';
import { buildFurniture } from './furniture.js';
import { floorTexture, FLOOR_TILE_METERS } from './textures.js';

const HIGHLIGHT = new THREE.Color(0xf2a541);
const FOV = 24;            // narrow lens: close to an isometric look, still perspective
const LOW_WALL = 0.9;      // cut-away wall height
const DOOR_HEIGHT = 2.05;
const PLINTH = 0.3;        // thickness of the floor slab under each room
const START_AZIMUTH = THREE.MathUtils.degToRad(32);
const WALL_SIDE = '#f6efe4';
const WALL_CAP = '#b39a7a';
const PLINTH_SIDE = '#c9ae8b';
const RAIL_COLOR = '#7a6550';
const RAIL_HEIGHT = 1.0;
const GRID = 0.05;         // drag snapping grid (m)

export function createViewer(container, { onPick, onDragEnd, pinPreview } = {}) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setClearColor(0x000000, 0);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.NeutralToneMapping;
  container.appendChild(renderer.domElement);

  const labelLayer = document.createElement('div');
  labelLayer.className = 'labels';
  container.appendChild(labelLayer);

  // "+" buttons on the ground where a new space can go
  const markerLayer = document.createElement('div');
  markerLayer.className = 'labels';
  container.appendChild(markerLayer);
  let markers = []; // { el, pos }

  const tip = document.createElement('div');
  tip.className = 'tip';
  tip.hidden = true;
  container.appendChild(tip);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(FOV, 1, 0.1, 500);
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.dampingFactor = 0.1;
  controls.minPolarAngle = THREE.MathUtils.degToRad(12);
  controls.maxPolarAngle = THREE.MathUtils.degToRad(72);
  controls.minDistance = 6;
  controls.maxDistance = 160;
  controls.screenSpacePanning = false; // pan along the floor
  controls.zoomSpeed = 1.2;

  scene.add(new THREE.HemisphereLight(0xfffaf0, 0xc9b79c, 1.5));
  const sun = new THREE.DirectionalLight(0xfff0d8, 2.4);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.02;
  sun.shadow.radius = 4;
  scene.add(sun, sun.target);

  const world = new THREE.Group();
  scene.add(world);

  const catcher = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShadowMaterial({ opacity: 0.16 }));
  catcher.rotation.x = -Math.PI / 2;
  catcher.position.y = -PLINTH - 0.001;
  catcher.receiveShadow = true;
  scene.add(catcher);

  const beacon = makeBeacon();
  beacon.visible = false;
  scene.add(beacon);

  // translucent preview of a space that is about to be added
  const ghost = new THREE.Mesh(
    new THREE.BoxGeometry(1, 1, 1),
    new THREE.MeshStandardMaterial({ color: 0x7fb58a, transparent: true, opacity: 0.5, depthWrite: false }),
  );
  ghost.visible = false;
  scene.add(ghost);

  // pins: the exact spot of items (a nail on the wall, a corner of a shelf)
  const pinGroup = new THREE.Group();
  scene.add(pinGroup);
  const PIN_MAT = new THREE.MeshStandardMaterial({ color: 0xd9822b, roughness: 0.5 });
  const PIN_ON = new THREE.MeshStandardMaterial({ color: HIGHLIGHT, emissive: HIGHLIGHT, emissiveIntensity: 0.6 });
  const PIN_HIT = new THREE.MeshBasicMaterial({ visible: false });
  let activePin = null; // world position of the highlighted pin
  const pinRecs = new Map(); // id -> { head, name }
  let hoverPin = null;

  let house = null;
  let bounds = new THREE.Box3();
  let walls = [];            // { mesh, nx, nz, exterior, lintel, y0, y1, h, target }
  let wallMode = 'cutaway';  // 'cutaway' | 'full'
  const furniture = new Map(); // id -> { group, data, box, center, top, fw, fd }
  const rooms = new Map();     // id -> { group, floor, data, base, center, box, label }
  let selectedId = null, hoverId = null;
  let tween = null, pop = null;
  let dirty = true;
  let framed = false;

  // ---------- building ----------

  function load(h, { keepCamera = false } = {}) {
    house = h;
    clear();
    const t = house.wallThickness;
    const doors = doorSegments(house);
    const wallMat = [WALL_SIDE, WALL_SIDE, WALL_CAP, WALL_SIDE, WALL_SIDE, WALL_SIDE]
      .map(c => new THREE.MeshStandardMaterial({ color: c, roughness: 0.95 }));
    const plinthMat = new THREE.MeshStandardMaterial({ color: PLINTH_SIDE, roughness: 1 });
    const railMat = new THREE.MeshStandardMaterial({ color: RAIL_COLOR, roughness: 0.7 });
    const indoor = house.rooms.filter(r => !r.outdoor);
    const inIndoor = (x, z) => indoor.some(r => x > r.x && x < r.x + r.width && z > r.z && z < r.z + r.depth);

    for (const r of house.rooms) {
      const group = new THREE.Group();
      group.userData = { kind: 'roomGroup', id: r.id };
      world.add(group);

      // floor slab: textured top, plain sides
      const map = floorTexture(r.floor, r.floorColor);
      if (map) map.repeat.set(r.width / FLOOR_TILE_METERS[r.floor], r.depth / FLOOR_TILE_METERS[r.floor]);
      const top = new THREE.MeshStandardMaterial({ color: map ? 0xffffff : r.floorColor, map, roughness: 0.85 });
      const slab = r.outdoor ? PLINTH * 0.8 : PLINTH;
      const floor = new THREE.Mesh(
        new THREE.BoxGeometry(r.width, slab, r.depth),
        [plinthMat, plinthMat, top, plinthMat, plinthMat, plinthMat],
      );
      floor.position.set(r.x + r.width / 2, -slab / 2 - (r.outdoor ? 0.02 : 0), r.z + r.depth / 2);
      floor.receiveShadow = true;
      floor.userData = { kind: 'room', id: r.id };
      group.add(floor);

      // each side has a wall, a railing or nothing; both sit half a thickness in from the edge
      const x0 = r.x, x1 = r.x + r.width, z0 = r.z, z1 = r.z + r.depth;
      const s = r.sides;
      const ctx = { group, t, doors, wallMat, railMat, inIndoor };
      const side = (kind, ...args) => {
        if (kind === 'wall') addWall(ctx, ...args);
        else if (kind === 'railing') addRailing(ctx, ...args);
      };
      // east and west sides fit between the north and south ones when those are there
      const zFrom = z0 + (s.north !== 'open' ? t : 0), zTo = z1 - (s.south !== 'open' ? t : 0);
      side(s.north, 'x', z0 + t / 2, x0, x1, 0, -1);
      side(s.south, 'x', z1 - t / 2, x0, x1, 0, 1);
      side(s.west, 'z', x0 + t / 2, zFrom, zTo, -1, 0);
      side(s.east, 'z', x1 - t / 2, zFrom, zTo, 1, 0);

      const label = document.createElement('button');
      label.className = 'room-label';
      label.textContent = r.name;
      label.addEventListener('click', () => onPick?.({ kind: 'room', id: r.id }));
      labelLayer.appendChild(label);

      const base = new THREE.Vector3(r.x + r.width / 2, 0, r.z + r.depth / 2);
      rooms.set(r.id, {
        group, floor, data: r, label, base, center: base.clone(),
        box: new THREE.Box3(new THREE.Vector3(x0, 0, z0), new THREE.Vector3(x1, LOW_WALL, z1)),
      });

      for (const f of r.furniture) addFurniture(group, r, f);
    }

    world.updateMatrixWorld(true);
    for (const rec of furniture.values()) {
      rec.box.setFromObject(rec.group);
      rec.box.getCenter(rec.center);
      rec.top = rec.box.max.y;
    }

    if (house.rooms.length) bounds.setFromObject(world);
    else bounds.set(new THREE.Vector3(-2, -PLINTH, -2), new THREE.Vector3(2, LOW_WALL, 2));

    // soft shadow of the diorama on the "table" below it, and a sun that covers it all
    const size = bounds.getSize(new THREE.Vector3());
    const center = bounds.getCenter(new THREE.Vector3());
    const span = Math.max(size.x, size.z, 4);
    catcher.scale.set(span * 4, span * 4, 1);
    catcher.position.set(center.x, -PLINTH - 0.001, center.z);
    sun.position.set(center.x + span * 0.55, span * 1.3, center.z + span * 0.8);
    sun.target.position.set(center.x, 0, center.z);
    sun.target.updateMatrixWorld();
    const cam = sun.shadow.camera;
    cam.left = cam.bottom = -span * 0.9;
    cam.right = cam.top = span * 0.9;
    cam.near = 0.1; cam.far = span * 5;
    cam.updateProjectionMatrix();
    controls.maxDistance = Math.max(30, span * 5); // can't zoom out to a dot

    setWalls(wallMode, false);
    if (!keepCamera || !framed) { overview(false, START_AZIMUTH); framed = true; }
    if (selectedId && !furniture.has(selectedId)) selectedId = null;
    if (selectedId) select(selectedId, { quiet: true });
    dirty = true;
  }

  function clear() {
    world.traverse(o => {
      o.geometry?.dispose();
      for (const m of [].concat(o.material || [])) { m.map?.dispose(); m.dispose(); }
    });
    world.clear();
    labelLayer.replaceChildren();
    walls = [];
    furniture.clear(); rooms.clear();
    hoverId = null; beacon.visible = false;
    drag = null; controls.enabled = true;
  }

  function addWall({ group, t, doors, wallMat, inIndoor }, axis, line, from, to, nx, nz) {
    // cut door openings out of the [from, to] span
    const cuts = doors
      .filter(d => d.axis === axis && Math.abs(d.line - line) <= t * 1.01)
      .map(d => [Math.max(from, d.from), Math.min(to, d.to)])
      .filter(([a, b]) => b - a > 0.01)
      .sort((a, b) => a[0] - b[0]);

    let cursor = from;
    const pieces = [];
    for (const [a, b] of cuts) {
      if (a > cursor) pieces.push([cursor, a]);
      cursor = Math.max(cursor, b);
    }
    if (to > cursor) pieces.push([cursor, to]);

    const H = house.wallHeight;
    const make = (a, b, y0, y1, lintel) => {
      const len = b - a;
      if (len < 0.005) return;
      const geo = axis === 'x' ? new THREE.BoxGeometry(len, 1, t) : new THREE.BoxGeometry(t, 1, len);
      const m = new THREE.Mesh(geo, wallMat);
      const mid = (a + b) / 2;
      if (axis === 'x') m.position.set(mid, 0, line); else m.position.set(line, 0, mid);
      // exterior = no indoor space on the other side of this piece
      const px = m.position.x + nx * t * 1.5, pz = m.position.z + nz * t * 1.5;
      m.userData = { kind: 'wall' };
      m.castShadow = true; m.receiveShadow = true;
      group.add(m);
      walls.push({ mesh: m, nx, nz, exterior: !inIndoor(px, pz), lintel, y0, y1, h: null });
    };
    for (const [a, b] of pieces) make(a, b, 0, H, false);
    if (H > DOOR_HEIGHT + 0.05) for (const [a, b] of cuts) make(a, b, DOOR_HEIGHT, H, true);
  }

  // A low railing: posts at the ends, thin bars, a handrail on top. Doors leave a gap in it.
  function addRailing({ group, t, doors, railMat }, axis, line, from, to) {
    const cuts = doors
      .filter(d => d.axis === axis && Math.abs(d.line - line) <= t * 1.01)
      .map(d => [Math.max(from, d.from), Math.min(to, d.to)])
      .filter(([a, b]) => b - a > 0.01)
      .sort((a, b) => a[0] - b[0]);
    let cursor = from;
    const pieces = [];
    for (const [a, b] of cuts) {
      if (a > cursor) pieces.push([cursor, a]);
      cursor = Math.max(cursor, b);
    }
    if (to > cursor) pieces.push([cursor, to]);

    const put = (len, h, w, along, y) => {
      const geo = axis === 'x' ? new THREE.BoxGeometry(len, h, w) : new THREE.BoxGeometry(w, h, len);
      const m = new THREE.Mesh(geo, railMat);
      if (axis === 'x') m.position.set(along, y, line); else m.position.set(line, y, along);
      m.castShadow = true;
      m.userData = { kind: 'wall' };
      group.add(m);
    };
    for (const [a, b] of pieces) {
      const len = b - a;
      if (len < 0.05) continue;
      put(len, 0.06, Math.max(t, 0.07), (a + b) / 2, RAIL_HEIGHT - 0.03); // handrail
      put(len, 0.04, 0.04, (a + b) / 2, 0.12);                             // bottom rail
      put(0.07, RAIL_HEIGHT, 0.07, a + 0.035, RAIL_HEIGHT / 2);              // end posts
      put(0.07, RAIL_HEIGHT, 0.07, b - 0.035, RAIL_HEIGHT / 2);
      const bars = Math.max(1, Math.round(len / 0.14));
      for (let i = 1; i < bars; i++) put(0.025, RAIL_HEIGHT - 0.12, 0.025, a + (len * i) / bars, (RAIL_HEIGHT + 0.06) / 2);
    }
  }

  function addFurniture(group, room, f) {
    const g = buildFurniture(f, () => {
      if (f.id === selectedId || f.id === hoverId) paint(f.id);
      dirty = true;
    });
    const rot = THREE.MathUtils.degToRad(f.rotation);
    const fw = Math.abs(f.width * Math.cos(rot)) + Math.abs(f.depth * Math.sin(rot));
    const fd = Math.abs(f.width * Math.sin(rot)) + Math.abs(f.depth * Math.cos(rot));
    g.position.set(room.x + f.x + fw / 2, f.elevation, room.z + f.z + fd / 2);
    g.rotation.y = -rot; // clockwise seen from above
    g.userData = { kind: 'furniture', id: f.id };
    group.add(g);
    furniture.set(f.id, { group: g, data: f, box: new THREE.Box3(), center: new THREE.Vector3(), top: 0, fw, fd });
  }

  // ---------- walls ----------
  // cutaway: only the outside walls at the back stay full height, like a dollhouse

  function setWalls(mode, animate = true) {
    wallMode = mode;
    updateWallTargets(!animate);
  }

  function updateWallTargets(snap) {
    if (!house) return;
    const H = house.wallHeight;
    const vx = camera.position.x - controls.target.x, vz = camera.position.z - controls.target.z;
    const len = Math.hypot(vx, vz) || 1;
    for (const w of walls) {
      const back = (w.nx * vx + w.nz * vz) / len < -0.15;
      const full = wallMode === 'full' || (w.exterior && back);
      w.target = w.lintel ? (full ? 1 : 0) : (full ? H : Math.min(LOW_WALL, H));
      if (snap || w.h === null) { w.h = w.target; applyWall(w); }
    }
    dirty = true;
  }

  function applyWall(w) {
    const m = w.mesh;
    if (w.lintel) {
      m.visible = w.h > 0.02;
      m.scale.y = Math.max(0.001, (w.y1 - w.y0) * w.h);
      m.position.y = w.y1 - m.scale.y / 2;
    } else {
      m.scale.y = w.h;
      m.position.y = w.h / 2;
    }
  }

  function stepWalls(dt) {
    let moving = false;
    const k = 1 - Math.exp(-dt * 10);
    for (const w of walls) {
      if (w.h === w.target) continue;
      w.h += (w.target - w.h) * k;
      if (Math.abs(w.target - w.h) < 0.004) w.h = w.target;
      applyWall(w);
      moving = true;
    }
    return moving;
  }

  // ---------- selection ----------

  function select(id, { quiet = false } = {}) {
    const prev = selectedId;
    selectedId = id && furniture.has(id) ? id : null;
    if (prev && prev !== selectedId) paint(prev);
    if (selectedId) {
      paint(selectedId);
      placeBeacon();
      if (prev !== selectedId && !quiet) pop = { id: selectedId, t0: performance.now() };
    }
    beacon.visible = !!selectedId || !!activePin;
    if (activePin) placeBeacon();
    dirty = true;
  }

  function placeBeacon() {
    if (activePin) {
      beacon.position.set(activePin.x, activePin.y + 0.32, activePin.z);
      beacon.userData.baseY = beacon.position.y;
      return;
    }
    const rec = furniture.get(selectedId);
    if (!rec) return;
    const p = rec.group.getWorldPosition(new THREE.Vector3());
    beacon.position.set(p.x, rec.top + 0.4, p.z);
    beacon.userData.baseY = beacon.position.y;
  }

  function paint(id) {
    const level = id === selectedId ? 0.45 : id === hoverId ? 0.18 : 0;
    furniture.get(id)?.group.traverse(o => {
      if (o.isMesh) {
        o.material.emissive.copy(level ? HIGHLIGHT : new THREE.Color(0));
        o.material.emissiveIntensity = level;
      }
    });
    dirty = true;
  }

  function setHover(id) {
    if (id === hoverId) return;
    const prev = hoverId;
    hoverId = id;
    if (prev) paint(prev);
    if (id) paint(id);
    renderer.domElement.style.cursor = draggable ? 'grab' : id || hoverPin ? 'pointer' : '';
  }

  // a pin under the mouse grows a little and shows the item's name
  function setHoverPin(id) {
    if (id === hoverPin) return;
    if (hoverPin) pinRecs.get(hoverPin)?.head.scale.setScalar(1);
    hoverPin = id;
    if (id) pinRecs.get(id)?.head.scale.setScalar(1.45);
    renderer.domElement.style.cursor = draggable ? 'grab' : id ? 'pointer' : '';
    dirty = true;
  }

  // ---------- preview of a new space ----------

  function setGhost(rect, ok = true) {
    ghost.visible = !!rect;
    if (rect) {
      ghost.scale.set(rect.width, 0.6, rect.depth);
      ghost.position.set(rect.x + rect.width / 2, 0.3 - 0.02, rect.z + rect.depth / 2);
      ghost.material.color.set(ok ? 0x7fb58a : 0xe0796a);
    }
    dirty = true;
  }

  // ---------- camera ----------

  // Space covered by UI (side panel / bottom sheet). The view is shifted so the
  // camera target stays centered in the part of the screen that is still visible.
  let insets = { right: 0, bottom: 0 };
  function setInsets(next) {
    insets = { right: next.right || 0, bottom: next.bottom || 0 };
    resize();
  }

  // tan of half the field of view of the part of the screen not under the panel
  function visibleTan() {
    const W = container.clientWidth || 1, H = container.clientHeight || 1;
    const w = Math.max(1, W - insets.right), h = Math.max(1, H - insets.bottom);
    const v = Math.tan(THREE.MathUtils.degToRad(FOV) / 2) * h / H;
    return { v, h: v * w / h };
  }

  function currentAzimuth() {
    return Math.atan2(camera.position.x - controls.target.x, camera.position.z - controls.target.z);
  }

  // Distance at which the whole box fits on screen from the given angles.
  function fitBox(box, polar, azimuth, margin = 1.12) {
    const target = box.getCenter(new THREE.Vector3());
    const back = new THREE.Vector3(Math.sin(polar) * Math.sin(azimuth), Math.cos(polar), Math.sin(polar) * Math.cos(azimuth));
    const right = new THREE.Vector3().crossVectors(new THREE.Vector3(0, 1, 0), back).normalize();
    const up = new THREE.Vector3().crossVectors(back, right);
    const tan = visibleTan();
    let dist = 0;
    const p = new THREE.Vector3();
    for (let i = 0; i < 8; i++) {
      p.set(i & 1 ? box.max.x : box.min.x, i & 2 ? box.max.y : box.min.y, i & 4 ? box.max.z : box.min.z).sub(target);
      const z = p.dot(back);
      dist = Math.max(dist, Math.abs(p.dot(right)) * margin / tan.h + z, Math.abs(p.dot(up)) * margin / tan.v + z);
    }
    return { target, dist };
  }

  function flyTo(box, polarDeg, { animate = true, azimuth = currentAzimuth(), margin } = {}) {
    const polar = THREE.MathUtils.degToRad(polarDeg);
    const { target, dist } = fitBox(box, polar, azimuth, margin);
    const d = THREE.MathUtils.clamp(dist, controls.minDistance, controls.maxDistance);
    const endPos = new THREE.Vector3(
      target.x + d * Math.sin(polar) * Math.sin(azimuth),
      target.y + d * Math.cos(polar),
      target.z + d * Math.sin(polar) * Math.cos(azimuth),
    );
    if (!animate) {
      tween = null;
      controls.target.copy(target);
      camera.position.copy(endPos);
      controls.update();
      updateWallTargets(true);
      return;
    }
    tween = {
      t0: performance.now(), dur: 750,
      fromPos: camera.position.clone(), fromTarget: controls.target.clone(),
      toPos: endPos, toTarget: target,
    };
  }

  // whole home, plus the preview of a new space when there is one
  function overview(animate = true, azimuth) {
    if (!house) return;
    const b = house.rooms.length || !ghost.visible ? bounds.clone() : new THREE.Box3();
    if (ghost.visible) b.union(new THREE.Box3().setFromObject(ghost));
    for (const m of markers) b.expandByPoint(m.pos);
    b.min.y = Math.min(b.min.y, -PLINTH);
    b.max.y = LOW_WALL; // fit the floor plan, not the tall back walls
    flyTo(b, 52, { animate, azimuth: azimuth ?? currentAzimuth(), margin: ghost.visible ? 1.15 : 1.05 });
  }

  // back to the starting view: whole home, from the usual angle
  function recenter() { overview(true, START_AZIMUTH); }

  function focusRoom(id) {
    const rec = rooms.get(id);
    if (rec) flyTo(rec.box, 46, { margin: 1.1 });
  }

  function focusFurniture(id) {
    const rec = furniture.get(id);
    if (!rec) return;
    // keep some of the room around it in view
    const b = rec.box.clone();
    const c = b.getCenter(new THREE.Vector3());
    b.expandByPoint(c.clone().addScalar(1.6)).expandByPoint(c.clone().addScalar(-1.6));
    flyTo(b, 44, { margin: 1.0 });
  }

  // close-up of one spot, with a bit of the room around it
  function focusPoint(p) {
    const c = new THREE.Vector3(p.x, p.y, p.z);
    const b = new THREE.Box3(c.clone().addScalar(-1.3), c.clone().addScalar(1.3));
    flyTo(b, 46, { margin: 1.0 });
  }

  // list: [{ id, x, y, z, nx, ny, nz, active }] in world coordinates
  function setPins(list) {
    pinGroup.traverse(o => { if (o.geometry) o.geometry.dispose(); });
    pinGroup.clear();
    pinRecs.clear();
    hoverPin = null;
    activePin = null;
    for (const p of list) {
      const n = new THREE.Vector3(p.nx ?? 0, p.ny ?? 1, p.nz ?? 0).normalize();
      const at = new THREE.Vector3(p.x, p.y, p.z);
      const g = new THREE.Group();
      g.userData = { kind: 'pin', id: p.id };
      const r = p.active ? 0.07 : 0.045;
      // a short stem out of the surface, with a round head (like a pushpin)
      const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.08, 8), p.active ? PIN_ON : PIN_MAT);
      stem.position.copy(at).addScaledVector(n, 0.04);
      stem.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), n);
      const head = new THREE.Mesh(new THREE.SphereGeometry(r, 16, 12), p.active ? PIN_ON : PIN_MAT);
      head.position.copy(at).addScaledVector(n, 0.08 + r * 0.6);
      head.castShadow = true;
      const hit = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 6), PIN_HIT); // easier to tap
      hit.position.copy(head.position);
      g.add(stem, head, hit);
      pinGroup.add(g);
      pinRecs.set(p.id, { head, name: p.name || '', photo: p.photo || null });
      if (p.active) activePin = head.position.clone();
    }
    beacon.visible = !!selectedId || !!activePin;
    if (beacon.visible) placeBeacon();
    dirty = true;
  }

  // While on, a tap anywhere on the home reports the surface point instead of picking.
  let pointMode = null;
  function pickPoint(cb) {
    pointMode = cb;
    renderer.domElement.style.cursor = cb ? 'crosshair' : '';
  }

  function surfacePoint(clientX, clientY) {
    aim(clientX, clientY);
    for (const h of raycaster.intersectObjects(world.children, true)) {
      if (!h.object.visible || !h.face) continue;
      let o = h.object, kind = null, furnitureId = null, roomId = null;
      for (; o; o = o.parent) {
        const k = o.userData.kind;
        if (k === 'furniture' && !furnitureId) { furnitureId = o.userData.id; kind ??= 'furniture'; }
        if ((k === 'wall' || k === 'room') && !kind) kind = k === 'wall' ? 'wall' : 'floor';
        if (k === 'roomGroup') { roomId = o.userData.id; break; }
      }
      if (!roomId) continue;
      const n = h.face.normal.clone().transformDirection(h.object.matrixWorld);
      // the top of a cut-away wall is not a real surface: ask for full walls instead
      const lowered = walls.find(w => w.mesh === h.object && !w.lintel && w.h < house.wallHeight - 0.01);
      if (kind === 'wall' && lowered && n.y > 0.9) return { cap: true };
      return { point: h.point.clone(), normal: n, roomId, furnitureId, on: kind || 'floor' };
    }
    return null;
  }

  // ---------- picking ----------

  const raycaster = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  const PICKABLE = new Set(['furniture', 'room', 'wall', 'pin']);

  function aim(clientX, clientY) {
    const rect = renderer.domElement.getBoundingClientRect();
    ndc.set(((clientX - rect.left) / rect.width) * 2 - 1, -((clientY - rect.top) / rect.height) * 2 + 1);
    raycaster.setFromCamera(ndc, camera);
  }

  function pick(clientX, clientY) {
    aim(clientX, clientY);
    const pinHit = raycaster.intersectObjects(pinGroup.children, true)[0];
    if (pinHit) {
      let o = pinHit.object;
      while (o && o.userData.kind !== 'pin') o = o.parent;
      if (o) return { kind: 'pin', id: o.userData.id };
    }
    for (const h of raycaster.intersectObjects(world.children, true)) {
      let o = h.object;
      while (o && !PICKABLE.has(o.userData.kind)) o = o.parent;
      const kind = o?.userData.kind;
      if (kind === 'wall') { if (o.visible && o.scale.y > LOW_WALL + 0.1) return { kind: 'none' }; continue; }
      if (kind === 'furniture' || kind === 'room') return { kind, id: o.userData.id };
    }
    return { kind: 'none' };
  }

  // ---------- dragging (move mode) ----------

  let draggable = null; // { kind: 'room' | 'furniture', id }
  let drag = null;
  const floorPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);

  function setDraggable(target) {
    draggable = target;
    renderer.domElement.style.cursor = target ? 'grab' : '';
  }

  function planePoint(e) {
    aim(e.clientX, e.clientY);
    return raycaster.ray.intersectPlane(floorPlane, new THREE.Vector3());
  }

  // capture phase: runs before OrbitControls so it can stop the camera from moving
  renderer.domElement.addEventListener('pointerdown', e => {
    if (!draggable || drag) return;
    const hit = pick(e.clientX, e.clientY);
    const ok = draggable.kind === 'furniture'
      ? hit.kind === 'furniture' && hit.id === draggable.id
      : (hit.kind === 'room' && hit.id === draggable.id) ||
        (hit.kind === 'furniture' && furniture.get(hit.id)?.data.roomId === draggable.id);
    if (!ok) return;
    const p = planePoint(e);
    if (!p) return;
    controls.enabled = false;
    renderer.domElement.setPointerCapture(e.pointerId);
    renderer.domElement.style.cursor = 'grabbing';
    drag = { pointer: e.pointerId, start: p, moved: false, result: null };
  }, true);

  renderer.domElement.addEventListener('pointermove', e => {
    if (!drag || e.pointerId !== drag.pointer) return;
    const p = planePoint(e);
    if (!p) return;
    const dx = p.x - drag.start.x, dz = p.z - drag.start.z;
    if (Math.hypot(dx, dz) > 0.03) drag.moved = true;
    if (!drag.moved) return;
    if (draggable.kind === 'furniture') dragFurniture(dx, dz); else dragRoom(dx, dz);
    dirty = true;
  });

  const endDrag = (e, cancel) => {
    if (!drag || e.pointerId !== drag.pointer) return;
    const d = drag;
    drag = null;
    down = null; // not a tap
    controls.enabled = true;
    renderer.domElement.style.cursor = draggable ? 'grab' : '';
    if (!d.moved || !d.result) return;
    if (cancel) load(house, { keepCamera: true }); // put things back
    else onDragEnd?.({ ...draggable, ...d.result });
  };
  renderer.domElement.addEventListener('pointerup', e => endDrag(e, false), true);
  renderer.domElement.addEventListener('pointercancel', e => endDrag(e, true), true);

  function dragFurniture(dx, dz) {
    const rec = furniture.get(draggable.id);
    const f = rec.data;
    const r = rooms.get(f.roomId).data;
    const t = r.outdoor ? 0 : house.wallThickness;
    const x = snapInside(f.x + dx, rec.fw, t, r.width - t);
    const z = snapInside(f.z + dz, rec.fd, t, r.depth - t);
    rec.group.position.set(r.x + x + rec.fw / 2, f.elevation, r.z + z + rec.fd / 2);
    drag.result = { x: round(x), z: round(z) };
    if (selectedId === f.id) {
      rec.group.updateMatrixWorld(true);
      rec.box.setFromObject(rec.group);
      placeBeacon();
    }
  }

  function dragRoom(dx, dz) {
    const rec = rooms.get(draggable.id);
    const r = rec.data;
    const others = house.rooms.filter(o => o.id !== r.id);
    const x = snapEdges(r.x + dx, r.width, others.flatMap(o => [o.x, o.x + o.width]));
    const z = snapEdges(r.z + dz, r.depth, others.flatMap(o => [o.z, o.z + o.depth]));
    rec.group.position.set(x - r.x, 0, z - r.z);
    rec.center.copy(rec.base).add(rec.group.position);
    drag.result = { x: round(x), z: round(z) };
  }

  // ---------- taps and hover ----------

  let down = null;
  let lastEmptyTap = 0;
  renderer.domElement.addEventListener('pointerdown', e => {
    down = { x: e.clientX, y: e.clientY, t: performance.now(), id: e.pointerId };
    tween = null; // the user takes over the camera
    hoverEvt = null; setHover(null); setHoverPin(null); tip.hidden = true;
  });
  renderer.domElement.addEventListener('pointerup', e => {
    if (!down || down.id !== e.pointerId) return;
    const moved = Math.hypot(e.clientX - down.x, e.clientY - down.y);
    const quick = performance.now() - down.t < 600;
    down = null;
    if (moved > 8 || !quick) return;
    if (pointMode) {
      const s = surfacePoint(e.clientX, e.clientY);
      if (s) pointMode(s);
      return;
    }
    const hit = pick(e.clientX, e.clientY);
    // double tap on the empty background: back to the whole home
    const now = performance.now();
    if (hit.kind === 'none' && now - lastEmptyTap < 400) { lastEmptyTap = 0; recenter(); return; }
    lastEmptyTap = hit.kind === 'none' ? now : 0;
    onPick?.(hit);
  });

  // hover name tag (mouse only)
  let hoverEvt = null;
  renderer.domElement.addEventListener('pointermove', e => {
    if (e.pointerType === 'mouse' && !e.buttons && !drag && !pointMode) hoverEvt = e;
  });
  renderer.domElement.addEventListener('pointerleave', () => { hoverEvt = null; setHover(null); setHoverPin(null); tip.hidden = true; });

  function updateHover() {
    if (!hoverEvt) return;
    const e = hoverEvt;
    hoverEvt = null;
    const hit = pick(e.clientX, e.clientY);
    const pinId = hit.kind === 'pin' ? hit.id : null;
    setHoverPin(pinId);
    const id = hit.kind === 'furniture' ? hit.id : null;
    setHover(id);
    const name = pinId ? `📍 ${pinRecs.get(pinId)?.name}` : id ? furniture.get(id).data.name : null;
    if (name) {
      const rect = container.getBoundingClientRect();
      const key = pinId ? `pin:${pinId}` : `f:${id}`;
      if (tip.dataset.key !== key) {
        // a pin shows its item's photo above the name, when it has one
        const photo = pinId && pinRecs.get(pinId)?.photo;
        const img = photo && pinPreview?.(photo);
        tip.replaceChildren(...(img ? [img] : []), document.createTextNode(name));
        tip.classList.toggle('tip-photo', !!img);
        tip.dataset.key = key;
      }
      tip.style.transform = `translate(${e.clientX - rect.left + 14}px, ${e.clientY - rect.top + 14}px)`;
    }
    tip.hidden = !name;
    if (!name) tip.dataset.key = '';
  }

  // ---------- loop ----------

  let lastAz = null;
  controls.addEventListener('change', () => {
    dirty = true;
    const az = currentAzimuth();
    if (lastAz === null || Math.abs(az - lastAz) > 0.02) { lastAz = az; updateWallTargets(false); }
  });

  // Panning may not carry the view off the home: the point the camera looks at
  // stays over the home (plus a margin), and the camera moves along with it.
  const near = new THREE.Box3();
  function keepNearHome() {
    if (!house) return false;
    near.copy(bounds).expandByScalar(1.5);
    if (ghost.visible) near.union(new THREE.Box3().setFromObject(ghost));
    const t = controls.target;
    const cx = THREE.MathUtils.clamp(t.x, near.min.x, near.max.x);
    const cz = THREE.MathUtils.clamp(t.z, near.min.z, near.max.z);
    const cy = THREE.MathUtils.clamp(t.y, -0.5, 1.5);
    if (cx === t.x && cy === t.y && cz === t.z) return false;
    const d = new THREE.Vector3(cx - t.x, cy - t.y, cz - t.z);
    t.add(d);
    camera.position.add(d);
    return true;
  }

  function resize() {
    const w = container.clientWidth, h = container.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    const { right, bottom } = insets;
    // Render a window of a larger virtual view whose center is the middle of
    // the uncovered area; fov grows with it so the on-screen scale is unchanged.
    const fw = w + right, fh = h + bottom;
    camera.fov = THREE.MathUtils.radToDeg(2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(FOV) / 2) * fh / h));
    camera.aspect = fw / fh;
    if (right || bottom) camera.setViewOffset(fw, fh, right, bottom, w, h);
    else camera.clearViewOffset();
    camera.updateProjectionMatrix();
    dirty = true;
  }
  new ResizeObserver(resize).observe(container);
  resize();

  const v = new THREE.Vector3();
  function setMarkers(list) {
    markerLayer.replaceChildren();
    markers = list.map(m => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'add-marker';
      b.textContent = '+';
      b.title = m.title;
      b.setAttribute('aria-label', m.title);
      b.addEventListener('click', m.onClick);
      markerLayer.appendChild(b);
      return { el: b, pos: new THREE.Vector3(m.x, 0, m.z) };
    });
    dirty = true;
  }

  function updateLabels() {
    const w = container.clientWidth, h = container.clientHeight;
    for (const m of markers) {
      v.copy(m.pos).project(camera);
      const visible = v.z < 1 && Math.abs(v.x) < 1 && Math.abs(v.y) < 1;
      m.el.style.display = visible ? '' : 'none';
      if (visible) m.el.style.transform = `translate(-50%, -50%) translate(${((v.x + 1) / 2) * w}px, ${((1 - v.y) / 2) * h}px)`;
    }
    for (const rec of rooms.values()) {
      v.copy(rec.center).project(camera);
      const visible = v.z < 1 && Math.abs(v.x) < 1.1 && Math.abs(v.y) < 1.1;
      rec.label.style.display = visible ? '' : 'none';
      if (visible) {
        rec.label.style.transform =
          `translate(-50%, -50%) translate(${((v.x + 1) / 2) * w}px, ${((1 - v.y) / 2) * h}px)`;
      }
    }
  }

  let last = performance.now();
  function frame(now) {
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    if (tween) {
      const k = Math.min(1, (now - tween.t0) / tween.dur);
      const e = k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
      camera.position.lerpVectors(tween.fromPos, tween.toPos, e);
      controls.target.lerpVectors(tween.fromTarget, tween.toTarget, e);
      if (k >= 1) tween = null;
      dirty = true;
    }
    if (controls.update()) dirty = true;
    if (!tween && keepNearHome()) dirty = true;
    if (stepWalls(dt)) dirty = true;
    if (pop) {
      const k = (now - pop.t0) / 420;
      const g = furniture.get(pop.id)?.group;
      if (g) {
        const s = k >= 1 ? 1 : 1 + Math.sin(k * Math.PI) * 0.08 * (1 - k);
        g.scale.set(s, 1 + (s - 1) * 1.6, s);
      }
      if (k >= 1) pop = null;
      dirty = true;
    }
    if (beacon.visible) {
      beacon.position.y = beacon.userData.baseY + Math.sin(now / 320) * 0.07;
      beacon.rotation.y = now / 900;
      dirty = true;
    }
    if (ghost.visible) {
      ghost.material.opacity = 0.4 + Math.sin(now / 250) * 0.12;
      dirty = true;
    }
    updateHover();
    if (dirty) {
      renderer.render(scene, camera);
      updateLabels();
      dirty = false;
    }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);

  return {
    load, select, setWalls, overview, focusRoom, focusFurniture, focusPoint, setInsets, setGhost, setDraggable, setMarkers, recenter,
    setPins, pickPoint,
    get wallMode() { return wallMode; },
  };
}

const round = v => Math.round(v * 100) / 100;

// Keep [v, v+size] inside [lo, hi]; stick to a wall when close, else snap to the grid.
function snapInside(v, size, lo, hi) {
  const max = Math.max(lo, hi - size);
  v = Math.min(Math.max(v, lo), max);
  if (v - lo < 0.1) return lo;
  if (max - v < 0.1) return max;
  return Math.round(v / GRID) * GRID;
}

// Snap either end of [v, v+size] to a nearby edge of another space, else to the grid.
function snapEdges(v, size, edges) {
  let best = null, bestD = 0.3;
  for (const e of edges) {
    for (const cand of [e, e - size]) {
      const d = Math.abs(cand - v);
      if (d < bestD) { best = cand; bestD = d; }
    }
  }
  return best ?? Math.round(v / GRID) * GRID;
}

function makeBeacon() {
  const g = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({ color: HIGHLIGHT, emissive: HIGHLIGHT, emissiveIntensity: 0.5 });
  const cone = new THREE.Mesh(new THREE.ConeGeometry(0.13, 0.32, 24), mat);
  cone.rotation.x = Math.PI; // point down
  cone.position.y = 0.16;
  const ball = new THREE.Mesh(new THREE.SphereGeometry(0.13, 24, 16), mat);
  ball.position.y = 0.34;
  g.add(cone, ball);
  return g;
}
