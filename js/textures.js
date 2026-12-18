// Small procedural floor textures drawn on a canvas, so the house needs no image files.
import * as THREE from 'three';

const cache = new Map();

// Meters covered by one copy of each texture.
export const FLOOR_TILE_METERS = { wood: 1.0, tile: 1.2, carpet: 1.0, stone: 1.6, grass: 1.5 };

export function floorTexture(kind, color) {
  if (!(kind in FLOOR_TILE_METERS)) return null;
  const key = `${kind}|${color}`;
  if (!cache.has(key)) {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 512;
    const ctx = canvas.getContext('2d');
    const base = new THREE.Color(color);
    const rand = seeded(hash(key));
    ({ wood: drawWood, tile: drawTile, carpet: drawCarpet, stone: drawStone, grass: drawGrass })[kind](ctx, base, rand);
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.anisotropy = 4;
    cache.set(key, tex);
  }
  return cache.get(key).clone(); // clone shares the image, but has its own repeat
}

function shade(base, dl, ds = 0) {
  return base.clone().offsetHSL(0, ds, dl).getStyle();
}

function drawWood(ctx, base, rand) {
  const rows = 5, h = 512 / rows;
  for (let r = 0; r < rows; r++) {
    let x = -rand() * 300;
    while (x < 512) {
      const len = 220 + rand() * 200;
      ctx.fillStyle = shade(base, (rand() - 0.5) * 0.07);
      ctx.fillRect(x, r * h, len, h);
      // grain
      ctx.strokeStyle = shade(base, -0.06);
      ctx.globalAlpha = 0.25;
      for (let g = 0; g < 4; g++) {
        const y = r * h + 8 + rand() * (h - 16);
        ctx.beginPath();
        ctx.moveTo(x + 6, y);
        ctx.bezierCurveTo(x + len * 0.3, y + 4, x + len * 0.6, y - 4, x + len - 6, y);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
      // seam
      ctx.fillStyle = shade(base, -0.16);
      ctx.fillRect(x, r * h, 2, h);
      x += len;
    }
    ctx.fillStyle = shade(base, -0.16);
    ctx.fillRect(0, r * h, 512, 2);
  }
}

function drawTile(ctx, base, rand) {
  const n = 4, s = 512 / n;
  ctx.fillStyle = shade(base, 0.06);
  ctx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
    ctx.fillStyle = shade(base, (rand() - 0.5) * 0.04);
    roundRect(ctx, i * s + 3, j * s + 3, s - 6, s - 6, 6);
    ctx.fill();
  }
}

function drawCarpet(ctx, base, rand) {
  ctx.fillStyle = base.getStyle();
  ctx.fillRect(0, 0, 512, 512);
  for (let k = 0; k < 6000; k++) {
    ctx.fillStyle = shade(base, (rand() - 0.5) * 0.1);
    ctx.fillRect(rand() * 512, rand() * 512, 2, 2);
  }
}

function drawStone(ctx, base, rand) {
  ctx.fillStyle = shade(base, -0.12);
  ctx.fillRect(0, 0, 512, 512);
  const rows = 4, h = 512 / rows;
  for (let r = 0; r < rows; r++) {
    let x = r % 2 ? -h / 2 : 0;
    while (x < 512) {
      const w = h * (0.8 + rand() * 0.5);
      ctx.fillStyle = shade(base, (rand() - 0.5) * 0.08);
      roundRect(ctx, x + 4, r * h + 4, w - 8, h - 8, 10);
      ctx.fill();
      x += w;
    }
  }
}

function drawGrass(ctx, base, rand) {
  ctx.fillStyle = base.getStyle();
  ctx.fillRect(0, 0, 512, 512);
  for (let k = 0; k < 2500; k++) {
    ctx.strokeStyle = shade(base, (rand() - 0.5) * 0.16);
    const x = rand() * 512, y = rand() * 512;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + (rand() - 0.5) * 6, y - 4 - rand() * 6);
    ctx.stroke();
  }
}

export function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function hash(s) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}
function seeded(seed) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
