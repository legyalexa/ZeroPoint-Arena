import { GameRoom, type RoomTransport } from './gameRoom.ts';
import type {
  BotDifficulty,
  ClientInputPacket,
  GameMode,
  MapId,
  RoomSummary,
  WeaponId,
} from '../shared/types.ts';

export interface ClientSession {
  id: string;
  name: string;
  roomId: string | null;
  transport: RoomTransport;
  isAlive: boolean;
}

export class RoomManager {
  private rooms = new Map<string, GameRoom>();
  private clients = new Map<object, ClientSession>();

  constructor() {
    this.createRoom('COMPOUND ZERO // FFA', 'compound', 'deathmatch');
    this.createRoom('CITADEL BASTION // 5v5 DEFUSAL', 'citadel', 'defusal');
    this.createRoom('NIGHTPORT TERMINAL // 5v5 DEFUSAL', 'nightport', 'defusal');
    setInterval(() => this.cleanupEmptyRooms(), 10000);
  }

  private generateCode(): string {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    let code = '';
    for (let i = 0; i < 4; i++) {
      code += chars[Math.floor(Math.random() * chars.length)];
    }
    return code;
  }

  createRoom(
    name?: string,
    mapId: MapId = 'compound',
    mode?: GameMode,
    botDifficulty: BotDifficulty = 'medium',
    allowBots = true
  ): GameRoom {
    const isDefusalMap = (id?: MapId) => id === 'citadel' || id === 'nightport';
    const resolvedMode: GameMode = mode ?? (isDefusalMap(mapId) ? 'defusal' : 'deathmatch');
    const resolvedMap: MapId =
      resolvedMode === 'defusal'
        ? isDefusalMap(mapId)
          ? mapId
          : 'citadel'
        : isDefusalMap(mapId)
        ? 'compound'
        : mapId;
    const id = `room_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
    let code = this.generateCode();
    while (Array.from(this.rooms.values()).some((r) => r.code === code)) {
      code = this.generateCode();
    }
    const defaultName = resolvedMode === 'defusal' ? `Defusal 5v5 ${code}` : `FFA Arena ${code}`;
    const room = new GameRoom(
      id,
      code,
      name?.trim() || defaultName,
      resolvedMap,
      resolvedMode,
      botDifficulty,
      allowBots
    );
    room.start();
    this.rooms.set(id, room);
    return room;
  }

  listRooms(): RoomSummary[] {
    return Array.from(this.rooms.values())
      .map((r) => r.getSummary())
      .sort((a, b) => b.humanCount - a.humanCount);
  }

  findRoomByCodeOrId(codeOrId: string): GameRoom | undefined {
    const normalized = codeOrId.trim().toUpperCase();
    for (const room of this.rooms.values()) {
      if (room.id === codeOrId.trim() || room.code === normalized) {
        return room;
      }
    }
    return undefined;
  }

  findQuickPlayRoom(
    mapId?: MapId,
    mode?: GameMode,
    botDifficulty: BotDifficulty = 'medium',
    allowBots = true
  ): GameRoom {
    const isDefusalMap = (id?: MapId) => id === 'citadel' || id === 'nightport';
    const targetMode: GameMode = mode ?? (isDefusalMap(mapId) ? 'defusal' : 'deathmatch');
    const candidates = Array.from(this.rooms.values())
      .filter(
        (r) =>
          r.getHumanCount() < r.maxCombatants &&
          r.mode === targetMode &&
          r.allowBots === allowBots &&
          (!allowBots || r.botDifficulty === botDifficulty) &&
          (!mapId || r.mapDef.id === mapId)
      )
      .sort((a, b) => b.getHumanCount() - a.getHumanCount());
    if (candidates.length > 0) return candidates[0];
    return this.createRoom(
      targetMode === 'defusal' ? 'Quick Match 5v5' : 'Quick Match FFA',
      mapId ?? (targetMode === 'defusal' ? 'citadel' : 'compound'),
      targetMode,
      botDifficulty,
      allowBots
    );
  }

  registerClient(key: object, transport: RoomTransport): ClientSession {
    const session: ClientSession = {
      id: `plr_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`,
      name: 'Operator',
      roomId: null,
      transport,
      isAlive: true,
    };
    this.clients.set(key, session);
    return session;
  }

  getClient(key: object): ClientSession | undefined {
    return this.clients.get(key);
  }

  leaveCurrentRoom(session: ClientSession): void {
    if (!session.roomId) return;
    const room = this.rooms.get(session.roomId);
    if (room) {
      room.removeHumanPlayer(session.id);
    }
    session.roomId = null;
  }

  joinRoom(session: ClientSession, room: GameRoom, callsign: string): void {
    this.leaveCurrentRoom(session);
    session.name = callsign.trim().slice(0, 18) || 'Operator';
    session.roomId = room.id;
    room.addHumanPlayer(session.id, session.name, session.transport);
    session.transport.send(
      JSON.stringify({
        type: 'joined',
        data: {
          roomId: room.id,
          roomCode: room.code,
          roomName: room.name,
          mode: room.mode,
          mapId: room.mapDef.id,
          playerId: session.id,
        },
      })
    );
  }

  handleDisconnect(key: object): void {
    const session = this.clients.get(key);
    if (!session) return;
    this.leaveCurrentRoom(session);
    this.clients.delete(key);
  }

  getRoomForSession(session: ClientSession): GameRoom | undefined {
    if (!session.roomId) return undefined;
    return this.rooms.get(session.roomId);
  }

  private cleanupEmptyRooms(): void {
    const now = Date.now();
    if (this.rooms.size <= 2) return;
    for (const [id, room] of this.rooms) {
      if (this.rooms.size <= 2) break;
      if (room.isExpiredEmpty(now)) {
        room.stop();
        this.rooms.delete(id);
      }
    }
  }
}

export function handleRoomMessage(
  roomManager: RoomManager,
  session: ClientSession,
  rawText: string
): void {
  session.isAlive = true;
  try {
    const msg = JSON.parse(rawText);
    switch (msg.type) {
      case 'list_rooms': {
        session.transport.send(JSON.stringify({ type: 'rooms', data: roomManager.listRooms() }));
        break;
      }
      case 'quick_play': {
        const diff =
          msg.botDifficulty === 'easy' || msg.botDifficulty === 'hard'
            ? msg.botDifficulty
            : 'medium';
        const allowBots = msg.allowBots !== false;
        const room = roomManager.findQuickPlayRoom(
          msg.mapId as MapId | undefined,
          msg.mode as GameMode | undefined,
          diff,
          allowBots
        );
        roomManager.joinRoom(session, room, String(msg.name || 'Operator'));
        break;
      }
      case 'create_room': {
        const diff =
          msg.botDifficulty === 'easy' || msg.botDifficulty === 'hard'
            ? msg.botDifficulty
            : 'medium';
        const allowBots = msg.allowBots !== false;
        const room = roomManager.createRoom(
          String(msg.roomName || ''),
          (msg.mapId as MapId | undefined) ?? 'compound',
          msg.mode as GameMode | undefined,
          diff,
          allowBots
        );
        roomManager.joinRoom(session, room, String(msg.name || 'Operator'));
        break;
      }
      case 'update_room_bots': {
        const room = roomManager.getRoomForSession(session);
        if (room) {
          const diff =
            msg.botDifficulty === 'easy' ||
            msg.botDifficulty === 'medium' ||
            msg.botDifficulty === 'hard'
              ? (msg.botDifficulty as BotDifficulty)
              : undefined;
          room.setBotConfig(Boolean(msg.allowBots), diff);
        }
        break;
      }
      case 'join_room': {
        const target = roomManager.findRoomByCodeOrId(String(msg.code || ''));
        if (!target) {
          session.transport.send(
            JSON.stringify({ type: 'error', message: 'Room code not found on this server.' })
          );
          return;
        }
        if (target.getHumanCount() >= target.maxCombatants) {
          session.transport.send(
            JSON.stringify({
              type: 'error',
              message: `Room is full (${target.maxCombatants}/${target.maxCombatants} human players).`,
            })
          );
          return;
        }
        roomManager.joinRoom(session, target, String(msg.name || 'Operator'));
        break;
      }
      case 'leave_room': {
        roomManager.leaveCurrentRoom(session);
        session.transport.send(JSON.stringify({ type: 'rooms', data: roomManager.listRooms() }));
        break;
      }
      case 'input': {
        const room = roomManager.getRoomForSession(session);
        if (room && msg.data) {
          room.enqueueInput(session.id, msg.data as ClientInputPacket);
        }
        break;
      }
      case 'select_loadout': {
        const room = roomManager.getRoomForSession(session);
        if (room && msg.primary && msg.secondary) {
          room.changeLoadout(session.id, msg.primary as WeaponId, msg.secondary as WeaponId);
        }
        break;
      }
      case 'buy_item': {
        const room = roomManager.getRoomForSession(session);
        if (room && msg.itemType) {
          room.buyItem(
            session.id,
            msg.itemType as 'weapon' | 'kevlar' | 'kevlar_helmet' | 'defuse_kit',
            msg.weaponId as WeaponId | undefined
          );
        }
        break;
      }
      case 'ping_req': {
        session.transport.send(JSON.stringify({ type: 'ping_res', t: msg.t }));
        if (typeof msg.lastRtt === 'number') {
          const room = roomManager.getRoomForSession(session);
          room?.updatePing(session.id, msg.lastRtt);
        }
        break;
      }
    }
  } catch {
    // Ignore malformed messages
  }
}
