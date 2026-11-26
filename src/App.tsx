import { useCallback, useEffect, useRef, useState } from 'react';
import { GameHUD } from './components/GameHUD.tsx';
import { LobbyScreen } from './components/LobbyScreen.tsx';
import { SettingsModal } from './components/SettingsModal.tsx';
import { GameEngine, type HudState } from './game/GameEngine.ts';
import { isP2PCode, P2PClientSession, P2PHostSession } from './game/p2pNetwork.ts';
import { loadSettings, saveSettings, type GameSettings } from './game/settings.ts';
import type { RoomTransport } from './server/gameRoom.ts';
import type { BotDifficulty, GameMode, MapId, RoomSummary, WeaponId, WorldSnapshot } from './shared/types.ts';

const PUBLIC_FALLBACK_ORIGIN =
  'https://ais-pre-7k43prtzsjh5ou7phf64l2-1022599612750.europe-west2.run.app';

export function buildPublicInviteUrl(roomCode: string): string {
  const rawOrigin = window.location.origin;
  const origin =
    rawOrigin.includes('127.0.0.1') || rawOrigin.includes('localhost')
      ? PUBLIC_FALLBACK_ORIGIN
      : rawOrigin.replace('://ais-dev-', '://ais-pre-');
  return `${origin}/?room=${encodeURIComponent(roomCode)}`;
}

export default function App() {
  const [callsign, setCallsign] = useState('Operator');
  const [selectedMode, setSelectedMode] = useState<GameMode>('deathmatch');
  const [selectedMapId, setSelectedMapId] = useState<MapId>('compound');
  const [selectedBotDifficulty, setSelectedBotDifficulty] = useState<BotDifficulty>('medium');
  const [allowBots, setAllowBots] = useState(true);
  const [settings, setSettings] = useState<GameSettings>(() => loadSettings());
  const [settingsOpen, setSettingsOpen] = useState(false);

  const [connected, setConnected] = useState(false);
  const [rooms, setRooms] = useState<RoomSummary[]>([]);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [inMatch, setInMatch] = useState(false);
  const [connectingP2P, setConnectingP2P] = useState(false);

  const [hud, setHud] = useState<HudState | null>(null);
  const [buyMenuOpen, setBuyMenuOpen] = useState(false);
  const [scoreboardOpen, setScoreboardOpen] = useState(false);
  const [muted, setMuted] = useState(false);

  const wsRef = useRef<WebSocket | null>(null);
  const activeTransportRef = useRef<RoomTransport | null>(null);
  const p2pHostRef = useRef<P2PHostSession | null>(null);
  const p2pClientRef = useRef<P2PClientSession | null>(null);
  const engineRef = useRef<GameEngine | null>(null);
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const autoJoinedUrlRef = useRef(false);

  useEffect(() => {
    engineRef.current?.setBuyMenuOpen(buyMenuOpen || settingsOpen);
  }, [buyMenuOpen, settingsOpen]);

  const handleSettingsChange = useCallback((next: GameSettings) => {
    setSettings(next);
    saveSettings(next);
    engineRef.current?.applySettings(next);
  }, []);

  const handleModeChange = useCallback((mode: GameMode) => {
    setSelectedMode(mode);
    setSelectedMapId(mode === 'defusal' ? 'citadel' : 'compound');
  }, []);

  const cleanupP2P = useCallback(() => {
    p2pHostRef.current?.dispose();
    p2pHostRef.current = null;
    p2pClientRef.current?.dispose();
    p2pClientRef.current = null;
  }, []);

  const handleJoinRoom = useCallback(
    (codeOrId: string, overrideName?: string) => {
      const clean = codeOrId.trim();
      if (!clean) return;
      const playerCallsign = (overrideName ?? callsign).trim() || 'Operator';

      if (isP2PCode(clean)) {
        cleanupP2P();
        setErrorMsg(null);
        setConnectingP2P(true);
        const client = new P2PClientSession(
          clean,
          playerCallsign,
          (msg) => {
            if (msg.type === 'snapshot') {
              engineRef.current?.handleServerSnapshot(msg.data as WorldSnapshot);
            } else if (msg.type === 'ping_res') {
              engineRef.current?.handlePong(Number(msg.t));
            }
          },
          () => {
            setConnectingP2P(false);
            activeTransportRef.current = client.transport;
            setInMatch(true);
            setBuyMenuOpen(false);
            setScoreboardOpen(false);
          },
          (err) => {
            setConnectingP2P(false);
            setErrorMsg(err);
            setInMatch(false);
            cleanupP2P();
          }
        );
        p2pClientRef.current = client;
        return;
      }

      if (wsRef.current?.readyState === 1) {
        activeTransportRef.current = wsRef.current;
        wsRef.current.send(
          JSON.stringify({ type: 'join_room', name: playerCallsign, code: clean })
        );
      } else {
        setErrorMsg('Server WebSocket not connected yet.');
      }
    },
    [callsign, cleanupP2P]
  );

  // WebSocket connection to dedicated server
  useEffect(() => {
    let active = true;
    let reconnectTimer: number | null = null;

    const connect = () => {
      if (!active) return;
      const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const ws = new WebSocket(`${proto}//${window.location.host}/ws`);
      wsRef.current = ws;

      ws.onopen = () => {
        if (!active) return;
        setConnected(true);
        ws.send(JSON.stringify({ type: 'list_rooms' }));

        // Check URL ?room=CODE invite parameter once on initial load
        if (!autoJoinedUrlRef.current) {
          autoJoinedUrlRef.current = true;
          const params = new URLSearchParams(window.location.search);
          const urlRoom = params.get('room');
          if (urlRoom) {
            handleJoinRoom(urlRoom);
          }
        }
      };

      ws.onmessage = (ev) => {
        if (!active) return;
        try {
          const msg = JSON.parse(ev.data);
          if (msg.type === 'rooms') {
            setRooms(msg.data as RoomSummary[]);
          } else if (msg.type === 'joined') {
            setErrorMsg(null);
            if (msg.data?.mapId) {
              setSelectedMapId(msg.data.mapId as MapId);
            }
            if (msg.data?.mode) {
              setSelectedMode(msg.data.mode as GameMode);
            }
            activeTransportRef.current = ws;
            setInMatch(true);
            setBuyMenuOpen(false);
            setScoreboardOpen(false);
          } else if (msg.type === 'error') {
            setErrorMsg(String(msg.message || 'Connection error'));
          } else if (msg.type === 'snapshot') {
            if (!p2pHostRef.current && !p2pClientRef.current) {
              engineRef.current?.handleServerSnapshot(msg.data as WorldSnapshot);
            }
          } else if (msg.type === 'ping_res') {
            if (!p2pHostRef.current && !p2pClientRef.current) {
              engineRef.current?.handlePong(Number(msg.t));
            }
          }
        } catch {
          // Ignore malformed packet
        }
      };

      ws.onclose = () => {
        if (!active) return;
        setConnected(false);
        if (!p2pHostRef.current && !p2pClientRef.current) {
          setInMatch(false);
        }
        reconnectTimer = window.setTimeout(connect, 1500);
      };
    };

    connect();

    // Also handle P2P invite URL immediately even if WS is still connecting
    if (!autoJoinedUrlRef.current) {
      const params = new URLSearchParams(window.location.search);
      const urlRoom = params.get('room');
      if (urlRoom && isP2PCode(urlRoom)) {
        autoJoinedUrlRef.current = true;
        handleJoinRoom(urlRoom);
      }
    }

    return () => {
      active = false;
      if (reconnectTimer) clearTimeout(reconnectTimer);
      wsRef.current?.close();
      cleanupP2P();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Mount / tear down 3D GameEngine when entering/leaving a match
  useEffect(() => {
    const transport = activeTransportRef.current;
    if (!inMatch || !canvasMountRef.current || !transport) {
      return;
    }

    const engine = new GameEngine(
      canvasMountRef.current,
      transport,
      settings,
      selectedMapId,
      (nextHud) => setHud(nextHud),
      (menu, open) => {
        if (menu === 'buy') {
          setBuyMenuOpen((prev) => (open !== undefined ? open : !prev));
        } else if (menu === 'scoreboard') {
          setScoreboardOpen((prev) => (open !== undefined ? open : !prev));
        }
      }
    );
    engine.setMuted(muted);
    engineRef.current = engine;

    return () => {
      engine.dispose();
      engineRef.current = null;
      setHud(null);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [inMatch]);

  const sendWs = useCallback((payload: unknown) => {
    if (wsRef.current?.readyState === 1) {
      wsRef.current.send(JSON.stringify(payload));
    }
  }, []);

  const handleQuickPlay = () => {
    cleanupP2P();
    if (wsRef.current?.readyState === 1) {
      activeTransportRef.current = wsRef.current;
      sendWs({
        type: 'quick_play',
        name: callsign,
        mapId: selectedMapId,
        mode: selectedMode,
        botDifficulty: selectedBotDifficulty,
        allowBots,
      });
    } else {
      // Offline/fallback: launch local cross-WiFi host room immediately
      handleHostCrossWifi(selectedMode === 'defusal' ? 'Instant 5v5 Defusal' : 'Instant Arena');
    }
  };

  const handleCreateServerRoom = (roomName: string) => {
    cleanupP2P();
    activeTransportRef.current = wsRef.current;
    sendWs({
      type: 'create_room',
      name: callsign,
      roomName,
      mapId: selectedMapId,
      mode: selectedMode,
      botDifficulty: selectedBotDifficulty,
      allowBots,
    });
  };

  const handleHostCrossWifi = (roomName: string) => {
    cleanupP2P();
    setErrorMsg(null);
    setConnectingP2P(true);

    const host = new P2PHostSession(
      callsign,
      roomName,
      selectedMapId,
      selectedMode,
      selectedBotDifficulty,
      allowBots,
      (msg) => {
        if (msg.type === 'snapshot') {
          engineRef.current?.handleServerSnapshot(msg.data as WorldSnapshot);
        } else if (msg.type === 'ping_res') {
          engineRef.current?.handlePong(Number(msg.t));
        }
      },
      (_code) => {
        setConnectingP2P(false);
        activeTransportRef.current = host.localTransport;
        setInMatch(true);
        setBuyMenuOpen(false);
        setScoreboardOpen(false);
      },
      (err) => {
        setConnectingP2P(false);
        setErrorMsg(err);
      }
    );
    p2pHostRef.current = host;
  };

  const handleRefreshRooms = () => {
    sendWs({ type: 'list_rooms' });
  };

  const handleLeaveMatch = () => {
    if (document.pointerLockElement) {
      document.exitPointerLock();
    }
    cleanupP2P();
    sendWs({ type: 'leave_room' });
    activeTransportRef.current = null;
    setInMatch(false);
    setBuyMenuOpen(false);
    setScoreboardOpen(false);
    // Remove ?room= param without reloading
    if (window.location.search) {
      window.history.replaceState({}, '', window.location.pathname);
    }
  };

  const handleToggleMuted = () => {
    setMuted((prev) => {
      const next = !prev;
      engineRef.current?.setMuted(next);
      return next;
    });
  };

  const handleToggleBuyMenu = (open?: boolean) => {
    setBuyMenuOpen((prev) => (open !== undefined ? open : !prev));
  };

  const handleSelectLoadout = (primary: WeaponId, secondary: WeaponId) => {
    engineRef.current?.selectLoadout(primary, secondary);
  };

  const handleBuyItem = (
    itemType: 'weapon' | 'kevlar' | 'kevlar_helmet' | 'defuse_kit',
    weaponId?: WeaponId
  ) => {
    engineRef.current?.buyItem(itemType, weaponId);
  };

  const handleUpdateBotSettings = (nextAllowBots: boolean, nextDifficulty: BotDifficulty) => {
    setAllowBots(nextAllowBots);
    setSelectedBotDifficulty(nextDifficulty);
    engineRef.current?.updateBotSettings(nextAllowBots, nextDifficulty);
  };

  const handleResumeLock = () => {
    engineRef.current?.requestPointerLock();
  };

  if (!inMatch) {
    return (
      <>
        <LobbyScreen
          callsign={callsign}
          onCallsignChange={setCallsign}
          selectedMode={selectedMode}
          onSelectMode={handleModeChange}
          selectedMapId={selectedMapId}
          onSelectMap={setSelectedMapId}
          selectedBotDifficulty={selectedBotDifficulty}
          onSelectBotDifficulty={setSelectedBotDifficulty}
          allowBots={allowBots}
          onToggleAllowBots={setAllowBots}
          rooms={rooms}
          connected={connected}
          connectingP2P={connectingP2P}
          errorMsg={errorMsg}
          onQuickPlay={handleQuickPlay}
          onHostCrossWifi={handleHostCrossWifi}
          onCreateServerRoom={handleCreateServerRoom}
          onJoinRoom={(code) => handleJoinRoom(code)}
          onRefreshRooms={handleRefreshRooms}
          onOpenSettings={() => setSettingsOpen(true)}
        />
        {settingsOpen && (
          <SettingsModal
            settings={settings}
            onChange={handleSettingsChange}
            onClose={() => setSettingsOpen(false)}
          />
        )}
      </>
    );
  }

  return (
    <div className="relative w-full h-full bg-[#0b0e14] overflow-hidden">
      <div ref={canvasMountRef} className="w-full h-full" />

      <GameHUD
        hud={hud}
        settings={settings}
        settingsOpen={settingsOpen}
        buyMenuOpen={buyMenuOpen}
        scoreboardOpen={scoreboardOpen}
        muted={muted}
        onToggleMuted={handleToggleMuted}
        onOpenSettings={() => setSettingsOpen(true)}
        onResumeLock={handleResumeLock}
        onToggleBuyMenu={handleToggleBuyMenu}
        onSelectLoadout={handleSelectLoadout}
        onBuyItem={handleBuyItem}
        onUpdateBotSettings={handleUpdateBotSettings}
        onLeaveMatch={handleLeaveMatch}
      />

      {settingsOpen && (
        <SettingsModal
          settings={settings}
          onChange={handleSettingsChange}
          onClose={() => setSettingsOpen(false)}
        />
      )}
    </div>
  );
}
