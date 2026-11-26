import { MAP_BOXES, SPAWN_POINTS } from './mapData.ts';
import type { MapBox, SpawnPoint, WeaponId } from './types.ts';
import { WEAPONS } from './weapons.ts';

export const PLAYER_RADIUS = 0.38;
export const PLAYER_HEIGHT_STAND = 1.80;
export const PLAYER_HEIGHT_CROUCH = 1.28;
export const EYE_HEIGHT_STAND = 1.62;
export const EYE_HEIGHT_CROUCH = 1.08;
export const GRAVITY = 21.0;
export const JUMP_VELOCITY = 6.9;
export const STEP_HEIGHT = 0.50;

export interface MoveState {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  grounded: boolean;
  crouching: boolean;
  walking: boolean;
}

export interface MoveInput {
  forward: number;
  right: number;
  jump: boolean;
  crouch: boolean;
  walk: boolean;
  yaw: number;
}

export function getActiveWeaponId(
  slot: 1 | 2 | 3 | 4,
  primary: WeaponId | null,
  secondary: WeaponId
): WeaponId {
  if (slot === 1 && primary) return primary;
  if (slot === 2) return secondary;
  return 'knife';
}

export function getMaxMoveSpeed(
  weaponId: WeaponId,
  crouching: boolean,
  walking: boolean,
  scopeStage: number,
  taggingFactor: number
): number {
  const spec = WEAPONS[weaponId] ?? WEAPONS.knife;
  let base = spec.moveSpeed;
  if (spec.hasScope && scopeStage > 0 && spec.scopedMoveSpeed) {
    base = spec.scopedMoveSpeed;
  }
  if (crouching) {
    base = Math.min(base, 2.85);
  } else if (walking) {
    base = Math.min(base, 3.65);
  }
  return base * taggingFactor;
}

export function stepPlayerMovement(
  state: MoveState,
  input: MoveInput,
  dt: number,
  maxSpeed: number,
  boxes: MapBox[] = MAP_BOXES
): MoveState {
  const clampedDt = Math.min(0.05, Math.max(0.001, dt));
  const crouching = input.crouch;
  const walking = input.walk && !crouching;

  // Forward (-Z when yaw=0) and Right (+X when yaw=0)
  const sinY = Math.sin(input.yaw);
  const cosY = Math.cos(input.yaw);
  const fwdX = -sinY;
  const fwdZ = -cosY;
  const rightX = cosY;
  const rightZ = -sinY;

  let wishX = fwdX * input.forward + rightX * input.right;
  let wishZ = fwdZ * input.forward + rightZ * input.right;
  const wishLen = Math.hypot(wishX, wishZ);
  if (wishLen > 1e-5) {
    wishX /= wishLen;
    wishZ /= wishLen;
  } else {
    wishX = 0;
    wishZ = 0;
  }

  let { x, y, z, vx, vy, vz, grounded } = state;

  if (grounded) {
    const horizSpeed = Math.hypot(vx, vz);
    // Counter-strafing detection: if player presses opposite to current velocity, apply sharp braking!
    const dot = wishLen > 0.01 ? (vx * wishX + vz * wishZ) / Math.max(0.01, horizSpeed) : 0;
    const isCounterStrafing = wishLen > 0.01 && horizSpeed > 0.8 && dot < -0.15;

    // Ground friction
    const friction = isCounterStrafing ? 16.5 : 8.2;
    if (horizSpeed > 0.001) {
      const control = Math.max(horizSpeed, 1.4);
      const drop = control * friction * clampedDt;
      const newSpeed = Math.max(0, horizSpeed - drop);
      const ratio = newSpeed / horizSpeed;
      vx *= ratio;
      vz *= ratio;
    }

    // Ground acceleration (higher when counter-strafing for crisp instant stop/reverse)
    if (wishLen > 0.01) {
      const accel = isCounterStrafing ? 125.0 : 52.0;
      const currentSpeedInWish = vx * wishX + vz * wishZ;
      const addSpeed = maxSpeed - currentSpeedInWish;
      if (addSpeed > 0) {
        const accelSpeed = Math.min(addSpeed, accel * clampedDt * maxSpeed * 0.16);
        vx += wishX * accelSpeed;
        vz += wishZ * accelSpeed;
      }
    }

    // Clamp max horizontal speed cleanly
    const postSpeed = Math.hypot(vx, vz);
    if (postSpeed > maxSpeed) {
      const clampRatio = maxSpeed / postSpeed;
      vx *= clampRatio;
      vz *= clampRatio;
    }

    if (input.jump) {
      vy = JUMP_VELOCITY;
      grounded = false;
    }
  } else {
    // Air strafe control (limited)
    if (wishLen > 0.01) {
      const airAccel = 14.0;
      const currentSpeedInWish = vx * wishX + vz * wishZ;
      const airCap = Math.min(maxSpeed, 2.2);
      const addSpeed = airCap - currentSpeedInWish;
      if (addSpeed > 0) {
        const accelSpeed = Math.min(addSpeed, airAccel * clampedDt);
        vx += wishX * accelSpeed;
        vz += wishZ * accelSpeed;
      }
    }
  }

  vy -= GRAVITY * clampedDt;

  const height = crouching ? PLAYER_HEIGHT_CROUCH : PLAYER_HEIGHT_STAND;

  // Resolve horizontal X/Z with step-up support
  const nextX = x + vx * clampedDt;
  const resX = resolveHorizontalBoxCollisions(nextX, y, z, PLAYER_RADIUS, height, boxes);
  if (Math.abs(resX.x - nextX) > 1e-4) {
    vx = 0;
  }
  x = resX.x;
  y = resX.y;

  const nextZ = z + vz * clampedDt;
  const resZ = resolveHorizontalBoxCollisions(x, y, nextZ, PLAYER_RADIUS, height, boxes);
  if (Math.abs(resZ.z - nextZ) > 1e-4) {
    vz = 0;
  }
  z = resZ.z;
  y = resZ.y;

  // Resolve vertical Y
  const nextY = y + vy * clampedDt;
  const resY = resolveVerticalCollisions(x, nextY, z, PLAYER_RADIUS, height, vy, boxes);
  y = resY.y;
  vy = resY.vy;
  grounded = resY.grounded;

  return { x, y, z, vx, vy, vz, grounded, crouching, walking };
}

function resolveHorizontalBoxCollisions(
  px: number,
  py: number,
  pz: number,
  radius: number,
  height: number,
  boxes: MapBox[]
): { x: number; y: number; z: number } {
  let x = px;
  let y = py;
  let z = pz;

  for (let i = 0; i < boxes.length; i++) {
    const b = boxes[i];
    // Vertical overlap check
    if (y + height <= b.minY + 0.01 || y >= b.maxY - 0.01) continue;

    // Closest point on box XZ to player XZ
    const closestX = Math.max(b.minX, Math.min(x, b.maxX));
    const closestZ = Math.max(b.minZ, Math.min(z, b.maxZ));
    const dx = x - closestX;
    const dz = z - closestZ;
    const distSq = dx * dx + dz * dz;

    if (distSq < radius * radius) {
      // Allow stepping up onto low platforms (<= STEP_HEIGHT)
      const stepDelta = b.maxY - y;
      if (stepDelta > 0 && stepDelta <= STEP_HEIGHT) {
        y = b.maxY;
        continue;
      }

      if (distSq > 1e-8) {
        const dist = Math.sqrt(distSq);
        const overlap = radius - dist;
        x += (dx / dist) * overlap;
        z += (dz / dist) * overlap;
      } else {
        // Center is inside box XZ; push out along minimum penetration axis
        const penLeft = Math.abs(x - b.minX);
        const penRight = Math.abs(b.maxX - x);
        const penFront = Math.abs(z - b.minZ);
        const penBack = Math.abs(b.maxZ - z);
        const minPen = Math.min(penLeft, penRight, penFront, penBack);
        if (minPen === penLeft) x = b.minX - radius;
        else if (minPen === penRight) x = b.maxX + radius;
        else if (minPen === penFront) z = b.minZ - radius;
        else z = b.maxZ + radius;
      }
    }
  }

  return { x, y, z };
}

function resolveVerticalCollisions(
  px: number,
  py: number,
  pz: number,
  radius: number,
  height: number,
  vy: number,
  boxes: MapBox[]
): { y: number; vy: number; grounded: boolean } {
  let y = py;
  let newVy = vy;
  let grounded = false;

  if (y <= 0) {
    y = 0;
    if (newVy < 0) newVy = 0;
    grounded = true;
  }

  for (let i = 0; i < boxes.length; i++) {
    const b = boxes[i];
    const closestX = Math.max(b.minX, Math.min(px, b.maxX));
    const closestZ = Math.max(b.minZ, Math.min(pz, b.maxZ));
    const dx = px - closestX;
    const dz = pz - closestZ;
    if (dx * dx + dz * dz >= (radius - 0.02) * (radius - 0.02)) continue;

    // Landing on top
    if (newVy <= 0 && y <= b.maxY && y + height > b.maxY && y >= b.maxY - 0.55) {
      y = b.maxY;
      newVy = 0;
      grounded = true;
    } else if (newVy > 0 && y + height >= b.minY && y < b.minY) {
      // Hitting ceiling
      y = b.minY - height;
      newVy = 0;
    }
  }

  return { y, vy: newVy, grounded };
}

export function lookDirection(yaw: number, pitch: number): [number, number, number] {
  const cosP = Math.cos(pitch);
  return [-Math.sin(yaw) * cosP, Math.sin(pitch), -Math.cos(yaw) * cosP];
}

export function rayIntersectsAABB(
  ox: number,
  oy: number,
  oz: number,
  dx: number,
  dy: number,
  dz: number,
  minX: number,
  minY: number,
  minZ: number,
  maxX: number,
  maxY: number,
  maxZ: number,
  maxDist: number
): number | null {
  let tmin = 0;
  let tmax = maxDist;

  if (Math.abs(dx) < 1e-8) {
    if (ox < minX || ox > maxX) return null;
  } else {
    const inv = 1 / dx;
    let t1 = (minX - ox) * inv;
    let t2 = (maxX - ox) * inv;
    if (t1 > t2) { const tmp = t1; t1 = t2; t2 = tmp; }
    tmin = Math.max(tmin, t1);
    tmax = Math.min(tmax, t2);
    if (tmin > tmax) return null;
  }

  if (Math.abs(dy) < 1e-8) {
    if (oy < minY || oy > maxY) return null;
  } else {
    const inv = 1 / dy;
    let t1 = (minY - oy) * inv;
    let t2 = (maxY - oy) * inv;
    if (t1 > t2) { const tmp = t1; t1 = t2; t2 = tmp; }
    tmin = Math.max(tmin, t1);
    tmax = Math.min(tmax, t2);
    if (tmin > tmax) return null;
  }

  if (Math.abs(dz) < 1e-8) {
    if (oz < minZ || oz > maxZ) return null;
  } else {
    const inv = 1 / dz;
    let t1 = (minZ - oz) * inv;
    let t2 = (maxZ - oz) * inv;
    if (t1 > t2) { const tmp = t1; t1 = t2; t2 = tmp; }
    tmin = Math.max(tmin, t1);
    tmax = Math.min(tmax, t2);
    if (tmin > tmax) return null;
  }

  return tmin >= 0 && tmin <= maxDist ? tmin : null;
}

export interface HitboxTarget {
  id: string;
  x: number;
  y: number;
  z: number;
  crouching: boolean;
}

export interface RaycastShotResult {
  endPoint: [number, number, number];
  wallbangPoint?: [number, number, number];
  wallbangFactor: number;
  hitPlayer?: {
    id: string;
    region: 'head' | 'torso' | 'legs';
    distance: number;
  };
}

/**
 * Casts a bullet ray through map geometry (supporting 1-layer wallbangs through wood/plaster)
 * and checks head/torso/legs hitboxes of target combatants.
 */
export function raycastBullet(
  ox: number,
  oy: number,
  oz: number,
  dx: number,
  dy: number,
  dz: number,
  maxDist: number,
  canWallbang: boolean,
  targets: HitboxTarget[],
  boxes: MapBox[] = MAP_BOXES
): RaycastShotResult {
  // Collect all wall intersections sorted by distance
  const wallHits: { dist: number; box: MapBox }[] = [];
  for (let i = 0; i < boxes.length; i++) {
    const box = boxes[i];
    const t = rayIntersectsAABB(
      ox, oy, oz, dx, dy, dz,
      box.minX, box.minY, box.minZ,
      box.maxX, box.maxY, box.maxZ,
      maxDist
    );
    if (t !== null && t > 0.05) {
      wallHits.push({ dist: t, box });
    }
  }
  // Check floor hit (y = 0)
  if (dy < -1e-6 && oy > 0.01) {
    const tFloor = -oy / dy;
    if (tFloor > 0.05 && tFloor <= maxDist) {
      wallHits.push({
        dist: tFloor,
        box: {
          id: 'floor',
          minX: -100, minY: -1, minZ: -100,
          maxX: 100, maxY: 0, maxZ: 100,
          material: 'concrete',
          penetrable: false,
          penetrationFactor: 0,
        },
      });
    }
  }

  wallHits.sort((a, b) => a.dist - b.dist);

  let effectiveMaxDist = maxDist;
  let wallbangPoint: [number, number, number] | undefined;
  let wallbangFactor = 1.0;

  if (wallHits.length > 0) {
    const first = wallHits[0];
    if (canWallbang && first.box.penetrable) {
      wallbangFactor = first.box.penetrationFactor;
      wallbangPoint = [ox + dx * first.dist, oy + dy * first.dist, oz + dz * first.dist];
      // Second wall (if any) stops the bullet completely
      if (wallHits.length > 1) {
        effectiveMaxDist = wallHits[1].dist;
      }
    } else {
      effectiveMaxDist = first.dist;
    }
  }

  // Find closest player hitbox hit before effectiveMaxDist
  let closestPlayerHit: RaycastShotResult['hitPlayer'];
  let closestDist = effectiveMaxDist;

  for (let i = 0; i < targets.length; i++) {
    const p = targets[i];
    const h = p.crouching ? PLAYER_HEIGHT_CROUCH : PLAYER_HEIGHT_STAND;
    const headBase = p.y + h - 0.34;
    const torsoBase = p.y + (p.crouching ? 0.45 : 0.72);

    // 1. Head hitbox (priority)
    const tHead = rayIntersectsAABB(
      ox, oy, oz, dx, dy, dz,
      p.x - 0.19, headBase, p.z - 0.19,
      p.x + 0.19, p.y + h + 0.04, p.z + 0.19,
      closestDist
    );
    if (tHead !== null && tHead < closestDist) {
      closestDist = tHead;
      closestPlayerHit = { id: p.id, region: 'head', distance: tHead };
    }

    // 2. Torso hitbox
    const tTorso = rayIntersectsAABB(
      ox, oy, oz, dx, dy, dz,
      p.x - 0.28, torsoBase, p.z - 0.28,
      p.x + 0.28, headBase, p.z + 0.28,
      closestDist
    );
    if (tTorso !== null && tTorso < closestDist) {
      closestDist = tTorso;
      closestPlayerHit = { id: p.id, region: 'torso', distance: tTorso };
    }

    // 3. Legs hitbox
    const tLegs = rayIntersectsAABB(
      ox, oy, oz, dx, dy, dz,
      p.x - 0.25, p.y, p.z - 0.25,
      p.x + 0.25, torsoBase, p.z + 0.25,
      closestDist
    );
    if (tLegs !== null && tLegs < closestDist) {
      closestDist = tLegs;
      closestPlayerHit = { id: p.id, region: 'legs', distance: tLegs };
    }
  }

  if (closestPlayerHit) {
    // Only count as wallbang if wallbangPoint occurred BEFORE the player hit
    if (wallbangPoint) {
      const wbDist = Math.hypot(
        wallbangPoint[0] - ox,
        wallbangPoint[1] - oy,
        wallbangPoint[2] - oz
      );
      if (wbDist > closestPlayerHit.distance) {
        wallbangPoint = undefined;
        wallbangFactor = 1.0;
      }
    }
    return {
      endPoint: [
        ox + dx * closestPlayerHit.distance,
        oy + dy * closestPlayerHit.distance,
        oz + dz * closestPlayerHit.distance,
      ],
      wallbangPoint,
      wallbangFactor,
      hitPlayer: closestPlayerHit,
    };
  }

  return {
    endPoint: [
      ox + dx * effectiveMaxDist,
      oy + dy * effectiveMaxDist,
      oz + dz * effectiveMaxDist,
    ],
    wallbangPoint,
    wallbangFactor,
  };
}

export function hasLineOfSight(
  x1: number,
  y1: number,
  z1: number,
  x2: number,
  y2: number,
  z2: number,
  boxes: MapBox[] = MAP_BOXES
): boolean {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const dz = z2 - z1;
  const dist = Math.hypot(dx, dy, dz);
  if (dist < 0.05) return true;
  const ndx = dx / dist;
  const ndy = dy / dist;
  const ndz = dz / dist;

  for (let i = 0; i < boxes.length; i++) {
    const b = boxes[i];
    const t = rayIntersectsAABB(
      x1, y1, z1, ndx, ndy, ndz,
      b.minX, b.minY, b.minZ,
      b.maxX, b.maxY, b.maxZ,
      dist - 0.05
    );
    if (t !== null && t > 0.05) {
      return false;
    }
  }
  return true;
}

/**
 * Selects the optimal FFA respawn point:
 * Scores each spawn by minimum distance to any living enemy, penalizes any spawn
 * within an active enemy's line-of-sight (-24m penalty), and picks randomly
 * among the top 3 safest spawn points so respawns feel unpredictable yet fair.
 */
export function selectBestSpawnPoint(
  enemies: { x: number; y: number; z: number; alive: boolean }[],
  spawns: SpawnPoint[] = SPAWN_POINTS,
  boxes: MapBox[] = MAP_BOXES
): SpawnPoint {
  const living = enemies.filter((e) => e.alive);
  if (living.length === 0) {
    return spawns[Math.floor(Math.random() * spawns.length)];
  }

  const scored = spawns.map((sp) => {
    let minDist = Infinity;
    let visibleCount = 0;

    for (const enemy of living) {
      const dist = Math.hypot(sp.x - enemy.x, sp.y - enemy.y, sp.z - enemy.z);
      if (dist < minDist) minDist = dist;

      if (hasLineOfSight(sp.x, sp.y + 1.4, sp.z, enemy.x, enemy.y + 1.4, enemy.z, boxes)) {
        visibleCount++;
      }
    }

    const safetyScore = minDist - visibleCount * 24.0 + Math.random() * 2.5;
    return { sp, safetyScore };
  });

  scored.sort((a, b) => b.safetyScore - a.safetyScore);
  const topPool = scored.slice(0, Math.min(3, scored.length));
  return topPool[Math.floor(Math.random() * topPool.length)].sp;
}
