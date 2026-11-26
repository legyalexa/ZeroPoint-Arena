export type WeaponCategory = 'primary' | 'secondary' | 'melee';

export type WeaponId =
  // Pistols
  | 'tact19'
  | 'striker18'
  | 'pulse3b'
  | 'specter57'
  | 'deacon50'
  // SMGs
  | 'mac11'
  | 'viper9'
  | 'p90pro'
  // Shotguns & Heavy
  | 'breacher12'
  | 'auto12'
  | 'titan55'
  // Assault Rifles
  | 'kestrel15'
  | 'vanguard47'
  | 'phantomM4'
  | 'vector556'
  // Snipers
  | 'scout7'
  | 'longbow50'
  // Melee
  | 'knife';

export type GameMode = 'deathmatch' | 'defusal';
export type TeamSide = 'ffa' | 'attackers' | 'defenders';
export type BotDifficulty = 'easy' | 'medium' | 'hard';
export type WallMaterial = 'concrete' | 'brick' | 'metal' | 'wood' | 'plaster';

export interface MapBox {
  id: string;
  minX: number;
  minY: number;
  minZ: number;
  maxX: number;
  maxY: number;
  maxZ: number;
  material: WallMaterial;
  penetrable: boolean;
  /** 1.0 = blocks completely, 0.55 = wood penetration, 0.40 = plaster penetration */
  penetrationFactor: number;
  label?: string;
}

export interface SpawnPoint {
  id: string;
  x: number;
  y: number;
  z: number;
  yaw: number;
  zone: string;
  team?: 'attackers' | 'defenders';
}

export interface BombSiteDef {
  id: 'A' | 'B';
  name: string;
  x: number;
  y: number;
  z: number;
  radius: number;
}

export interface CalloutZone {
  name: string;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

export interface WaypointNode {
  id: string;
  x: number;
  y: number;
  z: number;
  neighbors: string[];
  zone: 'west' | 'mid' | 'east' | 'north' | 'south' | 'siteA' | 'siteB';
}

export interface WeaponSpec {
  id: WeaponId;
  name: string;
  shortName: string;
  category: WeaponCategory;
  subType: 'ar' | 'smg' | 'shotgun' | 'lmg' | 'sniper' | 'pistol' | 'melee';
  price: number;
  killReward: number;
  damage: number;
  headshotMult: number;
  helmetPenetration: number; // 0..1 multiplier when hitting helmet
  armorPenetration: number;  // 0..1 multiplier when hitting kevlar torso
  fireIntervalMs: number;
  reloadDurationMs: number;
  magSize: number;
  pellets: number;
  automatic: boolean;
  burstCount?: number;
  moveSpeed: number;         // m/s
  scopedMoveSpeed?: number;  // m/s when zoomed
  baseSpread: number;        // radians standing still
  crouchSpread: number;      // radians crouching
  moveSpreadPenalty: number; // max radians added at full run speed
  airSpreadPenalty: number;  // radians added when airborne
  recoilKickPitch: number;   // camera kick per shot (rad)
  recoilDecayRate: number;   // pattern recovery per sec
  taggingSlow: number;       // 0..1 speed multiplier on hit victim
  range: number;             // max ray distance (m)
  falloffPerMeter: number;   // damage loss per meter after 14m
  canWallbang: boolean;
  hasScope: boolean;
  suppressed?: boolean;
  description: string;
  /** Fixed [pitchDeg, yawDeg] recoil pattern offsets per shot index */
  sprayPattern: [number, number][];
}

export interface ClientInputPacket {
  seq: number;
  dt: number;
  forward: number; // -1, 0, 1
  right: number;   // -1, 0, 1
  jump: boolean;
  crouch: boolean;
  walk: boolean;
  yaw: number;
  pitch: number;
  fire: boolean;
  reload: boolean;
  use: boolean;       // Hold E to plant / defuse
  dropWeapon: boolean; // Press G to drop active gun or bomb
  activeSlot: 1 | 2 | 3 | 4; // 4 = Bomb (when carrying)
  scopeStage: 0 | 1 | 2;
  clientTime: number;
}

export interface CombatantNetState {
  id: string;
  name: string;
  isBot: boolean;
  team: TeamSide;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  yaw: number;
  pitch: number;
  grounded: boolean;
  crouching: boolean;
  walking: boolean;
  health: number;
  armor: number;
  hasHelmet: boolean;
  hasDefuseKit: boolean;
  hasBomb: boolean;
  cash: number;
  alive: boolean;
  respawnTimer: number;
  spawnProtection: number;
  activeSlot: 1 | 2 | 3 | 4;
  primaryWeapon: WeaponId | null;
  secondaryWeapon: WeaponId;
  ammo: Partial<Record<WeaponId, number>>;
  reloadingUntil: number;
  scopeStage: 0 | 1 | 2;
  kills: number;
  deaths: number;
  assists: number;
  headshots: number;
  ping: number;
  recoilIndex: number;
  lastShotTime: number;
  plantingProgress: number; // 0..1
  defusingProgress: number; // 0..1
}

export interface DroppedItemNet {
  id: string;
  kind: 'weapon' | 'bomb';
  weaponId?: WeaponId;
  ammo?: number;
  x: number;
  y: number;
  z: number;
}

export interface BombNetState {
  status: 'carried' | 'dropped' | 'planting' | 'planted' | 'defused' | 'detonated';
  carrierId?: string;
  site?: 'A' | 'B';
  x: number;
  y: number;
  z: number;
  detonationTimer: number; // 40s countdown when planted
  plantProgress: number;   // 0..1
  defuseProgress: number;  // 0..1
  defuserHasKit: boolean;
}

export interface KillFeedEvent {
  id: string;
  killerId: string;
  killerName: string;
  killerIsBot: boolean;
  killerTeam: TeamSide;
  victimId: string;
  victimName: string;
  victimIsBot: boolean;
  victimTeam: TeamSide;
  weapon: WeaponId;
  headshot: boolean;
  wallbang: boolean;
  timestamp: number;
}

export interface ShotTracerEvent {
  shooterId: string;
  weapon: WeaponId;
  origin: [number, number, number];
  end: [number, number, number];
  wallbangPoint?: [number, number, number];
  hitPlayerId?: string;
  hitHead?: boolean;
  soundPos: [number, number, number];
}

export interface FootstepEvent {
  playerId: string;
  x: number;
  y: number;
  z: number;
}

export type MapId = 'compound' | 'foundry' | 'frostline' | 'citadel' | 'nightport';

export interface MapTheme {
  skyHex: number;
  fogDensity: number;
  sunColor: number;
  sunIntensity: number;
  hemiSky: number;
  hemiGround: number;
  hemiIntensity: number;
  floorHex: string;
  outerGroundHex: number;
  laneMarkerHex: number;
  horizonTowerHex: number;
}

export interface MapDefinition {
  id: MapId;
  name: string;
  subtitle: string;
  mode: GameMode;
  halfX: number;
  halfZ: number;
  theme: MapTheme;
  boxes: MapBox[];
  spawns: SpawnPoint[];
  waypoints: WaypointNode[];
  bombSites?: BombSiteDef[];
  callouts?: CalloutZone[];
}

export interface RoomSummary {
  id: string;
  code: string;
  name: string;
  mode: GameMode;
  mapId: MapId;
  botDifficulty: BotDifficulty;
  allowBots: boolean;
  humanCount: number;
  botCount: number;
  maxPlayers: number;
  timeRemaining: number;
  phase: string;
  attackerScore?: number;
  defenderScore?: number;
  roundNumber?: number;
}

export interface WorldSnapshot {
  serverTime: number;
  tick: number;
  roomId: string;
  roomCode: string;
  roomName: string;
  mode: GameMode;
  mapId: MapId;
  botDifficulty: BotDifficulty;
  allowBots: boolean;
  phase: 'playing' | 'ended';
  roundPhase?: 'freeze' | 'live' | 'round_end' | 'match_end';
  roundNumber?: number;
  maxRounds?: number;
  attackerScore?: number;
  defenderScore?: number;
  roundResultBanner?: {
    winnerTeam: 'attackers' | 'defenders' | 'draw';
    reason: string;
    rewardText: string;
  };
  bomb?: BombNetState;
  droppedItems?: DroppedItemNet[];
  timeRemaining: number;
  intermissionRemaining: number;
  lastProcessedSeq: number;
  youId: string;
  combatants: CombatantNetState[];
  tracers: ShotTracerEvent[];
  footsteps: FootstepEvent[];
  killFeed: KillFeedEvent[];
  hitConfirm?: {
    targetId: string;
    damage: number;
    headshot: boolean;
    killed: boolean;
    wallbang: boolean;
  };
  damageTaken?: {
    attackerX: number;
    attackerZ: number;
    amount: number;
  };
  winnerId?: string;
  winnerTeam?: 'attackers' | 'defenders' | 'draw';
}
