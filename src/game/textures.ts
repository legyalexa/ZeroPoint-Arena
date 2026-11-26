import * as THREE from 'three';
import type { WallMaterial } from '../shared/types.ts';

export interface ArenaMaterialSet {
  floor: THREE.MeshStandardMaterial;
  outerGround: THREE.MeshStandardMaterial;
  concrete: THREE.MeshStandardMaterial;
  brick: THREE.MeshStandardMaterial;
  wood: THREE.MeshStandardMaterial;
  plaster: THREE.MeshStandardMaterial;
  metal: THREE.MeshStandardMaterial;
  dispose: () => void;
}

function makeCanvasTexture(
  size: number,
  drawFn: (ctx: CanvasRenderingContext2D, s: number) => void,
  repeatX: number,
  repeatY: number,
  anisotropy: number
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  drawFn(ctx, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = anisotropy;
  tex.needsUpdate = true;
  return tex;
}

export function createArenaMaterials(
  maxAnisotropy: number,
  floorHex = '#2d333b',
  outerGroundHex = 0x3b3832
): ArenaMaterialSet {
  const textures: THREE.Texture[] = [];

  const floorTex = makeCanvasTexture(
    256,
    (ctx, s) => {
      ctx.fillStyle = floorHex;
      ctx.fillRect(0, 0, s, s);
      // Subtle concrete slab grid + aggregate speckle
      for (let i = 0; i < 1400; i++) {
        const x = Math.random() * s;
        const y = Math.random() * s;
        const v = 38 + Math.floor(Math.random() * 24);
        ctx.fillStyle = `rgb(${v},${v + 3},${v + 7})`;
        ctx.fillRect(x, y, 2, 2);
      }
      ctx.strokeStyle = 'rgba(15, 19, 25, 0.55)';
      ctx.lineWidth = 2;
      ctx.strokeRect(1, 1, s - 2, s - 2);
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.04)';
      ctx.beginPath();
      ctx.moveTo(s / 2, 0);
      ctx.lineTo(s / 2, s);
      ctx.moveTo(0, s / 2);
      ctx.lineTo(s, s / 2);
      ctx.stroke();
    },
    18,
    14,
    maxAnisotropy
  );
  textures.push(floorTex);

  const concreteTex = makeCanvasTexture(
    256,
    (ctx, s) => {
      ctx.fillStyle = '#535b66';
      ctx.fillRect(0, 0, s, s);
      for (let i = 0; i < 1200; i++) {
        const x = Math.random() * s;
        const y = Math.random() * s;
        const v = 70 + Math.floor(Math.random() * 28);
        ctx.fillStyle = `rgb(${v},${v + 4},${v + 9})`;
        ctx.fillRect(x, y, 2, 2);
      }
      ctx.fillStyle = 'rgba(20, 24, 30, 0.25)';
      ctx.fillRect(0, s - 10, s, 10);
      ctx.strokeStyle = 'rgba(30, 36, 44, 0.35)';
      ctx.lineWidth = 2;
      ctx.strokeRect(0, 0, s, s);
    },
    2,
    1,
    maxAnisotropy
  );
  textures.push(concreteTex);

  const brickTex = makeCanvasTexture(
    256,
    (ctx, s) => {
      ctx.fillStyle = '#6f4e42';
      ctx.fillRect(0, 0, s, s);
      const rows = 8;
      const cols = 4;
      const rowH = s / rows;
      const colW = s / cols;
      for (let r = 0; r < rows; r++) {
        const offset = (r % 2) * (colW * 0.5);
        for (let c = -1; c <= cols; c++) {
          const shade = 92 + Math.floor(Math.random() * 28);
          ctx.fillStyle = `rgb(${shade + 18}, ${shade - 10}, ${shade - 20})`;
          ctx.fillRect(c * colW + offset + 2, r * rowH + 2, colW - 4, rowH - 4);
        }
      }
    },
    2,
    2,
    maxAnisotropy
  );
  textures.push(brickTex);

  const woodTex = makeCanvasTexture(
    256,
    (ctx, s) => {
      ctx.fillStyle = '#8b6239';
      ctx.fillRect(0, 0, s, s);
      const planks = 6;
      const pw = s / planks;
      for (let p = 0; p < planks; p++) {
        const tone = 115 + Math.floor(Math.random() * 25);
        ctx.fillStyle = `rgb(${tone + 20}, ${tone - 12}, ${tone - 50})`;
        ctx.fillRect(p * pw + 1, 0, pw - 2, s);
        ctx.fillStyle = 'rgba(45, 25, 10, 0.25)';
        for (let g = 0; g < 10; g++) {
          ctx.fillRect(p * pw + Math.random() * pw, 0, 1, s);
        }
      }
      // Diagonal crate brace
      ctx.strokeStyle = '#5c3d1e';
      ctx.lineWidth = 10;
      ctx.strokeRect(5, 5, s - 10, s - 10);
      ctx.beginPath();
      ctx.moveTo(8, 8);
      ctx.lineTo(s - 8, s - 8);
      ctx.stroke();
    },
    1,
    1,
    maxAnisotropy
  );
  textures.push(woodTex);

  const plasterTex = makeCanvasTexture(
    256,
    (ctx, s) => {
      ctx.fillStyle = '#c8beab';
      ctx.fillRect(0, 0, s, s);
      for (let i = 0; i < 900; i++) {
        const v = 180 + Math.floor(Math.random() * 26);
        ctx.fillStyle = `rgba(${v}, ${v - 8}, ${v - 22}, 0.5)`;
        ctx.fillRect(Math.random() * s, Math.random() * s, 3, 3);
      }
      // Subtle amber tactical band stripe so players recognize wallbangable plaster
      ctx.fillStyle = 'rgba(217, 119, 6, 0.35)';
      ctx.fillRect(0, s * 0.45, s, s * 0.08);
    },
    1,
    1,
    maxAnisotropy
  );
  textures.push(plasterTex);

  const metalTex = makeCanvasTexture(
    256,
    (ctx, s) => {
      ctx.fillStyle = '#334155';
      ctx.fillRect(0, 0, s, s);
      for (let y = 0; y < s; y += 16) {
        ctx.fillStyle = y % 32 === 0 ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.14)';
        ctx.fillRect(0, y, s, 8);
      }
      ctx.strokeStyle = 'rgba(15, 23, 42, 0.5)';
      ctx.lineWidth = 4;
      ctx.strokeRect(2, 2, s - 4, s - 4);
    },
    1,
    1,
    maxAnisotropy
  );
  textures.push(metalTex);

  const floor = new THREE.MeshStandardMaterial({
    map: floorTex,
    roughness: 0.86,
    metalness: 0.08,
  });

  const outerGround = new THREE.MeshStandardMaterial({
    color: outerGroundHex,
    roughness: 0.96,
    metalness: 0.0,
  });

  const concrete = new THREE.MeshStandardMaterial({
    map: concreteTex,
    roughness: 0.82,
    metalness: 0.05,
  });

  const brick = new THREE.MeshStandardMaterial({
    map: brickTex,
    roughness: 0.88,
    metalness: 0.04,
  });

  const wood = new THREE.MeshStandardMaterial({
    map: woodTex,
    roughness: 0.78,
    metalness: 0.02,
  });

  const plaster = new THREE.MeshStandardMaterial({
    map: plasterTex,
    roughness: 0.92,
    metalness: 0.0,
  });

  const metal = new THREE.MeshStandardMaterial({
    map: metalTex,
    roughness: 0.36,
    metalness: 0.78,
  });

  return {
    floor,
    outerGround,
    concrete,
    brick,
    wood,
    plaster,
    metal,
    dispose: () => {
      textures.forEach((t) => t.dispose());
      floor.dispose();
      outerGround.dispose();
      concrete.dispose();
      brick.dispose();
      wood.dispose();
      plaster.dispose();
      metal.dispose();
    },
  };
}

export function getMaterialForWall(set: ArenaMaterialSet, type: WallMaterial): THREE.MeshStandardMaterial {
  switch (type) {
    case 'brick':
      return set.brick;
    case 'wood':
      return set.wood;
    case 'plaster':
      return set.plaster;
    case 'metal':
      return set.metal;
    default:
      return set.concrete;
  }
}
