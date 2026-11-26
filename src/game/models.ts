import * as THREE from 'three';
import type { MapDefinition, TeamSide, WeaponId } from '../shared/types.ts';
import { getMaterialForWall, type ArenaMaterialSet } from './textures.ts';

export interface OperatorRig {
  root: THREE.Group;
  bodyGroup: THREE.Group;
  headGroup: THREE.Group;
  leftLeg: THREE.Mesh;
  rightLeg: THREE.Mesh;
  armGroup: THREE.Group;
  shieldMesh: THREE.Mesh;
  nameSprite?: THREE.Sprite;
  dispose: () => void;
}

export function buildArenaWorld(
  scene: THREE.Scene,
  mats: ArenaMaterialSet,
  mapDef: MapDefinition
): () => void {
  const arenaGroup = new THREE.Group();
  arenaGroup.name = `Arena_${mapDef.id}`;
  scene.add(arenaGroup);

  const disposables: THREE.BufferGeometry[] = [];
  const tempMats: THREE.Material[] = [];

  // Extended outdoor ground beyond perimeter walls
  const outerGeo = new THREE.PlaneGeometry(340, 340);
  const outerFloor = new THREE.Mesh(outerGeo, mats.outerGround);
  outerFloor.rotation.x = -Math.PI / 2;
  outerFloor.position.y = -0.04;
  outerFloor.receiveShadow = true;
  arenaGroup.add(outerFloor);
  disposables.push(outerGeo);

  // Main playable arena floor
  const floorGeo = new THREE.PlaneGeometry(mapDef.halfX * 2, mapDef.halfZ * 2);
  const floor = new THREE.Mesh(floorGeo, mats.floor);
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = 0;
  floor.receiveShadow = true;
  arenaGroup.add(floor);
  disposables.push(floorGeo);

  // Mid lane subtle tactical line markers (polygonOffset prevents Z-fighting)
  const laneMarkerMat = new THREE.MeshStandardMaterial({
    color: mapDef.theme.laneMarkerHex,
    roughness: 0.75,
    metalness: 0.1,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  tempMats.push(laneMarkerMat);

  const markerGeo = new THREE.PlaneGeometry(0.28, mapDef.halfZ * 1.6);
  const markerOffset = Math.min(8.5, mapDef.halfX * 0.28);
  const m1 = new THREE.Mesh(markerGeo, laneMarkerMat);
  m1.rotation.x = -Math.PI / 2;
  m1.position.set(-markerOffset, 0.01, 0);
  const m2 = new THREE.Mesh(markerGeo, laneMarkerMat);
  m2.rotation.x = -Math.PI / 2;
  m2.position.set(markerOffset, 0.01, 0);
  arenaGroup.add(m1, m2);
  disposables.push(markerGeo);

  // Build exact map box colliders
  for (const box of mapDef.boxes) {
    const w = box.maxX - box.minX;
    const h = box.maxY - box.minY;
    const d = box.maxZ - box.minZ;
    const geo = new THREE.BoxGeometry(w, h, d);
    const mesh = new THREE.Mesh(geo, getMaterialForWall(mats, box.material));
    mesh.position.set(
      (box.minX + box.maxX) * 0.5,
      (box.minY + box.maxY) * 0.5,
      (box.minZ + box.maxZ) * 0.5
    );
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    arenaGroup.add(mesh);
    disposables.push(geo);
  }

  // Distant silhouettes outside playable perimeter
  const horizonMat = new THREE.MeshStandardMaterial({
    color: mapDef.theme.horizonTowerHex,
    roughness: 0.9,
    metalness: 0.15,
  });
  tempMats.push(horizonMat);

  const towerPositions: [number, number, number, number, number][] = [
    [-46, -34, 14, 18, 12],
    [48, -38, 18, 24, 14],
    [-52, 32, 16, 15, 16],
    [45, 36, 15, 20, 13],
    [0, -48, 26, 13, 10],
    [0, 48, 22, 12, 10],
    [-58, 0, 12, 22, 26],
    [58, 0, 12, 19, 24],
  ];
  for (const [x, z, w, h, d] of towerPositions) {
    const tGeo = new THREE.BoxGeometry(w, h, d);
    const tMesh = new THREE.Mesh(tGeo, horizonMat);
    tMesh.position.set(x, h * 0.5 - 0.1, z);
    arenaGroup.add(tMesh);
    disposables.push(tGeo);
  }

  // Bomb Site A & B visual floor rings and beacon sprites (Defusal maps)
  if (mapDef.bombSites && mapDef.bombSites.length > 0) {
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0xef4444,
      transparent: true,
      opacity: 0.72,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const padMat = new THREE.MeshBasicMaterial({
      color: 0xf59e0b,
      transparent: true,
      opacity: 0.14,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    tempMats.push(ringMat, padMat);

    for (const site of mapDef.bombSites) {
      const ringGeo = new THREE.RingGeometry(site.radius - 0.16, site.radius, 48);
      const ring = new THREE.Mesh(ringGeo, ringMat);
      ring.rotation.x = -Math.PI / 2;
      ring.position.set(site.x, site.y + 0.025, site.z);
      arenaGroup.add(ring);
      disposables.push(ringGeo);

      const discGeo = new THREE.CircleGeometry(site.radius - 0.16, 48);
      const disc = new THREE.Mesh(discGeo, padMat);
      disc.rotation.x = -Math.PI / 2;
      disc.position.set(site.x, site.y + 0.018, site.z);
      arenaGroup.add(disc);
      disposables.push(discGeo);

      // Floating Site Letter Beacon ("SITE A" / "SITE B")
      const siteCanvas = document.createElement('canvas');
      siteCanvas.width = 160;
      siteCanvas.height = 64;
      const sCtx = siteCanvas.getContext('2d')!;
      sCtx.fillStyle = 'rgba(11, 14, 20, 0.78)';
      sCtx.fillRect(6, 6, 148, 52);
      sCtx.strokeStyle = '#ef4444';
      sCtx.lineWidth = 4;
      sCtx.strokeRect(6, 6, 148, 52);
      sCtx.font = 'bold 30px "JetBrains Mono", monospace';
      sCtx.textAlign = 'center';
      sCtx.textBaseline = 'middle';
      sCtx.fillStyle = '#fbbf24';
      sCtx.fillText(`SITE ${site.id}`, 80, 33);

      const siteTex = new THREE.CanvasTexture(siteCanvas);
      siteTex.colorSpace = THREE.SRGBColorSpace;
      const siteSpriteMat = new THREE.SpriteMaterial({
        map: siteTex,
        transparent: true,
        depthTest: true,
      });
      const siteSprite = new THREE.Sprite(siteSpriteMat);
      siteSprite.position.set(site.x, site.y + 3.3, site.z);
      siteSprite.scale.set(2.4, 0.96, 1);
      arenaGroup.add(siteSprite);
      tempMats.push(siteSpriteMat);
      disposables.push(siteTex as unknown as THREE.BufferGeometry);
    }
  }

  // Nocturnal harbor accents exclusive to Nightport Terminal
  if (mapDef.id === 'nightport') {
    const cyanGlowMat = new THREE.MeshBasicMaterial({
      color: 0x22d3ee,
      transparent: true,
      opacity: 0.78,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const amberGlowMat = new THREE.MeshBasicMaterial({
      color: 0xf59e0b,
      transparent: true,
      opacity: 0.85,
    });
    tempMats.push(cyanGlowMat, amberGlowMat);

    // Helipad 'H' deck marking on elevated Site A (11, 0.9, -14)
    const heliOuter = new THREE.RingGeometry(3.3, 3.65, 36);
    const heliOuterMesh = new THREE.Mesh(heliOuter, cyanGlowMat);
    heliOuterMesh.rotation.x = -Math.PI / 2;
    heliOuterMesh.position.set(11.0, 0.922, -14.0);
    arenaGroup.add(heliOuterMesh);
    disposables.push(heliOuter);

    const barGeo = new THREE.PlaneGeometry(0.45, 3.0);
    const crossGeo = new THREE.PlaneGeometry(2.2, 0.45);
    disposables.push(barGeo, crossGeo);
    for (const [bx, bz, geo] of [
      [10.0, -14.0, barGeo],
      [12.0, -14.0, barGeo],
      [11.0, -14.0, crossGeo],
    ] as [number, number, THREE.BufferGeometry][]) {
      const m = new THREE.Mesh(geo, cyanGlowMat);
      m.rotation.x = -Math.PI / 2;
      m.position.set(bx, 0.923, bz);
      arenaGroup.add(m);
    }

    // Perimeter harbor floodlight beacons & crane jibs
    const beaconGeo = new THREE.BoxGeometry(0.55, 0.25, 0.55);
    const craneJibGeo = new THREE.BoxGeometry(14, 1.1, 1.1);
    disposables.push(beaconGeo, craneJibGeo);
    for (const [lx, lz] of [
      [-34, -26],
      [-14, -26],
      [14, -26],
      [34, -26],
      [-34, 26],
      [-14, 26],
      [14, 26],
      [34, 26],
    ]) {
      const b = new THREE.Mesh(beaconGeo, amberGlowMat);
      b.position.set(lx, 6.65, lz);
      arenaGroup.add(b);
    }
    for (const [cx, cy, cz, ry] of [
      [-46, 20, -34, 0.2],
      [48, 24, -38, -0.35],
      [45, 22, 36, 0.4],
    ]) {
      const jib = new THREE.Mesh(craneJibGeo, horizonMat);
      jib.position.set(cx, cy, cz);
      jib.rotation.y = ry;
      arenaGroup.add(jib);
    }
  }

  return () => {
    scene.remove(arenaGroup);
    disposables.forEach((g) => g.dispose());
    tempMats.forEach((m) => m.dispose());
  };
}

export function createOperatorRig(
  isBot: boolean,
  callsign: string,
  team: TeamSide = 'ffa'
): OperatorRig {
  const root = new THREE.Group();
  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  const disposables: { dispose: () => void }[] = [];

  const suitColor =
    team === 'attackers'
      ? 0x5c4938
      : team === 'defenders'
      ? 0x24364a
      : isBot
      ? 0x3b4252
      : 0x2a3648;
  const vestColor =
    team === 'attackers'
      ? 0x2b241d
      : team === 'defenders'
      ? 0x162230
      : isBot
      ? 0x1e222a
      : 0x182230;
  const visorColor =
    team === 'attackers'
      ? 0xf59e0b
      : team === 'defenders'
      ? 0x38bdf8
      : isBot
      ? 0xf59e0b
      : 0x38bdf8;
  const visorEmissive =
    team === 'attackers' || (team === 'ffa' && isBot) ? 0xd97706 : 0x0284c7;

  const suitMat = new THREE.MeshStandardMaterial({
    color: suitColor,
    roughness: 0.85,
    metalness: 0.08,
  });
  const kevlarMat = new THREE.MeshStandardMaterial({
    color: vestColor,
    roughness: 0.55,
    metalness: 0.25,
  });
  const metalMat = new THREE.MeshStandardMaterial({
    color: 0x475569,
    roughness: 0.28,
    metalness: 0.82,
  });
  const visorMat = new THREE.MeshStandardMaterial({
    color: visorColor,
    emissive: visorEmissive,
    emissiveIntensity: 0.72,
    roughness: 0.18,
    metalness: 0.65,
  });
  const shieldMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x0ea5e9,
    emissiveIntensity: 0.5,
    transparent: true,
    opacity: 0.28,
    roughness: 0.15,
    depthWrite: false,
  });
  disposables.push(suitMat, kevlarMat, metalMat, visorMat, shieldMat);

  // Legs (grounded at y = 0)
  const legGeo = new THREE.BoxGeometry(0.18, 0.76, 0.20);
  disposables.push(legGeo);
  const leftLeg = new THREE.Mesh(legGeo, suitMat);
  leftLeg.position.set(-0.12, 0.38, 0);
  leftLeg.castShadow = true;
  const rightLeg = new THREE.Mesh(legGeo, suitMat);
  rightLeg.position.set(0.12, 0.38, 0);
  rightLeg.castShadow = true;
  bodyGroup.add(leftLeg, rightLeg);

  // Torso + Kevlar Vest
  const torsoGeo = new THREE.BoxGeometry(0.46, 0.66, 0.28);
  const vestGeo = new THREE.BoxGeometry(0.50, 0.52, 0.32);
  disposables.push(torsoGeo, vestGeo);
  const torso = new THREE.Mesh(torsoGeo, suitMat);
  torso.position.set(0, 1.09, 0);
  torso.castShadow = true;
  const vest = new THREE.Mesh(vestGeo, kevlarMat);
  vest.position.set(0, 1.12, 0);
  vest.castShadow = true;
  bodyGroup.add(torso, vest);

  // Arms + Third-person weapon silhouette
  const armGroup = new THREE.Group();
  armGroup.position.set(0, 1.32, 0);
  bodyGroup.add(armGroup);

  const armGeo = new THREE.BoxGeometry(0.13, 0.14, 0.42);
  const gunBodyGeo = new THREE.BoxGeometry(0.08, 0.12, 0.56);
  const gunBarrelGeo = new THREE.CylinderGeometry(0.02, 0.02, 0.34, 8);
  disposables.push(armGeo, gunBodyGeo, gunBarrelGeo);

  const rArm = new THREE.Mesh(armGeo, suitMat);
  rArm.position.set(0.28, -0.08, -0.18);
  const lArm = new THREE.Mesh(armGeo, suitMat);
  lArm.position.set(-0.22, -0.10, -0.22);
  lArm.rotation.y = -0.35;

  const gunBody = new THREE.Mesh(gunBodyGeo, metalMat);
  gunBody.position.set(0.18, -0.08, -0.34);
  const gunBarrel = new THREE.Mesh(gunBarrelGeo, metalMat);
  gunBarrel.rotation.x = Math.PI / 2;
  gunBarrel.position.set(0.18, -0.06, -0.72);
  armGroup.add(rArm, lArm, gunBody, gunBarrel);

  // Head + Ballistic Helmet + Visor
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 1.56, 0);
  bodyGroup.add(headGroup);

  const headGeo = new THREE.BoxGeometry(0.26, 0.28, 0.26);
  const helmetGeo = new THREE.BoxGeometry(0.31, 0.17, 0.31);
  const visorGeo = new THREE.BoxGeometry(0.24, 0.08, 0.05);
  disposables.push(headGeo, helmetGeo, visorGeo);

  const headMesh = new THREE.Mesh(headGeo, suitMat);
  headMesh.castShadow = true;
  const helmetMesh = new THREE.Mesh(helmetGeo, kevlarMat);
  helmetMesh.position.y = 0.09;
  helmetMesh.castShadow = true;
  const visorMesh = new THREE.Mesh(visorGeo, visorMat);
  visorMesh.position.set(0, 0.02, -0.135);
  headGroup.add(headMesh, helmetMesh, visorMesh);

  // Spawn protection shield cylinder
  const shieldGeo = new THREE.CylinderGeometry(0.46, 0.46, 1.88, 16);
  disposables.push(shieldGeo);
  const shieldMesh = new THREE.Mesh(shieldGeo, shieldMat);
  shieldMesh.position.y = 0.94;
  shieldMesh.visible = false;
  root.add(shieldMesh);

  // Floating tactical nameplate sprite
  const labelCanvas = document.createElement('canvas');
  labelCanvas.width = 256;
  labelCanvas.height = 48;
  const lCtx = labelCanvas.getContext('2d')!;
  lCtx.fillStyle = 'rgba(11, 14, 20, 0.72)';
  lCtx.fillRect(0, 6, 256, 36);
  lCtx.font = 'bold 22px "JetBrains Mono", monospace';
  lCtx.textAlign = 'center';
  lCtx.textBaseline = 'middle';
  lCtx.fillStyle =
    team === 'attackers'
      ? '#fbbf24'
      : team === 'defenders'
      ? '#38bdf8'
      : isBot
      ? '#fbbf24'
      : '#f8fafc';
  lCtx.fillText(callsign, 128, 25);

  const labelTex = new THREE.CanvasTexture(labelCanvas);
  labelTex.colorSpace = THREE.SRGBColorSpace;
  const spriteMat = new THREE.SpriteMaterial({
    map: labelTex,
    transparent: true,
    depthTest: true,
  });
  const nameSprite = new THREE.Sprite(spriteMat);
  nameSprite.position.set(0, 2.08, 0);
  nameSprite.scale.set(1.4, 0.28, 1);
  root.add(nameSprite);
  disposables.push(labelTex, spriteMat);

  return {
    root,
    bodyGroup,
    headGroup,
    leftLeg,
    rightLeg,
    armGroup,
    shieldMesh,
    nameSprite,
    dispose: () => {
      disposables.forEach((d) => d.dispose());
    },
  };
}

function createKnifeBladeTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;

  // Dark titanium/carbon steel upper flat gradient
  const bodyGrad = ctx.createLinearGradient(0, 0, 0, 128);
  bodyGrad.addColorStop(0.0, '#46505e');
  bodyGrad.addColorStop(0.55, '#647080');
  bodyGrad.addColorStop(0.70, '#788496');
  bodyGrad.addColorStop(0.73, '#d7e0eb');
  bodyGrad.addColorStop(1.0, '#f8fafc');
  ctx.fillStyle = bodyGrad;
  ctx.fillRect(0, 0, 256, 128);

  // Fine horizontal brushed-steel striations
  for (let y = 0; y < 128; y += 2) {
    ctx.fillStyle = y % 4 === 0 ? 'rgba(255,255,255,0.05)' : 'rgba(15,23,42,0.06)';
    ctx.fillRect(0, y, 256, 1);
  }

  // Fuller (blood groove) along upper-middle blade
  const fullerGrad = ctx.createLinearGradient(0, 34, 0, 54);
  fullerGrad.addColorStop(0, '#27303c');
  fullerGrad.addColorStop(0.5, '#3b4654');
  fullerGrad.addColorStop(1, '#7c8899');
  ctx.fillStyle = fullerGrad;
  ctx.fillRect(18, 34, 152, 18);

  // Bright mirror-honed cutting bevel & tip glint
  const edgeGrad = ctx.createLinearGradient(0, 92, 0, 128);
  edgeGrad.addColorStop(0, 'rgba(226, 232, 240, 0.2)');
  edgeGrad.addColorStop(0.35, 'rgba(241, 245, 249, 0.85)');
  edgeGrad.addColorStop(1, '#ffffff');
  ctx.fillStyle = edgeGrad;
  ctx.fillRect(0, 92, 256, 36);

  // Tip bright bevel sweep
  const tipGrad = ctx.createLinearGradient(195, 20, 256, 80);
  tipGrad.addColorStop(0, 'rgba(226, 232, 240, 0)');
  tipGrad.addColorStop(0.6, 'rgba(241, 245, 249, 0.65)');
  tipGrad.addColorStop(1, '#ffffff');
  ctx.fillStyle = tipGrad;
  ctx.fillRect(195, 0, 61, 128);

  // Spine serration / jimping near base of blade
  ctx.fillStyle = '#1e242d';
  for (let x = 6; x < 42; x += 6) {
    ctx.fillRect(x, 0, 3, 12);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createKnifeGripTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#202624';
  ctx.fillRect(0, 0, 128, 128);

  // Diamond knurled G10 grip pattern
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.14)';
  ctx.lineWidth = 1.2;
  for (let i = -128; i < 256; i += 10) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i + 128, 128);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(i, 128);
    ctx.lineTo(i + 128, 0);
    ctx.stroke();
  }

  // Ergonomic rubber rib bands
  ctx.fillStyle = 'rgba(10, 14, 18, 0.55)';
  for (let y = 18; y < 118; y += 26) {
    ctx.fillRect(0, y, 128, 6);
  }

  // Brushed torx handle bolts
  for (const bx of [36, 92]) {
    ctx.fillStyle = '#64748b';
    ctx.beginPath();
    ctx.arc(bx, 64, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#1e293b';
    ctx.beginPath();
    ctx.arc(bx, 64, 3, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function createWeaponViewModel(weaponId: WeaponId | 'bomb'): {
  group: THREE.Group;
  muzzlePoint: THREE.Object3D;
  dispose: () => void;
} {
  const group = new THREE.Group();
  const muzzlePoint = new THREE.Object3D();
  const disposables: { dispose: () => void }[] = [];

  const gunmetal = new THREE.MeshStandardMaterial({
    color: weaponId === 'deacon50' ? 0xb8c2cc : 0x262e3a,
    roughness: weaponId === 'deacon50' ? 0.18 : 0.34,
    metalness: 0.88,
  });
  const darkPolymer = new THREE.MeshStandardMaterial({
    color: 0x161920,
    roughness: 0.82,
    metalness: 0.08,
  });
  const woodFurniture = new THREE.MeshStandardMaterial({
    color: 0x6f4324,
    roughness: 0.74,
    metalness: 0.04,
  });
  const opticGlass = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x0ea5e9,
    emissiveIntensity: 0.45,
    roughness: 0.12,
    metalness: 0.65,
  });
  const bombLed = new THREE.MeshStandardMaterial({
    color: 0xef4444,
    emissive: 0xdc2626,
    emissiveIntensity: 1.2,
  });
  disposables.push(gunmetal, darkPolymer, woodFurniture, opticGlass, bombLed);

  const addPart = (
    geo: THREE.BufferGeometry,
    mat: THREE.Material,
    x: number,
    y: number,
    z: number,
    rx = 0,
    ry = 0,
    rz = 0
  ) => {
    disposables.push(geo);
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.rotation.set(rx, ry, rz);
    group.add(m);
    return m;
  };

  if (weaponId === 'bomb') {
    // C4 Satchel Charge in hands
    addPart(new THREE.BoxGeometry(0.18, 0.09, 0.14), darkPolymer, -0.02, -0.04, -0.04, 0.25, -0.2, 0);
    addPart(new THREE.BoxGeometry(0.09, 0.02, 0.07), woodFurniture, -0.02, 0.01, -0.04, 0.25, -0.2, 0);
    addPart(new THREE.BoxGeometry(0.06, 0.018, 0.03), opticGlass, -0.02, 0.018, -0.07, 0.25, -0.2, 0);
    addPart(new THREE.SphereGeometry(0.012, 8, 8), bombLed, 0.04, 0.02, -0.02);
    muzzlePoint.position.set(0, 0, -0.1);
  } else if (weaponId === 'vanguard47') {
    addPart(new THREE.BoxGeometry(0.052, 0.08, 0.34), gunmetal, 0, 0, 0);
    addPart(new THREE.BoxGeometry(0.056, 0.06, 0.22), woodFurniture, 0, -0.005, -0.26);
    addPart(new THREE.BoxGeometry(0.044, 0.07, 0.18), woodFurniture, 0, -0.03, 0.24, -0.15);
    addPart(new THREE.BoxGeometry(0.038, 0.12, 0.05), woodFurniture, 0, -0.085, 0.08, 0.26);
    addPart(new THREE.BoxGeometry(0.034, 0.18, 0.065), darkPolymer, 0, -0.11, -0.08, -0.24);
    addPart(new THREE.CylinderGeometry(0.012, 0.012, 0.26, 10), gunmetal, 0, 0.01, -0.46, Math.PI / 2);
    addPart(new THREE.BoxGeometry(0.014, 0.035, 0.02), gunmetal, 0, 0.04, -0.52);
    muzzlePoint.position.set(0, 0.01, -0.60);
  } else if (weaponId === 'phantomM4' || weaponId === 'kestrel15') {
    addPart(new THREE.BoxGeometry(0.05, 0.08, 0.32), gunmetal, 0, 0, 0);
    addPart(new THREE.BoxGeometry(0.054, 0.062, 0.24), darkPolymer, 0, 0.005, -0.25);
    addPart(new THREE.BoxGeometry(0.04, 0.065, 0.20), darkPolymer, 0, -0.015, 0.24);
    addPart(new THREE.BoxGeometry(0.036, 0.12, 0.048), darkPolymer, 0, -0.08, 0.07, 0.24);
    addPart(new THREE.BoxGeometry(0.034, 0.17, 0.06), gunmetal, 0, -0.10, -0.08, -0.12);
    addPart(new THREE.BoxGeometry(0.036, 0.04, 0.08), darkPolymer, 0, 0.06, -0.02);
    addPart(new THREE.BoxGeometry(0.028, 0.028, 0.01), opticGlass, 0, 0.06, -0.02);
    const barrelLen = weaponId === 'phantomM4' ? 0.22 : 0.18;
    const barrelRad = weaponId === 'phantomM4' ? 0.018 : 0.012;
    addPart(new THREE.CylinderGeometry(barrelRad, barrelRad, barrelLen, 12), darkPolymer, 0, 0.008, -0.45, Math.PI / 2);
    muzzlePoint.position.set(0, 0.008, -0.57);
  } else if (weaponId === 'vector556') {
    // Bullpup/Scoped AR
    addPart(new THREE.BoxGeometry(0.054, 0.084, 0.36), darkPolymer, 0, 0, 0);
    addPart(new THREE.BoxGeometry(0.046, 0.065, 0.22), gunmetal, 0, -0.01, -0.22);
    addPart(new THREE.BoxGeometry(0.036, 0.13, 0.05), darkPolymer, 0, -0.085, 0.12, 0.18);
    addPart(new THREE.BoxGeometry(0.034, 0.16, 0.06), darkPolymer, 0, -0.10, -0.05, -0.1);
    addPart(new THREE.CylinderGeometry(0.012, 0.012, 0.24, 10), gunmetal, 0, 0.01, -0.42, Math.PI / 2);
    // Low-magnification optic scope
    addPart(new THREE.CylinderGeometry(0.018, 0.018, 0.16, 12), gunmetal, 0, 0.07, -0.02, Math.PI / 2);
    addPart(new THREE.CylinderGeometry(0.016, 0.016, 0.01, 12), opticGlass, 0, 0.07, 0.06, Math.PI / 2);
    muzzlePoint.position.set(0, 0.01, -0.56);
  } else if (weaponId === 'viper9' || weaponId === 'mac11') {
    const isMac = weaponId === 'mac11';
    addPart(new THREE.BoxGeometry(0.048, 0.075, isMac ? 0.20 : 0.26), darkPolymer, 0, 0, -0.02);
    addPart(new THREE.BoxGeometry(0.036, 0.11, 0.046), darkPolymer, 0, -0.075, 0.05, 0.20);
    addPart(new THREE.BoxGeometry(0.026, 0.21, 0.036), gunmetal, 0, -0.12, isMac ? 0.04 : -0.07, 0.08);
    addPart(
      new THREE.CylinderGeometry(isMac ? 0.011 : 0.016, isMac ? 0.011 : 0.016, isMac ? 0.11 : 0.16, 12),
      gunmetal,
      0,
      0.006,
      isMac ? -0.16 : -0.22,
      Math.PI / 2
    );
    muzzlePoint.position.set(0, 0.006, isMac ? -0.23 : -0.32);
  } else if (weaponId === 'p90pro') {
    // Sleek bullpup top-mag PDW
    addPart(new THREE.BoxGeometry(0.056, 0.095, 0.34), darkPolymer, 0, -0.01, -0.02);
    addPart(new THREE.BoxGeometry(0.042, 0.028, 0.24), opticGlass, 0, 0.048, -0.04); // translucent top mag
    addPart(new THREE.CylinderGeometry(0.012, 0.012, 0.12, 10), gunmetal, 0, 0.01, -0.24, Math.PI / 2);
    muzzlePoint.position.set(0, 0.01, -0.32);
  } else if (weaponId === 'breacher12' || weaponId === 'auto12') {
    const isAuto = weaponId === 'auto12';
    addPart(new THREE.BoxGeometry(0.056, 0.075, 0.28), gunmetal, 0, 0, 0.02);
    addPart(new THREE.BoxGeometry(0.044, 0.068, 0.22), darkPolymer, 0, -0.025, 0.24, -0.12);
    addPart(new THREE.CylinderGeometry(0.015, 0.015, 0.44, 12), gunmetal, 0, 0.018, -0.32, Math.PI / 2);
    if (!isAuto) {
      addPart(new THREE.CylinderGeometry(0.013, 0.013, 0.36, 10), darkPolymer, 0, -0.014, -0.28, Math.PI / 2);
      addPart(new THREE.BoxGeometry(0.052, 0.048, 0.16), darkPolymer, 0, -0.022, -0.24);
    } else {
      addPart(new THREE.BoxGeometry(0.045, 0.14, 0.07), darkPolymer, 0, -0.09, -0.06); // box mag
    }
    muzzlePoint.position.set(0, 0.018, -0.55);
  } else if (weaponId === 'titan55') {
    // Heavy LMG + Box Mag
    addPart(new THREE.BoxGeometry(0.072, 0.095, 0.38), gunmetal, 0, 0, -0.02);
    addPart(new THREE.BoxGeometry(0.11, 0.13, 0.12), darkPolymer, -0.03, -0.09, -0.06);
    addPart(new THREE.BoxGeometry(0.05, 0.075, 0.22), darkPolymer, 0, -0.02, 0.26);
    addPart(new THREE.CylinderGeometry(0.016, 0.016, 0.48, 12), gunmetal, 0, 0.014, -0.42, Math.PI / 2);
    muzzlePoint.position.set(0, 0.014, -0.68);
  } else if (weaponId === 'longbow50' || weaponId === 'scout7') {
    const isHeavy = weaponId === 'longbow50';
    addPart(new THREE.BoxGeometry(0.056, 0.082, 0.38), isHeavy ? darkPolymer : gunmetal, 0, 0, 0);
    addPart(new THREE.BoxGeometry(0.048, 0.075, 0.24), darkPolymer, 0, -0.02, 0.27);
    addPart(
      new THREE.CylinderGeometry(0.014, isHeavy ? 0.018 : 0.014, isHeavy ? 0.56 : 0.46, 12),
      gunmetal,
      0,
      0.018,
      -0.45,
      Math.PI / 2
    );
    if (isHeavy) {
      addPart(new THREE.BoxGeometry(0.048, 0.035, 0.07), gunmetal, 0, 0.018, -0.74);
    }
    addPart(new THREE.CylinderGeometry(0.022, 0.022, 0.24, 14), gunmetal, 0, 0.076, -0.04, Math.PI / 2);
    addPart(new THREE.CylinderGeometry(0.026, 0.022, 0.06, 14), gunmetal, 0, 0.076, -0.17, Math.PI / 2);
    addPart(new THREE.CylinderGeometry(0.020, 0.020, 0.01, 14), opticGlass, 0, 0.076, 0.08, Math.PI / 2);
    muzzlePoint.position.set(0, 0.018, isHeavy ? -0.78 : -0.70);
  } else if (
    weaponId === 'tact19' ||
    weaponId === 'striker18' ||
    weaponId === 'pulse3b' ||
    weaponId === 'specter57' ||
    weaponId === 'deacon50'
  ) {
    const isDeacon = weaponId === 'deacon50';
    addPart(new THREE.BoxGeometry(0.038, 0.045, isDeacon ? 0.24 : 0.19), gunmetal, 0, 0.01, -0.04);
    addPart(new THREE.BoxGeometry(0.034, 0.032, isDeacon ? 0.22 : 0.17), darkPolymer, 0, -0.022, -0.03);
    addPart(new THREE.BoxGeometry(0.032, 0.105, 0.046), darkPolymer, 0, -0.072, 0.03, 0.24);
    addPart(new THREE.BoxGeometry(0.012, 0.014, 0.015), opticGlass, 0, 0.036, -0.12);
    if (weaponId === 'tact19') {
      addPart(new THREE.CylinderGeometry(0.014, 0.014, 0.14, 10), darkPolymer, 0, 0.012, -0.20, Math.PI / 2);
    }
    muzzlePoint.position.set(0, 0.012, isDeacon ? -0.18 : weaponId === 'tact19' ? -0.28 : -0.15);
  } else {
    // Combat knife: tactical clip-point steel blade + guard + knurled G10 grip + pommel
    const bladeTex = createKnifeBladeTexture();
    const gripTex = createKnifeGripTexture();
    const bladeMat = new THREE.MeshStandardMaterial({
      map: bladeTex,
      roughness: 0.22,
      metalness: 0.88,
    });
    const gripMat = new THREE.MeshStandardMaterial({
      map: gripTex,
      roughness: 0.82,
      metalness: 0.12,
    });
    const steelGuardMat = new THREE.MeshStandardMaterial({
      color: 0x3b4452,
      roughness: 0.30,
      metalness: 0.85,
    });
    disposables.push(bladeTex, gripTex, bladeMat, gripMat, steelGuardMat);

    // Sub-group angled cleanly in first-person grip so blade profile & edge shine clearly
    const knifeRoot = new THREE.Group();
    knifeRoot.position.set(-0.02, -0.02, 0.02);
    knifeRoot.rotation.set(0.24, 0.36, 0.32);
    group.add(knifeRoot);

    const addKnifePart = (
      geo: THREE.BufferGeometry,
      mat: THREE.Material,
      x: number,
      y: number,
      z: number,
      rx = 0,
      ry = 0,
      rz = 0
    ) => {
      disposables.push(geo);
      const m = new THREE.Mesh(geo, mat);
      m.position.set(x, y, z);
      m.rotation.set(rx, ry, rz);
      knifeRoot.add(m);
      return m;
    };

    // Sculpted clip-point Bowie blade profile (X = length 0..0.21m, Y = edge -0.020..spine +0.021)
    const bladeShape = new THREE.Shape();
    bladeShape.moveTo(0, -0.017);
    bladeShape.lineTo(0.025, -0.014); // ricasso choil
    bladeShape.lineTo(0.055, -0.021); // belly start
    bladeShape.quadraticCurveTo(0.145, -0.020, 0.215, 0.006); // swept edge to sharp point
    bladeShape.lineTo(0.150, 0.020); // clip-point spine drop
    bladeShape.lineTo(0, 0.019); // straight spine back to guard
    bladeShape.closePath();

    const bladeGeo = new THREE.ExtrudeGeometry(bladeShape, {
      depth: 0.0036,
      bevelEnabled: true,
      bevelThickness: 0.0018,
      bevelSize: 0.0016,
      bevelSegments: 2,
      curveSegments: 12,
    });
    // Center thickness on Z and normalize UVs (0..1) so bladeTex maps spine-top to honed-edge-bottom
    bladeGeo.translate(0, 0, -0.0018);
    bladeGeo.computeBoundingBox();
    const bb = bladeGeo.boundingBox!;
    const uvAttr = bladeGeo.getAttribute('uv');
    const posAttr = bladeGeo.getAttribute('position');
    const spanX = Math.max(0.0001, bb.max.x - bb.min.x);
    const spanY = Math.max(0.0001, bb.max.y - bb.min.y);
    for (let i = 0; i < posAttr.count; i++) {
      const px = posAttr.getX(i);
      const py = posAttr.getY(i);
      uvAttr.setXY(i, (px - bb.min.x) / spanX, (py - bb.min.y) / spanY);
    }
    uvAttr.needsUpdate = true;

    // Rotate blade so +X length points forward along -Z into the screen, flat faces side-on
    addKnifePart(bladeGeo, bladeMat, 0, 0.004, -0.036, 0, Math.PI / 2, 0);

    // Double-lug steel crossguard
    addKnifePart(new THREE.BoxGeometry(0.016, 0.058, 0.012), steelGuardMat, 0, 0.003, -0.030);
    addKnifePart(new THREE.BoxGeometry(0.014, 0.012, 0.018), steelGuardMat, 0, -0.024, -0.034, 0.35, 0, 0);

    // Contoured knurled G10 tactical handle
    addKnifePart(new THREE.BoxGeometry(0.020, 0.030, 0.116), gripMat, 0, 0.001, 0.032);
    // Steel tang spine strip visible along top of grip
    addKnifePart(new THREE.BoxGeometry(0.006, 0.032, 0.114), steelGuardMat, 0, 0.001, 0.032);
    // Steel pommel cap with lanyard hole stud
    addKnifePart(new THREE.CylinderGeometry(0.015, 0.013, 0.018, 10), steelGuardMat, 0, 0.001, 0.095, Math.PI / 2, 0, 0);

    muzzlePoint.position.set(0, 0.02, -0.24);
  }

  group.add(muzzlePoint);

  return {
    group,
    muzzlePoint,
    dispose: () => disposables.forEach((d) => d.dispose()),
  };
}

export function createDroppedItemMesh(kind: 'weapon' | 'bomb', weaponId?: WeaponId): {
  group: THREE.Group;
  ledMesh?: THREE.Mesh;
  dispose: () => void;
} {
  const group = new THREE.Group();
  const disposables: { dispose: () => void }[] = [];

  if (kind === 'bomb') {
    const bodyMat = new THREE.MeshStandardMaterial({ color: 0x292524, roughness: 0.75, metalness: 0.2 });
    const screenMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0284c7,
      emissiveIntensity: 0.6,
    });
    const ledMat = new THREE.MeshStandardMaterial({
      color: 0xef4444,
      emissive: 0xef4444,
      emissiveIntensity: 1.5,
    });
    const bodyGeo = new THREE.BoxGeometry(0.38, 0.14, 0.28);
    const screenGeo = new THREE.BoxGeometry(0.14, 0.02, 0.09);
    const ledGeo = new THREE.SphereGeometry(0.035, 8, 8);
    disposables.push(bodyMat, screenMat, ledMat, bodyGeo, screenGeo, ledGeo);

    const body = new THREE.Mesh(bodyGeo, bodyMat);
    body.position.y = 0.07;
    body.castShadow = true;
    const screen = new THREE.Mesh(screenGeo, screenMat);
    screen.position.set(-0.05, 0.145, 0);
    const ledMesh = new THREE.Mesh(ledGeo, ledMat);
    ledMesh.position.set(0.10, 0.15, 0);
    group.add(body, screen, ledMesh);

    return {
      group,
      ledMesh,
      dispose: () => disposables.forEach((d) => d.dispose()),
    };
  }

  const gunMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.35, metalness: 0.8 });
  const trimMat = new THREE.MeshStandardMaterial({
    color: 0xf59e0b,
    emissive: 0xd97706,
    emissiveIntensity: 0.35,
  });
  const isPistol =
    weaponId === 'tact19' ||
    weaponId === 'striker18' ||
    weaponId === 'pulse3b' ||
    weaponId === 'specter57' ||
    weaponId === 'deacon50';
  const bodyGeo = new THREE.BoxGeometry(isPistol ? 0.24 : 0.62, 0.12, 0.10);
  const ringGeo = new THREE.RingGeometry(0.28, 0.34, 24);
  disposables.push(gunMat, trimMat, bodyGeo, ringGeo);

  const gun = new THREE.Mesh(bodyGeo, gunMat);
  gun.position.y = 0.08;
  gun.rotation.y = 0.4;
  gun.castShadow = true;
  const ring = new THREE.Mesh(ringGeo, trimMat);
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.015;
  group.add(gun, ring);

  return {
    group,
    dispose: () => disposables.forEach((d) => d.dispose()),
  };
}
