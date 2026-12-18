// 3D models for furniture, from Kenney's Furniture Kit (CC0, www.kenney.nl).
// A model is stretched to the piece's width, height and depth. The simple shapes in
// furniture.js show while it loads, and stay if it cannot load.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { CATALOG } from './catalog.js';

const BASE = new URL('../models/kenney/', import.meta.url).href;

// name -> tint: the material that takes the piece's color, when one is picked.
// Every model has its back toward -z and its front toward +z, like the app's furniture.
export const MODELS = Object.fromEntries(CATALOG.map(c => [c.model, { tint: c.tint }]));

export const thumbURL = name => `${BASE}thumbs/${name}.png`;

// pieces without a model of their own get one by shape; 'none' keeps the simple shape
const BY_TYPE = { sofa: 'loungeSofa', plant: 'pottedPlant', rug: 'rugRectangle', table: 'table', round: 'tableRound' };

export function modelFor(f) {
  if (f.model === 'none') return null;
  if (f.model && MODELS[f.model]) return f.model;
  if (f.type === 'bed') return f.width < 1.2 ? 'bedSingle' : 'bedDouble';
  return BY_TYPE[f.type] || null;
}

const loader = new GLTFLoader();
const cache = new Map(); // name -> Promise<{ scene, box }>

function load(name) {
  if (!cache.has(name)) {
    cache.set(name, loader.loadAsync(`${BASE}${name}.glb`).then(gltf => {
      const scene = gltf.scene;
      scene.updateMatrixWorld(true);
      return { scene, box: new THREE.Box3().setFromObject(scene) };
    }));
  }
  return cache.get(name);
}

// the model's own color for the part a picked color would change, as #rrggbb
export async function modelColor(name) {
  const { scene } = await load(name);
  let color = null;
  scene.traverse(o => { if (!color && o.isMesh && o.material.name === MODELS[name]?.tint) color = `#${o.material.color.getHexString()}`; });
  return color;
}

// the model fitted to the piece: footprint centered on the origin, floor at y 0
export async function fittedModel(name, f) {
  const { scene, box } = await load(name);
  const m = scene.clone(true);
  const tint = f.color && MODELS[name]?.tint;
  m.traverse(o => {
    if (!o.isMesh) return;
    // own materials, so highlights and colors stay on this piece
    o.material = o.material.clone();
    if (tint && o.material.name === tint) o.material.color.set(f.color);
    o.castShadow = true;
    o.receiveShadow = true;
  });
  const size = box.getSize(new THREE.Vector3());
  const center = box.getCenter(new THREE.Vector3());
  m.position.set(-center.x, -box.min.y, -center.z);
  const fit = new THREE.Group();
  fit.add(m);
  fit.scale.set(f.width / size.x, f.height / size.y, f.depth / size.z);
  return fit;
}
