// Furniture shapes. Each builder fills a group whose origin is the center of the
// footprint at floor level. The back of the piece faces -z (north at rotation 0).
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { modelFor, fittedModel } from './models.js';

export const FURNITURE_TYPES = ['box', 'round', 'table', 'shelf', 'bed', 'sofa', 'plant', 'rug'];

export const DEFAULT_COLORS = {
  box: '#d8c3a0', round: '#b08d6a', table: '#b08d6a', shelf: '#9c7a58',
  bed: '#e8a9a0', sofa: '#7fa38f', plant: '#7cab6b', rug: '#e8c07a',
};

const WOOD = '#b08d6a';
const LINEN = '#fbf7ef';
const POT = '#d0805a';

// onModel(g) runs once a 3D model has replaced the simple shape
export function buildFurniture(f, onModel) {
  const g = new THREE.Group();
  const color = f.color || DEFAULT_COLORS[f.type];
  const mat = (c = color, extra = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.8, ...extra });

  // rounded box with its bottom at y0, centered on x/z
  const rbox = (w, h, d, x, y0, z, c, radius = 0.035) => {
    const r = Math.max(0.002, Math.min(radius, w / 2 - 0.001, h / 2 - 0.001, d / 2 - 0.001));
    const m = new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 2, r), mat(c));
    m.position.set(x, y0 + h / 2, z);
    g.add(m);
    return m;
  };

  const W = f.width, D = f.depth, H = f.height;
  (BUILDERS[f.type] || BUILDERS.box)({ W, D, H, color, rbox, mat, g });

  g.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  const name = modelFor(f);
  if (name) {
    fittedModel(name, f).then(m => {
      g.clear();
      g.add(m);
      onModel?.(g);
    }).catch(err => console.warn(`HomeLoci: model ${name} did not load`, err));
  }
  return g;
}

const BUILDERS = {
  // cabinet: doors when tall, drawers when low; the front faces +z
  box({ W, D, H, rbox, color, mat, g }) {
    rbox(W, H, D, 0, 0, 0);
    if (W < 0.3 || H < 0.3 || D < 0.12) return;
    const seam = new THREE.Color(color).offsetHSL(0, 0, -0.14).getStyle();
    const knobMat = mat('#6b5440', { roughness: 0.5 });
    const fz = D / 2 + 0.004;
    const knob = (x, y) => {
      const k = new THREE.Mesh(new THREE.SphereGeometry(0.022, 12, 8), knobMat);
      k.position.set(x, y, fz + 0.012);
      g.add(k);
    };
    if (H > 1.0) {
      const doors = Math.max(1, Math.round(W / 0.55));
      const dw = W / doors;
      for (let i = 1; i < doors; i++) rbox(0.012, H - 0.12, 0.01, -W / 2 + i * dw, 0.06, fz - 0.004, seam, 0.003);
      for (let i = 0; i < doors; i++) {
        const left = i % 2 === 0;
        knob(-W / 2 + i * dw + (left ? dw - 0.07 : 0.07), H * 0.5);
      }
    } else {
      const rows = H > 0.6 ? 3 : 2;
      const rh = H / rows;
      for (let i = 1; i < rows; i++) rbox(W - 0.08, 0.012, 0.01, 0, i * rh, fz - 0.004, seam, 0.003);
      for (let i = 0; i < rows; i++) knob(0, (i + 0.5) * rh);
    }
  },

  round({ W, D, H, mat, g }) {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(W / 2, W / 2 * 0.92, H, 40), mat());
    m.scale.z = D / W;
    m.position.y = H / 2;
    g.add(m);
  },

  table({ W, D, H, rbox }) {
    const top = Math.min(0.05, H * 0.2), leg = Math.min(0.06, W / 6, D / 6);
    rbox(W, top, D, 0, H - top, 0, undefined, 0.02);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      rbox(leg, H - top, leg, sx * (W / 2 - leg * 1.2), 0, sz * (D / 2 - leg * 1.2), undefined, 0.01);
    }
  },

  shelf({ W, D, H, rbox }) {
    const p = 0.03;
    rbox(p, H, D, -W / 2 + p / 2, 0, 0, undefined, 0.01);
    rbox(p, H, D, W / 2 - p / 2, 0, 0, undefined, 0.01);
    rbox(W, H, p, 0, 0, -D / 2 + p / 2, undefined, 0.01); // back
    const n = Math.max(2, Math.round(H / 0.4));
    for (let i = 0; i <= n; i++) {
      const y = Math.min(H - p, (i * (H - p)) / n);
      rbox(W - 2 * p, p, D - p, 0, y, p / 2, undefined, 0.01);
    }
  },

  // height = top of the mattress; the headboard rises above it at the back
  bed({ W, D, H, rbox, color }) {
    const frameH = H * 0.5, mattH = H - frameH;
    rbox(W, frameH, D, 0, 0, 0, WOOD, 0.04);
    rbox(W - 0.06, mattH, D - 0.06, 0, frameH, 0, LINEN, 0.06);
    rbox(W, H + 0.45, 0.08, 0, 0, -D / 2 + 0.04, WOOD, 0.04); // headboard
    // blanket over the lower two thirds
    const bd = (D - 0.06) * 0.66;
    rbox(W - 0.02, 0.05, bd, 0, H - 0.02, D / 2 - 0.03 - bd / 2, color, 0.025);
    // pillows
    const pillows = W > 1.2 ? 2 : 1;
    const pw = (W - 0.2) / pillows - 0.05;
    for (let i = 0; i < pillows; i++) {
      const x = pillows === 1 ? 0 : (i ? 1 : -1) * (pw / 2 + 0.04);
      rbox(pw, 0.12, 0.32, x, H - 0.02, -D / 2 + 0.3, LINEN, 0.05);
    }
  },

  // height = top of the backrest
  sofa({ W, D, H, rbox }) {
    const seatH = H * 0.55, arm = Math.min(0.18, W * 0.12), back = Math.min(0.22, D * 0.28);
    rbox(W, seatH * 0.6, D, 0, 0, 0, undefined, 0.05); // base
    rbox(W - 2 * arm, seatH * 0.4, D - back, 0, seatH * 0.6, back / 2, undefined, 0.07); // cushion
    rbox(W, H, back, 0, 0, -D / 2 + back / 2, undefined, 0.07); // backrest
    for (const s of [-1, 1]) rbox(arm, H * 0.75, D, s * (W / 2 - arm / 2), 0, 0, undefined, 0.07);
  },

  plant({ W, D, H, mat, g }) {
    const potH = Math.min(0.45, H * 0.32), r = Math.min(W, D) / 2;
    const pot = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.7, r * 0.55, potH, 24), mat(POT));
    pot.position.y = potH / 2;
    g.add(pot);
    const leaf = mat(undefined, { flatShading: true, roughness: 0.9 });
    const fol = H - potH;
    const blobs = [[0, 0.5, 0, 0.55], [-0.25, 0.3, 0.15, 0.42], [0.25, 0.35, -0.12, 0.45], [0.05, 0.8, 0.05, 0.38]];
    for (const [x, y, z, s] of blobs) {
      const m = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 1), leaf);
      m.scale.set(r * s * 1.6, fol * s * 0.7, r * s * 1.6);
      m.position.set(x * r, potH + y * fol * 0.85, z * r);
      g.add(m);
    }
  },

  rug({ W, D, H, rbox, color }) {
    rbox(W, H, D, 0, 0, 0, color, H / 2);
    const border = new THREE.Color(color).offsetHSL(0, 0, -0.12).getStyle();
    rbox(W - 0.16, H + 0.003, D - 0.16, 0, 0, 0, border, H / 2);
    rbox(W - 0.24, H + 0.006, D - 0.24, 0, 0, 0, color, H / 2);
  },
};
