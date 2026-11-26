import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  EYE_HEIGHT_CROUCH,
  EYE_HEIGHT_STAND,
  getActiveWeaponId,
  getMaxMoveSpeed,
  lookDirection,
  stepPlayerMovement,
  type MoveState,
} from '../shared/physics.ts';
import { getMapById } from '../shared/mapData.ts';
import type {
  BombNetState,
  BotDifficulty,
  ClientInputPacket,
  CombatantNetState,
  GameMode,
  KillFeedEvent,
  MapDefinition,
  MapId,
  TeamSide,
  WeaponId,
  WorldSnapshot,
} from '../shared/types.ts';
import { computeWeaponSpread, getSprayOffsetRadians, WEAPONS } from '../shared/weapons.ts';
import type { RoomTransport } from '../server/gameRoom.ts';
import { SpatialAudioEngine } from './audio.ts';
import {
  buildArenaWorld,
  createDroppedItemMesh,
  createOperatorRig,
  createWeaponViewModel,
  type OperatorRig,
} from './models.ts';
import type { GameSettings } from './settings.ts';
import { createArenaMaterials } from './textures.ts';

export interface HudState {
  connected: boolean;
  pointerLocked: boolean;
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
  roundResultBanner?: WorldSnapshot['roundResultBanner'];
  winnerTeam?: 'attackers' | 'defenders' | 'draw';
  team: TeamSide;
  cash: number;
  hasHelmet: boolean;
  hasDefuseKit: boolean;
  hasBomb: boolean;
  bomb?: BombNetState;
  plantingProgress: number;
  defusingProgress: number;
  callout: string;
  inBombSite: 'A' | 'B' | null;
  nearPlantedBomb: boolean;
  nearDroppedWeapon: WeaponId | null;
  timeRemaining: number;
  intermissionRemaining: number;
  health: number;
  armor: number;
  alive: boolean;
  respawnTimer: number;
  spawnProtection: number;
  activeSlot: 1 | 2 | 3 | 4;
  primaryWeapon: WeaponId | null;
  secondaryWeapon: WeaponId;
  activeWeapon: WeaponId;
  ammoInMag: number;
  magSize: number;
  reloading: boolean;
  scopeStage: 0 | 1 | 2;
  ping: number;
  crosshairSpreadPx: number;
  isCounterStrafedAccurate: boolean;
  killFeed: KillFeedEvent[];
  combatants: CombatantNetState[];
  youId: string;
  winnerId?: string;
  hitMarker: { headshot: boolean; killed: boolean; seq: number } | null;
  damageFlashSeq: number;
  damageAngleRad: number;
  killBanner: { victimName: string; headshot: boolean; seq: number } | null;
}

interface PendingInput {
  seq: number;
  input: ClientInputPacket;
}

interface InterpSample {
  serverTime: number;
  x: number;
  y: number;
  z: number;
  vx: number;
  vz: number;
  yaw: number;
  pitch: number;
  crouching: boolean;
}

interface TracerVisual {
  line: THREE.Line;
  expiresAt: number;
}

export class GameEngine {
  private container: HTMLElement;
  private ws: RoomTransport;
  private onHudUpdate: (hud: HudState) => void;
  private onMenuToggleRequest: (menu: 'buy' | 'scoreboard' | 'pause', open?: boolean) => void;

  private renderer!: THREE.WebGLRenderer;
  private scene!: THREE.Scene;
  private camera!: THREE.PerspectiveCamera;
  private hemiLight!: THREE.HemisphereLight;
  private sunLight!: THREE.DirectionalLight;
  private fogExp2: THREE.FogExp2 | null = null;
  private viewModelAnchor = new THREE.Group();
  private viewModelCurrent: ReturnType<typeof createWeaponViewModel> | null = null;
  private viewModelWeaponId: WeaponId | 'bomb' | null = null;
  private muzzleFlashMesh!: THREE.Mesh;
  private muzzleFlashUntil = 0;

  private settings: GameSettings;
  private mapDef: MapDefinition;
  private tracersEnabled = true;

  private audio = new SpatialAudioEngine();
  private isSoftwareGl = false;
  private frameId = 0;
  private disposed = false;

  private disposeArena: (() => void) | null = null;
  private disposeMaterials: (() => void) | null = null;

  // Player controls & input
  private keys = new Set<string>();
  private mouseDownLeft = false;
  private pointerLocked = false;
  private yaw = 0;
  private pitch = 0;
  private activeSlot: 1 | 2 | 3 | 4 = 1;
  private scopeStage: 0 | 1 | 2 = 0;
  private reloadRequested = false;
  private dropRequested = false;
  private buyMenuOpen = false;
  private prevPrimaryWeapon: WeaponId | null = null;
  private prevHasBomb = false;

  // Prediction & Reconciliation
  private inputSeq = 0;
  private pendingInputs: PendingInput[] = [];
  private localMove: MoveState = {
    x: 0,
    y: 0,
    z: 0,
    vx: 0,
    vy: 0,
    vz: 0,
    grounded: true,
    crouching: false,
    walking: false,
  };
  private smoothOffset = new THREE.Vector3();
  private simAccumulator = 0;
  private currentEyeHeight = EYE_HEIGHT_STAND;
  private localRecoilKickPitch = 0;
  private localRecoilKickYaw = 0;
  private localViewPunchPitch = 0;
  private localWeaponKickZ = 0;
  private localKnifeSwing = 0;
  private localWalkBobPhase = 0;
  private localLastFootstepAt = 0;
  private lastLocalShotAt = 0;
  private lastLocalReloadAt = 0;

  // Server state & Remote Entity Interpolation
  private latestSnapshot: WorldSnapshot | null = null;
  private serverTimeOffset = 0;
  private latestServerTime = 0;
  private remoteRigs = new Map<string, OperatorRig>();
  private rigTeamMap = new Map<string, TeamSide>();
  private droppedMeshes = new Map<string, ReturnType<typeof createDroppedItemMesh>>();
  private plantedBombMesh: ReturnType<typeof createDroppedItemMesh> | null = null;
  private prevBombStatus: BombNetState['status'] | undefined;
  private lastBombBeepAt = 0;
  private interpBuffers = new Map<string, InterpSample[]>();
  private activeTracers: TracerVisual[] = [];
  private pingMs = 18;
  private pingTimer: number | null = null;
  private lastHudEmit = 0;
  private hitMarkerSeq = 0;
  private lastHitMarker: HudState['hitMarker'] = null;
  private damageFlashSeq = 0;
  private damageAngleRad = 0;
  private killBannerSeq = 0;
  private lastKillBanner: HudState['killBanner'] = null;
  private prevKills = 0;
  private prevRoundNumber = 0;

  constructor(
    container: HTMLElement,
    ws: RoomTransport,
    settings: GameSettings,
    initialMapId: MapId,
    onHudUpdate: (hud: HudState) => void,
    onMenuToggleRequest: (menu: 'buy' | 'scoreboard' | 'pause', open?: boolean) => void
  ) {
    this.container = container;
    this.ws = ws;
    this.settings = settings;
    this.mapDef = getMapById(initialMapId);
    this.tracersEnabled = settings.quality.tracers;
    this.onHudUpdate = onHudUpdate;
    this.onMenuToggleRequest = onMenuToggleRequest;

    this.initRendererAndScene();
    this.bindEvents();
    this.startPingLoop();
    this.startLoop();
  }

  private initRendererAndScene(): void {
    this.isSoftwareGl = (() => {
      const gl = document.createElement('canvas').getContext('webgl2');
      if (!gl) return true;
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
      const gpu = String(gl.getParameter(param));
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    })();

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    const pixelRatio = this.isSoftwareGl
      ? 1
      : Math.min(window.devicePixelRatio || 1, 2) * this.settings.quality.resolutionScale;
    this.renderer.setPixelRatio(pixelRatio);
    this.renderer.shadowMap.enabled =
      !this.isSoftwareGl && this.settings.quality.shadowQuality !== 'off';
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.setSize(
      this.container.clientWidth || window.innerWidth,
      this.container.clientHeight || window.innerHeight
    );

    this.container.innerHTML = '';
    this.container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();

    const pmremGenerator = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    pmremGenerator.dispose();

    this.camera = new THREE.PerspectiveCamera(
      85,
      (this.container.clientWidth || window.innerWidth) / (this.container.clientHeight || window.innerHeight),
      0.06,
      260
    );
    this.camera.rotation.order = 'YXZ';
    this.scene.add(this.camera);

    // Viewmodel anchor attached to camera
    this.viewModelAnchor.position.set(0.22, -0.20, -0.36);
    this.camera.add(this.viewModelAnchor);

    // Muzzle flash sprite-like glow mesh
    const flashGeo = new THREE.SphereGeometry(0.055, 8, 8);
    const flashMat = new THREE.MeshBasicMaterial({
      color: 0xfbbf24,
      transparent: true,
      opacity: 0.9,
    });
    this.muzzleFlashMesh = new THREE.Mesh(flashGeo, flashMat);
    this.muzzleFlashMesh.visible = false;
    this.viewModelAnchor.add(this.muzzleFlashMesh);

    // 3-point tactical lighting rig (themed per map)
    this.hemiLight = new THREE.HemisphereLight(0xcbe2f8, 0x3b3832, 0.68);
    this.scene.add(this.hemiLight);

    const shadowRes = this.settings.quality.shadowQuality === '1024' ? 1024 : 2048;
    this.sunLight = new THREE.DirectionalLight(0xfff1d6, 1.55);
    this.sunLight.position.set(32, 48, 24);
    this.sunLight.castShadow =
      !this.isSoftwareGl && this.settings.quality.shadowQuality !== 'off';
    this.sunLight.shadow.mapSize.width = shadowRes;
    this.sunLight.shadow.mapSize.height = shadowRes;
    this.sunLight.shadow.camera.near = 5;
    this.sunLight.shadow.camera.far = 130;
    const d = 38;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.bias = -0.0005;
    this.sunLight.shadow.normalBias = 0.02;
    this.scene.add(this.sunLight);

    const rim = new THREE.DirectionalLight(0x93c5fd, 0.35);
    rim.position.set(-28, 18, -28);
    this.scene.add(rim);

    this.loadArena(this.mapDef.id);

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }
  }

  private loadArena(mapId: MapId): void {
    const nextMap = getMapById(mapId);
    this.mapDef = nextMap;

    this.disposeArena?.();
    this.disposeArena = null;
    this.disposeMaterials?.();
    this.disposeMaterials = null;

    const { theme } = nextMap;
    this.scene.background = new THREE.Color(theme.skyHex);
    this.fogExp2 = new THREE.FogExp2(
      theme.skyHex,
      this.settings.quality.fog ? theme.fogDensity : 0
    );
    this.scene.fog = this.fogExp2;

    this.hemiLight.color.setHex(theme.hemiSky);
    this.hemiLight.groundColor.setHex(theme.hemiGround);
    this.hemiLight.intensity = theme.hemiIntensity;

    this.sunLight.color.setHex(theme.sunColor);
    this.sunLight.intensity = theme.sunIntensity;

    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    const mats = createArenaMaterials(maxAniso, theme.floorHex, theme.outerGroundHex);
    this.disposeMaterials = mats.dispose;
    this.disposeArena = buildArenaWorld(this.scene, mats, nextMap);
  }

  applySettings(settings: GameSettings): void {
    this.settings = settings;
    this.tracersEnabled = settings.quality.tracers;

    if (this.fogExp2) {
      this.fogExp2.density = settings.quality.fog ? this.mapDef.theme.fogDensity : 0;
    }

    if (!this.isSoftwareGl && this.renderer) {
      const targetRatio =
        Math.min(window.devicePixelRatio || 1, 2) * settings.quality.resolutionScale;
      this.renderer.setPixelRatio(targetRatio);
      this.renderer.setSize(
        this.container.clientWidth || window.innerWidth,
        this.container.clientHeight || window.innerHeight
      );

      const shadowsOn = settings.quality.shadowQuality !== 'off';
      this.renderer.shadowMap.enabled = shadowsOn;
      this.sunLight.castShadow = shadowsOn;
      if (shadowsOn) {
        const res = settings.quality.shadowQuality === '2048' ? 2048 : 1024;
        if (this.sunLight.shadow.mapSize.width !== res) {
          this.sunLight.shadow.mapSize.width = res;
          this.sunLight.shadow.mapSize.height = res;
          this.sunLight.shadow.map?.dispose();
          this.sunLight.shadow.map = null;
        }
      }
      this.renderer.shadowMap.needsUpdate = true;
    }
  }

  setBuyMenuOpen(open: boolean): void {
    this.buyMenuOpen = open;
    if (open && document.pointerLockElement === this.renderer.domElement) {
      document.exitPointerLock();
    }
  }

  requestPointerLock(): void {
    this.audio.unlock();
    if (this.renderer?.domElement && document.pointerLockElement !== this.renderer.domElement) {
      this.renderer.domElement.requestPointerLock?.();
    }
  }

  selectLoadout(primary: WeaponId, secondary: WeaponId): void {
    if (this.ws.readyState === 1) {
      this.ws.send(JSON.stringify({ type: 'select_loadout', primary, secondary }));
    }
  }

  buyItem(
    itemType: 'weapon' | 'kevlar' | 'kevlar_helmet' | 'defuse_kit',
    weaponId?: WeaponId
  ): void {
    if (this.ws.readyState === 1) {
      this.ws.send(JSON.stringify({ type: 'buy_item', itemType, weaponId }));
    }
  }

  updateBotSettings(allowBots: boolean, botDifficulty: BotDifficulty): void {
    if (this.ws.readyState === 1) {
      this.ws.send(JSON.stringify({ type: 'update_room_bots', allowBots, botDifficulty }));
    }
  }

  setMuted(muted: boolean): void {
    this.audio.setMuted(muted);
  }

  handleServerSnapshot(snapshot: WorldSnapshot): void {
    const now = performance.now();
    if (snapshot.mapId && snapshot.mapId !== this.mapDef.id) {
      this.loadArena(snapshot.mapId);
    }
    this.latestSnapshot = snapshot;
    this.latestServerTime = snapshot.serverTime;
    this.serverTimeOffset = snapshot.serverTime - now;

    // 1. Reconcile local player state
    const you = snapshot.combatants.find((c) => c.id === snapshot.youId);
    if (you) {
      // Sync slot when primary weapon or bomb ownership changes externally
      if (you.primaryWeapon && !this.prevPrimaryWeapon && you.activeSlot === 1) {
        this.activeSlot = 1;
      } else if (!you.primaryWeapon && this.activeSlot === 1) {
        this.activeSlot = 2;
      }
      if (!you.hasBomb && this.activeSlot === 4) {
        this.activeSlot = you.primaryWeapon ? 1 : 2;
      }
      this.prevPrimaryWeapon = you.primaryWeapon;
      this.prevHasBomb = you.hasBomb;

      if ((snapshot.roundNumber ?? 0) !== this.prevRoundNumber) {
        this.prevRoundNumber = snapshot.roundNumber ?? 0;
        this.yaw = you.yaw;
        this.pitch = you.pitch;
        this.scopeStage = 0;
      }

      if (you.kills > this.prevKills && this.latestSnapshot) {
        const latestKill = snapshot.killFeed[0];
        if (latestKill && latestKill.killerId === you.id) {
          this.killBannerSeq++;
          this.lastKillBanner = {
            victimName: latestKill.victimName,
            headshot: latestKill.headshot,
            seq: this.killBannerSeq,
          };
        }
      }
      this.prevKills = you.kills;

      // Drop inputs already processed by server
      this.pendingInputs = this.pendingInputs.filter(
        (p) => p.seq > snapshot.lastProcessedSeq
      );

      // Replay unacknowledged inputs on top of server authoritative position
      let reconciled: MoveState = {
        x: you.x,
        y: you.y,
        z: you.z,
        vx: you.vx,
        vy: you.vy,
        vz: you.vz,
        grounded: you.grounded,
        crouching: you.crouching,
        walking: you.walking,
      };

      const activeId = getActiveWeaponId(this.activeSlot, you.primaryWeapon, you.secondaryWeapon);
      const maxSpeed = getMaxMoveSpeed(activeId, reconciled.crouching, reconciled.walking, this.scopeStage, 1.0);

      for (const pending of this.pendingInputs) {
        reconciled = stepPlayerMovement(
          reconciled,
          {
            forward: pending.input.forward,
            right: pending.input.right,
            jump: pending.input.jump,
            crouch: pending.input.crouch,
            walk: pending.input.walk,
            yaw: pending.input.yaw,
          },
          pending.input.dt,
          maxSpeed,
          this.mapDef.boxes
        );
      }

      const errX = reconciled.x - this.localMove.x;
      const errY = reconciled.y - this.localMove.y;
      const errZ = reconciled.z - this.localMove.z;
      const errDist = Math.hypot(errX, errY, errZ);

      if (!you.alive || errDist > 1.4) {
        this.localMove = reconciled;
        this.smoothOffset.set(0, 0, 0);
        if (!you.alive) {
          this.scopeStage = 0;
        }
        if (you.spawnProtection > 6.8 && errDist > 1.4) {
          this.yaw = you.yaw;
          this.pitch = you.pitch;
        }
      } else {
        this.smoothOffset.set(
          this.localMove.x - reconciled.x,
          this.localMove.y - reconciled.y,
          this.localMove.z - reconciled.z
        );
        this.localMove = reconciled;
      }

      // Sync weapon/bomb viewmodel
      const curWeapon = getActiveWeaponId(you.activeSlot, you.primaryWeapon, you.secondaryWeapon);
      this.ensureViewModel(you.activeSlot === 4 && you.hasBomb ? 'bomb' : curWeapon);

      if (you.reloadingUntil > 0 && now - this.lastLocalReloadAt > 800) {
        this.lastLocalReloadAt = now;
        this.audio.playReload();
      }
    }

    // 2. Hit confirm & damage taken feedback
    if (snapshot.hitConfirm) {
      this.hitMarkerSeq++;
      this.lastHitMarker = {
        headshot: snapshot.hitConfirm.headshot,
        killed: snapshot.hitConfirm.killed,
        seq: this.hitMarkerSeq,
      };
      this.audio.playHitConfirm(snapshot.hitConfirm.headshot, snapshot.hitConfirm.killed);
    }

    if (snapshot.damageTaken && you) {
      this.damageFlashSeq++;
      const dx = snapshot.damageTaken.attackerX - you.x;
      const dz = snapshot.damageTaken.attackerZ - you.z;
      this.damageAngleRad = Math.atan2(-dx, -dz) - this.yaw;
    }

    // 3. Push remote entity samples into interpolation buffers
    const activeRemoteIds = new Set<string>();
    for (const c of snapshot.combatants) {
      if (c.id === snapshot.youId) continue;
      activeRemoteIds.add(c.id);

      let buf = this.interpBuffers.get(c.id);
      if (!buf) {
        buf = [];
        this.interpBuffers.set(c.id, buf);
      }
      buf.push({
        serverTime: snapshot.serverTime,
        x: c.x,
        y: c.y,
        z: c.z,
        vx: c.vx,
        vz: c.vz,
        yaw: c.yaw,
        pitch: c.pitch,
        crouching: c.crouching,
      });
      if (buf.length > 16) buf.shift();

      const prevTeam = this.rigTeamMap.get(c.id);
      if (!this.remoteRigs.has(c.id) || prevTeam !== c.team) {
        const oldRig = this.remoteRigs.get(c.id);
        if (oldRig) {
          this.scene.remove(oldRig.root);
          oldRig.dispose();
        }
        const rig = createOperatorRig(c.isBot, c.name, c.team);
        this.scene.add(rig.root);
        this.remoteRigs.set(c.id, rig);
        this.rigTeamMap.set(c.id, c.team);
      }
    }

    // Clean up departed players
    for (const [id, rig] of this.remoteRigs) {
      if (!activeRemoteIds.has(id)) {
        this.scene.remove(rig.root);
        rig.dispose();
        this.remoteRigs.delete(id);
        this.rigTeamMap.delete(id);
        this.interpBuffers.delete(id);
      }
    }

    // 3b. Sync Dropped Weapons & Planted Bomb Meshes
    const activeDropIds = new Set<string>();
    for (const item of snapshot.droppedItems ?? []) {
      activeDropIds.add(item.id);
      let meshObj = this.droppedMeshes.get(item.id);
      if (!meshObj) {
        meshObj = createDroppedItemMesh(item.kind, item.weaponId);
        this.scene.add(meshObj.group);
        this.droppedMeshes.set(item.id, meshObj);
      }
      meshObj.group.position.set(item.x, item.y, item.z);
    }
    for (const [id, meshObj] of this.droppedMeshes) {
      if (!activeDropIds.has(id)) {
        this.scene.remove(meshObj.group);
        meshObj.dispose();
        this.droppedMeshes.delete(id);
      }
    }

    const bomb = snapshot.bomb;
    if (bomb && bomb.status !== this.prevBombStatus) {
      if (bomb.status === 'planted') {
        this.audio.playBombPlanted();
        this.lastBombBeepAt = 0;
      } else if (bomb.status === 'defused') {
        this.audio.playBombDefused();
      }
      this.prevBombStatus = bomb.status;
    } else if (!bomb) {
      this.prevBombStatus = undefined;
    }

    if (bomb && bomb.status === 'planted') {
      if (!this.plantedBombMesh) {
        this.plantedBombMesh = createDroppedItemMesh('bomb');
        this.scene.add(this.plantedBombMesh.group);
      }
      this.plantedBombMesh.group.position.set(bomb.x, bomb.y, bomb.z);
    } else if (this.plantedBombMesh) {
      this.scene.remove(this.plantedBombMesh.group);
      this.plantedBombMesh.dispose();
      this.plantedBombMesh = null;
    }

    // 4. Spawn bullet tracers & spatial gunshot audio
    const playedSoundShooters = new Set<string>();
    for (const t of snapshot.tracers) {
      if (this.tracersEnabled) {
        this.spawnTracer(t.origin, t.end, t.wallbangPoint, Boolean(t.hitPlayerId));
      }
      if (t.shooterId !== snapshot.youId && !playedSoundShooters.has(t.shooterId)) {
        playedSoundShooters.add(t.shooterId);
        this.audio.playGunshot(t.weapon, t.soundPos, false);
      }
    }

    // 5. Spatial footsteps for remote combatants
    for (const fs of snapshot.footsteps) {
      if (fs.playerId !== snapshot.youId) {
        this.audio.playFootstep([fs.x, fs.y, fs.z], false);
      }
    }
  }

  private ensureViewModel(weaponId: WeaponId | 'bomb'): void {
    if (this.viewModelWeaponId === weaponId) return;
    if (this.viewModelCurrent) {
      this.viewModelAnchor.remove(this.viewModelCurrent.group);
      this.viewModelCurrent.dispose();
    }
    this.viewModelCurrent = createWeaponViewModel(weaponId);
    this.viewModelAnchor.add(this.viewModelCurrent.group);
    this.muzzleFlashMesh.position.copy(this.viewModelCurrent.muzzlePoint.position);
    this.viewModelWeaponId = weaponId;
  }

  private spawnTracer(
    origin: [number, number, number],
    end: [number, number, number],
    wallbangPoint?: [number, number, number],
    hitPlayer = false
  ): void {
    const pts = [new THREE.Vector3(...origin), new THREE.Vector3(...end)];
    const geo = new THREE.BufferGeometry().setFromPoints(pts);
    const mat = new THREE.LineBasicMaterial({
      color: hitPlayer ? 0xf87171 : wallbangPoint ? 0xf59e0b : 0xfef08a,
      transparent: true,
      opacity: 0.72,
    });
    const line = new THREE.Line(geo, mat);
    this.scene.add(line);
    this.activeTracers.push({ line, expiresAt: performance.now() + 95 });
  }

  private bindEvents(): void {
    const canvas = this.renderer.domElement;

    const onKeyDown = (e: KeyboardEvent) => {
      this.keys.add(e.code);

      if (e.code === 'Tab') {
        e.preventDefault();
        this.onMenuToggleRequest('scoreboard', true);
        return;
      }
      if (e.code === 'KeyB') {
        e.preventDefault();
        this.onMenuToggleRequest('buy');
        return;
      }
      if (e.code === 'Digit1') {
        const snap = this.latestSnapshot;
        const you = snap?.combatants.find((c) => c.id === snap.youId);
        if (!you || you.primaryWeapon) {
          this.activeSlot = 1;
          this.scopeStage = 0;
        }
      } else if (e.code === 'Digit2') {
        this.activeSlot = 2;
        this.scopeStage = 0;
      } else if (e.code === 'Digit3') {
        this.activeSlot = 3;
        this.scopeStage = 0;
      } else if (e.code === 'Digit4') {
        const snap = this.latestSnapshot;
        const you = snap?.combatants.find((c) => c.id === snap.youId);
        if (you?.hasBomb) {
          this.activeSlot = 4;
          this.scopeStage = 0;
        }
      } else if (e.code === 'KeyR') {
        this.reloadRequested = true;
      } else if (e.code === 'KeyG') {
        this.dropRequested = true;
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      this.keys.delete(e.code);
      if (e.code === 'Tab') {
        this.onMenuToggleRequest('scoreboard', false);
      }
    };

    const onMouseMove = (e: MouseEvent) => {
      if (!this.pointerLocked || this.buyMenuOpen) return;
      const baseSens = this.scopeStage === 2 ? 0.00055 : this.scopeStage === 1 ? 0.00105 : 0.0021;
      const sens = baseSens * this.settings.sensitivity;
      this.yaw -= e.movementX * sens;
      this.pitch = Math.max(-1.46, Math.min(1.46, this.pitch - e.movementY * sens));
    };

    const onMouseDown = (e: MouseEvent) => {
      if (this.buyMenuOpen) return;
      this.audio.unlock();
      if (!this.pointerLocked) {
        canvas.requestPointerLock?.();
        return;
      }
      if (e.button === 0) {
        this.mouseDownLeft = true;
      } else if (e.button === 2) {
        // 2-stage Sniper Scope zoom cycle (0 -> 1 -> 2 -> 0)
        const snap = this.latestSnapshot;
        const you = snap?.combatants.find((c) => c.id === snap.youId);
        if (you) {
          const wId = getActiveWeaponId(this.activeSlot, you.primaryWeapon, you.secondaryWeapon);
          if (WEAPONS[wId].hasScope && you.reloadingUntil === 0) {
            this.scopeStage = ((this.scopeStage + 1) % 3) as 0 | 1 | 2;
            this.audio.playScopeZoom();
          }
        }
      }
    };

    const onMouseUp = (e: MouseEvent) => {
      if (e.button === 0) {
        this.mouseDownLeft = false;
      }
    };

    const onContextMenu = (e: MouseEvent) => e.preventDefault();

    const onPointerLockChange = () => {
      this.pointerLocked = document.pointerLockElement === canvas;
      if (!this.pointerLocked) {
        this.mouseDownLeft = false;
        this.keys.clear();
      }
    };

    const onResize = () => {
      if (!this.renderer || !this.camera) return;
      const w = this.container.clientWidth || window.innerWidth;
      const h = this.container.clientHeight || window.innerHeight;
      this.camera.aspect = w / h;
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(w, h);
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('mousemove', onMouseMove);
    canvas.addEventListener('mousedown', onMouseDown);
    window.addEventListener('mouseup', onMouseUp);
    canvas.addEventListener('contextmenu', onContextMenu);
    document.addEventListener('pointerlockchange', onPointerLockChange);
    window.addEventListener('resize', onResize);

    // Store unbind hook
    (this as unknown as { _unbind: () => void })._unbind = () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('mousemove', onMouseMove);
      canvas.removeEventListener('mousedown', onMouseDown);
      window.removeEventListener('mouseup', onMouseUp);
      canvas.removeEventListener('contextmenu', onContextMenu);
      document.removeEventListener('pointerlockchange', onPointerLockChange);
      window.removeEventListener('resize', onResize);
    };
  }

  private startPingLoop(): void {
    this.pingTimer = window.setInterval(() => {
      if (this.ws.readyState === 1) {
        this.ws.send(
          JSON.stringify({
            type: 'ping_req',
            t: performance.now(),
            lastRtt: this.pingMs,
          })
        );
      }
    }, 1500);
  }

  handlePong(sentAt: number): void {
    this.pingMs = Math.max(1, Math.round(performance.now() - sentAt));
  }

  private startLoop(): void {
    let lastTime = performance.now();

    const afterDraw = (cb: () => void) => {
      const gl = this.renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (this.disposed) return;
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          this.frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          this.frameId = window.setTimeout(cb, 80);
        }
      };
      this.frameId = window.setTimeout(poll, 5);
    };

    const tick = () => {
      if (this.disposed) return;
      const now = performance.now();
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;

      this.updateSimulation(dt, now);
      this.updateRemoteEntities(now);
      this.updateTracersAndVfx(now, dt);
      this.renderer.render(this.scene, this.camera);
      this.emitHudState(now);

      if (this.isSoftwareGl) {
        afterDraw(tick);
      } else {
        this.frameId = requestAnimationFrame(tick);
      }
    };

    if (this.isSoftwareGl) {
      afterDraw(tick);
    } else {
      this.frameId = requestAnimationFrame(tick);
    }
  }

  private updateSimulation(dt: number, now: number): void {
    const snap = this.latestSnapshot;
    const you = snap?.combatants.find((c) => c.id === snap.youId);
    const alive = you ? you.alive && snap?.phase === 'playing' : false;

    const STEP = 1 / 64;
    this.simAccumulator += dt;

    const forward =
      (this.keys.has('KeyW') ? 1 : 0) - (this.keys.has('KeyS') ? 1 : 0);
    const right =
      (this.keys.has('KeyD') ? 1 : 0) - (this.keys.has('KeyA') ? 1 : 0);
    const jump = this.keys.has('Space');
    const crouch = this.keys.has('ControlLeft') || this.keys.has('KeyC');
    const walk = this.keys.has('ShiftLeft') || this.keys.has('ShiftRight');

    while (this.simAccumulator >= STEP) {
      this.simAccumulator -= STEP;

      if (alive && you) {
        const isFrozen = snap?.mode === 'defusal' && snap?.roundPhase === 'freeze';
        const effectiveSlot: 1 | 2 | 3 | 4 =
          this.activeSlot === 4 && you.hasBomb
            ? 4
            : this.activeSlot === 1 && !you.primaryWeapon
            ? 2
            : this.activeSlot;
        const activeId = getActiveWeaponId(effectiveSlot, you.primaryWeapon, you.secondaryWeapon);
        const spec = WEAPONS[activeId];
        const maxSpeed = getMaxMoveSpeed(activeId, crouch, walk, this.scopeStage, 1.0);

        const pkt: ClientInputPacket = {
          seq: ++this.inputSeq,
          dt: STEP,
          forward: !isFrozen && this.pointerLocked ? forward : 0,
          right: !isFrozen && this.pointerLocked ? right : 0,
          jump: !isFrozen && this.pointerLocked ? jump : false,
          crouch: this.pointerLocked ? crouch : false,
          walk: this.pointerLocked ? walk : false,
          yaw: this.yaw,
          pitch: this.pitch,
          fire: !isFrozen && this.pointerLocked && this.mouseDownLeft,
          reload: this.reloadRequested,
          use: !isFrozen && this.pointerLocked && this.keys.has('KeyE'),
          dropWeapon: !isFrozen && this.dropRequested,
          activeSlot: effectiveSlot,
          scopeStage: this.scopeStage,
          clientTime: Date.now(),
        };
        this.reloadRequested = false;
        this.dropRequested = false;

        this.localMove = stepPlayerMovement(
          this.localMove,
          {
            forward: pkt.forward,
            right: pkt.right,
            jump: pkt.jump,
            crouch: pkt.crouch,
            walk: pkt.walk,
            yaw: pkt.yaw,
          },
          STEP,
          maxSpeed,
          this.mapDef.boxes
        );

        this.pendingInputs.push({ seq: pkt.seq, input: pkt });
        if (this.pendingInputs.length > 64) this.pendingInputs.shift();

        if (this.ws.readyState === 1) {
          this.ws.send(JSON.stringify({ type: 'input', data: pkt }));
        }

        // Local immediate gunshot feel (muzzle flash, audio, recoil kick)
        if (
          pkt.fire &&
          effectiveSlot !== 4 &&
          you.reloadingUntil === 0 &&
          (spec.category === 'melee' || (you.ammo[activeId] ?? 0) > 0) &&
          now - this.lastLocalShotAt >= spec.fireIntervalMs
        ) {
          this.lastLocalShotAt = now;
          this.audio.playGunshot(activeId, undefined, true);
          if (spec.category === 'melee') {
            this.localKnifeSwing = 1.0;
            this.localWeaponKickZ = 0;
          } else {
            this.localWeaponKickZ = spec.subType === 'sniper' ? 0.14 : 0.065;
            this.muzzleFlashUntil = now + 45;
          }
          this.localViewPunchPitch += spec.recoilKickPitch;
          const spray = getSprayOffsetRadians(spec, you.recoilIndex);
          this.localRecoilKickPitch = spray.pitch * 0.55;
          this.localRecoilKickYaw = spray.yaw * 0.45;
          if (spec.hasScope && this.scopeStage > 0) {
            this.scopeStage = 0;
          }
        }
      }
    }

    // Damp reconciliation offset smoothly
    this.smoothOffset.multiplyScalar(Math.exp(-16 * dt));

    // Smooth crouch camera height transition
    const targetEye = this.localMove.crouching ? EYE_HEIGHT_CROUCH : EYE_HEIGHT_STAND;
    this.currentEyeHeight = THREE.MathUtils.damp(this.currentEyeHeight, targetEye, 14, dt);

    // Recover recoil view-kick smoothly
    this.localViewPunchPitch = THREE.MathUtils.damp(this.localViewPunchPitch, 0, 11, dt);
    this.localRecoilKickPitch = THREE.MathUtils.damp(this.localRecoilKickPitch, 0, 9, dt);
    this.localRecoilKickYaw = THREE.MathUtils.damp(this.localRecoilKickYaw, 0, 9, dt);
    this.localWeaponKickZ = THREE.MathUtils.damp(this.localWeaponKickZ, 0, 14, dt);
    this.localKnifeSwing = THREE.MathUtils.damp(this.localKnifeSwing, 0, 11, dt);

    // Camera placement
    const camX = this.localMove.x + this.smoothOffset.x;
    const camY = this.localMove.y + this.smoothOffset.y + this.currentEyeHeight;
    const camZ = this.localMove.z + this.smoothOffset.z;

    this.camera.position.set(camX, camY, camZ);
    this.camera.rotation.y = this.yaw - this.localRecoilKickYaw;
    this.camera.rotation.x = Math.max(
      -1.48,
      Math.min(1.48, this.pitch + this.localViewPunchPitch + this.localRecoilKickPitch)
    );

    // Scope FOV interpolation
    const targetFov = this.scopeStage === 2 ? 16 : this.scopeStage === 1 ? 42 : 85;
    if (Math.abs(this.camera.fov - targetFov) > 0.1) {
      this.camera.fov = THREE.MathUtils.damp(this.camera.fov, targetFov, 18, dt);
      this.camera.updateProjectionMatrix();
    }

    // Update 3D audio listener
    const [fx, fy, fz] = lookDirection(this.yaw, this.pitch);
    this.audio.updateListener(camX, camY, camZ, fx, fy, fz);

    // Local footsteps (only when grounded & moving faster than Shift-walk)
    const horizSpeed = Math.hypot(this.localMove.vx, this.localMove.vz);
    if (
      alive &&
      this.localMove.grounded &&
      !this.localMove.crouching &&
      !this.localMove.walking &&
      horizSpeed > 3.9 &&
      now - this.localLastFootstepAt > 340
    ) {
      this.localLastFootstepAt = now;
      this.audio.playFootstep(undefined, true);
    }

    // Viewmodel bob, reload tilt & knife slash lunge
    this.localWalkBobPhase += horizSpeed * dt * 2.1;
    const bobAmp = this.localMove.grounded ? Math.min(1, horizSpeed / 6) * 0.012 : 0;
    const reloading = Boolean(you && you.reloadingUntil > 0);
    const swingAmt = this.localKnifeSwing;
    this.viewModelAnchor.visible = Boolean(alive && this.scopeStage === 0);
    this.viewModelAnchor.position.set(
      0.22 + Math.cos(this.localWalkBobPhase * 0.5) * bobAmp - swingAmt * 0.14,
      -0.20 + Math.abs(Math.sin(this.localWalkBobPhase)) * bobAmp - (reloading ? 0.09 : 0) - swingAmt * 0.05,
      -0.36 + this.localWeaponKickZ - swingAmt * 0.15
    );
    this.viewModelAnchor.rotation.set(
      reloading ? -0.42 : this.localWeaponKickZ * 1.4 - swingAmt * 0.65,
      swingAmt * 0.72,
      swingAmt * 0.55
    );
  }

  private updateRemoteEntities(now: number): void {
    const snap = this.latestSnapshot;
    if (!snap) return;

    const renderServerTime = now + this.serverTimeOffset - 55; // 55ms entity interpolation buffer

    for (const c of snap.combatants) {
      if (c.id === snap.youId) continue;
      const rig = this.remoteRigs.get(c.id);
      const buf = this.interpBuffers.get(c.id);
      if (!rig || !buf || buf.length === 0) continue;

      rig.root.visible = c.alive;
      if (!c.alive) continue;

      let sample = buf[buf.length - 1];
      let x = sample.x;
      let y = sample.y;
      let z = sample.z;
      let yaw = sample.yaw;
      let pitch = sample.pitch;
      let speed = Math.hypot(sample.vx, sample.vz);

      if (buf.length >= 2) {
        let s0 = buf[0];
        let s1 = buf[1];
        for (let i = 0; i < buf.length - 1; i++) {
          if (buf[i].serverTime <= renderServerTime && buf[i + 1].serverTime >= renderServerTime) {
            s0 = buf[i];
            s1 = buf[i + 1];
            break;
          }
          s0 = buf[i];
          s1 = buf[i + 1];
        }

        const span = Math.max(1, s1.serverTime - s0.serverTime);
        const alpha = THREE.MathUtils.clamp((renderServerTime - s0.serverTime) / span, 0, 1);
        x = THREE.MathUtils.lerp(s0.x, s1.x, alpha);
        y = THREE.MathUtils.lerp(s0.y, s1.y, alpha);
        z = THREE.MathUtils.lerp(s0.z, s1.z, alpha);

        // Shortest-arc yaw lerp
        let diff = s1.yaw - s0.yaw;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        yaw = s0.yaw + diff * alpha;
        pitch = THREE.MathUtils.lerp(s0.pitch, s1.pitch, alpha);
        speed = Math.hypot(s1.vx, s1.vz);
      }

      rig.root.position.set(x, y, z);
      rig.root.rotation.y = yaw;
      rig.headGroup.rotation.x = pitch * 0.6;
      rig.armGroup.rotation.x = pitch * 0.8;
      rig.bodyGroup.scale.y = c.crouching ? 0.72 : 1.0;
      rig.shieldMesh.visible = c.spawnProtection > 0;

      // Leg stride animation
      const stride = speed > 0.4 ? Math.sin(now * 0.014) * Math.min(0.65, speed * 0.1) : 0;
      rig.leftLeg.rotation.x = stride;
      rig.rightLeg.rotation.x = -stride;
    }
  }

  private updateTracersAndVfx(now: number, _dt: number): void {
    this.muzzleFlashMesh.visible = now < this.muzzleFlashUntil;

    // Accelerating Bomb Beep + LED blink when planted
    const bomb = this.latestSnapshot?.bomb;
    if (bomb && bomb.status === 'planted') {
      const intervalMs = Math.max(160, (bomb.detonationTimer / 40) * 950);
      if (now - this.lastBombBeepAt >= intervalMs) {
        this.lastBombBeepAt = now;
        this.audio.playBombBeep([bomb.x, bomb.y + 0.2, bomb.z], bomb.detonationTimer < 10);
      }
      if (this.plantedBombMesh?.ledMesh) {
        this.plantedBombMesh.ledMesh.visible = now - this.lastBombBeepAt < 110;
      }
    }

    for (let i = this.activeTracers.length - 1; i >= 0; i--) {
      const tr = this.activeTracers[i];
      if (now >= tr.expiresAt) {
        this.scene.remove(tr.line);
        tr.line.geometry.dispose();
        (tr.line.material as THREE.Material).dispose();
        this.activeTracers.splice(i, 1);
      }
    }
  }

  private emitHudState(now: number): void {
    if (now - this.lastHudEmit < 32) return; // ~30Hz React HUD refresh keeps 60-144fps WebGL silky
    this.lastHudEmit = now;

    const snap = this.latestSnapshot;
    if (!snap) return;
    const you = snap.combatants.find((c) => c.id === snap.youId);
    if (!you) return;

    const activeWeapon = getActiveWeaponId(
      you.activeSlot,
      you.primaryWeapon,
      you.secondaryWeapon
    );
    const spec = WEAPONS[activeWeapon];
    const horizSpeed = Math.hypot(this.localMove.vx, this.localMove.vz);
    const spreadRad = computeWeaponSpread(
      spec,
      horizSpeed,
      this.localMove.grounded,
      this.localMove.crouching,
      this.scopeStage,
      you.recoilIndex
    );

    const spreadPx = Math.min(54, Math.max(4, Math.round(spreadRad * 620)));

    let callout = '';
    if (this.mapDef.callouts) {
      const hit = this.mapDef.callouts.find(
        (z) =>
          this.localMove.x >= z.minX &&
          this.localMove.x <= z.maxX &&
          this.localMove.z >= z.minZ &&
          this.localMove.z <= z.maxZ
      );
      callout = hit?.name ?? '';
    }

    let inBombSite: 'A' | 'B' | null = null;
    if (this.mapDef.bombSites) {
      for (const s of this.mapDef.bombSites) {
        if (Math.hypot(this.localMove.x - s.x, this.localMove.z - s.z) <= s.radius) {
          inBombSite = s.id;
          break;
        }
      }
    }

    const nearPlantedBomb = Boolean(
      snap.bomb &&
        snap.bomb.status === 'planted' &&
        Math.hypot(this.localMove.x - snap.bomb.x, this.localMove.z - snap.bomb.z) <= 2.4
    );

    let nearDroppedWeapon: WeaponId | null = null;
    for (const d of snap.droppedItems ?? []) {
      if (d.kind === 'weapon' && d.weaponId) {
        if (Math.hypot(this.localMove.x - d.x, this.localMove.z - d.z) <= 1.6) {
          nearDroppedWeapon = d.weaponId;
          break;
        }
      }
    }

    this.onHudUpdate({
      connected: this.ws.readyState === 1,
      pointerLocked: this.pointerLocked,
      roomCode: snap.roomCode,
      roomName: snap.roomName,
      mode: snap.mode,
      mapId: this.mapDef.id,
      botDifficulty: snap.botDifficulty,
      allowBots: snap.allowBots,
      phase: snap.phase,
      roundPhase: snap.roundPhase,
      roundNumber: snap.roundNumber,
      maxRounds: snap.maxRounds,
      attackerScore: snap.attackerScore,
      defenderScore: snap.defenderScore,
      roundResultBanner: snap.roundResultBanner,
      winnerTeam: snap.winnerTeam,
      team: you.team,
      cash: you.cash,
      hasHelmet: you.hasHelmet,
      hasDefuseKit: you.hasDefuseKit,
      hasBomb: you.hasBomb,
      bomb: snap.bomb,
      plantingProgress: you.plantingProgress,
      defusingProgress: you.defusingProgress,
      callout,
      inBombSite,
      nearPlantedBomb,
      nearDroppedWeapon,
      timeRemaining: snap.timeRemaining,
      intermissionRemaining: snap.intermissionRemaining,
      health: you.health,
      armor: you.armor,
      alive: you.alive,
      respawnTimer: you.respawnTimer,
      spawnProtection: you.spawnProtection,
      activeSlot: you.activeSlot,
      primaryWeapon: you.primaryWeapon,
      secondaryWeapon: you.secondaryWeapon,
      activeWeapon,
      ammoInMag: you.ammo[activeWeapon] ?? 0,
      magSize: spec.magSize,
      reloading: you.reloadingUntil > 0,
      scopeStage: this.scopeStage,
      ping: this.pingMs,
      crosshairSpreadPx: spreadPx,
      isCounterStrafedAccurate: horizSpeed <= 1.25 && this.localMove.grounded,
      killFeed: snap.killFeed,
      combatants: snap.combatants,
      youId: snap.youId,
      winnerId: snap.winnerId,
      hitMarker: this.lastHitMarker,
      damageFlashSeq: this.damageFlashSeq,
      damageAngleRad: this.damageAngleRad,
      killBanner: this.lastKillBanner,
    });
  }

  dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    if (this.pingTimer) clearInterval(this.pingTimer);

    const unbind = (this as unknown as { _unbind?: () => void })._unbind;
    unbind?.();

    for (const rig of this.remoteRigs.values()) {
      rig.dispose();
    }
    this.remoteRigs.clear();
    this.rigTeamMap.clear();

    for (const d of this.droppedMeshes.values()) {
      d.dispose();
    }
    this.droppedMeshes.clear();

    this.plantedBombMesh?.dispose();
    this.plantedBombMesh = null;

    this.viewModelCurrent?.dispose();
    this.disposeArena?.();
    this.disposeMaterials?.();
    this.renderer?.dispose();
  }
}
