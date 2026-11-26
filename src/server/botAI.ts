import { MAPS } from '../shared/mapData.ts';
import { hasLineOfSight, type MoveInput } from '../shared/physics.ts';
import type {
  BombNetState,
  BotDifficulty,
  CombatantNetState,
  GameMode,
  MapDefinition,
  WaypointNode,
} from '../shared/types.ts';
import { WEAPONS } from '../shared/weapons.ts';

export type BotState = 'PATROL' | 'ENGAGE' | 'STRAFE_DUEL' | 'RELOAD_COVER';

export interface BotBrain {
  state: BotState;
  path: WaypointNode[];
  pathIndex: number;
  targetEnemyId: string | null;
  reactionDelayMs: number;
  spottedAt: number;
  burstShotsFired: number;
  burstPauseUntil: number;
  strafeDir: 1 | -1;
  strafeSwitchAt: number;
  lastPosX: number;
  lastPosZ: number;
  stuckCheckAt: number;
  aimErrorYaw: number;
  aimErrorPitch: number;
  skillTier: number; // 0.65..0.95
  assignedRole: 'A' | 'B' | 'MID';
  lastObjectiveKey: string;
}

export interface DefusalBotContext {
  mode: GameMode;
  roundPhase: 'freeze' | 'live' | 'round_end' | 'match_end';
  bomb?: BombNetState;
  attackerPushSite: 'A' | 'B';
}

const WAYPOINT_MAPS = new Map<string, Map<string, WaypointNode>>();
function getWaypointMap(mapDef: MapDefinition): Map<string, WaypointNode> {
  let m = WAYPOINT_MAPS.get(mapDef.id);
  if (!m) {
    m = new Map(mapDef.waypoints.map((w) => [w.id, w]));
    WAYPOINT_MAPS.set(mapDef.id, m);
  }
  return m;
}

interface DifficultyProfile {
  reactionMinMs: number;
  reactionSpanMs: number;
  skillMin: number;
  skillSpan: number;
  aimErrorYawMult: number;
  aimErrorPitchMult: number;
  aimCorrectionFactor: number;
  turnSpeedEngage: number;
  turnSpeedPatrol: number;
  sightRange: number;
  burstPauseMinMs: number;
  burstPauseSpanMs: number;
  crouchChance: number;
  counterStrafeMoveThreshold: number;
}

const DIFFICULTY_PROFILES: Record<BotDifficulty, DifficultyProfile> = {
  easy: {
    reactionMinMs: 480,
    reactionSpanMs: 260,
    skillMin: 0.34,
    skillSpan: 0.16,
    aimErrorYawMult: 0.22,
    aimErrorPitchMult: 0.15,
    aimCorrectionFactor: 0.94,
    turnSpeedEngage: 7.2,
    turnSpeedPatrol: 5.5,
    sightRange: 32,
    burstPauseMinMs: 420,
    burstPauseSpanMs: 260,
    crouchChance: 0,
    counterStrafeMoveThreshold: 0.85,
  },
  medium: {
    reactionMinMs: 220,
    reactionSpanMs: 160,
    skillMin: 0.65,
    skillSpan: 0.22,
    aimErrorYawMult: 0.13,
    aimErrorPitchMult: 0.09,
    aimCorrectionFactor: 0.88,
    turnSpeedEngage: 13.0,
    turnSpeedPatrol: 7.5,
    sightRange: 48,
    burstPauseMinMs: 280,
    burstPauseSpanMs: 180,
    crouchChance: 0.03,
    counterStrafeMoveThreshold: 1.35,
  },
  hard: {
    reactionMinMs: 85,
    reactionSpanMs: 95,
    skillMin: 0.90,
    skillSpan: 0.08,
    aimErrorYawMult: 0.045,
    aimErrorPitchMult: 0.03,
    aimCorrectionFactor: 0.72,
    turnSpeedEngage: 21.0,
    turnSpeedPatrol: 10.5,
    sightRange: 64,
    burstPauseMinMs: 150,
    burstPauseSpanMs: 120,
    crouchChance: 0.08,
    counterStrafeMoveThreshold: 1.75,
  },
};

export function applyBotDifficulty(brain: BotBrain, difficulty: BotDifficulty): void {
  const prof = DIFFICULTY_PROFILES[difficulty] ?? DIFFICULTY_PROFILES.medium;
  brain.reactionDelayMs = prof.reactionMinMs + Math.random() * prof.reactionSpanMs;
  brain.skillTier = prof.skillMin + Math.random() * prof.skillSpan;
}

export function createBotBrain(difficulty: BotDifficulty = 'medium'): BotBrain {
  const roles: ('A' | 'B' | 'MID')[] = ['A', 'A', 'MID', 'B', 'B'];
  const prof = DIFFICULTY_PROFILES[difficulty] ?? DIFFICULTY_PROFILES.medium;
  return {
    state: 'PATROL',
    path: [],
    pathIndex: 0,
    targetEnemyId: null,
    reactionDelayMs: prof.reactionMinMs + Math.random() * prof.reactionSpanMs,
    spottedAt: 0,
    burstShotsFired: 0,
    burstPauseUntil: 0,
    strafeDir: Math.random() < 0.5 ? 1 : -1,
    strafeSwitchAt: 0,
    lastPosX: 0,
    lastPosZ: 0,
    stuckCheckAt: 0,
    aimErrorYaw: 0,
    aimErrorPitch: 0,
    skillTier: prof.skillMin + Math.random() * prof.skillSpan,
    assignedRole: roles[Math.floor(Math.random() * roles.length)],
    lastObjectiveKey: '',
  };
}

function findNearestWaypoint(x: number, z: number, waypoints: WaypointNode[]): WaypointNode {
  let best = waypoints[0];
  let bestDist = Infinity;
  for (const wp of waypoints) {
    const d = (wp.x - x) ** 2 + (wp.z - z) ** 2;
    if (d < bestDist) {
      bestDist = d;
      best = wp;
    }
  }
  return best;
}

function computeAStarPath(
  start: WaypointNode,
  goal: WaypointNode,
  waypointMap: Map<string, WaypointNode>
): WaypointNode[] {
  if (start.id === goal.id) return [goal];

  const openSet = new Set<string>([start.id]);
  const cameFrom = new Map<string, string>();
  const gScore = new Map<string, number>([[start.id, 0]]);
  const fScore = new Map<string, number>([
    [start.id, Math.hypot(goal.x - start.x, goal.z - start.z)],
  ]);

  while (openSet.size > 0) {
    let currentId = '';
    let lowestF = Infinity;
    for (const id of openSet) {
      const f = fScore.get(id) ?? Infinity;
      if (f < lowestF) {
        lowestF = f;
        currentId = id;
      }
    }

    if (currentId === goal.id) {
      const result: WaypointNode[] = [];
      let curr: string | undefined = currentId;
      while (curr) {
        const node = waypointMap.get(curr);
        if (node) result.unshift(node);
        curr = cameFrom.get(curr);
      }
      return result;
    }

    openSet.delete(currentId);
    const current = waypointMap.get(currentId);
    if (!current) continue;

    for (const neighborId of current.neighbors) {
      const neighbor = waypointMap.get(neighborId);
      if (!neighbor) continue;
      const tentativeG =
        (gScore.get(currentId) ?? Infinity) +
        Math.hypot(neighbor.x - current.x, neighbor.z - current.z);

      if (tentativeG < (gScore.get(neighborId) ?? Infinity)) {
        cameFrom.set(neighborId, currentId);
        gScore.set(neighborId, tentativeG);
        fScore.set(
          neighborId,
          tentativeG + Math.hypot(goal.x - neighbor.x, goal.z - neighbor.z)
        );
        openSet.add(neighborId);
      }
    }
  }

  return [goal];
}

function normalizeAngle(a: number): number {
  let angle = a;
  while (angle > Math.PI) angle -= Math.PI * 2;
  while (angle < -Math.PI) angle += Math.PI * 2;
  return angle;
}

function lerpAngle(current: number, target: number, t: number): number {
  const diff = normalizeAngle(target - current);
  return normalizeAngle(current + diff * Math.min(1, t));
}

export interface BotActionOutput {
  move: MoveInput;
  pitch: number;
  fire: boolean;
  reload: boolean;
  use: boolean;
  activeSlot: 1 | 2 | 3 | 4;
  scopeStage: 0 | 1 | 2;
}

function pickDefusalGoalWaypoint(
  bot: CombatantNetState,
  brain: BotBrain,
  mapDef: MapDefinition,
  ctx: DefusalBotContext
): { wp: WaypointNode; key: string } {
  const waypoints = mapDef.waypoints;
  const bomb = ctx.bomb;
  const sites = mapDef.bombSites ?? [];

  if (bot.team === 'attackers') {
    if (bomb?.status === 'dropped') {
      return { wp: findNearestWaypoint(bomb.x, bomb.z, waypoints), key: `pickup_${Math.round(bomb.x)}` };
    }
    if (bomb?.status === 'planted' || bomb?.status === 'planting') {
      return { wp: findNearestWaypoint(bomb.x, bomb.z, waypoints), key: `guard_${bomb.site ?? 'A'}` };
    }
    const targetSiteId = bot.hasBomb ? ctx.attackerPushSite : brain.assignedRole === 'MID' ? ctx.attackerPushSite : ctx.attackerPushSite;
    const site = sites.find((s) => s.id === targetSiteId) ?? sites[0];
    if (site) {
      return { wp: findNearestWaypoint(site.x, site.z, waypoints), key: `atk_${site.id}` };
    }
  } else if (bot.team === 'defenders') {
    if (bomb?.status === 'planted') {
      return { wp: findNearestWaypoint(bomb.x, bomb.z, waypoints), key: `retake_${bomb.site ?? 'A'}` };
    }
    const zoneFilter =
      brain.assignedRole === 'A'
        ? 'siteA'
        : brain.assignedRole === 'B'
        ? 'siteB'
        : 'mid';
    const pool = waypoints.filter((w) => w.zone === zoneFilter);
    if (pool.length > 0) {
      return {
        wp: pool[Math.floor(Math.random() * pool.length)],
        key: `def_${zoneFilter}`,
      };
    }
  }

  return {
    wp: waypoints[Math.floor(Math.random() * waypoints.length)],
    key: 'roam',
  };
}

export function stepBotAI(
  bot: CombatantNetState,
  brain: BotBrain,
  allCombatants: CombatantNetState[],
  now: number,
  dt: number,
  mapDef: MapDefinition = MAPS.compound,
  defusalCtx?: DefusalBotContext,
  difficulty: BotDifficulty = 'medium'
): BotActionOutput {
  const prof = DIFFICULTY_PROFILES[difficulty] ?? DIFFICULTY_PROFILES.medium;
  const isDefusal = defusalCtx?.mode === 'defusal';
  const hasPrimary = Boolean(bot.primaryWeapon);
  const primarySpec = bot.primaryWeapon ? WEAPONS[bot.primaryWeapon] : null;
  const primaryAmmo = bot.primaryWeapon ? (bot.ammo[bot.primaryWeapon] ?? 0) : 0;
  const secondaryAmmo = bot.ammo[bot.secondaryWeapon] ?? 0;
  const waypoints = mapDef.waypoints;
  const wpMap = getWaypointMap(mapDef);

  // Freeze time in Bomb Defusal: stand ready
  if (isDefusal && defusalCtx?.roundPhase === 'freeze') {
    return {
      move: { forward: 0, right: 0, jump: false, crouch: false, walk: false, yaw: bot.yaw },
      pitch: 0,
      fire: false,
      reload: false,
      use: false,
      activeSlot: hasPrimary ? 1 : 2,
      scopeStage: 0,
    };
  }

  let activeSlot: 1 | 2 | 3 | 4 = bot.activeSlot === 4 ? (hasPrimary ? 1 : 2) : bot.activeSlot;
  if (!hasPrimary && activeSlot === 1) activeSlot = 2;

  let fire = false;
  let reload = false;
  let use = false;
  let scopeStage: 0 | 1 | 2 = 0;
  let forward = 0;
  let right = 0;
  let crouch = false;
  let walk = false;
  let targetYaw = bot.yaw;
  let targetPitch = bot.pitch;

  // 1. Scan for closest visible enemy (skip teammates in Defusal!)
  let visibleEnemy: CombatantNetState | null = null;
  let visibleDist = Infinity;

  for (const other of allCombatants) {
    if (other.id === bot.id || !other.alive) continue;
    if (isDefusal && other.team === bot.team) continue;

    const dist = Math.hypot(other.x - bot.x, other.z - bot.z);
    if (dist > prof.sightRange) continue;
    if (
      hasLineOfSight(bot.x, bot.y + 1.5, bot.z, other.x, other.y + 1.4, other.z, mapDef.boxes) &&
      dist < visibleDist
    ) {
      visibleDist = dist;
      visibleEnemy = other;
    }
  }

  // Check if Bomb Defusal objective (plant or defuse) should take priority when no threat
  const bomb = defusalCtx?.bomb;
  if (isDefusal && !visibleEnemy && bomb) {
    // Attacker carrier inside bomb site -> plant!
    if (bot.team === 'attackers' && bot.hasBomb && (bomb.status === 'carried' || bomb.status === 'planting')) {
      const sites = mapDef.bombSites ?? [];
      const inSite = sites.find((s) => Math.hypot(bot.x - s.x, bot.z - s.z) <= s.radius - 0.5);
      if (inSite) {
        return {
          move: { forward: 0, right: 0, jump: false, crouch: true, walk: false, yaw: bot.yaw },
          pitch: 0.35,
          fire: false,
          reload: false,
          use: true,
          activeSlot: 4,
          scopeStage: 0,
        };
      }
    }
    // Defender close to planted bomb -> defuse!
    if (bot.team === 'defenders' && bomb.status === 'planted') {
      const distToBomb = Math.hypot(bot.x - bomb.x, bot.z - bomb.z);
      if (distToBomb <= 2.3) {
        const dx = bomb.x - bot.x;
        const dz = bomb.z - bot.z;
        const lookBombYaw = Math.atan2(-dx, -dz);
        return {
          move: { forward: 0, right: 0, jump: false, crouch: true, walk: false, yaw: lookBombYaw },
          pitch: 0.45,
          fire: false,
          reload: false,
          use: true,
          activeSlot: hasPrimary ? 1 : 2,
          scopeStage: 0,
        };
      }
    }
  }

  // 2. State transitions
  if (visibleEnemy) {
    if (brain.targetEnemyId !== visibleEnemy.id) {
      brain.targetEnemyId = visibleEnemy.id;
      brain.spottedAt = now;
      brain.state = 'ENGAGE';
      brain.burstShotsFired = 0;
      brain.aimErrorYaw = (Math.random() - 0.5) * (1 - brain.skillTier * 0.65) * prof.aimErrorYawMult;
      brain.aimErrorPitch = (Math.random() - 0.5) * (1 - brain.skillTier * 0.65) * prof.aimErrorPitchMult;
    } else if (now - brain.spottedAt >= brain.reactionDelayMs) {
      brain.state = 'STRAFE_DUEL';
    }
  } else {
    brain.targetEnemyId = null;
    if (hasPrimary && primaryAmmo === 0 && now > bot.reloadingUntil) {
      brain.state = 'RELOAD_COVER';
    } else {
      brain.state = 'PATROL';
    }
  }

  // 3. Execute behavior per state
  if (brain.state === 'PATROL' || brain.state === 'RELOAD_COVER') {
    if (hasPrimary && primarySpec && primaryAmmo === 0) {
      activeSlot = 1;
      reload = true;
    } else if (hasPrimary && primaryAmmo > 0) {
      activeSlot = 1;
    } else {
      activeSlot = 2;
      if (secondaryAmmo === 0) reload = true;
    }

    // Recompute objective path if Bomb state changed (e.g. bomb planted or dropped!)
    let objKey = 'roam';
    let goalWp: WaypointNode | null = null;
    if (isDefusal && defusalCtx) {
      const picked = pickDefusalGoalWaypoint(bot, brain, mapDef, defusalCtx);
      goalWp = picked.wp;
      objKey = picked.key;
    }

    const objectiveChanged = isDefusal && objKey !== brain.lastObjectiveKey && (objKey.startsWith('retake_') || objKey.startsWith('pickup_'));
    if (objectiveChanged || brain.path.length === 0 || brain.pathIndex >= brain.path.length) {
      const startWp = findNearestWaypoint(bot.x, bot.z, waypoints);
      const targetWp = goalWp ?? waypoints[Math.floor(Math.random() * waypoints.length)];
      brain.path = computeAStarPath(startWp, targetWp, wpMap);
      brain.pathIndex = 0;
      brain.lastObjectiveKey = objKey;
    }

    // Stuck detection
    if (now > brain.stuckCheckAt) {
      const moved = Math.hypot(bot.x - brain.lastPosX, bot.z - brain.lastPosZ);
      if (moved < 0.35 && brain.state === 'PATROL') {
        const startWp = findNearestWaypoint(bot.x, bot.z, waypoints);
        const randomWp = waypoints[Math.floor(Math.random() * waypoints.length)];
        brain.path = computeAStarPath(startWp, randomWp, wpMap);
        brain.pathIndex = 0;
      }
      brain.lastPosX = bot.x;
      brain.lastPosZ = bot.z;
      brain.stuckCheckAt = now + 1400;
    }

    // If Defender is close to planted bomb in final 1.5m, walk directly onto bomb coordinates
    if (isDefusal && bot.team === 'defenders' && bomb?.status === 'planted' && Math.hypot(bomb.x - bot.x, bomb.z - bot.z) < 6.5) {
      const dx = bomb.x - bot.x;
      const dz = bomb.z - bot.z;
      targetYaw = Math.atan2(-dx, -dz);
      targetPitch = 0;
      forward = 1;
    } else {
      const wp = brain.path[brain.pathIndex];
      if (wp) {
        const dx = wp.x - bot.x;
        const dz = wp.z - bot.z;
        const distToWp = Math.hypot(dx, dz);
        if (distToWp < 1.35) {
          brain.pathIndex++;
        } else {
          targetYaw = Math.atan2(-dx, -dz);
          targetPitch = 0;
          forward = 1;
        }
      }
    }
  } else if (visibleEnemy && (brain.state === 'ENGAGE' || brain.state === 'STRAFE_DUEL')) {
    const dx = visibleEnemy.x - bot.x;
    const dz = visibleEnemy.z - bot.z;
    const enemyEyeY = visibleEnemy.y + (visibleEnemy.crouching ? 0.92 : 1.38);
    const botEyeY = bot.y + (bot.crouching ? 1.08 : 1.62);
    const dy = enemyEyeY - botEyeY;
    const horizDist = Math.max(0.1, Math.hypot(dx, dz));

    targetYaw = Math.atan2(-dx, -dz) + brain.aimErrorYaw;
    targetPitch = Math.atan2(dy, horizDist) + brain.aimErrorPitch;

    if (horizDist < 2.2) {
      activeSlot = 3;
    } else if (hasPrimary && primaryAmmo > 0) {
      activeSlot = 1;
    } else if (secondaryAmmo > 0) {
      activeSlot = 2;
    } else {
      activeSlot = hasPrimary ? 1 : 2;
      reload = true;
    }

    const activeId =
      activeSlot === 1 && bot.primaryWeapon
        ? bot.primaryWeapon
        : activeSlot === 2
        ? bot.secondaryWeapon
        : 'knife';
    const activeSpec = WEAPONS[activeId];

    if (activeSpec.hasScope && horizDist > 7) {
      scopeStage = 1;
    }

    const horizSpeed = Math.hypot(bot.vx, bot.vz);
    if (brain.state === 'ENGAGE') {
      forward = 0;
      right = 0;
    } else if (activeSlot === 3) {
      forward = 1;
      fire = horizDist < 2.15;
    } else if (now < brain.burstPauseUntil) {
      if (now > brain.strafeSwitchAt) {
        brain.strafeDir = brain.strafeDir === 1 ? -1 : 1;
        brain.strafeSwitchAt = now + 350 + Math.random() * 350;
      }
      right = brain.strafeDir;
    } else {
      forward = 0;
      right = 0;
      if (activeSpec.subType === 'ar' && horizDist > 14 && Math.random() < prof.crouchChance) {
        crouch = true;
      }
      const canShootMoving =
        activeSpec.subType === 'smg' || activeSpec.subType === 'shotgun' || horizDist < 7;
      if (horizSpeed < prof.counterStrafeMoveThreshold || canShootMoving) {
        if (visibleEnemy.spawnProtection <= 0) {
          fire = true;
          brain.burstShotsFired++;
          brain.aimErrorYaw *= prof.aimCorrectionFactor;
          brain.aimErrorPitch *= prof.aimCorrectionFactor;
        }
        const maxBurst = activeSpec.automatic ? (activeSpec.subType === 'smg' ? 6 : 4) : 1;
        if (brain.burstShotsFired >= maxBurst) {
          brain.burstShotsFired = 0;
          brain.burstPauseUntil =
            now +
            (activeSpec.automatic
              ? prof.burstPauseMinMs + Math.random() * prof.burstPauseSpanMs
              : 120);
        }
      }
    }
  }

  const turnSpeed = brain.state === 'PATROL' ? prof.turnSpeedPatrol : prof.turnSpeedEngage;
  const smoothYaw = lerpAngle(bot.yaw, targetYaw, turnSpeed * dt);
  const smoothPitch = bot.pitch + (targetPitch - bot.pitch) * Math.min(1, turnSpeed * dt);

  return {
    move: {
      forward,
      right,
      jump: false,
      crouch,
      walk,
      yaw: smoothYaw,
    },
    pitch: Math.max(-1.45, Math.min(1.45, smoothPitch)),
    fire,
    reload,
    use,
    activeSlot,
    scopeStage,
  };
}
