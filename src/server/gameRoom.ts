export interface RoomTransport {
  readyState: number;
  send: (data: string) => void;
}
import { getMapById } from '../shared/mapData.ts';
import {
  getActiveWeaponId,
  getMaxMoveSpeed,
  lookDirection,
  raycastBullet,
  selectBestSpawnPoint,
  stepPlayerMovement,
  type HitboxTarget,
} from '../shared/physics.ts';
import type {
  BombNetState,
  BotDifficulty,
  ClientInputPacket,
  CombatantNetState,
  DroppedItemNet,
  FootstepEvent,
  GameMode,
  KillFeedEvent,
  MapDefinition,
  MapId,
  RoomSummary,
  ShotTracerEvent,
  TeamSide,
  WeaponId,
  WorldSnapshot,
} from '../shared/types.ts';
import {
  computeWeaponSpread,
  DEFUSE_KIT_PRICE,
  getSprayOffsetRadians,
  HELMET_UPGRADE_PRICE,
  KEVLAR_HELMET_PRICE,
  KEVLAR_PRICE,
  PRIMARY_WEAPONS,
  SECONDARY_WEAPONS,
  WEAPONS,
} from '../shared/weapons.ts';
import {
  applyBotDifficulty,
  createBotBrain,
  stepBotAI,
  type BotBrain,
  type DefusalBotContext,
} from './botAI.ts';

export const TICK_RATE = 64;
export const TICK_DT = 1 / TICK_RATE;
export const MATCH_DURATION_SEC = 300; // 5-minute FFA Deathmatch
export const INTERMISSION_SEC = 10;
export const MAX_DM_COMBATANTS = 6;
export const MAX_DEFUSAL_COMBATANTS = 10; // 5v5
export const RESPAWN_DELAY_SEC = 1.5;
export const SPAWN_PROTECTION_SEC = 7.0;

// Bomb Defusal Constants
export const DEFUSAL_MAX_ROUNDS = 24;
export const DEFUSAL_WIN_ROUNDS = 13;
export const DEFUSAL_HALFTIME_AFTER_ROUND = 12;
export const DEFUSAL_FREEZE_SEC = 15.0;
export const DEFUSAL_ROUND_SEC = 115.0;
export const DEFUSAL_ROUND_END_SEC = 5.0;
export const BOMB_PLANT_SEC = 3.5;
export const BOMB_DETONATE_SEC = 40.0;
export const BOMB_DEFUSE_SEC = 10.0;
export const BOMB_DEFUSE_KIT_SEC = 5.0;
export const MAX_CASH = 16000;
export const LOSS_BONUS_TABLE = [1400, 1900, 2400, 2900, 3400];

const BOT_CALLSIGNS = [
  'Viper',
  'Rook',
  'Kestrel',
  'Slate',
  'Nomad',
  'Vector',
  'Echo',
  'Brimstone',
  'Talon',
  'Cipher',
  'warden',
  'Apex',
];

interface HistoryFrame {
  serverTime: number;
  targets: Map<string, HitboxTarget>;
}

interface InternalPlayer {
  state: CombatantNetState;
  ws?: RoomTransport;
  inputQueue: ClientInputPacket[];
  lastInput?: ClientInputPacket;
  lastProcessedSeq: number;
  taggingUntil: number;
  taggingFactor: number;
  lastFootstepAt: number;
  fireHeldLastTick: boolean;
  dropHeldLastTick: boolean;
  damageContributors: Map<string, number>;
  botBrain?: BotBrain;
  pendingHitConfirm?: WorldSnapshot['hitConfirm'];
  pendingDamageTaken?: WorldSnapshot['damageTaken'];
  dropImmuneUntil: number;
}

export class GameRoom {
  readonly id: string;
  readonly code: string;
  readonly name: string;
  readonly mode: GameMode;
  readonly mapDef: MapDefinition;
  readonly maxCombatants: number;
  botDifficulty: BotDifficulty;
  allowBots: boolean;

  private players = new Map<string, InternalPlayer>();
  private tickCount = 0;
  private phase: 'playing' | 'ended' = 'playing';
  private timeRemaining = MATCH_DURATION_SEC;
  private intermissionRemaining = 0;
  private winnerId: string | undefined;
  private winnerTeam: 'attackers' | 'defenders' | 'draw' | undefined;

  // Bomb Defusal state
  private roundPhase: 'freeze' | 'live' | 'round_end' | 'match_end' = 'freeze';
  private roundNumber = 1;
  private attackerScore = 0;
  private defenderScore = 0;
  private attackerLossStreak = 0;
  private defenderLossStreak = 0;
  private roundResultBanner: WorldSnapshot['roundResultBanner'] | undefined;
  private bomb: BombNetState | undefined;
  private bombPlantedThisRound = false;
  private droppedItems: DroppedItemNet[] = [];
  private attackerPushSite: 'A' | 'B' = 'A';

  private historyBuffer: HistoryFrame[] = [];
  private killFeed: KillFeedEvent[] = [];
  private tickTracers: ShotTracerEvent[] = [];
  private tickFootsteps: FootstepEvent[] = [];
  private intervalHandle: ReturnType<typeof setInterval> | null = null;
  private lastTickTime = Date.now();
  private emptySince: number | null = null;
  private botCounter = 1;
  private dropIdCounter = 1;

  constructor(
    id: string,
    code: string,
    name: string,
    mapId: MapId = 'compound',
    mode?: GameMode,
    botDifficulty: BotDifficulty = 'medium',
    allowBots = true
  ) {
    this.id = id;
    this.code = code;
    this.name = name;
    this.mapDef = getMapById(mapId);
    this.mode = mode ?? this.mapDef.mode ?? 'deathmatch';
    if (this.mode === 'defusal' && this.mapDef.mode !== 'defusal') {
      this.mapDef = getMapById('citadel');
    }
    this.maxCombatants = this.mode === 'defusal' ? MAX_DEFUSAL_COMBATANTS : MAX_DM_COMBATANTS;
    this.botDifficulty = botDifficulty;
    this.allowBots = allowBots;
    this.fillBotsToCapacity();
    if (this.mode === 'defusal') {
      this.initDefusalMatch();
    }
  }

  start(): void {
    if (this.intervalHandle) return;
    this.lastTickTime = Date.now();
    this.intervalHandle = setInterval(() => this.tick(), 1000 / TICK_RATE);
  }

  stop(): void {
    if (this.intervalHandle) {
      clearInterval(this.intervalHandle);
      this.intervalHandle = null;
    }
  }

  getHumanCount(): number {
    let count = 0;
    for (const p of this.players.values()) {
      if (!p.state.isBot) count++;
    }
    return count;
  }

  isExpiredEmpty(now: number): boolean {
    return this.emptySince !== null && now - this.emptySince > 20000;
  }

  getSummary(): RoomSummary {
    const humans = this.getHumanCount();
    return {
      id: this.id,
      code: this.code,
      name: this.name,
      mode: this.mode,
      mapId: this.mapDef.id,
      botDifficulty: this.botDifficulty,
      allowBots: this.allowBots,
      humanCount: humans,
      botCount: Math.max(0, this.players.size - humans),
      maxPlayers: this.maxCombatants,
      timeRemaining: Math.ceil(this.timeRemaining),
      phase: this.mode === 'defusal' ? `R${this.roundNumber}/${DEFUSAL_MAX_ROUNDS}` : this.phase,
      attackerScore: this.mode === 'defusal' ? this.attackerScore : undefined,
      defenderScore: this.mode === 'defusal' ? this.defenderScore : undefined,
      roundNumber: this.mode === 'defusal' ? this.roundNumber : undefined,
    };
  }

  setBotConfig(allowBots: boolean, botDifficulty?: BotDifficulty): void {
    this.allowBots = allowBots;
    if (botDifficulty && botDifficulty !== this.botDifficulty) {
      this.botDifficulty = botDifficulty;
      for (const p of this.players.values()) {
        if (p.state.isBot && p.botBrain) {
          applyBotDifficulty(p.botBrain, this.botDifficulty);
        }
      }
    }

    if (!this.allowBots) {
      for (const [id, p] of Array.from(this.players.entries())) {
        if (p.state.isBot) {
          if (this.mode === 'defusal' && p.state.hasBomb && p.state.alive) {
            this.dropBombAt(p.state);
          }
          this.players.delete(id);
        }
      }
    } else {
      this.fillBotsToCapacity();
    }
  }

  private pickTeamForJoiningHuman(): TeamSide {
    if (this.mode === 'deathmatch') return 'ffa';
    let atkHumans = 0;
    let defHumans = 0;
    for (const p of this.players.values()) {
      if (!p.state.isBot) {
        if (p.state.team === 'attackers') atkHumans++;
        else if (p.state.team === 'defenders') defHumans++;
      }
    }
    return atkHumans <= defHumans ? 'attackers' : 'defenders';
  }

  addHumanPlayer(playerId: string, name: string, ws: RoomTransport): void {
    this.emptySince = null;
    const assignedTeam = this.pickTeamForJoiningHuman();

    // Replace an existing bot (preferring same team in Defusal) if room is at capacity
    if (this.players.size >= this.maxCombatants) {
      let botToRemove: string | null = null;
      for (const [id, p] of this.players) {
        if (p.state.isBot && (this.mode === 'deathmatch' || p.state.team === assignedTeam)) {
          botToRemove = id;
          break;
        }
      }
      if (!botToRemove) {
        for (const [id, p] of this.players) {
          if (p.state.isBot) {
            botToRemove = id;
            break;
          }
        }
      }
      if (botToRemove) this.players.delete(botToRemove);
    }

    const spawn = this.pickSpawnForTeam(assignedTeam, playerId);
    const starterSecondary: WeaponId = assignedTeam === 'attackers' ? 'striker18' : 'tact19';
    const isFreezeOrDm = this.mode === 'deathmatch' || this.roundPhase === 'freeze';

    const netState = this.createCombatantState(
      playerId,
      name.trim().slice(0, 18) || 'Operator',
      false,
      assignedTeam,
      spawn.x,
      spawn.y,
      spawn.z,
      spawn.yaw,
      this.mode === 'deathmatch' ? 'vanguard47' : null,
      starterSecondary
    );
    if (this.mode === 'defusal') {
      netState.cash = this.roundNumber === 1 ? 800 : 1400;
      netState.armor = 0;
      netState.hasHelmet = false;
      netState.spawnProtection = 0;
      netState.activeSlot = 2;
      netState.alive = isFreezeOrDm;
    }

    this.players.set(playerId, {
      state: netState,
      ws,
      inputQueue: [],
      lastProcessedSeq: 0,
      taggingUntil: 0,
      taggingFactor: 1,
      lastFootstepAt: 0,
      fireHeldLastTick: false,
      dropHeldLastTick: false,
      damageContributors: new Map(),
      dropImmuneUntil: 0,
    });

    // If bots are disabled in 5v5 Defusal and the 2nd human just joined to form opposing teams, cleanly reset Round 1
    if (!this.allowBots && this.mode === 'defusal' && this.getHumanCount() === 2) {
      this.initDefusalMatch();
    }
  }

  removeHumanPlayer(playerId: string): void {
    const leaving = this.players.get(playerId);
    if (leaving && this.mode === 'defusal' && leaving.state.hasBomb && leaving.state.alive) {
      this.dropBombAt(leaving.state);
    }
    this.players.delete(playerId);
    this.fillBotsToCapacity();
    if (this.getHumanCount() === 0) {
      this.emptySince = Date.now();
    }
  }

  enqueueInput(playerId: string, packet: ClientInputPacket): void {
    const p = this.players.get(playerId);
    if (!p || p.state.isBot) return;
    if (p.inputQueue.length < 16) {
      p.inputQueue.push(packet);
    }
  }

  updatePing(playerId: string, pingMs: number): void {
    const p = this.players.get(playerId);
    if (p) {
      p.state.ping = Math.max(1, Math.min(350, Math.round(pingMs)));
    }
  }

  // Deathmatch free loadout OR Bomb Defusal weapon/equipment purchase
  changeLoadout(playerId: string, primary: WeaponId, secondary: WeaponId): void {
    const p = this.players.get(playerId);
    if (!p) return;
    if (this.mode !== 'deathmatch') return; // Economy handles Bomb Defusal
    if (!PRIMARY_WEAPONS.includes(primary) || !SECONDARY_WEAPONS.includes(secondary)) return;

    p.state.primaryWeapon = primary;
    p.state.secondaryWeapon = secondary;
    p.state.ammo[primary] = WEAPONS[primary].magSize;
    p.state.ammo[secondary] = WEAPONS[secondary].magSize;
    p.state.reloadingUntil = 0;
    p.state.scopeStage = 0;
  }

  buyItem(
    playerId: string,
    itemType: 'weapon' | 'kevlar' | 'kevlar_helmet' | 'defuse_kit',
    weaponId?: WeaponId
  ): void {
    if (this.mode !== 'defusal') return;
    const p = this.players.get(playerId);
    if (!p || !p.state.alive) return;
    // Allow buying during freeze time or first 15s of live round
    const canBuyTime =
      this.roundPhase === 'freeze' ||
      (this.roundPhase === 'live' && DEFUSAL_ROUND_SEC - this.timeRemaining <= 15);
    if (!canBuyTime) return;

    const s = p.state;

    if (itemType === 'kevlar') {
      if (s.armor >= 100 || s.cash < KEVLAR_PRICE) return;
      s.cash -= KEVLAR_PRICE;
      s.armor = 100;
      return;
    }

    if (itemType === 'kevlar_helmet') {
      if (s.armor >= 100 && s.hasHelmet) return;
      const cost = s.armor >= 100 ? HELMET_UPGRADE_PRICE : KEVLAR_HELMET_PRICE;
      if (s.cash < cost) return;
      s.cash -= cost;
      s.armor = 100;
      s.hasHelmet = true;
      return;
    }

    if (itemType === 'defuse_kit') {
      if (s.team !== 'defenders' || s.hasDefuseKit || s.cash < DEFUSE_KIT_PRICE) return;
      s.cash -= DEFUSE_KIT_PRICE;
      s.hasDefuseKit = true;
      return;
    }

    if (itemType === 'weapon' && weaponId && WEAPONS[weaponId]) {
      const spec = WEAPONS[weaponId];
      if (spec.category === 'melee') return;
      if (s.cash < spec.price) return;

      if (spec.category === 'primary') {
        if (s.primaryWeapon === weaponId) return;
        s.cash -= spec.price;
        if (s.primaryWeapon) {
          this.spawnDroppedWeapon(s, s.primaryWeapon, s.ammo[s.primaryWeapon] ?? WEAPONS[s.primaryWeapon].magSize);
        }
        s.primaryWeapon = weaponId;
        s.ammo[weaponId] = spec.magSize;
        s.activeSlot = 1;
        s.reloadingUntil = 0;
        s.scopeStage = 0;
      } else if (spec.category === 'secondary') {
        if (s.secondaryWeapon === weaponId) return;
        s.cash -= spec.price;
        if (WEAPONS[s.secondaryWeapon].price > 0) {
          this.spawnDroppedWeapon(s, s.secondaryWeapon, s.ammo[s.secondaryWeapon] ?? WEAPONS[s.secondaryWeapon].magSize);
        }
        s.secondaryWeapon = weaponId;
        s.ammo[weaponId] = spec.magSize;
        s.activeSlot = 2;
        s.reloadingUntil = 0;
        s.scopeStage = 0;
      }
    }
  }

  private fillBotsToCapacity(): void {
    if (!this.allowBots) return;
    while (this.players.size < this.maxCombatants) {
      const botId = `bot_${this.id}_${this.botCounter++}`;
      const usedNames = new Set(Array.from(this.players.values()).map((p) => p.state.name));
      const baseName =
        BOT_CALLSIGNS.find((n) => !usedNames.has(`[BOT] ${n}`)) ??
        `Unit-${this.botCounter}`;

      let team: TeamSide = 'ffa';
      if (this.mode === 'defusal') {
        let atk = 0;
        let def = 0;
        for (const p of this.players.values()) {
          if (p.state.team === 'attackers') atk++;
          else if (p.state.team === 'defenders') def++;
        }
        team = atk <= def ? 'attackers' : 'defenders';
      }

      const botPrimary =
        this.mode === 'deathmatch'
          ? PRIMARY_WEAPONS[Math.floor(Math.random() * PRIMARY_WEAPONS.length)]
          : null;
      const botSecondary: WeaponId =
        this.mode === 'deathmatch'
          ? SECONDARY_WEAPONS[Math.floor(Math.random() * SECONDARY_WEAPONS.length)]
          : team === 'attackers'
          ? 'striker18'
          : 'tact19';

      const spawn = this.pickSpawnForTeam(team, botId);

      const state = this.createCombatantState(
        botId,
        `[BOT] ${baseName}`,
        true,
        team,
        spawn.x,
        spawn.y,
        spawn.z,
        spawn.yaw,
        botPrimary,
        botSecondary
      );
      state.ping = 0;
      if (this.mode === 'defusal') {
        state.cash = 800;
        state.armor = 0;
        state.hasHelmet = false;
        state.spawnProtection = 0;
        state.activeSlot = 2;
      }

      this.players.set(botId, {
        state,
        inputQueue: [],
        lastProcessedSeq: 0,
        taggingUntil: 0,
        taggingFactor: 1,
        lastFootstepAt: 0,
        fireHeldLastTick: false,
        dropHeldLastTick: false,
        damageContributors: new Map(),
        botBrain: createBotBrain(this.botDifficulty),
        dropImmuneUntil: 0,
      });
    }
  }

  private pickSpawnForTeam(team: TeamSide, selfId: string, indexHint = 0) {
    if (this.mode === 'defusal') {
      const teamPool = this.mapDef.spawns.filter((sp) => sp.team === team);
      if (teamPool.length > 0) {
        return teamPool[indexHint % teamPool.length];
      }
    }
    return selectBestSpawnPoint(
      this.getEnemiesList(selfId),
      this.mapDef.spawns,
      this.mapDef.boxes
    );
  }

  private createCombatantState(
    id: string,
    name: string,
    isBot: boolean,
    team: TeamSide,
    x: number,
    y: number,
    z: number,
    yaw: number,
    primary: WeaponId | null,
    secondary: WeaponId
  ): CombatantNetState {
    const ammo: Partial<Record<WeaponId, number>> = { knife: 1 };
    for (const wId of [...PRIMARY_WEAPONS, ...SECONDARY_WEAPONS]) {
      ammo[wId] = WEAPONS[wId].magSize;
    }

    return {
      id,
      name,
      isBot,
      team,
      x,
      y,
      z,
      vx: 0,
      vy: 0,
      vz: 0,
      yaw,
      pitch: 0,
      grounded: true,
      crouching: false,
      walking: false,
      health: 100,
      armor: 100,
      hasHelmet: true,
      hasDefuseKit: false,
      hasBomb: false,
      cash: 800,
      alive: true,
      respawnTimer: 0,
      spawnProtection: this.mode === 'deathmatch' ? SPAWN_PROTECTION_SEC : 0,
      activeSlot: primary ? 1 : 2,
      primaryWeapon: primary,
      secondaryWeapon: secondary,
      ammo,
      reloadingUntil: 0,
      scopeStage: 0,
      kills: 0,
      deaths: 0,
      assists: 0,
      headshots: 0,
      ping: isBot ? 0 : 18,
      recoilIndex: 0,
      lastShotTime: 0,
      plantingProgress: 0,
      defusingProgress: 0,
    };
  }

  private getEnemiesList(selfId: string): { x: number; y: number; z: number; alive: boolean }[] {
    const out: { x: number; y: number; z: number; alive: boolean }[] = [];
    for (const [id, p] of this.players) {
      if (id !== selfId) {
        out.push({ x: p.state.x, y: p.state.y, z: p.state.z, alive: p.state.alive });
      }
    }
    return out;
  }

  // ==================== BOMB DEFUSAL MATCH & ROUND LIFECYCLE ====================

  private initDefusalMatch(): void {
    this.phase = 'playing';
    this.roundNumber = 1;
    this.attackerScore = 0;
    this.defenderScore = 0;
    this.attackerLossStreak = 0;
    this.defenderLossStreak = 0;
    this.winnerId = undefined;
    this.winnerTeam = undefined;
    this.killFeed = [];

    let idx = 0;
    for (const p of this.players.values()) {
      p.state.team = idx % 2 === 0 ? 'attackers' : 'defenders';
      idx++;
      p.state.kills = 0;
      p.state.deaths = 0;
      p.state.assists = 0;
      p.state.headshots = 0;
      p.state.cash = 800;
      p.state.primaryWeapon = null;
      p.state.secondaryWeapon = p.state.team === 'attackers' ? 'striker18' : 'tact19';
      p.state.armor = 0;
      p.state.hasHelmet = false;
      p.state.hasDefuseKit = false;
      p.state.alive = false; // Force clean pistol reset on startDefusalRound
    }

    this.startDefusalRound(true);
  }

  private startDefusalRound(resetGear: boolean): void {
    this.roundPhase = 'freeze';
    this.timeRemaining = DEFUSAL_FREEZE_SEC;
    this.roundResultBanner = undefined;
    this.bombPlantedThisRound = false;
    this.droppedItems = [];
    this.historyBuffer = [];
    this.attackerPushSite = Math.random() < 0.5 ? 'A' : 'B';

    let atkIdx = 0;
    let defIdx = 0;
    const attackers: InternalPlayer[] = [];

    for (const p of this.players.values()) {
      const s = p.state;
      const keptAliveGear = !resetGear && s.alive;
      if (!keptAliveGear) {
        s.primaryWeapon = null;
        s.secondaryWeapon = s.team === 'attackers' ? 'striker18' : 'tact19';
        s.armor = 0;
        s.hasHelmet = false;
        s.hasDefuseKit = false;
      }

      const sp = this.pickSpawnForTeam(
        s.team,
        s.id,
        s.team === 'attackers' ? atkIdx++ : defIdx++
      );
      s.x = sp.x;
      s.y = sp.y;
      s.z = sp.z;
      s.vx = 0;
      s.vy = 0;
      s.vz = 0;
      s.yaw = sp.yaw;
      s.pitch = 0;
      s.grounded = true;
      s.crouching = false;
      s.walking = false;
      s.health = 100;
      s.alive = true;
      s.respawnTimer = 0;
      s.spawnProtection = 0;
      s.hasBomb = false;
      s.plantingProgress = 0;
      s.defusingProgress = 0;
      s.reloadingUntil = 0;
      s.scopeStage = 0;
      s.recoilIndex = 0;
      s.activeSlot = s.primaryWeapon ? 1 : 2;
      if (s.primaryWeapon) s.ammo[s.primaryWeapon] = WEAPONS[s.primaryWeapon].magSize;
      s.ammo[s.secondaryWeapon] = WEAPONS[s.secondaryWeapon].magSize;
      p.damageContributors.clear();
      p.taggingUntil = 0;
      if (p.botBrain) {
        p.botBrain.path = [];
        p.botBrain.pathIndex = 0;
        p.botBrain.lastObjectiveKey = '';
      }
      if (s.team === 'attackers') attackers.push(p);
    }

    // Assign Bomb to a human Attacker first, or random Attacker
    const bombCarrier =
      attackers.find((a) => !a.state.isBot) ??
      attackers[Math.floor(Math.random() * Math.max(1, attackers.length))];
    if (bombCarrier) {
      bombCarrier.state.hasBomb = true;
      this.bomb = {
        status: 'carried',
        carrierId: bombCarrier.state.id,
        x: bombCarrier.state.x,
        y: bombCarrier.state.y,
        z: bombCarrier.state.z,
        detonationTimer: BOMB_DETONATE_SEC,
        plantProgress: 0,
        defuseProgress: 0,
        defuserHasKit: false,
      };
    }

    // Bots automatically buy equipment & weapons for the round
    let defKitAssigned = 0;
    for (const p of this.players.values()) {
      if (!p.state.isBot) continue;
      defKitAssigned = this.runBotFreezeBuy(p.state, defKitAssigned);
    }
  }

  private runBotFreezeBuy(s: CombatantNetState, defKitsOnTeam: number): number {
    // Round 1 or 13 pistol round ($800)
    if (this.roundNumber === 1 || this.roundNumber === DEFUSAL_HALFTIME_AFTER_ROUND + 1) {
      if (s.cash >= KEVLAR_PRICE && Math.random() < 0.75) {
        s.cash -= KEVLAR_PRICE;
        s.armor = 100;
      } else if (s.cash >= 500) {
        const pistol: WeaponId = Math.random() < 0.5 ? 'specter57' : 'pulse3b';
        s.cash -= WEAPONS[pistol].price;
        s.secondaryWeapon = pistol;
        s.ammo[pistol] = WEAPONS[pistol].magSize;
      }
      return defKitsOnTeam;
    }

    // Full buy (>= 3900)
    if (s.cash >= 3900) {
      if (!s.hasHelmet || s.armor < 100) {
        const armorCost = s.armor >= 100 ? HELMET_UPGRADE_PRICE : KEVLAR_HELMET_PRICE;
        if (s.cash >= armorCost) {
          s.cash -= armorCost;
          s.armor = 100;
          s.hasHelmet = true;
        }
      }
      if (s.team === 'defenders' && !s.hasDefuseKit && defKitsOnTeam < 2 && s.cash >= DEFUSE_KIT_PRICE + 2700) {
        s.cash -= DEFUSE_KIT_PRICE;
        s.hasDefuseKit = true;
        defKitsOnTeam++;
      }
      if (!s.primaryWeapon) {
        const pool: WeaponId[] =
          s.cash >= 4750 && Math.random() < 0.25
            ? ['longbow50']
            : s.team === 'attackers'
            ? ['vanguard47', 'vector556', 'kestrel15']
            : ['phantomM4', 'vector556', 'p90pro'];
        const pick = pool[Math.floor(Math.random() * pool.length)];
        if (s.cash >= WEAPONS[pick].price) {
          s.cash -= WEAPONS[pick].price;
          s.primaryWeapon = pick;
          s.ammo[pick] = WEAPONS[pick].magSize;
          s.activeSlot = 1;
        }
      }
    } else if (s.cash >= 2100 && !s.primaryWeapon) {
      // Force/Half-buy
      if (s.armor < 100 && s.cash >= KEVLAR_PRICE + 1050) {
        s.cash -= KEVLAR_PRICE;
        s.armor = 100;
      }
      const ecoPool: WeaponId[] = ['viper9', 'mac11', 'breacher12', 'kestrel15', 'scout7'];
      const affordable = ecoPool.filter((w) => WEAPONS[w].price <= s.cash);
      if (affordable.length > 0) {
        const pick = affordable[Math.floor(Math.random() * affordable.length)];
        s.cash -= WEAPONS[pick].price;
        s.primaryWeapon = pick;
        s.ammo[pick] = WEAPONS[pick].magSize;
        s.activeSlot = 1;
      }
    }
    return defKitsOnTeam;
  }

  private performHalftimeSideSwap(): void {
    const prevAtkScore = this.attackerScore;
    this.attackerScore = this.defenderScore;
    this.defenderScore = prevAtkScore;

    const prevAtkLoss = this.attackerLossStreak;
    this.attackerLossStreak = this.defenderLossStreak;
    this.defenderLossStreak = prevAtkLoss;

    for (const p of this.players.values()) {
      p.state.team = p.state.team === 'attackers' ? 'defenders' : 'attackers';
      p.state.cash = 800; // Halftime reset to $800!
      p.state.primaryWeapon = null;
      p.state.secondaryWeapon = p.state.team === 'attackers' ? 'striker18' : 'tact19';
      p.state.armor = 0;
      p.state.hasHelmet = false;
      p.state.hasDefuseKit = false;
      p.state.alive = false;
    }
  }

  private endDefusalRound(
    winnerTeam: 'attackers' | 'defenders',
    reason: string,
    isObjectiveWin: boolean
  ): void {
    if (this.roundPhase === 'round_end' || this.roundPhase === 'match_end') return;
    this.roundPhase = 'round_end';
    this.timeRemaining = DEFUSAL_ROUND_END_SEC;

    const winCash = isObjectiveWin ? 3500 : 3250;

    if (winnerTeam === 'attackers') {
      this.attackerScore++;
      this.attackerLossStreak = Math.max(0, this.attackerLossStreak - 1);
      const defBonus = LOSS_BONUS_TABLE[Math.min(LOSS_BONUS_TABLE.length - 1, this.defenderLossStreak)];
      this.defenderLossStreak = Math.min(LOSS_BONUS_TABLE.length - 1, this.defenderLossStreak + 1);

      for (const p of this.players.values()) {
        if (p.state.team === 'attackers') {
          p.state.cash = Math.min(MAX_CASH, p.state.cash + winCash);
        } else {
          p.state.cash = Math.min(MAX_CASH, p.state.cash + defBonus);
        }
      }
      this.roundResultBanner = {
        winnerTeam,
        reason,
        rewardText: `+$${winCash} Attackers · +$${defBonus} Defenders Loss Bonus`,
      };
    } else {
      this.defenderScore++;
      this.defenderLossStreak = Math.max(0, this.defenderLossStreak - 1);
      const atkLossBase = LOSS_BONUS_TABLE[Math.min(LOSS_BONUS_TABLE.length - 1, this.attackerLossStreak)];
      const atkPlantExtra = this.bombPlantedThisRound ? 300 : 0;
      this.attackerLossStreak = Math.min(LOSS_BONUS_TABLE.length - 1, this.attackerLossStreak + 1);

      for (const p of this.players.values()) {
        if (p.state.team === 'defenders') {
          p.state.cash = Math.min(MAX_CASH, p.state.cash + winCash);
        } else {
          p.state.cash = Math.min(MAX_CASH, p.state.cash + atkLossBase + atkPlantExtra);
        }
      }
      this.roundResultBanner = {
        winnerTeam,
        reason,
        rewardText: `+$${winCash} Defenders · +$${atkLossBase + atkPlantExtra} Attackers`,
      };
    }

    // Check match victory condition (First to 13 or 24 rounds complete)
    if (
      this.attackerScore >= DEFUSAL_WIN_ROUNDS ||
      this.defenderScore >= DEFUSAL_WIN_ROUNDS ||
      this.roundNumber >= DEFUSAL_MAX_ROUNDS
    ) {
      this.phase = 'ended';
      this.roundPhase = 'match_end';
      this.intermissionRemaining = INTERMISSION_SEC;
      this.winnerTeam =
        this.attackerScore > this.defenderScore
          ? 'attackers'
          : this.defenderScore > this.attackerScore
          ? 'defenders'
          : 'draw';
      const sorted = Array.from(this.players.values())
        .map((p) => p.state)
        .sort((a, b) => b.kills - a.kills);
      this.winnerId = sorted[0]?.id;
    }
  }

  // ==================== TICK LOOP ====================

  private tick(): void {
    const now = Date.now();
    const realDt = Math.min(0.05, Math.max(0.004, (now - this.lastTickTime) / 1000));
    this.lastTickTime = now;
    this.tickCount++;
    this.tickTracers = [];
    this.tickFootsteps = [];

    if (this.phase === 'ended') {
      this.intermissionRemaining -= realDt;
      if (this.intermissionRemaining <= 0) {
        if (this.mode === 'defusal') this.initDefusalMatch();
        else this.restartMatch(now);
      }
      if (this.tickCount % 3 === 0) {
        this.broadcastSnapshots(now);
      }
      return;
    }

    if (this.mode === 'defusal') {
      this.tickDefusalTimers(realDt);
    } else {
      this.timeRemaining -= realDt;
      if (this.timeRemaining <= 0) {
        this.timeRemaining = 0;
        this.endMatch();
        this.broadcastSnapshots(now);
        return;
      }
    }

    const allStates = Array.from(this.players.values()).map((p) => p.state);
    const defusalCtx: DefusalBotContext | undefined =
      this.mode === 'defusal'
        ? {
            mode: 'defusal',
            roundPhase: this.roundPhase,
            bomb: this.bomb,
            attackerPushSite: this.attackerPushSite,
          }
        : undefined;

    let someonePlantingThisTick = false;
    let someoneDefusingThisTick = false;

    for (const player of this.players.values()) {
      const s = player.state;

      if (!s.alive) {
        if (this.mode === 'deathmatch') {
          s.respawnTimer -= realDt;
          if (s.respawnTimer <= 0) {
            this.respawnCombatant(player);
          }
        }
        continue;
      }

      if (s.spawnProtection > 0) {
        s.spawnProtection = Math.max(0, s.spawnProtection - realDt);
      }

      const activeId = getActiveWeaponId(s.activeSlot, s.primaryWeapon, s.secondaryWeapon);
      if (s.reloadingUntil > 0 && now >= s.reloadingUntil) {
        s.ammo[activeId] = WEAPONS[activeId].magSize;
        s.reloadingUntil = 0;
      }

      if (now - s.lastShotTime > WEAPONS[activeId].fireIntervalMs * 1.45) {
        s.recoilIndex = Math.max(0, s.recoilIndex - WEAPONS[activeId].recoilDecayRate * realDt);
      }

      const tagFactor = now < player.taggingUntil ? player.taggingFactor : 1.0;
      const isFrozen = this.mode === 'defusal' && this.roundPhase === 'freeze';

      let playerUsing = false;

      if (s.isBot && player.botBrain) {
        const botAction = stepBotAI(
          s,
          player.botBrain,
          allStates,
          now,
          realDt,
          this.mapDef,
          defusalCtx,
          this.botDifficulty
        );
        s.yaw = botAction.move.yaw;
        s.pitch = botAction.pitch;
        s.activeSlot = botAction.activeSlot;
        s.scopeStage = botAction.scopeStage;
        playerUsing = botAction.use;

        const wId = getActiveWeaponId(s.activeSlot, s.primaryWeapon, s.secondaryWeapon);
        const maxSpd = isFrozen
          ? 0
          : getMaxMoveSpeed(wId, botAction.move.crouch, botAction.move.walk, s.scopeStage, tagFactor);
        const nextMove = stepPlayerMovement(
          s,
          isFrozen
            ? { forward: 0, right: 0, jump: false, crouch: false, walk: false, yaw: s.yaw }
            : botAction.move,
          realDt,
          maxSpd,
          this.mapDef.boxes
        );
        Object.assign(s, nextMove);

        if (!isFrozen) {
          this.cancelSpawnProtectionIfActive(s, botAction.fire);
          this.maybeEmitFootstep(player, now);
          if (botAction.reload) this.triggerReload(s, now);
          if (botAction.fire && !playerUsing) this.processFire(player, now, false);
        }
      } else {
        if (player.inputQueue.length > 0) {
          while (player.inputQueue.length > 0) {
            const pkt = player.inputQueue.shift()!;
            player.lastInput = pkt;
            player.lastProcessedSeq = pkt.seq;
            playerUsing = pkt.use;

            if (s.activeSlot !== pkt.activeSlot) {
              // Slot 4 only valid if carrying bomb
              if (pkt.activeSlot !== 4 || s.hasBomb) {
                s.activeSlot = pkt.activeSlot;
                s.reloadingUntil = 0;
                s.scopeStage = 0;
              }
            }
            if (s.activeSlot === 1 && !s.primaryWeapon) s.activeSlot = 2;
            if (s.activeSlot === 4 && !s.hasBomb) s.activeSlot = s.primaryWeapon ? 1 : 2;

            const curWeapon = getActiveWeaponId(s.activeSlot, s.primaryWeapon, s.secondaryWeapon);
            s.scopeStage = WEAPONS[curWeapon].hasScope ? pkt.scopeStage : 0;
            s.yaw = pkt.yaw;
            s.pitch = Math.max(-1.48, Math.min(1.48, pkt.pitch));

            // Allow dropping weapon/bomb during freeze OR live
            if (pkt.dropWeapon && !player.dropHeldLastTick) {
              this.handleDropInput(player, now);
            }
            player.dropHeldLastTick = pkt.dropWeapon;

            // Check if holding slot 4 (Bomb) and pressing Left Click inside bomb site
            if (s.activeSlot === 4 && s.hasBomb && pkt.fire && !isFrozen) {
              playerUsing = true;
            }

            const maxSpd = isFrozen
              ? 0
              : getMaxMoveSpeed(curWeapon, pkt.crouch, pkt.walk, s.scopeStage, tagFactor);
            const nextMove = stepPlayerMovement(
              s,
              isFrozen
                ? { forward: 0, right: 0, jump: false, crouch: pkt.crouch, walk: pkt.walk, yaw: pkt.yaw }
                : {
                    forward: pkt.forward,
                    right: pkt.right,
                    jump: pkt.jump,
                    crouch: pkt.crouch,
                    walk: pkt.walk,
                    yaw: pkt.yaw,
                  },
              pkt.dt || TICK_DT,
              maxSpd,
              this.mapDef.boxes
            );
            Object.assign(s, nextMove);

            if (!isFrozen) {
              this.cancelSpawnProtectionIfActive(s, pkt.fire);
              this.maybeEmitFootstep(player, now);
              if (pkt.reload) this.triggerReload(s, now);
              if (pkt.fire && s.activeSlot !== 4 && !playerUsing) {
                this.processFire(player, now, true);
              } else if (!pkt.fire) {
                player.fireHeldLastTick = false;
              }
            }
          }
        } else if (player.lastInput) {
          const curWeapon = getActiveWeaponId(s.activeSlot, s.primaryWeapon, s.secondaryWeapon);
          const maxSpd = isFrozen
            ? 0
            : getMaxMoveSpeed(curWeapon, s.crouching, s.walking, s.scopeStage, tagFactor);
          const nextMove = stepPlayerMovement(
            s,
            { forward: 0, right: 0, jump: false, crouch: s.crouching, walk: s.walking, yaw: s.yaw },
            realDt,
            maxSpd,
            this.mapDef.boxes
          );
          Object.assign(s, nextMove);
          playerUsing = player.lastInput.use;
        }
      }

      if (this.mode === 'defusal') {
        if (s.hasBomb && this.bomb && (this.bomb.status === 'carried' || this.bomb.status === 'planting')) {
          this.bomb.x = s.x;
          this.bomb.y = s.y;
          this.bomb.z = s.z;
        }
        this.handlePickupProximity(player, now);
        const objRes = this.stepBombUseObjective(player, playerUsing, realDt);
        if (objRes === 'planting') someonePlantingThisTick = true;
        if (objRes === 'defusing') someoneDefusingThisTick = true;
      }
    }

    if (this.mode === 'defusal' && this.bomb) {
      if (this.bomb.status === 'planting' && !someonePlantingThisTick) {
        this.bomb.status = 'carried';
        this.bomb.plantProgress = 0;
      }
      if (this.bomb.status === 'planted' && !someoneDefusingThisTick) {
        this.bomb.defuseProgress = 0;
      }
    }

    // Record lag compensation frame
    const targets = new Map<string, HitboxTarget>();
    for (const [id, p] of this.players) {
      if (p.state.alive) {
        targets.set(id, {
          id,
          x: p.state.x,
          y: p.state.y,
          z: p.state.z,
          crouching: p.state.crouching,
        });
      }
    }
    this.historyBuffer.push({ serverTime: now, targets });
    if (this.historyBuffer.length > 64) {
      this.historyBuffer.shift();
    }

    if (this.tickCount % 2 === 0 || this.tickTracers.length > 0) {
      this.broadcastSnapshots(now);
    }
  }

  private tickDefusalTimers(dt: number): void {
    if (this.roundPhase === 'freeze') {
      this.timeRemaining -= dt;
      if (this.timeRemaining <= 0) {
        this.roundPhase = 'live';
        this.timeRemaining = DEFUSAL_ROUND_SEC;
      }
      return;
    }

    if (this.roundPhase === 'round_end') {
      this.timeRemaining -= dt;
      if (this.timeRemaining <= 0) {
        this.roundNumber++;
        if (this.roundNumber === DEFUSAL_HALFTIME_AFTER_ROUND + 1) {
          this.performHalftimeSideSwap();
          this.startDefusalRound(true);
        } else {
          this.startDefusalRound(false);
        }
      }
      return;
    }

    if (this.roundPhase === 'live') {
      if (this.bomb?.status === 'planted') {
        this.bomb.detonationTimer -= dt;
        this.timeRemaining = Math.max(0, this.bomb.detonationTimer);
        if (this.bomb.detonationTimer <= 0) {
          this.bomb.status = 'detonated';
          this.endDefusalRound('attackers', 'Bomb Detonated', true);
          return;
        }
      } else {
        this.timeRemaining -= dt;
        if (this.timeRemaining <= 0) {
          this.timeRemaining = 0;
          this.endDefusalRound('defenders', 'Round Timer Expired', false);
          return;
        }
      }
      this.checkTeamElimination();
    }
  }

  private checkTeamElimination(): void {
    if (this.mode !== 'defusal' || this.roundPhase !== 'live') return;
    let totalAtk = 0;
    let totalDef = 0;
    let aliveAtk = 0;
    let aliveDef = 0;
    for (const p of this.players.values()) {
      if (p.state.team === 'attackers') {
        totalAtk++;
        if (p.state.alive) aliveAtk++;
      } else if (p.state.team === 'defenders') {
        totalDef++;
        if (p.state.alive) aliveDef++;
      }
    }
    // Don't auto-end rounds when one team is empty (e.g. humans-only room waiting for players)
    if (totalAtk === 0 || totalDef === 0) return;

    if (aliveDef === 0) {
      this.endDefusalRound(
        'attackers',
        this.bomb?.status === 'planted' ? 'Defenders Eliminated' : 'All Defenders Eliminated',
        this.bomb?.status === 'planted'
      );
    } else if (aliveAtk === 0 && this.bomb?.status !== 'planted') {
      this.endDefusalRound('defenders', 'All Attackers Eliminated', false);
    }
  }

  private stepBombUseObjective(
    player: InternalPlayer,
    using: boolean,
    dt: number
  ): 'planting' | 'defusing' | null {
    if (this.roundPhase !== 'live' || !this.bomb) {
      player.state.plantingProgress = 0;
      player.state.defusingProgress = 0;
      return null;
    }
    const s = player.state;

    // 1. Planting (Attackers carrying bomb inside Site A or Site B)
    if (
      s.team === 'attackers' &&
      s.hasBomb &&
      (this.bomb.status === 'carried' || this.bomb.status === 'planting')
    ) {
      const site = (this.mapDef.bombSites ?? []).find(
        (bs) => Math.hypot(s.x - bs.x, s.z - bs.z) <= bs.radius
      );
      if (using && site) {
        s.vx *= 0.25;
        s.vz *= 0.25;
        s.plantingProgress = Math.min(1, s.plantingProgress + dt / BOMB_PLANT_SEC);
        this.bomb.status = 'planting';
        this.bomb.site = site.id;
        this.bomb.plantProgress = s.plantingProgress;
        if (s.plantingProgress >= 1) {
          this.bomb.status = 'planted';
          this.bomb.carrierId = undefined;
          this.bomb.site = site.id;
          this.bomb.x = s.x;
          this.bomb.y = s.y;
          this.bomb.z = s.z;
          this.bomb.detonationTimer = BOMB_DETONATE_SEC;
          this.bomb.plantProgress = 1;
          this.bombPlantedThisRound = true;
          this.timeRemaining = BOMB_DETONATE_SEC;
          s.hasBomb = false;
          s.plantingProgress = 0;
          s.activeSlot = s.primaryWeapon ? 1 : 2;
          s.cash = Math.min(MAX_CASH, s.cash + 300); // $300 plant bonus!
        }
        return 'planting';
      }
    }
    s.plantingProgress = 0;

    // 2. Defusing (Defenders within 2.6m of planted bomb)
    if (s.team === 'defenders' && this.bomb.status === 'planted') {
      const dist = Math.hypot(s.x - this.bomb.x, s.z - this.bomb.z);
      if (using && dist <= 2.65) {
        s.vx *= 0.25;
        s.vz *= 0.25;
        const duration = s.hasDefuseKit ? BOMB_DEFUSE_KIT_SEC : BOMB_DEFUSE_SEC;
        s.defusingProgress = Math.min(1, s.defusingProgress + dt / duration);
        this.bomb.defuseProgress = s.defusingProgress;
        this.bomb.defuserHasKit = s.hasDefuseKit;
        if (s.defusingProgress >= 1) {
          this.bomb.status = 'defused';
          s.defusingProgress = 0;
          s.cash = Math.min(MAX_CASH, s.cash + 300);
          this.endDefusalRound('defenders', 'Bomb Defused', true);
        }
        return 'defusing';
      }
    }
    s.defusingProgress = 0;
    return null;
  }

  private handleDropInput(player: InternalPlayer, now: number): void {
    if (this.mode !== 'defusal' || !player.state.alive) return;
    const s = player.state;
    player.dropImmuneUntil = now + 750;

    if (s.activeSlot === 4 && s.hasBomb) {
      this.dropBombAt(s);
      s.activeSlot = s.primaryWeapon ? 1 : 2;
      return;
    }

    if (s.activeSlot === 1 && s.primaryWeapon) {
      this.spawnDroppedWeapon(
        s,
        s.primaryWeapon,
        s.ammo[s.primaryWeapon] ?? WEAPONS[s.primaryWeapon].magSize
      );
      s.primaryWeapon = null;
      s.activeSlot = 2;
      s.scopeStage = 0;
      s.reloadingUntil = 0;
      return;
    }

    if (s.activeSlot === 2 && WEAPONS[s.secondaryWeapon].price > 0) {
      this.spawnDroppedWeapon(
        s,
        s.secondaryWeapon,
        s.ammo[s.secondaryWeapon] ?? WEAPONS[s.secondaryWeapon].magSize
      );
      s.secondaryWeapon = s.team === 'attackers' ? 'striker18' : 'tact19';
      s.ammo[s.secondaryWeapon] = WEAPONS[s.secondaryWeapon].magSize;
      s.reloadingUntil = 0;
    }
  }

  private spawnDroppedWeapon(s: CombatantNetState, weaponId: WeaponId, ammo: number): void {
    const [dx, , dz] = lookDirection(s.yaw, 0);
    this.droppedItems.push({
      id: `drop_${this.dropIdCounter++}`,
      kind: 'weapon',
      weaponId,
      ammo,
      x: s.x + dx * 0.9,
      y: s.y,
      z: s.z + dz * 0.9,
    });
  }

  private dropBombAt(s: CombatantNetState): void {
    s.hasBomb = false;
    s.plantingProgress = 0;
    const [dx, , dz] = lookDirection(s.yaw, 0);
    const bx = s.x + dx * 0.6;
    const bz = s.z + dz * 0.6;
    this.droppedItems.push({
      id: `bomb_drop_${this.dropIdCounter++}`,
      kind: 'bomb',
      x: bx,
      y: s.y,
      z: bz,
    });
    if (this.bomb) {
      this.bomb.status = 'dropped';
      this.bomb.carrierId = undefined;
      this.bomb.x = bx;
      this.bomb.y = s.y;
      this.bomb.z = bz;
    }
  }

  private handlePickupProximity(player: InternalPlayer, now: number): void {
    if (now < player.dropImmuneUntil) return;
    const s = player.state;
    for (let i = this.droppedItems.length - 1; i >= 0; i--) {
      const item = this.droppedItems[i];
      if (Math.hypot(s.x - item.x, s.z - item.z) > 1.55) continue;

      if (item.kind === 'bomb' && s.team === 'attackers' && !s.hasBomb) {
        s.hasBomb = true;
        if (this.bomb) {
          this.bomb.status = 'carried';
          this.bomb.carrierId = s.id;
        }
        this.droppedItems.splice(i, 1);
        continue;
      }

      if (item.kind === 'weapon' && item.weaponId) {
        const spec = WEAPONS[item.weaponId];
        if (spec.category === 'primary' && !s.primaryWeapon) {
          s.primaryWeapon = item.weaponId;
          s.ammo[item.weaponId] = item.ammo ?? spec.magSize;
          s.activeSlot = 1;
          this.droppedItems.splice(i, 1);
        }
      }
    }
  }

  private cancelSpawnProtectionIfActive(s: CombatantNetState, firing: boolean): void {
    if (s.spawnProtection <= 0) return;
    const horizSpeed = Math.hypot(s.vx, s.vz);
    if (firing || horizSpeed > 0.35) {
      s.spawnProtection = 0;
    }
  }

  private maybeEmitFootstep(player: InternalPlayer, now: number): void {
    const s = player.state;
    if (!s.grounded || s.crouching || s.walking) return;
    const horizSpeed = Math.hypot(s.vx, s.vz);
    if (horizSpeed < 3.9) return;
    if (now - player.lastFootstepAt >= 340) {
      player.lastFootstepAt = now;
      this.tickFootsteps.push({ playerId: s.id, x: s.x, y: s.y, z: s.z });
    }
  }

  private triggerReload(s: CombatantNetState, now: number): void {
    const wId = getActiveWeaponId(s.activeSlot, s.primaryWeapon, s.secondaryWeapon);
    const spec = WEAPONS[wId];
    if (spec.category === 'melee' || s.reloadingUntil > 0 || s.activeSlot === 4) return;
    if ((s.ammo[wId] ?? 0) >= spec.magSize) return;
    s.reloadingUntil = now + spec.reloadDurationMs;
    s.scopeStage = 0;
  }

  private getLagCompensatedTargets(shooter: InternalPlayer, now: number): HitboxTarget[] {
    const rollbackMs = shooter.state.isBot
      ? 0
      : Math.min(240, Math.max(0, shooter.state.ping * 0.5 + 45));
    const targetTime = now - rollbackMs;

    let chosenFrame = this.historyBuffer[this.historyBuffer.length - 1];
    if (rollbackMs > 0 && this.historyBuffer.length > 1) {
      let bestDiff = Infinity;
      for (let i = this.historyBuffer.length - 1; i >= 0; i--) {
        const diff = Math.abs(this.historyBuffer[i].serverTime - targetTime);
        if (diff < bestDiff) {
          bestDiff = diff;
          chosenFrame = this.historyBuffer[i];
        }
      }
    }

    const out: HitboxTarget[] = [];
    if (chosenFrame) {
      for (const [id, pose] of chosenFrame.targets) {
        if (id !== shooter.state.id) {
          const p = this.players.get(id);
          if (this.mode === 'defusal' && p && p.state.team === shooter.state.team) continue;
          out.push(pose);
        }
      }
      return out;
    }

    for (const [id, p] of this.players) {
      if (id !== shooter.state.id && p.state.alive) {
        if (this.mode === 'defusal' && p.state.team === shooter.state.team) continue;
        out.push({
          id,
          x: p.state.x,
          y: p.state.y,
          z: p.state.z,
          crouching: p.state.crouching,
        });
      }
    }
    return out;
  }

  private processFire(shooter: InternalPlayer, now: number, checkSemiAuto: boolean): void {
    const s = shooter.state;
    if (s.activeSlot === 4) return;
    const wId = getActiveWeaponId(s.activeSlot, s.primaryWeapon, s.secondaryWeapon);
    const spec = WEAPONS[wId];

    if (checkSemiAuto && !spec.automatic && shooter.fireHeldLastTick) {
      return;
    }
    shooter.fireHeldLastTick = true;

    if (s.reloadingUntil > 0) return;
    if (now - s.lastShotTime < spec.fireIntervalMs) return;

    if (spec.category !== 'melee') {
      const currentAmmo = s.ammo[wId] ?? 0;
      if (currentAmmo <= 0) {
        this.triggerReload(s, now);
        return;
      }
      s.ammo[wId] = currentAmmo - 1;
    }

    s.lastShotTime = now;
    const eyeY = s.y + (s.crouching ? 1.08 : 1.62);
    const horizSpeed = Math.hypot(s.vx, s.vz);
    const spread = computeWeaponSpread(
      spec,
      horizSpeed,
      s.grounded,
      s.crouching,
      s.scopeStage,
      s.recoilIndex
    );
    const sprayOffset = getSprayOffsetRadians(spec, s.recoilIndex);
    s.recoilIndex = Math.min(spec.sprayPattern.length - 1, s.recoilIndex + 1);

    if (spec.subType === 'sniper' && spec.hasScope && s.scopeStage > 0) {
      s.scopeStage = 0;
    }

    const targets = this.getLagCompensatedTargets(shooter, now);

    for (let p = 0; p < spec.pellets; p++) {
      const randAngle = Math.random() * Math.PI * 2;
      const randMag = Math.random() * spread;
      const shotPitch = Math.max(
        -1.5,
        Math.min(1.5, s.pitch + sprayOffset.pitch + Math.sin(randAngle) * randMag)
      );
      const shotYaw = s.yaw - sprayOffset.yaw + Math.cos(randAngle) * randMag;
      const [dx, dy, dz] = lookDirection(shotYaw, shotPitch);

      const hit = raycastBullet(
        s.x,
        eyeY,
        s.z,
        dx,
        dy,
        dz,
        spec.range,
        spec.canWallbang,
        targets,
        this.mapDef.boxes
      );

      let hitPlayerId: string | undefined;
      let hitHead = false;

      if (hit.hitPlayer) {
        const victim = this.players.get(hit.hitPlayer.id);
        if (victim && victim.state.alive) {
          hitPlayerId = victim.state.id;
          hitHead = hit.hitPlayer.region === 'head';

          if (victim.state.spawnProtection <= 0) {
            const dmg = this.calculateDamage(
              spec,
              hit.hitPlayer.region,
              hit.hitPlayer.distance,
              hit.wallbangFactor,
              victim.state.armor > 0,
              victim.state.hasHelmet,
              s,
              victim.state
            );

            victim.taggingUntil = now + 450;
            victim.taggingFactor = spec.taggingSlow;

            const prevContrib = victim.damageContributors.get(s.id) ?? 0;
            victim.damageContributors.set(s.id, prevContrib + dmg);

            if (victim.state.armor > 0 && hit.hitPlayer.region !== 'legs') {
              victim.state.armor = Math.max(0, victim.state.armor - Math.round(dmg * 0.35));
            }
            victim.state.health = Math.max(0, victim.state.health - dmg);
            victim.pendingDamageTaken = { attackerX: s.x, attackerZ: s.z, amount: dmg };

            const killed = victim.state.health <= 0;
            shooter.pendingHitConfirm = {
              targetId: victim.state.id,
              damage: dmg,
              headshot: hitHead,
              killed,
              wallbang: hit.wallbangFactor < 0.99,
            };

            if (killed) {
              this.handleKill(shooter, victim, wId, hitHead, hit.wallbangFactor < 0.99, now);
            }
          }
        }
      }

      this.tickTracers.push({
        shooterId: s.id,
        weapon: wId,
        origin: [s.x, eyeY - 0.08, s.z],
        end: hit.endPoint,
        wallbangPoint: hit.wallbangPoint,
        hitPlayerId,
        hitHead,
        soundPos: [s.x, eyeY, s.z],
      });
    }
  }

  private calculateDamage(
    spec: typeof WEAPONS[WeaponId],
    region: 'head' | 'torso' | 'legs',
    distance: number,
    wallbangFactor: number,
    hasArmor: boolean,
    hasHelmet: boolean,
    attacker: CombatantNetState,
    victim: CombatantNetState
  ): number {
    let base = spec.damage;

    if (spec.id === 'knife') {
      const [adx, , adz] = lookDirection(attacker.yaw, 0);
      const [vdx, , vdz] = lookDirection(victim.yaw, 0);
      if (adx * vdx + adz * vdz > 0.35) {
        return 115;
      }
    }

    if (region === 'head') {
      base *= spec.headshotMult;
      if (hasArmor && hasHelmet) base *= spec.helmetPenetration;
    } else if (region === 'torso') {
      if (hasArmor) base *= spec.armorPenetration;
    } else {
      base *= 0.75;
    }

    if (distance > 14) {
      const falloff = Math.max(0.45, 1 - (distance - 14) * spec.falloffPerMeter);
      base *= falloff;
    }

    base *= wallbangFactor;
    return Math.max(1, Math.round(base));
  }

  private handleKill(
    killer: InternalPlayer,
    victim: InternalPlayer,
    weapon: WeaponId,
    headshot: boolean,
    wallbang: boolean,
    now: number
  ): void {
    victim.state.alive = false;
    victim.state.health = 0;
    victim.state.deaths += 1;
    victim.state.respawnTimer = this.mode === 'deathmatch' ? RESPAWN_DELAY_SEC : 0;
    victim.state.scopeStage = 0;
    victim.state.plantingProgress = 0;
    victim.state.defusingProgress = 0;

    if (this.mode === 'defusal') {
      if (victim.state.hasBomb) {
        this.dropBombAt(victim.state);
      }
      if (victim.state.primaryWeapon) {
        this.spawnDroppedWeapon(
          victim.state,
          victim.state.primaryWeapon,
          victim.state.ammo[victim.state.primaryWeapon] ?? WEAPONS[victim.state.primaryWeapon].magSize
        );
        victim.state.primaryWeapon = null;
      }
    }

    for (const [contribId, dealt] of victim.damageContributors) {
      if (contribId !== killer.state.id && dealt >= 25) {
        const assister = this.players.get(contribId);
        if (assister) assister.state.assists += 1;
      }
    }
    victim.damageContributors.clear();

    killer.state.kills += 1;
    if (headshot) killer.state.headshots += 1;

    if (this.mode === 'deathmatch') {
      // Deathmatch only: +25 HP & instant mag refill
      killer.state.health = Math.min(100, killer.state.health + 25);
      const killerWeapon = getActiveWeaponId(
        killer.state.activeSlot,
        killer.state.primaryWeapon,
        killer.state.secondaryWeapon
      );
      killer.state.ammo[killerWeapon] = WEAPONS[killerWeapon].magSize;
      killer.state.reloadingUntil = 0;
    } else {
      // Bomb Defusal: award class-based kill cash reward!
      const reward = WEAPONS[weapon].killReward;
      killer.state.cash = Math.min(MAX_CASH, killer.state.cash + reward);
    }

    this.killFeed.unshift({
      id: `${now}_${Math.random().toString(36).slice(2, 7)}`,
      killerId: killer.state.id,
      killerName: killer.state.name,
      killerIsBot: killer.state.isBot,
      killerTeam: killer.state.team,
      victimId: victim.state.id,
      victimName: victim.state.name,
      victimIsBot: victim.state.isBot,
      victimTeam: victim.state.team,
      weapon,
      headshot,
      wallbang,
      timestamp: now,
    });
    if (this.killFeed.length > 6) {
      this.killFeed.length = 6;
    }

    if (this.mode === 'defusal') {
      this.checkTeamElimination();
    }
  }

  private respawnCombatant(player: InternalPlayer): void {
    const s = player.state;
    const sp = selectBestSpawnPoint(
      this.getEnemiesList(s.id),
      this.mapDef.spawns,
      this.mapDef.boxes
    );
    s.x = sp.x;
    s.y = sp.y;
    s.z = sp.z;
    s.vx = 0;
    s.vy = 0;
    s.vz = 0;
    s.yaw = sp.yaw;
    s.pitch = 0;
    s.grounded = true;
    s.crouching = false;
    s.walking = false;
    s.health = 100;
    s.armor = 100;
    s.hasHelmet = true;
    s.alive = true;
    s.respawnTimer = 0;
    s.spawnProtection = SPAWN_PROTECTION_SEC;
    s.reloadingUntil = 0;
    s.scopeStage = 0;
    s.recoilIndex = 0;
    player.damageContributors.clear();

    if (s.isBot) {
      s.primaryWeapon = PRIMARY_WEAPONS[Math.floor(Math.random() * PRIMARY_WEAPONS.length)];
      s.secondaryWeapon = SECONDARY_WEAPONS[Math.floor(Math.random() * SECONDARY_WEAPONS.length)];
    }

    if (s.primaryWeapon) s.ammo[s.primaryWeapon] = WEAPONS[s.primaryWeapon].magSize;
    s.ammo[s.secondaryWeapon] = WEAPONS[s.secondaryWeapon].magSize;
  }

  private endMatch(): void {
    this.phase = 'ended';
    this.intermissionRemaining = INTERMISSION_SEC;

    const sorted = Array.from(this.players.values())
      .map((p) => p.state)
      .sort((a, b) => {
        if (b.kills !== a.kills) return b.kills - a.kills;
        if (a.deaths !== b.deaths) return a.deaths - b.deaths;
        return b.assists - a.assists;
      });
    this.winnerId = sorted[0]?.id;
  }

  private restartMatch(now: number): void {
    this.phase = 'playing';
    this.timeRemaining = MATCH_DURATION_SEC;
    this.winnerId = undefined;
    this.killFeed = [];
    this.historyBuffer = [];

    for (const p of this.players.values()) {
      p.state.kills = 0;
      p.state.deaths = 0;
      p.state.assists = 0;
      p.state.headshots = 0;
      p.state.lastShotTime = now;
      this.respawnCombatant(p);
    }
  }

  private broadcastSnapshots(now: number): void {
    const combatants = Array.from(this.players.values()).map((p) => p.state);

    for (const player of this.players.values()) {
      if (player.state.isBot || !player.ws || player.ws.readyState !== 1) continue;

      const snapshot: WorldSnapshot = {
        serverTime: now,
        tick: this.tickCount,
        roomId: this.id,
        roomCode: this.code,
        roomName: this.name,
        mode: this.mode,
        mapId: this.mapDef.id,
        botDifficulty: this.botDifficulty,
        allowBots: this.allowBots,
        phase: this.phase,
        roundPhase: this.mode === 'defusal' ? this.roundPhase : undefined,
        roundNumber: this.mode === 'defusal' ? this.roundNumber : undefined,
        maxRounds: this.mode === 'defusal' ? DEFUSAL_MAX_ROUNDS : undefined,
        attackerScore: this.mode === 'defusal' ? this.attackerScore : undefined,
        defenderScore: this.mode === 'defusal' ? this.defenderScore : undefined,
        roundResultBanner: this.mode === 'defusal' ? this.roundResultBanner : undefined,
        bomb: this.mode === 'defusal' ? this.bomb : undefined,
        droppedItems: this.mode === 'defusal' ? this.droppedItems : undefined,
        timeRemaining: Math.max(0, this.timeRemaining),
        intermissionRemaining: Math.max(0, this.intermissionRemaining),
        lastProcessedSeq: player.lastProcessedSeq,
        youId: player.state.id,
        combatants,
        tracers: this.tickTracers,
        footsteps: this.tickFootsteps,
        killFeed: this.killFeed,
        hitConfirm: player.pendingHitConfirm,
        damageTaken: player.pendingDamageTaken,
        winnerId: this.winnerId,
        winnerTeam: this.winnerTeam,
      };

      player.pendingHitConfirm = undefined;
      player.pendingDamageTaken = undefined;

      try {
        player.ws.send(JSON.stringify({ type: 'snapshot', data: snapshot }));
      } catch {
        // Socket closing
      }
    }
  }
}
