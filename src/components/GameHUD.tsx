import React, { useState } from 'react';
import {
  Shield,
  Volume2,
  VolumeX,
  LogOut,
  Crosshair,
  Copy,
  Check,
  Sliders,
  Bomb,
  Wrench,
  Bot,
} from 'lucide-react';
import { buildPublicInviteUrl } from '../App.tsx';
import type { HudState } from '../game/GameEngine.ts';
import type { GameSettings } from '../game/settings.ts';
import { getMapById } from '../shared/mapData.ts';
import type { BotDifficulty, CombatantNetState, WeaponId } from '../shared/types.ts';
import {
  DEFUSE_KIT_PRICE,
  HELMET_UPGRADE_PRICE,
  KEVLAR_HELMET_PRICE,
  KEVLAR_PRICE,
  PRIMARY_WEAPONS,
  SECONDARY_WEAPONS,
  WEAPONS,
} from '../shared/weapons.ts';

interface GameHUDProps {
  hud: HudState | null;
  settings: GameSettings;
  settingsOpen: boolean;
  buyMenuOpen: boolean;
  scoreboardOpen: boolean;
  muted: boolean;
  onToggleMuted: () => void;
  onOpenSettings: () => void;
  onResumeLock: () => void;
  onToggleBuyMenu: (open?: boolean) => void;
  onSelectLoadout: (primary: WeaponId, secondary: WeaponId) => void;
  onBuyItem: (
    itemType: 'weapon' | 'kevlar' | 'kevlar_helmet' | 'defuse_kit',
    weaponId?: WeaponId
  ) => void;
  onUpdateBotSettings: (allowBots: boolean, difficulty: BotDifficulty) => void;
  onLeaveMatch: () => void;
}

function formatClock(seconds: number): string {
  const s = Math.max(0, Math.ceil(seconds));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${m}:${rem.toString().padStart(2, '0')}`;
}

const BUY_GROUPS: { title: string; ids: WeaponId[] }[] = [
  { title: 'PISTOLS [SLOT 2]', ids: SECONDARY_WEAPONS },
  { title: 'SMGs [SLOT 1]', ids: ['mac11', 'viper9', 'p90pro'] },
  { title: 'SHOTGUNS & HEAVY [SLOT 1]', ids: ['breacher12', 'auto12', 'titan55'] },
  { title: 'ASSAULT RIFLES [SLOT 1]', ids: ['kestrel15', 'vanguard47', 'phantomM4', 'vector556'] },
  { title: 'SNIPERS [SLOT 1]', ids: ['scout7', 'longbow50'] },
];

export const GameHUD: React.FC<GameHUDProps> = ({
  hud,
  settings,
  settingsOpen,
  buyMenuOpen,
  scoreboardOpen,
  muted,
  onToggleMuted,
  onOpenSettings,
  onResumeLock,
  onToggleBuyMenu,
  onSelectLoadout,
  onBuyItem,
  onUpdateBotSettings,
  onLeaveMatch,
}) => {
  const [copied, setCopied] = useState(false);

  if (!hud) {
    return (
      <div className="fixed inset-0 bg-[#0b0e14]/90 flex items-center justify-center z-20">
        <div className="text-center">
          <div className="font-display text-2xl font-bold text-white tracking-wider">
            CONNECTING TO ARENA
          </div>
          <p className="text-sm text-slate-400 mt-1">Synchronizing 64Hz world state...</p>
        </div>
      </div>
    );
  }

  const sortCombatants = (list: CombatantNetState[]) =>
    [...list].sort((a, b) => {
      if (b.kills !== a.kills) return b.kills - a.kills;
      if (a.deaths !== b.deaths) return a.deaths - b.deaths;
      return b.assists - a.assists;
    });

  const sortedPlayers = sortCombatants(hud.combatants);
  const attackersList = sortCombatants(hud.combatants.filter((c) => c.team === 'attackers'));
  const defendersList = sortCombatants(hud.combatants.filter((c) => c.team === 'defenders'));

  const leader = sortedPlayers[0];
  const yourRank = sortedPlayers.findIndex((p) => p.id === hud.youId) + 1;

  const showHitMarker = hud.hitMarker !== null;
  const spec = WEAPONS[hud.activeWeapon];
  const holdingBomb = hud.activeSlot === 4 && hud.hasBomb;
  const ch = settings.crosshair;
  const effectiveGap = ch.dynamic
    ? Math.max(0, hud.crosshairSpreadPx + (ch.gap - 4))
    : ch.gap;
  const activeMap = getMapById(hud.mapId);

  const isDefusal = hud.mode === 'defusal';
  const bombPlanted = hud.bomb?.status === 'planted';
  const canBuyNow =
    !isDefusal ||
    hud.roundPhase === 'freeze' ||
    (hud.roundPhase === 'live' && 115 - hud.timeRemaining <= 15);

  return (
    <div className="fixed inset-0 pointer-events-none select-none z-10 overflow-hidden">
      {/* 2-Stage Sniper Scope Overlay */}
      {hud.alive && hud.scopeStage > 0 && (
        <div className="fixed inset-0 pointer-events-none flex items-center justify-center">
          <div
            className="w-full h-full"
            style={{
              background:
                'radial-gradient(circle at center, transparent 34%, rgba(5, 7, 11, 0.98) 35%)',
            }}
          />
          <div className="absolute inset-x-0 top-1/2 h-px bg-black/90" />
          <div className="absolute inset-y-0 left-1/2 w-px bg-black/90" />
          <div className="absolute w-1.5 h-1.5 rounded-full bg-red-500" />
          <div className="absolute bottom-[28%] font-mono-num text-xs text-amber-400 bg-black/75 px-2 py-0.5 rounded">
            ZOOM {hud.scopeStage === 2 ? '8X' : '3X'}
          </div>
        </div>
      )}

      {/* Customizable Tactical Crosshair */}
      {hud.alive && hud.scopeStage === 0 && !buyMenuOpen && !settingsOpen && (
        <div className="fixed inset-0 flex items-center justify-center pointer-events-none">
          <div className="relative w-0 h-0">
            {ch.dot && (
              <div
                className="absolute -translate-x-1/2 -translate-y-1/2 rounded-full"
                style={{
                  width: `${Math.max(2, ch.thickness)}px`,
                  height: `${Math.max(2, ch.thickness)}px`,
                  backgroundColor: ch.color,
                  opacity: !ch.dynamic || hud.isCounterStrafedAccurate ? 1 : 0.65,
                  boxShadow: '0 0 2px rgba(0,0,0,0.9)',
                }}
              />
            )}
            <div
              className="absolute -translate-x-1/2"
              style={{
                width: `${ch.thickness}px`,
                height: `${ch.size}px`,
                bottom: `${effectiveGap}px`,
                backgroundColor: ch.color,
                boxShadow: '0 0 2px rgba(0,0,0,0.9)',
              }}
            />
            <div
              className="absolute -translate-x-1/2"
              style={{
                width: `${ch.thickness}px`,
                height: `${ch.size}px`,
                top: `${effectiveGap}px`,
                backgroundColor: ch.color,
                boxShadow: '0 0 2px rgba(0,0,0,0.9)',
              }}
            />
            <div
              className="absolute -translate-y-1/2"
              style={{
                width: `${ch.size}px`,
                height: `${ch.thickness}px`,
                right: `${effectiveGap}px`,
                backgroundColor: ch.color,
                boxShadow: '0 0 2px rgba(0,0,0,0.9)',
              }}
            />
            <div
              className="absolute -translate-y-1/2"
              style={{
                width: `${ch.size}px`,
                height: `${ch.thickness}px`,
                left: `${effectiveGap}px`,
                backgroundColor: ch.color,
                boxShadow: '0 0 2px rgba(0,0,0,0.9)',
              }}
            />

            {showHitMarker && hud.hitMarker && (
              <div
                key={hud.hitMarker.seq}
                className={`absolute -translate-x-1/2 -translate-y-1/2 w-6 h-6 transition-opacity duration-150 ${
                  hud.hitMarker.killed
                    ? 'text-red-500'
                    : hud.hitMarker.headshot
                    ? 'text-amber-400'
                    : 'text-white'
                }`}
              >
                <svg viewBox="0 0 24 24" className="w-full h-full stroke-current" strokeWidth="2.5">
                  <line x1="4" y1="4" x2="9" y2="9" />
                  <line x1="20" y1="4" x2="15" y2="9" />
                  <line x1="4" y1="20" x2="9" y2="15" />
                  <line x1="20" y1="20" x2="15" y2="15" />
                </svg>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Top Center Header: Deathmatch vs Bomb Defusal */}
      <div className="fixed top-3 left-1/2 -translate-x-1/2 flex flex-col items-center gap-1.5">
        {isDefusal ? (
          <div className="bg-[#0b0e14]/90 border border-slate-700/80 px-5 py-1.5 rounded flex items-center gap-5">
            <div className="flex items-center gap-2">
              <span className="text-[11px] font-mono-num text-amber-400 font-bold">ATK</span>
              <span className="font-mono-num text-2xl font-bold text-amber-300">
                {hud.attackerScore ?? 0}
              </span>
            </div>

            <div className="text-center min-w-[116px]">
              <div className="text-[10px] font-mono-num text-slate-400">
                ROUND {hud.roundNumber ?? 1}/{hud.maxRounds ?? 24} ·{' '}
                <span className="text-amber-400">{hud.roomCode}</span>
              </div>
              {bombPlanted ? (
                <div className="font-mono-num text-xl font-bold text-red-400 flex items-center justify-center gap-1.5 animate-pulse">
                  <Bomb className="w-4 h-4" />
                  SITE {hud.bomb?.site} · {hud.bomb?.detonationTimer.toFixed(1)}s
                </div>
              ) : (
                <div
                  className={`font-mono-num text-2xl font-bold tracking-wider leading-tight ${
                    hud.roundPhase === 'freeze'
                      ? 'text-sky-300'
                      : hud.timeRemaining <= 20
                      ? 'text-red-400'
                      : 'text-white'
                  }`}
                >
                  {formatClock(hud.timeRemaining)}
                </div>
              )}
            </div>

            <div className="flex items-center gap-2">
              <span className="font-mono-num text-2xl font-bold text-sky-300">
                {hud.defenderScore ?? 0}
              </span>
              <span className="text-[11px] font-mono-num text-sky-400 font-bold">DEF</span>
            </div>
          </div>
        ) : (
          <div className="bg-[#0b0e14]/88 border border-slate-700/80 px-5 py-1.5 rounded flex items-center gap-5">
            <div className="text-xs font-mono-num text-slate-400">
              {activeMap.name.toUpperCase()} ·{' '}
              <span className="text-amber-400 font-bold">{hud.roomCode}</span>
            </div>
            <div
              className={`font-mono-num text-2xl font-bold tracking-wider ${
                hud.timeRemaining <= 30 ? 'text-red-400' : 'text-white'
              }`}
            >
              {formatClock(hud.timeRemaining)}
            </div>
            <div className="text-xs font-mono-num text-slate-300">
              #{yourRank}/{hud.combatants.length} · TOP {leader ? `${leader.kills}K` : '0K'}
            </div>
          </div>
        )}

        {/* Location Callout & Team Badge */}
        {isDefusal && hud.callout && (
          <div className="bg-[#0b0e14]/80 border border-slate-800 px-3 py-0.5 rounded text-[11px] font-mono-num text-slate-300 flex items-center gap-2">
            <span className={hud.team === 'attackers' ? 'text-amber-400' : 'text-sky-400'}>
              {hud.team === 'attackers' ? 'ATTACKER' : 'DEFENDER'}
            </span>
            <span>·</span>
            <span>{hud.callout.toUpperCase()}</span>
          </div>
        )}

        {isDefusal && hud.roundPhase === 'freeze' && (
          <div className="bg-sky-950/90 border border-sky-500/70 px-4 py-1 rounded text-xs font-mono-num text-sky-200">
            FREEZE TIME · PRESS [B] TO BUY WEAPONS &amp; ARMOR · {Math.ceil(hud.timeRemaining)}s
          </div>
        )}

        {!isDefusal && hud.alive && hud.spawnProtection > 0 && (
          <div className="bg-sky-950/90 border border-sky-500/70 px-3.5 py-1 rounded text-xs font-mono-num text-sky-200">
            SPAWN PROTECTION · {hud.spawnProtection.toFixed(1)}s · MOVE OR FIRE TO ENGAGE · [B] LOADOUT
          </div>
        )}
      </div>

      {/* Top Right: Live Kill Feed */}
      <div className="fixed top-3 right-4 flex flex-col items-end gap-1.5 max-w-sm">
        {hud.killFeed.map((kf) => (
          <div
            key={kf.id}
            className="bg-[#0b0e14]/85 border border-slate-800 px-3 py-1 rounded text-xs flex items-center gap-2 font-mono-num"
          >
            <span
              className={
                kf.killerId === hud.youId
                  ? 'text-amber-400 font-bold'
                  : kf.killerTeam === 'attackers'
                  ? 'text-amber-200'
                  : kf.killerTeam === 'defenders'
                  ? 'text-sky-300'
                  : 'text-slate-100'
              }
            >
              {kf.killerName}
            </span>
            <span className="text-slate-400">
              [{WEAPONS[kf.weapon].shortName}
              {kf.wallbang ? '·WB' : ''}
              {kf.headshot ? '·HS' : ''}]
            </span>
            <span
              className={
                kf.victimId === hud.youId
                  ? 'text-red-400 font-bold'
                  : kf.victimTeam === 'attackers'
                  ? 'text-amber-200'
                  : kf.victimTeam === 'defenders'
                  ? 'text-sky-300'
                  : 'text-slate-300'
              }
            >
              {kf.victimName}
            </span>
          </div>
        ))}
      </div>

      {/* Bomb Plant / Defuse Progress Bar & Context Prompts */}
      {hud.alive && hud.phase === 'playing' && (
        <div className="fixed bottom-32 left-1/2 -translate-x-1/2 flex flex-col items-center gap-2">
          {hud.plantingProgress > 0 && (
            <div className="w-72 bg-[#0b0e14]/92 border border-red-500/80 rounded p-2.5 text-center">
              <div className="text-xs font-mono-num font-bold text-red-300 mb-1.5">
                PLANTING BOMB AT SITE {hud.inBombSite ?? ''}...
              </div>
              <div className="w-full h-2 bg-slate-800 rounded overflow-hidden">
                <div
                  className="h-full bg-red-500 transition-all duration-75"
                  style={{ width: `${Math.min(100, hud.plantingProgress * 100)}%` }}
                />
              </div>
            </div>
          )}

          {hud.defusingProgress > 0 && (
            <div className="w-72 bg-[#0b0e14]/92 border border-sky-500/80 rounded p-2.5 text-center">
              <div className="text-xs font-mono-num font-bold text-sky-300 mb-1.5">
                DEFUSING BOMB {hud.hasDefuseKit ? '(5s KIT)' : '(10s)'}...
              </div>
              <div className="w-full h-2 bg-slate-800 rounded overflow-hidden">
                <div
                  className="h-full bg-sky-400 transition-all duration-75"
                  style={{ width: `${Math.min(100, hud.defusingProgress * 100)}%` }}
                />
              </div>
            </div>
          )}

          {hud.plantingProgress === 0 &&
            hud.defusingProgress === 0 &&
            isDefusal &&
            hud.roundPhase === 'live' && (
              <>
                {hud.team === 'attackers' &&
                  hud.hasBomb &&
                  hud.inBombSite &&
                  hud.bomb?.status === 'carried' && (
                    <div className="bg-[#0b0e14]/90 border border-amber-500/70 px-3.5 py-1 rounded text-xs font-mono-num text-amber-200">
                      HOLD [E] OR EQUIP [4] + CLICK TO PLANT BOMB AT SITE {hud.inBombSite}
                    </div>
                  )}
                {hud.team === 'defenders' && hud.nearPlantedBomb && hud.bomb?.status === 'planted' && (
                  <div className="bg-[#0b0e14]/90 border border-sky-500/70 px-3.5 py-1 rounded text-xs font-mono-num text-sky-200">
                    HOLD [E] TO DEFUSE BOMB ({hud.hasDefuseKit ? '5.0s WITH KIT' : '10.0s'})
                  </div>
                )}
                {hud.nearDroppedWeapon && (
                  <div className="bg-[#0b0e14]/85 border border-slate-700 px-3 py-1 rounded text-[11px] font-mono-num text-slate-300">
                    WALK OVER TO PICK UP {WEAPONS[hud.nearDroppedWeapon].name.toUpperCase()}
                  </div>
                )}
              </>
            )}
        </div>
      )}

      {/* Round Result Banner (Bomb Defusal) */}
      {isDefusal && hud.roundPhase === 'round_end' && hud.roundResultBanner && (
        <div className="fixed inset-x-0 top-1/4 flex justify-center">
          <div className="bg-[#0b0e14]/94 border border-slate-600 px-8 py-4 rounded-lg text-center shadow-2xl">
            <div
              className={`font-display text-3xl font-bold tracking-wide ${
                hud.roundResultBanner.winnerTeam === 'attackers'
                  ? 'text-amber-400'
                  : 'text-sky-400'
              }`}
            >
              {hud.roundResultBanner.winnerTeam === 'attackers'
                ? 'ATTACKERS WIN THE ROUND'
                : 'DEFENDERS WIN THE ROUND'}
            </div>
            <div className="font-mono-num text-xs text-slate-200 mt-1">
              {hud.roundResultBanner.reason}
            </div>
            <div className="font-mono-num text-[11px] text-emerald-400 mt-1">
              {hud.roundResultBanner.rewardText}
            </div>
          </div>
        </div>
      )}

      {/* Bottom Left: Health, Armor, Cash, Kit & Bomb Badges */}
      <div className="fixed bottom-4 left-4 flex flex-col gap-2">
        {isDefusal && (
          <div className="bg-[#0b0e14]/88 border border-slate-800 px-4 py-1.5 rounded flex items-center gap-4">
            <span className="font-mono-num text-xl font-bold text-emerald-400">
              ${hud.cash.toLocaleString()}
            </span>
            {hud.hasDefuseKit && (
              <span className="text-[11px] font-mono-num text-sky-300 flex items-center gap-1">
                <Wrench className="w-3 h-3" />
                DEFUSE KIT
              </span>
            )}
            {hud.hasBomb && (
              <span className="text-[11px] font-mono-num text-red-400 flex items-center gap-1 font-bold">
                <Bomb className="w-3 h-3" />
                [4] BOMB CARRIER
              </span>
            )}
          </div>
        )}

        <div className="bg-[#0b0e14]/88 border border-slate-800 px-4 py-2.5 rounded flex items-center gap-6">
          <div>
            <div className="text-[11px] font-medium text-slate-400">HEALTH</div>
            <div
              className={`font-mono-num text-3xl font-bold leading-none mt-0.5 ${
                hud.health <= 25 ? 'text-red-400' : 'text-white'
              }`}
            >
              {hud.health}
            </div>
          </div>
          <div className="w-px h-8 bg-slate-800" />
          <div>
            <div className="text-[11px] font-medium text-slate-400 flex items-center gap-1">
              <Shield className="w-3 h-3 text-sky-400" />
              {hud.armor > 0 ? (hud.hasHelmet ? 'KEVLAR + HELMET' : 'KEVLAR VEST') : 'NO ARMOR'}
            </div>
            <div
              className={`font-mono-num text-3xl font-bold leading-none mt-0.5 ${
                hud.armor > 0 ? 'text-sky-300' : 'text-slate-500'
              }`}
            >
              {hud.armor}
            </div>
          </div>
        </div>
      </div>

      {/* Bottom Right: Weapon, Ammo, Ping, Slots */}
      <div className="fixed bottom-4 right-4 bg-[#0b0e14]/88 border border-slate-800 px-4 py-2.5 rounded flex items-center gap-6">
        <div className="text-right">
          <div className="text-[11px] font-mono-num text-slate-400">
            [1] {hud.primaryWeapon ? WEAPONS[hud.primaryWeapon].shortName : 'EMPTY'} · [2]{' '}
            {WEAPONS[hud.secondaryWeapon].shortName} · [3] KNIFE
            {hud.hasBomb ? ' · [4] BOMB' : ''}
            {isDefusal ? ' · [G] DROP' : ''}
          </div>
          <div className="font-display text-xl font-bold text-white tracking-wide mt-0.5">
            {holdingBomb ? 'C4 EXPLOSIVE CHARGE' : spec.name}
          </div>
        </div>
        <div className="w-px h-8 bg-slate-800" />
        <div className="text-right min-w-[78px]">
          <div className="text-[11px] font-mono-num text-slate-400">
            {hud.reloading ? 'RELOADING...' : `PING ${hud.ping}ms`}
          </div>
          <div className="font-mono-num text-3xl font-bold leading-none mt-0.5 text-amber-400">
            {holdingBomb || spec.category === 'melee' ? '∞' : `${hud.ammoInMag}`}
            {!holdingBomb && spec.category !== 'melee' && (
              <span className="text-sm text-slate-400 font-normal"> / {hud.magSize}</span>
            )}
          </div>
        </div>
      </div>

      {/* Deathmatch Respawn Delay OR Defusal Spectate Banner */}
      {!hud.alive && hud.phase === 'playing' && (!isDefusal || hud.roundPhase === 'live') && (
        <div className="fixed inset-x-0 top-1/3 flex justify-center">
          <div className="bg-[#0b0e14]/92 border border-red-900/70 px-6 py-3 rounded text-center">
            <div className="font-display text-2xl font-bold text-red-400">ELIMINATED</div>
            <div className="font-mono-num text-sm text-slate-300 mt-0.5">
              {isDefusal
                ? 'Next round begins after round resolution'
                : `Respawning in ${Math.max(0.1, hud.respawnTimer).toFixed(1)}s`}
            </div>
          </div>
        </div>
      )}

      {/* Tab Scoreboard Modal */}
      {(scoreboardOpen || hud.phase === 'ended') && (
        <div className="fixed inset-0 bg-[#0b0e14]/88 flex items-center justify-center z-30 pointer-events-auto p-4">
          <div className="w-full max-w-4xl bg-[#121722] border border-slate-700 rounded-lg p-6 max-h-[88vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h2 className="font-display text-3xl font-bold text-white">
                  {hud.phase === 'ended' ? 'MATCH COMPLETE' : hud.roomName}
                </h2>
                <p className="text-xs font-mono-num text-slate-400 mt-0.5">
                  {hud.phase === 'ended'
                    ? isDefusal
                      ? `${
                          hud.winnerTeam === 'attackers'
                            ? 'ATTACKERS VICTORY'
                            : hud.winnerTeam === 'defenders'
                            ? 'DEFENDERS VICTORY'
                            : 'MATCH DRAW'
                        } (${hud.attackerScore ?? 0} - ${hud.defenderScore ?? 0}) · Next match in ${Math.ceil(
                          hud.intermissionRemaining
                        )}s`
                      : `Winner: ${
                          hud.combatants.find((c) => c.id === hud.winnerId)?.name ?? 'N/A'
                        } · Next match in ${Math.ceil(hud.intermissionRemaining)}s`
                    : `${activeMap.name} · ${
                        isDefusal ? '5v5 Bomb Defusal' : 'Free-For-All Deathmatch'
                      } · Room ${hud.roomCode}`}
                </p>
              </div>
              {hud.phase === 'ended' && (
                <button
                  type="button"
                  onClick={onLeaveMatch}
                  className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-white rounded border border-slate-700 cursor-pointer"
                >
                  Return to Lobby
                </button>
              )}
            </div>

            {isDefusal ? (
              <div className="grid grid-cols-1 gap-5">
                {[
                  {
                    label: `ATTACKERS (${hud.attackerScore ?? 0})`,
                    color: 'text-amber-400',
                    list: attackersList,
                  },
                  {
                    label: `DEFENDERS (${hud.defenderScore ?? 0})`,
                    color: 'text-sky-400',
                    list: defendersList,
                  },
                ].map((group) => (
                  <div key={group.label}>
                    <div className={`font-display text-lg font-bold mb-1.5 ${group.color}`}>
                      {group.label}
                    </div>
                    <table className="w-full text-left border-collapse text-sm">
                      <thead>
                        <tr className="border-b border-slate-800 text-xs text-slate-400 font-mono-num">
                          <th className="py-1.5 px-2.5">Operator</th>
                          <th className="py-1.5 px-2.5 text-right">Status</th>
                          <th className="py-1.5 px-2.5 text-right">Cash</th>
                          <th className="py-1.5 px-2.5 text-right">K</th>
                          <th className="py-1.5 px-2.5 text-right">D</th>
                          <th className="py-1.5 px-2.5 text-right">A</th>
                          <th className="py-1.5 px-2.5 text-right">HS%</th>
                          <th className="py-1.5 px-2.5 text-right">Ping</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-800/60 font-mono-num">
                        {group.list.map((p) => {
                          const hsPct = p.kills > 0 ? Math.round((p.headshots / p.kills) * 100) : 0;
                          const isYou = p.id === hud.youId;
                          return (
                            <tr
                              key={p.id}
                              className={isYou ? 'bg-amber-500/12 text-amber-200' : 'text-slate-200'}
                            >
                              <td className="py-2 px-2.5 font-sans font-semibold">
                                {p.name}
                                {p.hasBomb && (
                                  <span className="ml-2 text-[10px] font-mono-num text-red-400">
                                    C4
                                  </span>
                                )}
                                {p.hasDefuseKit && (
                                  <span className="ml-2 text-[10px] font-mono-num text-sky-400">
                                    KIT
                                  </span>
                                )}
                              </td>
                              <td className="py-2 px-2.5 text-right text-xs">
                                {p.alive ? (
                                  <span className="text-emerald-400">ALIVE</span>
                                ) : (
                                  <span className="text-slate-500">DEAD</span>
                                )}
                              </td>
                              <td className="py-2 px-2.5 text-right text-emerald-400">
                                ${p.cash}
                              </td>
                              <td className="py-2 px-2.5 text-right font-bold">{p.kills}</td>
                              <td className="py-2 px-2.5 text-right">{p.deaths}</td>
                              <td className="py-2 px-2.5 text-right">{p.assists}</td>
                              <td className="py-2 px-2.5 text-right">{hsPct}%</td>
                              <td className="py-2 px-2.5 text-right text-slate-400">
                                {p.isBot ? 'BOT' : `${p.ping}ms`}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                ))}
              </div>
            ) : (
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="border-b border-slate-800 text-xs text-slate-400 font-mono-num">
                    <th className="py-2 px-3">#</th>
                    <th className="py-2 px-3">Combatant</th>
                    <th className="py-2 px-3 text-right">Kills</th>
                    <th className="py-2 px-3 text-right">Deaths</th>
                    <th className="py-2 px-3 text-right">Assists</th>
                    <th className="py-2 px-3 text-right">HS%</th>
                    <th className="py-2 px-3 text-right">Ping</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/70 font-mono-num">
                  {sortedPlayers.map((p, idx) => {
                    const hsPct = p.kills > 0 ? Math.round((p.headshots / p.kills) * 100) : 0;
                    const isYou = p.id === hud.youId;
                    return (
                      <tr
                        key={p.id}
                        className={isYou ? 'bg-amber-500/12 text-amber-200' : 'text-slate-200'}
                      >
                        <td className="py-2.5 px-3">{idx + 1}</td>
                        <td className="py-2.5 px-3 font-sans font-semibold">
                          {p.name}
                          {p.isBot && (
                            <span className="ml-2 text-[11px] font-mono-num text-amber-400">BOT</span>
                          )}
                        </td>
                        <td className="py-2.5 px-3 text-right font-bold">{p.kills}</td>
                        <td className="py-2.5 px-3 text-right">{p.deaths}</td>
                        <td className="py-2.5 px-3 text-right">{p.assists}</td>
                        <td className="py-2.5 px-3 text-right">{hsPct}%</td>
                        <td className="py-2.5 px-3 text-right text-slate-400">
                          {p.isBot ? 'BOT' : `${p.ping}ms`}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </div>
        </div>
      )}

      {/* Mode-Aware Buy Menu [B] */}
      {buyMenuOpen && hud.phase === 'playing' && (
        <div className="fixed inset-0 bg-[#0b0e14]/90 flex items-center justify-center z-30 pointer-events-auto p-4">
          <div className="w-full max-w-6xl bg-[#121722] border border-slate-700 rounded-lg p-6 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-5 gap-4">
              <div>
                <h2 className="font-display text-3xl font-bold text-white flex items-center gap-4">
                  {isDefusal ? 'TACTICAL BUY MENU' : 'FREE ARSENAL LOADOUT'}
                  {isDefusal && (
                    <span className="font-mono-num text-2xl text-emerald-400">
                      ${hud.cash.toLocaleString()}
                    </span>
                  )}
                </h2>
                <p className="text-xs text-slate-400 mt-0.5">
                  {isDefusal
                    ? canBuyNow
                      ? 'Purchase weapons, Kevlar armor, and gear during Freeze Time or the first 15s of the round.'
                      : 'Buy window is closed for this round.'
                    : 'All 17 firearms are free. Kevlar Vest + Helmet equipped automatically on every spawn.'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  onToggleBuyMenu(false);
                  onResumeLock();
                }}
                className="px-4 py-2 bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold rounded cursor-pointer shrink-0"
              >
                Close &amp; Deploy [B]
              </button>
            </div>

            {isDefusal ? (
              <div className="flex flex-col gap-5">
                {/* Equipment Row */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pb-4 border-b border-slate-800">
                  <button
                    type="button"
                    disabled={!canBuyNow || hud.armor >= 100 || hud.cash < KEVLAR_PRICE}
                    onClick={() => onBuyItem('kevlar')}
                    className={`text-left p-3.5 rounded border transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                      hud.armor >= 100
                        ? 'bg-sky-500/15 border-sky-500 text-white'
                        : 'bg-[#0b0e14] border-slate-800 hover:border-slate-600 text-slate-200'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-display text-lg font-bold">Kevlar Vest</span>
                      <span className="font-mono-num text-sm font-bold text-emerald-400">
                        ${KEVLAR_PRICE}
                      </span>
                    </div>
                    <p className="text-xs text-slate-400 mt-0.5">
                      Body armor protection &amp; zero aim-punch.
                    </p>
                  </button>

                  {(() => {
                    const helmetCost =
                      hud.armor >= 100 ? HELMET_UPGRADE_PRICE : KEVLAR_HELMET_PRICE;
                    return (
                      <button
                        type="button"
                        disabled={
                          !canBuyNow ||
                          (hud.armor >= 100 && hud.hasHelmet) ||
                          hud.cash < helmetCost
                        }
                        onClick={() => onBuyItem('kevlar_helmet')}
                        className={`text-left p-3.5 rounded border transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                          hud.armor >= 100 && hud.hasHelmet
                            ? 'bg-sky-500/15 border-sky-500 text-white'
                            : 'bg-[#0b0e14] border-slate-800 hover:border-slate-600 text-slate-200'
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <span className="font-display text-lg font-bold">
                            {hud.armor >= 100 ? 'Helmet Upgrade' : 'Kevlar + Helmet'}
                          </span>
                          <span className="font-mono-num text-sm font-bold text-emerald-400">
                            ${helmetCost}
                          </span>
                        </div>
                        <p className="text-xs text-slate-400 mt-0.5">
                          Protects head against non-lethal pistol &amp; SMG shots.
                        </p>
                      </button>
                    );
                  })()}

                  {hud.team === 'defenders' && (
                    <button
                      type="button"
                      disabled={!canBuyNow || hud.hasDefuseKit || hud.cash < DEFUSE_KIT_PRICE}
                      onClick={() => onBuyItem('defuse_kit')}
                      className={`text-left p-3.5 rounded border transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                        hud.hasDefuseKit
                          ? 'bg-sky-500/15 border-sky-500 text-white'
                          : 'bg-[#0b0e14] border-slate-800 hover:border-slate-600 text-slate-200'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-display text-lg font-bold">Defuse Kit</span>
                        <span className="font-mono-num text-sm font-bold text-emerald-400">
                          ${DEFUSE_KIT_PRICE}
                        </span>
                      </div>
                      <p className="text-xs text-slate-400 mt-0.5">
                        Halves Bomb defusal time from 10.0s to 5.0s.
                      </p>
                    </button>
                  )}
                </div>

                {/* Weapons by Category */}
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                  {BUY_GROUPS.map((grp) => (
                    <div key={grp.title} className="flex flex-col gap-2">
                      <div className="text-xs font-mono-num text-slate-400">{grp.title}</div>
                      {grp.ids.map((wId) => {
                        const w = WEAPONS[wId];
                        const owned =
                          hud.primaryWeapon === wId || hud.secondaryWeapon === wId;
                        const disabled =
                          !canBuyNow || owned || hud.cash < w.price;
                        return (
                          <button
                            key={wId}
                            type="button"
                            disabled={disabled}
                            onClick={() => onBuyItem('weapon', wId)}
                            className={`text-left px-3 py-2.5 rounded border transition-colors cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed ${
                              owned
                                ? 'bg-amber-500/15 border-amber-500 text-white'
                                : 'bg-[#0b0e14] border-slate-800 hover:border-slate-600 text-slate-200'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-display text-base font-bold">{w.name}</span>
                              <span className="font-mono-num text-xs font-bold text-emerald-400">
                                {owned ? 'EQUIPPED' : w.price === 0 ? 'FREE' : `$${w.price}`}
                              </span>
                            </div>
                            <div className="text-[11px] font-mono-num text-slate-400 mt-0.5 flex justify-between">
                              <span>
                                DMG {w.damage} · MAG {w.magSize}
                                {w.hasScope ? ' · SCOPE' : ''}
                              </span>
                              <span className="text-amber-400">+${w.killReward}/K</span>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                {/* Free Deathmatch Arsenal */}
                <div className="md:col-span-2">
                  <div className="text-xs font-mono-num text-slate-400 mb-2">
                    PRIMARY WEAPONS [SLOT 1]
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                    {PRIMARY_WEAPONS.map((wId) => {
                      const w = WEAPONS[wId];
                      const selected = hud.primaryWeapon === wId;
                      return (
                        <button
                          key={wId}
                          type="button"
                          onClick={() => onSelectLoadout(wId, hud.secondaryWeapon)}
                          className={`text-left p-3 rounded border transition-colors cursor-pointer ${
                            selected
                              ? 'bg-amber-500/15 border-amber-500 text-white'
                              : 'bg-[#0b0e14] border-slate-800 hover:border-slate-600 text-slate-200'
                          }`}
                        >
                          <div className="flex items-center justify-between">
                            <span className="font-display text-base font-bold">{w.name}</span>
                            <span className="text-[10px] font-mono-num text-amber-400">
                              {w.subType.toUpperCase()}
                            </span>
                          </div>
                          <p className="text-[11px] text-slate-400 mt-1 line-clamp-2">
                            {w.description}
                          </p>
                          <div className="mt-1.5 text-[10px] font-mono-num text-slate-300 flex gap-2.5">
                            <span>DMG {w.damage}</span>
                            <span>MAG {w.magSize}</span>
                            <span>SPD {w.moveSpeed.toFixed(1)}</span>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <div className="text-xs font-mono-num text-slate-400 mb-2">
                    SECONDARY PISTOLS [SLOT 2]
                  </div>
                  <div className="flex flex-col gap-2.5">
                    {SECONDARY_WEAPONS.map((wId) => {
                      const w = WEAPONS[wId];
                      const selected = hud.secondaryWeapon === wId;
                      return (
                        <button
                          key={wId}
                          type="button"
                          onClick={() =>
                            onSelectLoadout(hud.primaryWeapon ?? 'vanguard47', wId)
                          }
                          className={`text-left p-3 rounded border transition-colors cursor-pointer ${
                            selected
                              ? 'bg-amber-500/15 border-amber-500 text-white'
                              : 'bg-[#0b0e14] border-slate-800 hover:border-slate-600 text-slate-200'
                          }`}
                        >
                          <div className="flex items-center justify-between">
                            <span className="font-display text-base font-bold">{w.name}</span>
                            <span className="text-[10px] font-mono-num text-amber-400">PISTOL</span>
                          </div>
                          <p className="text-[11px] text-slate-400 mt-0.5">{w.description}</p>
                          <div className="mt-1 text-[10px] font-mono-num text-slate-300 flex gap-2.5">
                            <span>DMG {w.damage}</span>
                            <span>MAG {w.magSize}</span>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Pointer-Unlocked Resume / Pause Overlay */}
      {!hud.pointerLocked &&
        !buyMenuOpen &&
        !scoreboardOpen &&
        !settingsOpen &&
        hud.phase === 'playing' && (
          <div className="fixed inset-0 bg-[#0b0e14]/70 flex items-center justify-center z-20 pointer-events-auto">
            <div className="bg-[#121722] border border-slate-700 rounded-lg p-6 max-w-md w-full text-center flex flex-col gap-4">
              <h2 className="font-display text-3xl font-bold text-white">READY TO ENGAGE</h2>
              <p className="text-xs text-slate-400 leading-relaxed">
                Click Resume to lock mouse aim. Press{' '}
                <span className="text-amber-400 font-mono-num">B</span> for{' '}
                {isDefusal ? 'Buy Menu' : 'Free Loadout'},{' '}
                <span className="text-amber-400 font-mono-num">Tab</span> for Scoreboard,{' '}
                <span className="text-amber-400 font-mono-num">E</span> to Plant/Defuse,{' '}
                <span className="text-amber-400 font-mono-num">G</span> to Drop.
              </p>
              <button
                type="button"
                onClick={onResumeLock}
                className="w-full py-2.5 px-4 bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-sm rounded flex items-center justify-center gap-2 cursor-pointer"
              >
                <Crosshair className="w-4 h-4" />
                Click to Lock Aim &amp; Play
              </button>
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard?.writeText(buildPublicInviteUrl(hud.roomCode)).catch(() => {});
                  setCopied(true);
                  window.setTimeout(() => setCopied(false), 2000);
                }}
                className="w-full py-2 px-4 bg-sky-900/50 hover:bg-sky-800/60 border border-sky-700/80 text-sky-100 text-xs font-semibold rounded flex items-center justify-center gap-2 cursor-pointer"
              >
                {copied ? (
                  <Check className="w-3.5 h-3.5 text-emerald-400" />
                ) : (
                  <Copy className="w-3.5 h-3.5" />
                )}
                {copied
                  ? `Copied Public Link (${hud.roomCode})`
                  : `Copy Public Invite Link (${hud.roomCode})`}
              </button>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => onToggleBuyMenu(true)}
                  className="py-2 px-3 bg-slate-800 hover:bg-slate-700 text-xs font-medium text-white rounded border border-slate-700 cursor-pointer"
                >
                  {isDefusal ? 'Buy Menu [B]' : 'Loadout Menu [B]'}
                </button>
                <button
                  type="button"
                  onClick={onOpenSettings}
                  className="py-2 px-3 bg-slate-800 hover:bg-slate-700 text-xs font-medium text-white rounded border border-slate-700 flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Sliders className="w-3.5 h-3.5 text-amber-400" />
                  Settings
                </button>
                <button
                  type="button"
                  onClick={onToggleMuted}
                  className="py-2 px-3 bg-slate-800 hover:bg-slate-700 text-xs font-medium text-white rounded border border-slate-700 flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  {muted ? (
                    <VolumeX className="w-4 h-4 text-red-400" />
                  ) : (
                    <Volume2 className="w-4 h-4" />
                  )}
                  {muted ? 'Muted' : 'Audio'}
                </button>
                <button
                  type="button"
                  onClick={onLeaveMatch}
                  className="py-2 px-3 bg-slate-800 hover:bg-red-900/60 text-xs font-medium text-slate-200 rounded border border-slate-700 flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <LogOut className="w-4 h-4" />
                  Leave
                </button>
              </div>

              {/* Online Bot Controls (Toggle Remove Bots & Difficulty Mid-Match) */}
              <div className="border-t border-slate-800 pt-3 flex flex-col gap-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-400 flex items-center gap-1.5">
                    <Bot className="w-3.5 h-3.5 text-amber-400" />
                    Online AI Bots
                  </span>
                  <button
                    type="button"
                    onClick={() => onUpdateBotSettings(!hud.allowBots, hud.botDifficulty)}
                    className={`px-2.5 py-1 rounded font-mono-num text-[11px] font-semibold border cursor-pointer transition-colors ${
                      hud.allowBots
                        ? 'bg-red-950/60 hover:bg-red-900/70 border-red-700/80 text-red-200'
                        : 'bg-emerald-950/60 hover:bg-emerald-900/70 border-emerald-700/80 text-emerald-200'
                    }`}
                  >
                    {hud.allowBots ? 'Remove Bots' : 'Add Bots Back'}
                  </button>
                </div>
                {hud.allowBots && (
                  <div className="grid grid-cols-3 gap-1.5">
                    {(['easy', 'medium', 'hard'] as BotDifficulty[]).map((diff) => (
                      <button
                        key={diff}
                        type="button"
                        onClick={() => onUpdateBotSettings(true, diff)}
                        className={`py-1.5 rounded border text-[11px] font-mono-num font-bold uppercase cursor-pointer transition-colors ${
                          hud.botDifficulty === diff
                            ? 'bg-amber-500/20 border-amber-500 text-amber-300'
                            : 'bg-[#0b0e14] border-slate-800 hover:border-slate-600 text-slate-400'
                        }`}
                      >
                        {diff}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
    </div>
  );
};
