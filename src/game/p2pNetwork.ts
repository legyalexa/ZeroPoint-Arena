import Peer, { type DataConnection } from 'peerjs';
import { GameRoom, type RoomTransport } from '../server/gameRoom.ts';
import type { BotDifficulty, ClientInputPacket, GameMode, MapId, WeaponId } from '../shared/types.ts';

const PEER_PREFIX = 'zeropoint-arena-fps-';

const ICE_CONFIG = {
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
    { urls: 'stun:stun2.l.google.com:19302' },
    { urls: 'stun:global.stun.twilio.com:3478' },
  ],
};

function generateP2PCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let suffix = '';
  for (let i = 0; i < 4; i++) {
    suffix += chars[Math.floor(Math.random() * chars.length)];
  }
  return `P-${suffix}`;
}

export function isP2PCode(code: string): boolean {
  return code.trim().toUpperCase().startsWith('P-');
}

export class P2PHostSession {
  readonly code: string;
  readonly room: GameRoom;
  private peer: Peer;
  private hostPlayerId = `host_${Date.now().toString(36)}`;
  private remotePeers = new Map<DataConnection, string>();
  private onMessageCallback: (msg: { type: string; data?: unknown; t?: number }) => void;
  private onErrorCallback: (err: string) => void;
  private onReadyCallback: (code: string) => void;
  private closed = false;

  readonly localTransport: RoomTransport;

  constructor(
    callsign: string,
    roomName: string,
    mapId: MapId,
    mode: GameMode,
    botDifficulty: BotDifficulty,
    allowBots: boolean,
    onMessage: (msg: { type: string; data?: unknown; t?: number }) => void,
    onReady: (code: string) => void,
    onError: (err: string) => void
  ) {
    this.code = generateP2PCode();
    this.onMessageCallback = onMessage;
    this.onReadyCallback = onReady;
    this.onErrorCallback = onError;

    this.room = new GameRoom(
      `p2p_${this.code}`,
      this.code,
      roomName.trim() || `Cross-WiFi ${this.code}`,
      mapId,
      mode,
      botDifficulty,
      allowBots
    );

    // Host's own loopback transport to its local 64Hz GameRoom
    const hostLoopbackToRoom: RoomTransport = {
      readyState: 1,
      send: (raw: string) => {
        if (this.closed) return;
        try {
          const parsed = JSON.parse(raw);
          this.onMessageCallback(parsed);
        } catch {
          // ignore
        }
      },
    };

    // What GameEngine sends into the host's GameRoom
    this.localTransport = {
      readyState: 1,
      send: (raw: string) => {
        if (this.closed) return;
        try {
          const msg = JSON.parse(raw);
          if (msg.type === 'input' && msg.data) {
            this.room.enqueueInput(this.hostPlayerId, msg.data as ClientInputPacket);
          } else if (msg.type === 'select_loadout' && msg.primary && msg.secondary) {
            this.room.changeLoadout(this.hostPlayerId, msg.primary as WeaponId, msg.secondary as WeaponId);
          } else if (msg.type === 'buy_item' && msg.itemType) {
            this.room.buyItem(
              this.hostPlayerId,
              msg.itemType as 'weapon' | 'kevlar' | 'kevlar_helmet' | 'defuse_kit',
              msg.weaponId as WeaponId | undefined
            );
          } else if (msg.type === 'update_room_bots') {
            this.room.setBotConfig(
              Boolean(msg.allowBots),
              msg.botDifficulty as BotDifficulty | undefined
            );
          } else if (msg.type === 'ping_req') {
            this.onMessageCallback({ type: 'ping_res', t: msg.t });
            this.room.updatePing(this.hostPlayerId, 1);
          }
        } catch {
          // ignore
        }
      },
    };

    this.room.addHumanPlayer(this.hostPlayerId, callsign, hostLoopbackToRoom);
    this.room.start();

    this.peer = new Peer(`${PEER_PREFIX}${this.code.toLowerCase()}`, {
      config: ICE_CONFIG,
      debug: 0,
    });

    this.peer.on('open', () => {
      if (this.closed) return;
      this.onReadyCallback(this.code);
    });

    this.peer.on('connection', (conn) => {
      const remoteId = `peer_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
      const transport: RoomTransport = {
        get readyState() {
          return conn.open ? 1 : 3;
        },
        send: (data: string) => {
          if (conn.open) {
            conn.send(data);
          }
        },
      };

      conn.on('open', () => {
        this.remotePeers.set(conn, remoteId);
      });

      conn.on('data', (raw) => {
        try {
          const msg = typeof raw === 'string' ? JSON.parse(raw) : (raw as Record<string, unknown>);
          if (msg.type === 'p2p_hello') {
            if (this.room.getHumanCount() >= this.room.maxCombatants) {
              transport.send(JSON.stringify({ type: 'error', message: 'Room is full.' }));
              conn.close();
              return;
            }
            this.room.addHumanPlayer(remoteId, String(msg.name || 'Operator'), transport);
          } else if (msg.type === 'input' && msg.data) {
            this.room.enqueueInput(remoteId, msg.data as ClientInputPacket);
          } else if (msg.type === 'select_loadout' && msg.primary && msg.secondary) {
            this.room.changeLoadout(remoteId, msg.primary as WeaponId, msg.secondary as WeaponId);
          } else if (msg.type === 'buy_item' && msg.itemType) {
            this.room.buyItem(
              remoteId,
              msg.itemType as 'weapon' | 'kevlar' | 'kevlar_helmet' | 'defuse_kit',
              msg.weaponId as WeaponId | undefined
            );
          } else if (msg.type === 'update_room_bots') {
            this.room.setBotConfig(
              Boolean(msg.allowBots),
              msg.botDifficulty as BotDifficulty | undefined
            );
          } else if (msg.type === 'ping_req') {
            transport.send(JSON.stringify({ type: 'ping_res', t: msg.t }));
            if (typeof msg.lastRtt === 'number') {
              this.room.updatePing(remoteId, msg.lastRtt);
            }
          }
        } catch {
          // ignore malformed packet
        }
      });

      const cleanup = () => {
        const id = this.remotePeers.get(conn);
        if (id) {
          this.room.removeHumanPlayer(id);
          this.remotePeers.delete(conn);
        }
      };

      conn.on('close', cleanup);
      conn.on('error', cleanup);
    });

    this.peer.on('error', (err) => {
      if (this.closed) return;
      this.onErrorCallback(`Cross-WiFi signaling error: ${err.message || err.type}`);
    });
  }

  dispose(): void {
    this.closed = true;
    this.room.stop();
    for (const conn of this.remotePeers.keys()) {
      conn.close();
    }
    this.remotePeers.clear();
    this.peer.destroy();
  }
}

export class P2PClientSession {
  private peer: Peer;
  private conn: DataConnection | null = null;
  private closed = false;
  readonly transport: RoomTransport;

  constructor(
    code: string,
    callsign: string,
    onMessage: (msg: { type: string; data?: unknown; t?: number }) => void,
    onConnected: () => void,
    onError: (err: string) => void
  ) {
    const cleanCode = code.trim().toUpperCase();
    const targetPeerId = `${PEER_PREFIX}${cleanCode.toLowerCase()}`;

    this.transport = {
      readyState: 0,
      send: (data: string) => {
        if (this.conn?.open) {
          this.conn.send(data);
        }
      },
    };

    this.peer = new Peer({
      config: ICE_CONFIG,
      debug: 0,
    });

    const timeout = window.setTimeout(() => {
      if (!this.conn?.open && !this.closed) {
        onError(
          `Could not reach Cross-WiFi room ${cleanCode}. Ensure the host still has the match open, or use a Dedicated Server room.`
        );
      }
    }, 10000);

    this.peer.on('open', () => {
      if (this.closed) return;
      const conn = this.peer.connect(targetPeerId, { reliable: true });
      this.conn = conn;

      conn.on('open', () => {
        clearTimeout(timeout);
        if (this.closed) return;
        this.transport.readyState = 1;
        conn.send(JSON.stringify({ type: 'p2p_hello', name: callsign }));
        onConnected();
      });

      conn.on('data', (raw) => {
        if (this.closed) return;
        try {
          const msg = typeof raw === 'string' ? JSON.parse(raw) : (raw as { type: string; data?: unknown; t?: number });
          onMessage(msg);
        } catch {
          // ignore
        }
      });

      conn.on('close', () => {
        clearTimeout(timeout);
        this.transport.readyState = 3;
        if (!this.closed) {
          onError('Disconnected from Cross-WiFi host.');
        }
      });

      conn.on('error', () => {
        clearTimeout(timeout);
        this.transport.readyState = 3;
        if (!this.closed) {
          onError('Cross-WiFi connection failed (NAT/firewall blocked P2P). Try Dedicated Server mode on the Shared URL.');
        }
      });
    });

    this.peer.on('error', (err) => {
      clearTimeout(timeout);
      if (!this.closed) {
        onError(`Could not join Cross-WiFi room ${cleanCode}: ${err.message || err.type}`);
      }
    });
  }

  dispose(): void {
    this.closed = true;
    this.transport.readyState = 3;
    this.conn?.close();
    this.peer.destroy();
  }
}
