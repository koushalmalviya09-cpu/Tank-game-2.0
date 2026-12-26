import React, { useEffect, useState } from 'react';
import { Bot, Check, Copy, Map as MapIcon, Play, RefreshCw, Server, Users, Wifi, WifiOff, X } from 'lucide-react';
import { isPackagedAppOrigin } from '../ironjaw/multiplayer';
import {
  MAP_OPTIONS,
  TANK_LOADOUTS,
  TANK_PAINTS,
  type MapId,
  type RoomState,
  type TankLoadoutId,
  type TankPaintId,
} from '../ironjaw/types';

interface MultiplayerModalProps {
  open: boolean;
  connected: boolean;
  pingMs: number | null;
  room: RoomState | null;
  selfId: string | null;
  error: string | null;
  notice: string | null;
  playerName: string;
  loadoutId: TankLoadoutId;
  paintId: TankPaintId;
  mapId: MapId;
  serverUrl: string;
  initialJoinCode?: string;
  onNameChange: (name: string) => void;
  onLoadoutChange: (id: TankLoadoutId) => void;
  onPaintChange: (id: TankPaintId) => void;
  onServerUrlSave: (url: string) => boolean;
  onReconnect: () => void;
  onCreateRoom: () => void;
  onJoinRoom: (code: string) => void;
  onLeaveRoom: () => void;
  onStartMatch: () => void;
  onUpdateSettings: (settings: { fillBots?: boolean; targetKills?: number; mapId?: MapId }) => void;
  onClose: () => void;
}

const TARGET_KILL_OPTIONS = [10, 15, 25];

export const MultiplayerModal: React.FC<MultiplayerModalProps> = ({
  open,
  connected,
  pingMs,
  room,
  selfId,
  error,
  notice,
  playerName,
  loadoutId,
  paintId,
  mapId,
  serverUrl,
  initialJoinCode = '',
  onNameChange,
  onLoadoutChange,
  onPaintChange,
  onServerUrlSave,
  onReconnect,
  onCreateRoom,
  onJoinRoom,
  onLeaveRoom,
  onStartMatch,
  onUpdateSettings,
  onClose,
}) => {
  const [joinCode, setJoinCode] = useState(initialJoinCode.toUpperCase().slice(0, 6));
  const [copied, setCopied] = useState<'none' | 'link' | 'code'>('none');
  const [draftServerUrl, setDraftServerUrl] = useState(serverUrl);
  const [serverError, setServerError] = useState<string | null>(null);
  const [showServerConfig, setShowServerConfig] = useState(
    () => isPackagedAppOrigin() && !serverUrl,
  );

  useEffect(() => {
    setDraftServerUrl(serverUrl);
  }, [serverUrl]);

  useEffect(() => {
    if (isPackagedAppOrigin() && !connected) {
      setShowServerConfig(true);
    }
  }, [connected]);

  if (!open) return null;

  const isHost = Boolean(room && selfId && room.hostId === selfId);
  const isPackaged = isPackagedAppOrigin();
  const activePaint = TANK_PAINTS.find((p) => p.id === paintId) || TANK_PAINTS[0];

  const copyInvite = async () => {
    if (!room) return;
    const text = isPackaged
      ? room.code
      : `${window.location.origin}${window.location.pathname}?room=${room.code}`;
    try {
      await navigator.clipboard.writeText(text);
      setCopied(isPackaged ? 'code' : 'link');
      setTimeout(() => setCopied('none'), 1800);
    } catch {
      setCopied('none');
    }
  };

  const handleSaveServer = () => {
    setServerError(null);
    const ok = onServerUrlSave(draftServerUrl);
    if (!ok) {
      setServerError('Enter a valid https:// or wss:// server URL.');
    }
  };

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-[#0d0e10]/84 p-3 sm:p-4">
      <div className="w-full max-w-2xl max-h-[92vh] overflow-y-auto rounded-xl border border-[#e7e2d5]/18 bg-[#14181a] text-[#f3f0e8] shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#e7e2d5]/12 px-5 py-3.5">
          <div className="flex items-center gap-2.5 min-w-0">
            <Users className="w-5 h-5 text-[#f59e0b] shrink-0" />
            <h2 className="font-display text-2xl font-extrabold uppercase tracking-wide truncate">
              {room ? `Squad Room ${room.code}` : 'Online Tank Room'}
            </h2>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <span
              className={`inline-flex items-center gap-1.5 rounded-md border px-2 py-1 text-[10px] font-bold uppercase tracking-wider tabular-nums ${
                connected
                  ? 'border-emerald-500/40 bg-emerald-950/50 text-emerald-300'
                  : 'border-amber-500/40 bg-amber-950/50 text-amber-300'
              }`}
            >
              {connected ? <Wifi className="w-3 h-3" /> : <WifiOff className="w-3 h-3" />}
              {connected ? (pingMs !== null ? `${pingMs}ms` : 'Live') : 'Offline'}
            </span>
            <button
              type="button"
              onClick={() => setShowServerConfig((v) => !v)}
              aria-label="Battle server settings"
              title="Battle server settings"
              className="p-2 rounded-lg text-[#c7c0b2] hover:bg-white/10 hover:text-white cursor-pointer"
            >
              <Server className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close"
              className="p-2 rounded-lg text-[#c7c0b2] hover:bg-white/10 hover:text-white cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div className="p-5 space-y-4">
          {error && (
            <div className="rounded-lg border border-red-500/45 bg-red-950/60 px-3.5 py-2.5 text-sm text-red-200">
              {error}
            </div>
          )}
          {notice && (
            <div className="rounded-lg border border-[#f59e0b]/45 bg-[#2a2318] px-3.5 py-2 text-xs font-semibold text-[#fde68a]">
              {notice}
            </div>
          )}

          {/* Server URL panel (crucial for standalone APK online play) */}
          {showServerConfig && (
            <div className="rounded-lg border border-[#f59e0b]/35 bg-[#1b1f22] p-3.5 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="ij-server-url"
                  className="text-[11px] font-bold uppercase tracking-wider text-[#fcd34d]"
                >
                  Battle Server URL
                </label>
                <button
                  type="button"
                  onClick={onReconnect}
                  className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-[#c7c0b2] hover:text-white cursor-pointer"
                >
                  <RefreshCw className="w-3 h-3" />
                  Retry
                </button>
              </div>
              <div className="flex gap-2">
                <input
                  id="ij-server-url"
                  type="url"
                  value={draftServerUrl}
                  onChange={(e) => setDraftServerUrl(e.target.value)}
                  placeholder="https://your-live-server.run.app"
                  className="flex-1 min-w-0 rounded-lg border border-[#e7e2d5]/20 bg-[#121619] px-3 py-2 text-xs text-[#f7f3ea] placeholder:text-[#6f6a60] focus:border-[#f59e0b] focus:outline-none"
                />
                <button
                  type="button"
                  onClick={handleSaveServer}
                  className="px-3.5 py-2 rounded-lg bg-[#f59e0b] text-[#14181a] text-xs font-extrabold uppercase tracking-wider hover:bg-[#fbbf24] cursor-pointer"
                >
                  Connect
                </button>
              </div>
              {serverError && <p className="text-[11px] text-red-300">{serverError}</p>}
              <p className="text-[11px] text-[#9c9586]">
                {isPackaged
                  ? 'Standalone APKs need a live hosted Tank Rush! server URL for online rooms with friends. Solo vs Bots works offline anytime.'
                  : 'Leave blank to use this site’s built-in multiplayer server.'}
              </p>
            </div>
          )}

          {!room ? (
            <>
              {/* Callsign */}
              <div className="space-y-1.5">
                <label className="text-xs font-bold uppercase tracking-wider text-[#b8b1a3]" htmlFor="ij-callsign">
                  Callsign
                </label>
                <input
                  id="ij-callsign"
                  type="text"
                  maxLength={14}
                  value={playerName}
                  onChange={(e) => onNameChange(e.target.value)}
                  placeholder="Ranger"
                  className="w-full rounded-lg border border-[#e7e2d5]/20 bg-[#1d2226] px-3.5 py-2.5 text-sm font-semibold text-[#f7f3ea] placeholder:text-[#7e796e] focus:border-[#f59e0b] focus:outline-none"
                />
              </div>

              {/* Loadout cards */}
              <div className="space-y-1.5">
                <div className="text-xs font-bold uppercase tracking-wider text-[#b8b1a3]">Armor Chassis</div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  {TANK_LOADOUTS.map((l) => {
                    const active = l.id === loadoutId;
                    return (
                      <button
                        key={l.id}
                        type="button"
                        onClick={() => onLoadoutChange(l.id)}
                        className={`text-left rounded-lg border p-3 transition-colors cursor-pointer ${
                          active
                            ? 'border-[#f59e0b] bg-[#2a2419]'
                            : 'border-[#e7e2d5]/15 bg-[#1b2024] hover:border-[#e7e2d5]/35'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-display text-lg font-bold tracking-wide text-[#f7f3ea]">
                            {l.name}
                          </span>
                          <span
                            className="w-3.5 h-3.5 rounded-sm border border-black/40 shrink-0"
                            style={{ backgroundColor: active ? activePaint.hullColor : l.hullColor }}
                          />
                        </div>
                        <div className="text-[11px] font-medium text-[#b8b1a3]">{l.role}</div>
                        <div className="mt-2 grid grid-cols-3 gap-1 text-[11px] tabular-nums text-[#dfd8ca]">
                          <div>
                            <span className="text-[#8e887b] block text-[9px] uppercase">HP</span>
                            {l.maxHp}
                          </div>
                          <div>
                            <span className="text-[#8e887b] block text-[9px] uppercase">DMG</span>
                            {l.damage}
                          </div>
                          <div>
                            <span className="text-[#8e887b] block text-[9px] uppercase">SPD</span>
                            {Math.round(l.speed * 3.1)}
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Hull Paint selector */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs font-bold uppercase tracking-wider text-[#b8b1a3]">
                  <span>Tank Paint</span>
                  <span className="text-[#fcd34d]">{activePaint.name}</span>
                </div>
                <div className="grid grid-cols-5 sm:grid-cols-10 gap-2">
                  {TANK_PAINTS.map((p) => {
                    const selected = p.id === paintId;
                    return (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => onPaintChange(p.id)}
                        title={p.name}
                        aria-label={p.name}
                        className={`h-8 rounded-md border-2 transition-transform cursor-pointer ${
                          selected
                            ? 'scale-105 border-[#fbbf24] ring-2 ring-[#f59e0b]/45'
                            : 'border-white/20 hover:border-white/55'
                        }`}
                        style={{ backgroundColor: p.hullColor }}
                      />
                    );
                  })}
                </div>
              </div>

              {/* Create / Join */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                <button
                  type="button"
                  onClick={onCreateRoom}
                  className="py-3 px-4 rounded-lg bg-[#f59e0b] text-[#14181a] font-display text-lg font-extrabold uppercase tracking-wider hover:bg-[#fbbf24] transition-colors cursor-pointer"
                >
                  Create Room
                </button>
                <div className="flex gap-2">
                  <input
                    type="text"
                    maxLength={6}
                    value={joinCode}
                    onChange={(e) => setJoinCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''))}
                    placeholder="CODE"
                    className="flex-1 min-w-0 rounded-lg border border-[#e7e2d5]/20 bg-[#1d2226] px-3 text-center font-display text-xl font-extrabold uppercase tracking-[0.2em] text-[#f7f3ea] placeholder:text-[#6f6a60] focus:border-[#f59e0b] focus:outline-none"
                  />
                  <button
                    type="button"
                    disabled={joinCode.length < 3}
                    onClick={() => onJoinRoom(joinCode)}
                    className="px-4 py-2.5 rounded-lg border border-[#f59e0b]/60 bg-[#272219] text-sm font-extrabold uppercase tracking-wider text-[#fcd34d] hover:bg-[#362e20] disabled:opacity-40 cursor-pointer"
                  >
                    Join
                  </button>
                </div>
              </div>
              {!connected && (
                <p className="text-xs text-[#9c9586]">
                  {isPackaged && !serverUrl
                    ? 'Enter your hosted Battle Server URL above to connect with friends.'
                    : 'Connecting to battle server...'}
                </p>
              )}
            </>
          ) : (
            <>
              {/* Invite & room code */}
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[#e7e2d5]/12 bg-[#1b2024] p-3.5">
                <div>
                  <div className="text-[11px] font-bold uppercase tracking-wider text-[#a9a295]">Room Code</div>
                  <div className="font-display text-3xl font-black tracking-[0.22em] text-[#f59e0b] tabular-nums">
                    {room.code}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => void copyInvite()}
                  className="flex items-center gap-1.5 px-3.5 py-2.5 rounded-lg border border-[#e7e2d5]/20 bg-[#252b30] text-xs font-bold uppercase tracking-wider text-[#f3f0e8] hover:bg-[#2f373d] cursor-pointer"
                >
                  {copied !== 'none' ? <Check className="w-4 h-4 text-[#4ade80]" /> : <Copy className="w-4 h-4 text-[#f59e0b]" />}
                  {copied === 'code' ? 'Copied Code' : copied === 'link' ? 'Copied Link' : isPackaged ? 'Copy Code' : 'Copy Invite'}
                </button>
              </div>

              {/* Host Match Settings */}
              <div className="space-y-2.5 rounded-lg border border-[#e7e2d5]/12 bg-[#181c20] p-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#b8b1a3]">
                    <MapIcon className="w-3.5 h-3.5 text-[#f59e0b]" />
                    <span>Battlefield</span>
                  </div>
                  {isHost ? (
                    <div className="flex flex-wrap gap-1.5">
                      {MAP_OPTIONS.map((m) => {
                        const active = (room.mapId || mapId) === m.id;
                        return (
                          <button
                            key={m.id}
                            type="button"
                            onClick={() => onUpdateSettings({ mapId: m.id })}
                            className={`px-2.5 py-1 rounded border text-[11px] font-bold uppercase tracking-wider cursor-pointer ${
                              active
                                ? 'border-[#f59e0b] bg-[#f59e0b] text-[#14181a]'
                                : 'border-[#e7e2d5]/20 bg-[#121619] text-[#d9d2c5] hover:border-[#e7e2d5]/40'
                            }`}
                          >
                            {m.id === 'valley' ? 'Valley' : m.name.split(' ')[0]}
                          </button>
                        );
                      })}
                    </div>
                  ) : (
                    <span className="text-xs font-bold text-[#fde68a]">
                      {MAP_OPTIONS.find((m) => m.id === (room.mapId || mapId || 'desert'))?.name || 'Desert Outpost'}
                    </span>
                  )}
                </div>

                {isHost && (
                  <div className="flex flex-wrap items-center justify-between gap-3 pt-1 border-t border-[#e7e2d5]/8">
                    <button
                      type="button"
                      onClick={() => onUpdateSettings({ fillBots: !room.fillBots })}
                      className={`inline-flex items-center gap-2 rounded-md border px-3 py-1.5 text-xs font-bold uppercase tracking-wider cursor-pointer ${
                        room.fillBots
                          ? 'border-[#f59e0b]/65 bg-[#2a2318] text-[#fde68a]'
                          : 'border-[#e7e2d5]/20 bg-[#121619] text-[#a9a295]'
                      }`}
                    >
                      <Bot className="w-3.5 h-3.5" />
                      AI Bots: {room.fillBots ? 'ON' : 'OFF'}
                    </button>
                    <div className="flex items-center gap-1.5">
                      <span className="text-[11px] font-bold uppercase tracking-wider text-[#9c9586] mr-1">Kills</span>
                      {TARGET_KILL_OPTIONS.map((tk) => (
                        <button
                          key={tk}
                          type="button"
                          onClick={() => onUpdateSettings({ targetKills: tk })}
                          className={`px-2.5 py-1 rounded border text-xs font-bold tabular-nums cursor-pointer ${
                            room.targetKills === tk
                              ? 'border-[#f59e0b] bg-[#f59e0b] text-[#14181a]'
                              : 'border-[#e7e2d5]/20 bg-[#121619] text-[#d9d2c5] hover:border-[#e7e2d5]/40'
                          }`}
                        >
                          {tk}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {/* Live paint quick-picker inside lobby */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-[#b8b1a3]">
                  <span>Your Paint</span>
                  <span className="text-[#fcd34d]">{activePaint.name}</span>
                </div>
                <div className="grid grid-cols-5 sm:grid-cols-10 gap-1.5">
                  {TANK_PAINTS.map((p) => {
                    const selected = p.id === paintId;
                    return (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => onPaintChange(p.id)}
                        title={p.name}
                        aria-label={p.name}
                        className={`h-7 rounded-md border-2 transition-transform cursor-pointer ${
                          selected
                            ? 'scale-105 border-[#fbbf24] ring-1 ring-[#f59e0b]/45'
                            : 'border-white/18 hover:border-white/50'
                        }`}
                        style={{ backgroundColor: p.hullColor }}
                      />
                    );
                  })}
                </div>
              </div>

              {/* Roster */}
              <div>
                <div className="mb-2 flex items-center justify-between text-xs font-bold uppercase tracking-wider text-[#b8b1a3]">
                  <span>Commanders ({room.players.length}/8)</span>
                  <span className="tabular-nums">First to {room.targetKills} kills</span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {room.players.map((p) => {
                    const loadout = TANK_LOADOUTS.find((l) => l.id === p.loadoutId) || TANK_LOADOUTS[0];
                    return (
                      <div
                        key={p.id}
                        className="flex items-center justify-between rounded-lg border border-[#e7e2d5]/12 bg-[#1b2024] px-3 py-2.5"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span
                            className="w-4 h-4 rounded-sm border border-black/45 shrink-0"
                            style={{ backgroundColor: p.hullColor || loadout.hullColor }}
                          />
                          <div className="min-w-0">
                            <div className="truncate text-sm font-bold text-[#f7f3ea]">
                              {p.name}
                              {p.id === selfId && <span className="ml-1.5 text-[10px] uppercase text-[#f59e0b]">You</span>}
                            </div>
                            <div className="text-[11px] text-[#9c9586]">{loadout.name}</div>
                          </div>
                        </div>
                        {p.id === room.hostId && (
                          <span className="text-[10px] font-bold uppercase tracking-wider text-[#fcd34d]">Host</span>
                        )}
                      </div>
                    );
                  })}
                </div>
                {room.fillBots && room.players.length < 6 && (
                  <p className="mt-2 text-xs text-[#9c9586]">
                    Empty slots fill with AI tanks so matches stay fast and action-packed.
                  </p>
                )}
              </div>

              {/* Footer buttons */}
              <div className="flex items-center justify-between gap-3 pt-1">
                <button
                  type="button"
                  onClick={onLeaveRoom}
                  className="px-4 py-2.5 rounded-lg border border-[#e7e2d5]/20 bg-[#1d2226] text-xs font-bold uppercase tracking-wider text-[#d9d2c5] hover:bg-[#293036] cursor-pointer"
                >
                  Leave Room
                </button>
                {isHost ? (
                  <button
                    type="button"
                    onClick={onStartMatch}
                    className="flex items-center gap-2 px-6 py-3 rounded-lg bg-[#f59e0b] text-[#14181a] font-display text-xl font-extrabold uppercase tracking-wider hover:bg-[#fbbf24] cursor-pointer"
                  >
                    <Play className="w-4 h-4 fill-current" />
                    Start Match
                  </button>
                ) : (
                  <span className="text-xs font-semibold uppercase tracking-wider text-[#b8b1a3]">
                    Waiting for host to start
                  </span>
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
