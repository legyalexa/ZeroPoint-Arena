import React, { useEffect, useState } from 'react';
import {
  Crosshair,
  Play,
  Plus,
  RefreshCw,
  Users,
  Shield,
  ArrowRight,
  Globe,
  Copy,
  Check,
  Sliders,
  MapPin,
  Bomb,
  Swords,
  Bot,
  Download,
} from 'lucide-react';
import { buildPublicInviteUrl } from '../App.tsx';
import { DEFUSAL_MAP_LIST, DM_MAP_LIST, getMapById } from '../shared/mapData.ts';
import type { BotDifficulty, GameMode, MapId, RoomSummary } from '../shared/types.ts';

interface LobbyScreenProps {
  callsign: string;
  onCallsignChange: (val: string) => void;
  selectedMode: GameMode;
  onSelectMode: (mode: GameMode) => void;
  selectedMapId: MapId;
  onSelectMap: (mapId: MapId) => void;
  selectedBotDifficulty: BotDifficulty;
  onSelectBotDifficulty: (diff: BotDifficulty) => void;
  allowBots: boolean;
  onToggleAllowBots: (allow: boolean) => void;
  rooms: RoomSummary[];
  connected: boolean;
  connectingP2P: boolean;
  errorMsg: string | null;
  onQuickPlay: () => void;
  onHostCrossWifi: (roomName: string) => void;
  onCreateServerRoom: (roomName: string) => void;
  onJoinRoom: (codeOrId: string) => void;
  onRefreshRooms: () => void;
  onOpenSettings: () => void;
}

function formatTimer(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${s.toString().padStart(2, '0')}`;
}

export const LobbyScreen: React.FC<LobbyScreenProps> = ({
  callsign,
  onCallsignChange,
  selectedMode,
  onSelectMode,
  selectedMapId,
  onSelectMap,
  selectedBotDifficulty,
  onSelectBotDifficulty,
  allowBots,
  onToggleAllowBots,
  rooms,
  connected,
  connectingP2P,
  errorMsg,
  onQuickPlay,
  onHostCrossWifi,
  onCreateServerRoom,
  onJoinRoom,
  onRefreshRooms,
  onOpenSettings,
}) => {
  const [joinCode, setJoinCode] = useState('');
  const [newRoomName, setNewRoomName] = useState('');
  const [activeTab, setActiveTab] = useState<'play' | 'controls'>('play');
  const [copiedCode, setCopiedCode] = useState<string | null>(null);
  const [downloadSizeMb, setDownloadSizeMb] = useState<string | null>(null);
  const [downloadAvailable, setDownloadAvailable] = useState<boolean>(true);
  const [downloadProgress, setDownloadProgress] = useState<number | null>(null);
  const [downloadError, setDownloadError] = useState<string | null>(null);

  const isDesktopExe =
    window.location.hostname === '127.0.0.1' || window.location.hostname === 'localhost';
  const isDevHost = window.location.hostname.startsWith('ais-dev-');
  const availableMaps = selectedMode === 'defusal' ? DEFUSAL_MAP_LIST : DM_MAP_LIST;

  useEffect(() => {
    if (isDesktopExe) return;
    fetch('/api/download/info')
      .then((r) => (r.ok ? r.json() : null))
      .then((info) => {
        if (!info) return;
        setDownloadAvailable(Boolean(info.available));
        if (typeof info.sizeBytes === 'number' && info.sizeBytes > 0) {
          setDownloadSizeMb(`${(info.sizeBytes / (1024 * 1024)).toFixed(0)} MB`);
        }
      })
      .catch(() => {});
  }, [isDesktopExe]);

  const handleDownloadWindowsZip = async () => {
    if (downloadProgress !== null) return;
    setDownloadError(null);
    setDownloadProgress(0);
    try {
      const infoRes = await fetch('/api/download/info', { cache: 'no-store' });
      if (!infoRes.ok) {
        throw new Error('Could not reach download manifest.');
      }
      const info = (await infoRes.json()) as {
        available: boolean;
        sizeBytes: number;
        chunkSize?: number;
        filename?: string;
      };
      if (!info.available || !info.sizeBytes) {
        throw new Error('Windows package is not available on the server.');
      }
      const total = info.sizeBytes;
      const chunkSize = info.chunkSize || 4 * 1024 * 1024;
      const filename = info.filename || 'ZeroPointArena-Windows.zip';

      const parts: ArrayBuffer[] = [];
      let received = 0;
      for (let offset = 0; offset < total; offset += chunkSize) {
        const len = Math.min(chunkSize, total - offset);
        const res = await fetch(
          `/api/download/windows-chunk?offset=${offset}&length=${len}`,
          { cache: 'no-store' }
        );
        if (!res.ok) {
          throw new Error(`Download failed at byte ${offset} (${res.status}).`);
        }
        const buf = await res.arrayBuffer();
        parts.push(buf);
        received += buf.byteLength;
        setDownloadProgress(Math.min(99, Math.round((received / total) * 100)));
      }

      const blob = new Blob(parts, { type: 'application/zip' });
      const blobUrl = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = blobUrl;
      link.download = filename;
      link.style.display = 'none';
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.setTimeout(() => URL.revokeObjectURL(blobUrl), 15000);
      setDownloadProgress(100);
      window.setTimeout(() => setDownloadProgress(null), 2000);
    } catch (err) {
      setDownloadProgress(null);
      setDownloadError(
        err instanceof Error ? err.message : 'Download failed. Please try again.'
      );
    }
  };

  const copyInvite = (code: string) => {
    const url = buildPublicInviteUrl(code);
    navigator.clipboard?.writeText(url).catch(() => {});
    setCopiedCode(code);
    window.setTimeout(() => setCopiedCode(null), 2000);
  };

  return (
    <div className="w-full h-full bg-[#0b0e14] text-slate-100 flex flex-col overflow-y-auto">
      <header className="w-full border-b border-slate-800/80 px-8 py-4 flex items-center justify-between gap-8 shrink-0">
        <span className="font-display text-2xl font-bold tracking-wider text-white whitespace-nowrap shrink-0">
          ZEROPOINT ARENA
        </span>

        <nav className="flex items-center gap-6 text-sm font-medium text-slate-400">
          <button
            type="button"
            onClick={() => setActiveTab('play')}
            className={`whitespace-nowrap shrink-0 transition-colors pb-0.5 border-b-2 cursor-pointer ${
              activeTab === 'play'
                ? 'text-white border-amber-500'
                : 'border-transparent hover:text-slate-200'
            }`}
          >
            Matchmaking
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('controls')}
            className={`whitespace-nowrap shrink-0 transition-colors pb-0.5 border-b-2 cursor-pointer ${
              activeTab === 'controls'
                ? 'text-white border-amber-500'
                : 'border-transparent hover:text-slate-200'
            }`}
          >
            Mechanics &amp; Controls
          </button>
        </nav>

        <div className="flex items-center gap-3 shrink-0">
          {!isDesktopExe && downloadAvailable && (
            <button
              type="button"
              disabled={downloadProgress !== null}
              onClick={handleDownloadWindowsZip}
              title="Download standalone ZeroPointArena.exe packaged inside ZeroPointArena-Windows.zip"
              className="px-3.5 py-2 bg-emerald-600/20 hover:bg-emerald-600/35 disabled:opacity-75 text-emerald-300 font-medium text-sm rounded border border-emerald-700/70 transition-colors whitespace-nowrap shrink-0 flex items-center gap-2 cursor-pointer"
            >
              <Download className="w-4 h-4 text-emerald-400" />
              <span>
                {downloadProgress !== null
                  ? downloadProgress >= 100
                    ? 'Downloaded .ZIP!'
                    : `Downloading ${downloadProgress}%...`
                  : `Download .EXE (.zip)${downloadSizeMb ? ` · ${downloadSizeMb}` : ''}`}
              </span>
            </button>
          )}
          <button
            type="button"
            onClick={onOpenSettings}
            className="px-3.5 py-2 bg-slate-800 hover:bg-slate-700 text-slate-200 font-medium text-sm rounded border border-slate-700 transition-colors whitespace-nowrap shrink-0 flex items-center gap-2 cursor-pointer"
          >
            <Sliders className="w-4 h-4 text-amber-400" />
            Settings
          </button>
          <button
            type="button"
            disabled={connectingP2P}
            onClick={onQuickPlay}
            className="px-5 py-2 bg-amber-500 hover:bg-amber-400 disabled:opacity-40 text-slate-950 font-semibold text-sm rounded transition-colors whitespace-nowrap shrink-0 flex items-center gap-2 cursor-pointer"
          >
            <Play className="w-4 h-4 fill-current" />
            Instant Match
          </button>
        </div>
      </header>

      {activeTab === 'play' ? (
        <main className="flex-1 max-w-[1220px] w-full mx-auto px-8 py-7 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Left Column: Mode, Operator Setup & Cross-WiFi Hosting */}
          <section className="lg:col-span-5 flex flex-col gap-5">
            <div>
              <p className="text-xs font-mono-num text-amber-400 tracking-wider mb-1">
                {selectedMode === 'defusal'
                  ? '5v5 COMPETITIVE BOMB DEFUSAL · BEST OF 24'
                  : '5:00 FREE-FOR-ALL DEATHMATCH · 6 COMBATANTS'}
              </p>
              <h1 className="font-display text-4xl font-bold tracking-tight text-white leading-tight">
                {selectedMode === 'defusal'
                  ? 'Round-Based Economy & Site Control'
                  : 'Tactical 3D Gunplay, Free Arsenal'}
              </h1>
              <p className="text-sm text-slate-400 mt-2 leading-relaxed">
                Play solo with smart bots or invite friends across any Wi-Fi using a Cross-WiFi Room (
                <span className="font-mono-num text-amber-300">P-XXXX</span>) or a Dedicated Server Room.
              </p>
            </div>

            {isDevHost && (
              <div className="px-4 py-3 bg-sky-950/50 border border-sky-800/70 rounded text-xs text-sky-200 leading-relaxed">
                You are viewing the private Dev URL. To play with friends on another Wi-Fi, click{' '}
                <strong>Host Cross-WiFi Room</strong> and send them the copied{' '}
                <strong>Public Invite Link</strong>.
              </div>
            )}

            {(errorMsg || downloadError) && (
              <div className="px-4 py-3 bg-red-950/60 border border-red-800/80 rounded text-sm text-red-200">
                {downloadError || errorMsg}
              </div>
            )}

            <div className="bg-[#121722] border border-slate-800 rounded-lg p-6 flex flex-col gap-5">
              <div>
                <label className="block text-xs font-medium text-slate-400 mb-1.5">
                  Operator Callsign
                </label>
                <input
                  type="text"
                  maxLength={18}
                  value={callsign}
                  onChange={(e) => onCallsignChange(e.target.value)}
                  placeholder="Enter callsign"
                  className="w-full px-3.5 py-2.5 bg-[#0b0e14] border border-slate-700 rounded text-sm text-white focus:outline-none focus:border-amber-500"
                />
              </div>

              {/* Game Mode Selector */}
              <div>
                <label className="block text-xs font-medium text-slate-400 mb-2">
                  Select Game Mode
                </label>
                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => onSelectMode('deathmatch')}
                    className={`text-left p-3 rounded border transition-colors cursor-pointer ${
                      selectedMode === 'deathmatch'
                        ? 'bg-amber-500/15 border-amber-500 text-white'
                        : 'bg-[#0b0e14] border-slate-800 hover:border-slate-600 text-slate-300'
                    }`}
                  >
                    <div className="flex items-center gap-1.5 font-display text-base font-bold">
                      <Swords className="w-4 h-4 text-amber-400" />
                      Deathmatch
                    </div>
                    <div className="text-[11px] text-slate-400 mt-0.5">
                      5-Min FFA · 6 Players · Free Guns
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => onSelectMode('defusal')}
                    className={`text-left p-3 rounded border transition-colors cursor-pointer ${
                      selectedMode === 'defusal'
                        ? 'bg-amber-500/15 border-amber-500 text-white'
                        : 'bg-[#0b0e14] border-slate-800 hover:border-slate-600 text-slate-300'
                    }`}
                  >
                    <div className="flex items-center gap-1.5 font-display text-base font-bold">
                      <Bomb className="w-4 h-4 text-red-400" />
                      Bomb Defusal
                    </div>
                    <div className="text-[11px] text-slate-400 mt-0.5">
                      5v5 · Best of 24 · Economy
                    </div>
                  </button>
                </div>
              </div>

              {/* Arena Map Selector */}
              <div>
                <label className="flex items-center gap-1.5 text-xs font-medium text-slate-400 mb-2">
                  <MapPin className="w-3.5 h-3.5 text-amber-400" />
                  Select Arena Map
                </label>
                <div className="grid grid-cols-1 gap-2">
                  {availableMaps.map((m) => {
                    const active = selectedMapId === m.id;
                    return (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => onSelectMap(m.id)}
                        className={`text-left px-3.5 py-2.5 rounded border transition-colors cursor-pointer ${
                          active
                            ? 'bg-amber-500/15 border-amber-500 text-white'
                            : 'bg-[#0b0e14] border-slate-800 hover:border-slate-600 text-slate-300'
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <span className="font-display text-base font-bold tracking-wide">
                            {m.name}
                          </span>
                          <span className="text-[11px] font-mono-num text-amber-400">
                            {m.halfX * 2}m × {m.halfZ * 2}m
                          </span>
                        </div>
                        <div className="text-[11px] text-slate-400 mt-0.5">{m.subtitle}</div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Bot Difficulty & Online Bots Toggle */}
              <div className="grid grid-cols-1 gap-3 pt-1">
                <div>
                  <label className="flex items-center justify-between text-xs font-medium text-slate-400 mb-1.5">
                    <span className="flex items-center gap-1.5">
                      <Bot className="w-3.5 h-3.5 text-amber-400" />
                      AI Bot Difficulty ({selectedMode === 'defusal' ? '5v5' : 'FFA'})
                    </span>
                    <button
                      type="button"
                      onClick={() => onToggleAllowBots(!allowBots)}
                      className={`px-2 py-0.5 rounded text-[11px] font-mono-num border cursor-pointer transition-colors ${
                        allowBots
                          ? 'bg-emerald-950/60 border-emerald-700/80 text-emerald-300'
                          : 'bg-red-950/60 border-red-700/80 text-red-300'
                      }`}
                    >
                      {allowBots ? 'Bots: Enabled' : 'Bots: Removed (Humans Only)'}
                    </button>
                  </label>
                  <div className="grid grid-cols-3 gap-2">
                    {(['easy', 'medium', 'hard'] as BotDifficulty[]).map((diff) => {
                      const active = selectedBotDifficulty === diff;
                      return (
                        <button
                          key={diff}
                          type="button"
                          disabled={!allowBots}
                          onClick={() => onSelectBotDifficulty(diff)}
                          className={`py-2 px-2 rounded border text-xs font-mono-num font-bold uppercase transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                            active
                              ? 'bg-amber-500/18 border-amber-500 text-amber-300'
                              : 'bg-[#0b0e14] border-slate-800 hover:border-slate-600 text-slate-400'
                          }`}
                        >
                          {diff}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              <button
                type="button"
                disabled={connectingP2P}
                onClick={onQuickPlay}
                className="w-full py-3 px-4 bg-amber-500 hover:bg-amber-400 disabled:opacity-40 text-slate-950 font-bold text-sm rounded transition-colors flex items-center justify-center gap-2 cursor-pointer"
              >
                <Crosshair className="w-4 h-4" />
                Deploy {selectedMode === 'defusal' ? '5v5 Defusal' : 'FFA Match'} ({getMapById(selectedMapId).name})
              </button>

              <div className="h-px bg-slate-800" />

              {/* Host Online Room */}
              <div className="flex flex-col gap-2.5">
                <label className="text-xs font-medium text-slate-400">
                  Host Online Room for Friends
                </label>
                <input
                  type="text"
                  maxLength={24}
                  value={newRoomName}
                  onChange={(e) => setNewRoomName(e.target.value)}
                  placeholder="Room name (optional)"
                  className="w-full px-3 py-2 bg-[#0b0e14] border border-slate-700 rounded text-sm text-white focus:outline-none focus:border-amber-500"
                />
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <button
                    type="button"
                    disabled={connectingP2P}
                    onClick={() => onHostCrossWifi(newRoomName)}
                    className="px-3.5 py-2.5 bg-sky-600 hover:bg-sky-500 disabled:opacity-40 text-white text-xs font-semibold rounded transition-colors flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer"
                  >
                    <Globe className="w-3.5 h-3.5" />
                    {connectingP2P ? 'Starting...' : 'Host Cross-WiFi Room'}
                  </button>
                  <button
                    type="button"
                    disabled={!connected || connectingP2P}
                    onClick={() => onCreateServerRoom(newRoomName)}
                    className="px-3.5 py-2.5 bg-slate-800 hover:bg-slate-700 disabled:opacity-40 text-white text-xs font-semibold rounded border border-slate-700 transition-colors flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Host Server Room
                  </button>
                </div>
              </div>

              <div className="h-px bg-slate-800" />

              {/* Join by Room Code */}
              <div className="flex flex-col gap-2">
                <label className="text-xs font-medium text-slate-400">
                  Join via Room Code (e.g. P-A7K2 or VX9F)
                </label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    maxLength={8}
                    value={joinCode}
                    onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                    placeholder="P-XXXX or XXXX"
                    className="flex-1 px-3 py-2 bg-[#0b0e14] border border-slate-700 rounded text-sm font-mono-num uppercase tracking-widest text-white focus:outline-none focus:border-amber-500"
                  />
                  <button
                    type="button"
                    disabled={connectingP2P || joinCode.trim().length < 2}
                    onClick={() => onJoinRoom(joinCode)}
                    className="px-4 py-2 bg-slate-800 hover:bg-slate-700 disabled:opacity-40 text-white text-sm font-medium rounded border border-slate-700 transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    {connectingP2P ? 'Joining...' : 'Join'}
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>
          </section>

          {/* Right Column: Live Server Browser */}
          <section className="lg:col-span-7 bg-[#121722] border border-slate-800 rounded-lg p-6 flex flex-col gap-4">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="font-display text-2xl font-semibold text-white">
                  Active Server Browser
                </h2>
                <p className="text-xs text-slate-400 mt-0.5">
                  Copy any room&apos;s Invite Link to let friends on other Wi-Fi networks auto-join.
                </p>
              </div>
              <button
                type="button"
                onClick={onRefreshRooms}
                className="px-3 py-1.5 text-xs font-medium text-slate-300 bg-slate-800 hover:bg-slate-700 border border-slate-700 rounded flex items-center gap-1.5 cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                Refresh
              </button>
            </div>

            <div className="border border-slate-800 rounded overflow-hidden">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="bg-[#0e131d] border-b border-slate-800 text-xs text-slate-400">
                    <th className="py-2.5 px-3 font-medium">Code</th>
                    <th className="py-2.5 px-3 font-medium">Arena Name</th>
                    <th className="py-2.5 px-3 font-medium">Mode / Map</th>
                    <th className="py-2.5 px-3 font-medium">Slots</th>
                    <th className="py-2.5 px-3 font-medium">Status</th>
                    <th className="py-2.5 px-3 font-medium text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/80">
                  {rooms.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-8 text-center text-slate-500 text-sm">
                        {connected ? 'No active server rooms found.' : 'Connecting to 64Hz server...'}
                      </td>
                    </tr>
                  ) : (
                    rooms.map((room) => (
                      <tr key={room.id} className="hover:bg-slate-800/35 transition-colors">
                        <td className="py-3 px-3 font-mono-num font-bold text-amber-400">
                          {room.code}
                        </td>
                        <td className="py-3 px-3 font-medium text-slate-200">{room.name}</td>
                        <td className="py-3 px-3 text-xs text-slate-300">
                          <span
                            className={`inline-block mr-1.5 px-1.5 py-0.5 rounded font-mono-num text-[10px] font-bold ${
                              room.mode === 'defusal'
                                ? 'bg-red-950/80 text-red-300 border border-red-800/70'
                                : 'bg-amber-950/70 text-amber-300 border border-amber-800/70'
                            }`}
                          >
                            {room.mode === 'defusal' ? '5v5' : 'FFA'}
                          </span>
                          {getMapById(room.mapId).name}
                        </td>
                        <td className="py-3 px-3 font-mono-num text-slate-300 text-xs">
                          <div className="inline-flex items-center gap-1.5">
                            <Users className="w-3.5 h-3.5 text-slate-400" />
                            <span>
                              {room.humanCount}H/{room.botCount}B ({room.maxPlayers})
                            </span>
                            <span className="text-[10px] px-1 py-0.5 rounded bg-slate-800 text-slate-300">
                              {room.allowBots ? room.botDifficulty.toUpperCase() : 'NO BOTS'}
                            </span>
                          </div>
                        </td>
                        <td className="py-3 px-3 font-mono-num text-slate-300 text-xs">
                          {room.mode === 'defusal'
                            ? `${room.attackerScore ?? 0}-${room.defenderScore ?? 0} · ${room.phase}`
                            : formatTimer(room.timeRemaining)}
                        </td>
                        <td className="py-3 px-3 text-right flex items-center justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => copyInvite(room.code)}
                            title="Copy Public Invite Link"
                            className="px-2.5 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs rounded border border-slate-700 transition-colors cursor-pointer flex items-center gap-1"
                          >
                            {copiedCode === room.code ? (
                              <Check className="w-3.5 h-3.5 text-emerald-400" />
                            ) : (
                              <Copy className="w-3.5 h-3.5" />
                            )}
                          </button>
                          <button
                            type="button"
                            disabled={!connected || room.humanCount >= room.maxPlayers}
                            onClick={() => onJoinRoom(room.id)}
                            className="px-3.5 py-1.5 bg-slate-800 hover:bg-amber-500 hover:text-slate-950 disabled:opacity-40 text-white text-xs font-semibold rounded border border-slate-700 transition-colors cursor-pointer"
                          >
                            {room.humanCount >= room.maxPlayers ? 'Full' : 'Join'}
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-3 border-t border-slate-800/80 text-xs">
              <div className="bg-[#0e131d] border border-slate-800/80 rounded p-3.5">
                <div className="font-semibold text-amber-400 mb-1">Deathmatch (5-Min FFA)</div>
                <p className="text-slate-400 leading-relaxed">
                  Free loadout anytime, +25 HP &amp; full magazine on kill, automatic Kevlar + Helmet, 1.5s respawns with 7s spawn protection.
                </p>
              </div>
              <div className="bg-[#0e131d] border border-slate-800/80 rounded p-3.5">
                <div className="font-semibold text-red-400 mb-1">5v5 Bomb Defusal</div>
                <p className="text-slate-400 leading-relaxed">
                  Best of 24 rounds (halftime swap after R12). Start with $800, earn cash per kill &amp; round, buy armor/kits, and plant/defuse on Sites A &amp; B.
                </p>
              </div>
            </div>
          </section>
        </main>
      ) : (
        <main className="flex-1 max-w-[1100px] w-full mx-auto px-8 py-8 grid grid-cols-1 md:grid-cols-2 gap-8">
          <section className="bg-[#121722] border border-slate-800 rounded-lg p-6">
            <h2 className="font-display text-2xl font-bold text-white mb-4">
              Controls &amp; Keybindings
            </h2>
            <dl className="divide-y divide-slate-800 text-sm">
              {[
                ['W A S D', 'Move (tap opposite key to counter-strafe to instant accuracy)'],
                ['Left Shift (Hold)', 'Silent Walk (zero footstep audio emitted)'],
                ['Left Ctrl / C', 'Crouch (tighter spread & smaller hitbox)'],
                ['Space', 'Jump'],
                ['Left Click', 'Fire weapon (or hold to plant Bomb when Slot 4 is equipped)'],
                ['Right Click', 'Scoped Zoom (Longbow-50, Pathfinder-7, Valkyrie-556)'],
                ['E (Hold)', 'Plant Bomb at Site A/B (3.5s) or Defuse Bomb (10s / 5s w/ Kit)'],
                ['G', 'Drop active weapon (or drop Bomb if Slot 4 equipped)'],
                ['R', 'Reload active weapon'],
                ['1 / 2 / 3 / 4', 'Primary / Secondary Pistol / Combat Knife / Bomb'],
                ['B', 'Open Free Loadout (DM) or Economy Buy Menu (Defusal)'],
                ['Tab (Hold)', 'View Live Scoreboard'],
              ].map(([key, desc]) => (
                <div key={key} className="py-2 flex justify-between gap-4">
                  <dt className="font-mono-num text-amber-400 font-semibold shrink-0">{key}</dt>
                  <dd className="text-slate-300 text-right">{desc}</dd>
                </div>
              ))}
            </dl>
          </section>

          <section className="bg-[#121722] border border-slate-800 rounded-lg p-6 flex flex-col gap-4">
            <h2 className="font-display text-2xl font-bold text-white">
              Core Tactical Mechanics
            </h2>
            <div className="space-y-3 text-sm text-slate-300 leading-relaxed">
              <p>
                <strong className="text-white">Precision Hip-Fire &amp; Counter-Strafing:</strong>{' '}
                Bullets land dead-center only when stationary or crouching. Tap the opposite strafe key to brake instantly before firing.
              </p>
              <p>
                <strong className="text-white">18-Weapon Arsenal &amp; Economy:</strong> In Bomb Defusal, shotguns pay $900/kill, SMGs pay $600/kill, rifles/pistols pay $300/kill, heavy snipers pay $100/kill, and knives pay $1,500/kill.
              </p>
              <p>
                <strong className="text-white">Wallbangs:</strong> Assault rifles, high-caliber pistols, and sniper rifles penetrate wood crates, Mid Doors, and plaster panels at reduced damage.
              </p>
              <p>
                <strong className="text-white">Armor &amp; Defuse Kit:</strong> Kevlar ($650) reduces body damage and aim-punch; Helmet ($1,000 total) prevents one-tap pistol deaths; Defuse Kit ($400) halves defuse time to 5s.
              </p>
            </div>
          </section>
        </main>
      )}
    </div>
  );
};
