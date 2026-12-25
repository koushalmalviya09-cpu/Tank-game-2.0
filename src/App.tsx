import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Camera,
  Crosshair,
  LogOut,
  Map as MapIcon,
  Play,
  RotateCcw,
  RotateCw,
  SlidersHorizontal,
  Smartphone,
  Sun,
  Trophy,
  Users,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { IronjawLogo } from './components/IronjawLogo';
import { MultiplayerModal } from './components/MultiplayerModal';
import { PWAInstallButton } from './components/PWAInstallButton';
import { TankTouchControls } from './components/TankTouchControls';
import { IronjawEngine } from './ironjaw/engine';
import { getDefaultServerUrl, getSavedServerUrl, IronjawMultiplayerClient } from './ironjaw/multiplayer';
import {
  getPaintById,
  MAP_OPTIONS,
  TANK_LOADOUTS,
  TANK_PAINTS,
  type CameraMode,
  type GamePhase,
  type GraphicsQuality,
  type HudSnapshot,
  type LightingPreset,
  type MapId,
  type RoomPlayer,
  type RoomState,
  type ScoreboardEntry,
  type TankLoadoutId,
  type TankPaintId,
} from './ironjaw/types';

const INITIAL_HUD: HudSnapshot = {
  timeRemaining: 180,
  targetKills: 15,
  hp: 120,
  maxHp: 120,
  reloadProgress: 1,
  boostEnergy: 1,
  repairCharge: 1,
  overchargeTimer: 0,
  speedKmh: 0,
  kills: 0,
  deaths: 0,
  score: 0,
  alive: true,
  respawnIn: 0,
  reticleLocked: false,
  aimScreenX: 0.5,
  aimScreenY: 0.5,
  cameraMode: 'chase',
  hitMarkerSeq: 0,
  hitMarkerKill: false,
  damageFlashSeq: 0,
  banner: null,
  killFeed: [],
  scoreboard: [],
  minimap: [],
  mapId: 'desert',
  pingMs: null,
};

const CAMERA_ORDER: CameraMode[] = ['chase', 'tactical', 'overhead'];
const CAMERA_LABEL: Record<CameraMode, string> = {
  chase: 'Chase',
  tactical: '3/4 Cam',
  overhead: 'Top',
};

const LIGHTING_ORDER: LightingPreset[] = ['golden', 'midday', 'duststorm'];
const LIGHTING_LABEL: Record<LightingPreset, string> = {
  golden: 'Golden',
  midday: 'Midday',
  duststorm: 'Storm',
};

const QUALITY_ORDER: GraphicsQuality[] = ['fast', 'high', 'ultra'];
const QUALITY_LABEL: Record<GraphicsQuality, string> = {
  fast: 'Fast',
  high: 'High',
  ultra: 'Ultra',
};

function formatClock(sec: number): string {
  const s = Math.max(0, Math.ceil(sec));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${m}:${String(rem).padStart(2, '0')}`;
}

function getInitialRoomCode(): string {
  try {
    const params = new URLSearchParams(window.location.search);
    return (params.get('room') || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
  } catch {
    return '';
  }
}

export default function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const reticleRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<IronjawEngine | null>(null);
  const mpRef = useRef<IronjawMultiplayerClient | null>(null);
  const roomRef = useRef<RoomState | null>(null);
  const selfIdRef = useRef<string | null>(null);

  const [phase, setPhase] = useState<GamePhase>('TITLE');
  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);
  const [results, setResults] = useState<ScoreboardEntry[]>([]);
  const [lighting, setLighting] = useState<LightingPreset>('golden');
  const [cameraMode, setCameraMode] = useState<CameraMode>(() => {
    try {
      const saved = localStorage.getItem('ironjaw_cam') as CameraMode | null;
      if (saved && CAMERA_ORDER.includes(saved)) return saved;
    } catch {
      // ignore
    }
    return 'chase';
  });
  const [muted, setMuted] = useState<boolean>(() => {
    try {
      return localStorage.getItem('ironjaw_muted') === '1';
    } catch {
      return false;
    }
  });
  const [touchMode] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return (
      window.matchMedia('(pointer: coarse)').matches ||
      (typeof navigator !== 'undefined' && navigator.maxTouchPoints > 0 && window.innerWidth <= 1100)
    );
  });
  const [isPortrait, setIsPortrait] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return window.innerHeight > window.innerWidth && window.innerWidth < 900;
  });
  const [portraitDismissed, setPortraitDismissed] = useState(false);

  // Profile & Multiplayer state
  const [playerName, setPlayerName] = useState<string>(() => {
    try {
      return localStorage.getItem('ironjaw_name') || 'Ranger';
    } catch {
      return 'Ranger';
    }
  });
  const [loadoutId, setLoadoutId] = useState<TankLoadoutId>(() => {
    try {
      const saved = localStorage.getItem('ironjaw_loadout') as TankLoadoutId | null;
      if (saved && TANK_LOADOUTS.some((l) => l.id === saved)) return saved;
    } catch {
      // ignore storage errors
    }
    return 'sandstorm';
  });
  const [paintId, setPaintId] = useState<TankPaintId>(() => {
    try {
      const saved = localStorage.getItem('ironjaw_paint') as TankPaintId | null;
      if (saved && TANK_PAINTS.some((p) => p.id === saved)) return saved;
    } catch {
      // ignore
    }
    return 'sand';
  });
  const [mapId, setMapId] = useState<MapId>(() => {
    try {
      const saved = localStorage.getItem('ironjaw_map');
      if (saved === 'desert' || saved === 'alpine' || saved === 'valley') return saved;
    } catch {
      // ignore
    }
    return 'desert';
  });
  const [quality, setQuality] = useState<GraphicsQuality>(() => {
    try {
      const saved = localStorage.getItem('ironjaw_quality') as GraphicsQuality | null;
      if (saved && QUALITY_ORDER.includes(saved)) return saved;
    } catch {
      // ignore
    }
    return 'high';
  });
  const [boardOpen, setBoardOpen] = useState(false);
  const [serverUrl, setServerUrl] = useState<string>(() => getSavedServerUrl() || getDefaultServerUrl());
  const [mpOpen, setMpOpen] = useState<boolean>(() => Boolean(getInitialRoomCode()));
  const [connected, setConnected] = useState(false);
  const [pingMs, setPingMs] = useState<number | null>(null);
  const [room, setRoom] = useState<RoomState | null>(null);
  const [selfId, setSelfId] = useState<string | null>(null);
  const [mpError, setMpError] = useState<string | null>(null);
  const [roomNotice, setRoomNotice] = useState<string | null>(null);
  const [countdownNum, setCountdownNum] = useState<number | null>(null);
  const countdownTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const noticeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const initialJoinCode = useMemo(() => getInitialRoomCode(), []);

  useEffect(() => {
    roomRef.current = room;
  }, [room]);

  useEffect(() => {
    selfIdRef.current = selfId;
  }, [selfId]);

  useEffect(() => {
    const checkOrientation = () => {
      const portrait = window.innerHeight > window.innerWidth && window.innerWidth < 900;
      setIsPortrait(portrait);
      if (!portrait) setPortraitDismissed(false);
    };
    const onPtrMove = (e: PointerEvent) => {
      if (touchMode || cameraMode === 'chase' || phase !== 'PLAYING') return;
      const el = reticleRef.current;
      if (!el) return;
      el.style.left = `${e.clientX}px`;
      el.style.top = `${e.clientY}px`;
    };
    const onKeyTab = (e: KeyboardEvent) => {
      if (e.code === 'Tab' && phase === 'PLAYING') {
        e.preventDefault();
        setBoardOpen((v) => !v);
      } else if (e.code === 'Escape') {
        setBoardOpen(false);
      }
    };
    window.addEventListener('resize', checkOrientation);
    window.addEventListener('orientationchange', checkOrientation);
    window.addEventListener('pointermove', onPtrMove);
    window.addEventListener('keydown', onKeyTab);
    return () => {
      window.removeEventListener('resize', checkOrientation);
      window.removeEventListener('orientationchange', checkOrientation);
      window.removeEventListener('pointermove', onPtrMove);
      window.removeEventListener('keydown', onKeyTab);
    };
  }, [touchMode, cameraMode, phase]);

  // Mount WebSocket multiplayer client + Three.js engine once
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const clearCountdownTimer = () => {
      if (countdownTimerRef.current) {
        clearInterval(countdownTimerRef.current);
        countdownTimerRef.current = null;
      }
      setCountdownNum(null);
    };

    const mp = new IronjawMultiplayerClient({
      onConnected: (id) => {
        setSelfId(id);
        selfIdRef.current = id;
      },
      onConnectionChange: (isUp) => {
        setConnected(isUp);
        if (!isUp) {
          setPingMs(null);
          engineRef.current?.setPingMs(null);
        }
      },
      onPing: (rtt) => {
        setPingMs(rtt);
        engineRef.current?.setPingMs(rtt);
      },
      onRoomState: (nextRoom) => {
        setRoom(nextRoom);
        roomRef.current = nextRoom;
        setMpError(null);
        if (nextRoom.mapId === 'desert' || nextRoom.mapId === 'alpine' || nextRoom.mapId === 'valley') {
          setMapId(nextRoom.mapId);
          engineRef.current?.setMap(nextRoom.mapId);
        }
        if (nextRoom.phase === 'lobby') {
          clearCountdownTimer();
          setMpOpen(true);
          setBoardOpen(false);
          engineRef.current?.setPhase('LOBBY');
        }
      },
      onRoomError: (msg) => setMpError(msg),
      onRoomNotice: (msg) => {
        if (!msg) return;
        setRoomNotice(msg);
        if (noticeTimerRef.current) clearTimeout(noticeTimerRef.current);
        noticeTimerRef.current = setTimeout(() => setRoomNotice(null), 4000);
      },
      onCountdown: ({ endsAt, mapId: nextMapId }) => {
        setMpOpen(false);
        setBoardOpen(false);
        if (nextMapId === 'desert' || nextMapId === 'alpine' || nextMapId === 'valley') {
          setMapId(nextMapId);
          engineRef.current?.setMap(nextMapId);
        }
        engineRef.current?.setPhase('COUNTDOWN');
        const tick = () => {
          const left = Math.ceil((endsAt - Date.now()) / 1000);
          if (left <= 0) {
            clearCountdownTimer();
          } else {
            setCountdownNum(left);
            engineRef.current?.audio.playTick(left <= 1);
          }
        };
        clearCountdownTimer();
        tick();
        countdownTimerRef.current = setInterval(tick, 180);
      },
      onRoundStart: ({ roundSeconds, targetKills, fillBots, mapId: nextMapId }) => {
        clearCountdownTimer();
        setMpOpen(false);
        setBoardOpen(false);
        const curRoom = roomRef.current;
        const myId = selfIdRef.current || mp.getId() || 'self';
        const resolvedMap: MapId =
          nextMapId === 'alpine' || nextMapId === 'desert' || nextMapId === 'valley'
            ? nextMapId
            : curRoom?.mapId || mapId;
        if (curRoom && engineRef.current) {
          setMapId(resolvedMap);
          engineRef.current.startOnlineMatch(
            curRoom.players,
            myId,
            roundSeconds,
            targetKills,
            fillBots ?? curRoom.fillBots ?? true,
            resolvedMap,
          );
        }
      },
      onRoundEnd: (roomPlayers: RoomPlayer[]) => {
        clearCountdownTimer();
        const myId = selfIdRef.current;
        const mapped: ScoreboardEntry[] = roomPlayers
          .map((p) => {
            const loadout = TANK_LOADOUTS.find((l) => l.id === p.loadoutId) || TANK_LOADOUTS[0];
            return {
              id: p.id,
              name: p.name,
              loadoutName: loadout.name,
              hullColor: p.hullColor || loadout.hullColor,
              isBot: false,
              isSelf: p.id === myId,
              kills: p.kills,
              deaths: p.deaths,
              damageDealt: p.damageDealt,
              score: p.score,
              alive: p.alive,
            };
          })
          .sort((a, b) => b.kills - a.kills || b.score - a.score);
        setResults(mapped);
        engineRef.current?.setPhase('ROUND_OVER');
      },
      onTankState: (p) => engineRef.current?.applyRemoteTank(p),
      onPlayerLeft: (id) => engineRef.current?.removeRemoteTank(id),
      onShellFire: (shell) => engineRef.current?.spawnRemoteShell(shell),
      onTankHit: ({ fromId, damage }) => engineRef.current?.applyRemoteHit(fromId, damage),
      onKill: (item) => engineRef.current?.pushKillEvent(item),
    });

    const engine = new IronjawEngine(container, mp, {
      onHudUpdate: (snap) => setHud(snap),
      onPhaseChange: (nextPhase) => setPhase(nextPhase),
      onRoundEnd: (finalBoard) => {
        setResults(finalBoard);
        setPhase('ROUND_OVER');
      },
    });

    mpRef.current = mp;
    engineRef.current = engine;
    engine.setProfile(playerName, loadoutId, paintId);
    engine.setCameraMode(cameraMode);
    engine.setQuality(quality);
    engine.setMap(mapId);
    mp.connect();

    return () => {
      clearCountdownTimer();
      if (noticeTimerRef.current) clearTimeout(noticeTimerRef.current);
      engine.dispose();
      mp.dispose();
      engineRef.current = null;
      mpRef.current = null;
    };
    // Mount once
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Persist & push profile updates to engine + active room lobby
  const handleNameChange = (name: string) => {
    setPlayerName(name);
    try {
      localStorage.setItem('ironjaw_name', name);
    } catch {
      // ignore
    }
    const paint = getPaintById(paintId);
    engineRef.current?.setProfile(name, loadoutId, paintId);
    mpRef.current?.updateProfile(name.trim() || 'Ranger', loadoutId, paint.hullColor);
  };

  const handleLoadoutChange = (id: TankLoadoutId) => {
    setLoadoutId(id);
    try {
      localStorage.setItem('ironjaw_loadout', id);
    } catch {
      // ignore
    }
    const paint = getPaintById(paintId);
    engineRef.current?.setProfile(playerName, id, paintId);
    mpRef.current?.updateProfile(playerName.trim() || 'Ranger', id, paint.hullColor);
  };

  const handlePaintChange = (id: TankPaintId) => {
    setPaintId(id);
    try {
      localStorage.setItem('ironjaw_paint', id);
    } catch {
      // ignore
    }
    const paint = getPaintById(id);
    engineRef.current?.setProfile(playerName, loadoutId, id);
    mpRef.current?.updateProfile(playerName.trim() || 'Ranger', loadoutId, paint.hullColor);
  };

  const handleServerUrlSave = (url: string): boolean => {
    const mp = mpRef.current;
    if (!mp) return false;
    const ok = mp.setServerUrl(url);
    if (ok) {
      setServerUrl(mp.getServerUrl());
      setMpError(null);
    }
    return ok;
  };

  const requestAndroidFullscreen = () => {
    try {
      if (!document.fullscreenElement && document.documentElement.requestFullscreen) {
        void document.documentElement.requestFullscreen().catch(() => {});
      }
      const orient = screen.orientation as ScreenOrientation & { lock?: (o: string) => Promise<void> };
      orient?.lock?.('landscape').catch(() => {});
    } catch {
      // ignore unsupported fullscreen/orientation locks
    }
  };

  const handleMapChange = (next: MapId) => {
    setMapId(next);
    try {
      localStorage.setItem('ironjaw_map', next);
    } catch {
      // ignore
    }
    engineRef.current?.setMap(next);
  };

  const handleCycleQuality = () => {
    const next = QUALITY_ORDER[(QUALITY_ORDER.indexOf(quality) + 1) % QUALITY_ORDER.length];
    setQuality(next);
    try {
      localStorage.setItem('ironjaw_quality', next);
    } catch {
      // ignore
    }
    engineRef.current?.setQuality(next);
  };

  const handlePlaySolo = () => {
    requestAndroidFullscreen();
    setMpOpen(false);
    setBoardOpen(false);
    setResults([]);
    engineRef.current?.setMap(mapId);
    engineRef.current?.setProfile(playerName, loadoutId, paintId);
    engineRef.current?.startSoloMatch();
  };

  const handleCycleCamera = () => {
    const cur = hud.cameraMode || cameraMode;
    const next = CAMERA_ORDER[(CAMERA_ORDER.indexOf(cur) + 1) % CAMERA_ORDER.length];
    setCameraMode(next);
    try {
      localStorage.setItem('ironjaw_cam', next);
    } catch {
      // ignore
    }
    engineRef.current?.setCameraMode(next);
  };

  const handleCycleLighting = () => {
    const nextIdx = (LIGHTING_ORDER.indexOf(lighting) + 1) % LIGHTING_ORDER.length;
    const next = LIGHTING_ORDER[nextIdx];
    setLighting(next);
    engineRef.current?.applyLighting(next);
  };

  const handleToggleMute = () => {
    const engine = engineRef.current;
    if (!engine) return;
    const next = engine.audio.toggleMute();
    setMuted(next);
  };

  const handleLeaveToTitle = () => {
    if (room) {
      mpRef.current?.leaveRoom();
      setRoom(null);
      roomRef.current = null;
    }
    setMpOpen(false);
    setBoardOpen(false);
    setResults([]);
    engineRef.current?.returnToTitle();
  };

  const activeCameraMode = phase === 'PLAYING' ? hud.cameraMode : cameraMode;
  const selectedLoadout = TANK_LOADOUTS.find((l) => l.id === loadoutId) || TANK_LOADOUTS[0];
  const selectedPaint = getPaintById(paintId);
  const isRoomHost = Boolean(room && selfId && room.hostId === selfId);
  const hpPct = Math.max(0, Math.min(100, (hud.hp / Math.max(1, hud.maxHp)) * 100));
  const reloadPct = Math.max(0, Math.min(100, hud.reloadProgress * 100));
  const boostPct = Math.max(0, Math.min(100, hud.boostEnergy * 100));

  return (
    <div className="relative w-full h-screen overflow-hidden bg-[#181512] text-[#f3f0e8] select-none">
      {/* Isolated WebGL canvas host */}
      <div ref={mountRef} className="absolute inset-0" />

      {/* Damage radial flash */}
      {phase === 'PLAYING' && hud.damageFlashSeq > 0 && (
        <div
          key={hud.damageFlashSeq}
          className="pointer-events-none fixed inset-0 z-10 animate-iron-hit"
          style={{
            boxShadow: 'inset 0 0 90px 28px rgba(220, 38, 38, 0.58)',
          }}
        />
      )}

      {/* TITLE OVERLAY */}
      {phase === 'TITLE' && !mpOpen && (
        <div className="pointer-events-none fixed inset-0 z-20 flex flex-col justify-between p-4 sm:p-7">
          {/* Top row */}
          <div className="flex items-start justify-between gap-3">
            <IronjawLogo />
            <div className="pointer-events-auto flex items-center gap-1.5 sm:gap-2 flex-wrap justify-end">
              <PWAInstallButton />
              <button
                type="button"
                onClick={handleCycleQuality}
                className="flex items-center gap-1.5 px-2.5 sm:px-3 py-2.5 rounded-lg bg-[#14181a]/88 border border-[#e7e2d5]/20 text-xs font-bold uppercase tracking-wider text-[#f3f0e8] hover:bg-[#23292d] cursor-pointer"
                aria-label="Cycle graphics quality"
                title={`Graphics: ${QUALITY_LABEL[quality]}`}
              >
                <SlidersHorizontal className="w-3.5 h-3.5 text-[#f59e0b]" />
                {QUALITY_LABEL[quality]}
              </button>
              <button
                type="button"
                onClick={handleCycleCamera}
                className="flex items-center gap-1.5 px-2.5 sm:px-3 py-2.5 rounded-lg bg-[#14181a]/88 border border-[#e7e2d5]/20 text-xs font-bold uppercase tracking-wider text-[#f3f0e8] hover:bg-[#23292d] cursor-pointer"
                aria-label="Cycle camera angle"
              >
                <Camera className="w-3.5 h-3.5 text-[#f59e0b]" />
                <span className="hidden sm:inline">{CAMERA_LABEL[activeCameraMode]}</span>
              </button>
              <button
                type="button"
                onClick={handleCycleLighting}
                className="flex items-center gap-1.5 px-2.5 sm:px-3 py-2.5 rounded-lg bg-[#14181a]/88 border border-[#e7e2d5]/20 text-xs font-bold uppercase tracking-wider text-[#f3f0e8] hover:bg-[#23292d] cursor-pointer"
                aria-label="Cycle lighting preset"
              >
                <Sun className="w-3.5 h-3.5 text-[#f59e0b]" />
                <span className="hidden sm:inline">{LIGHTING_LABEL[lighting]}</span>
              </button>
              <button
                type="button"
                onClick={handleToggleMute}
                className="p-2.5 rounded-lg bg-[#14181a]/88 border border-[#e7e2d5]/20 text-[#f3f0e8] hover:bg-[#23292d] cursor-pointer"
                aria-label={muted ? 'Unmute audio' : 'Mute audio'}
              >
                {muted ? <VolumeX className="w-4 h-4 text-[#a8a29e]" /> : <Volume2 className="w-4 h-4 text-[#f59e0b]" />}
              </button>
            </div>
          </div>

          {/* Bottom-left compact loadout + CTA cluster */}
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div className="pointer-events-auto space-y-2.5 max-w-2xl">
              {/* Callsign + Battlefield Map Row */}
              <div className="flex flex-col sm:flex-row gap-2">
                <div className="flex items-center gap-2 rounded-lg bg-[#14181a]/90 border border-[#e7e2d5]/22 px-2.5 py-1.5 sm:w-44 shrink-0">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-[#f59e0b] shrink-0">Name</span>
                  <input
                    type="text"
                    maxLength={14}
                    value={playerName}
                    onChange={(e) => handleNameChange(e.target.value)}
                    placeholder="Callsign"
                    aria-label="Player callsign"
                    className="w-full min-w-0 bg-transparent text-sm font-bold text-[#f7f3ea] placeholder:text-[#7e796e] focus:outline-none"
                  />
                </div>
                <div className="grid grid-cols-3 gap-1.5 flex-1">
                  {MAP_OPTIONS.map((m) => {
                    const active = mapId === m.id;
                    return (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => handleMapChange(m.id)}
                        className={`flex items-center gap-1.5 rounded-lg border px-2 py-1.5 text-left transition-colors cursor-pointer ${
                          active
                            ? 'bg-[#1c1a15]/95 border-[#f59e0b] text-[#fffbeb]'
                            : 'bg-[#14181a]/84 border-[#e7e2d5]/18 text-[#d4cec0] hover:border-[#e7e2d5]/40'
                        }`}
                      >
                        <MapIcon className={`w-3.5 h-3.5 shrink-0 ${active ? 'text-[#f59e0b]' : 'text-[#8e887b]'}`} />
                        <div className="min-w-0">
                          <div className="font-display text-xs sm:text-sm font-extrabold uppercase leading-none truncate">
                            {m.id === 'valley' ? 'Redline Valley' : m.name}
                          </div>
                          <div className="text-[9px] font-medium text-[#aba394] truncate">{m.tagline}</div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Loadout picker */}
              <div className="grid grid-cols-3 gap-2">
                {TANK_LOADOUTS.map((l) => {
                  const active = l.id === loadoutId;
                  return (
                    <button
                      key={l.id}
                      type="button"
                      onClick={() => handleLoadoutChange(l.id)}
                      className={`text-left rounded-lg border px-2.5 py-2 transition-colors cursor-pointer ${
                        active
                          ? 'bg-[#1c1a15]/94 border-[#f59e0b] text-[#fffbeb]'
                          : 'bg-[#14181a]/84 border-[#e7e2d5]/18 text-[#d4cec0] hover:border-[#e7e2d5]/40'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1.5">
                        <span className="font-display text-sm sm:text-base font-extrabold leading-tight truncate">
                          {l.name.replace('M1 ', '')}
                        </span>
                        <span
                          className="w-2.5 h-2.5 rounded-[2px] border border-black/50 shrink-0"
                          style={{ backgroundColor: l.hullColor }}
                        />
                      </div>
                      <div className="mt-0.5 text-[10px] font-medium text-[#aba394] tabular-nums">
                        {l.maxHp} HP · {l.damage} DMG
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* Live 10-color paint bar */}
              <div className="flex items-center gap-1.5 flex-wrap">
                {TANK_PAINTS.map((p) => {
                  const selected = p.id === paintId;
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => handlePaintChange(p.id)}
                      title={p.name}
                      aria-label={p.name}
                      className={`w-6 h-6 rounded-[5px] border-2 transition-transform cursor-pointer ${
                        selected
                          ? 'scale-110 border-[#fbbf24] shadow-[0_0_10px_rgba(245,158,11,0.5)]'
                          : 'border-white/25 hover:border-white/60'
                      }`}
                      style={{ backgroundColor: p.hullColor }}
                    />
                  );
                })}
                <span className="ml-1 text-[10px] font-bold uppercase tracking-wider text-[#e6dfd1]/85 drop-shadow-[0_1px_4px_rgba(0,0,0,0.9)]">
                  {selectedPaint.name}
                </span>
              </div>

              {/* Primary CTAs */}
              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  onClick={handlePlaySolo}
                  className="flex items-center gap-2 px-7 py-3 rounded-lg bg-[#f59e0b] text-[#14181a] font-display text-2xl font-black uppercase tracking-wider shadow-[0_6px_22px_rgba(245,158,11,0.35)] hover:bg-[#fbbf24] transition-colors cursor-pointer"
                >
                  <Play className="w-5 h-5 fill-current" />
                  Play Now
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMpError(null);
                    setMpOpen(true);
                  }}
                  className="flex items-center gap-2 px-5 py-3 rounded-lg bg-[#14181a]/92 border border-[#e7e2d5]/28 text-[#f7f3ea] font-display text-xl font-extrabold uppercase tracking-wider hover:bg-[#23292d] transition-colors cursor-pointer"
                >
                  <Users className="w-4 h-4 text-[#f59e0b]" />
                  Online Room
                </button>
              </div>
            </div>

            <div className="text-[11px] font-semibold tracking-wide text-[#efeae0]/85 drop-shadow-[0_1px_4px_rgba(0,0,0,0.95)] sm:text-right">
              <div className="uppercase text-[#f59e0b] font-bold">{selectedLoadout.role}</div>
              <div>Left Stick Move · Right Pad Aim · Fire & Boost</div>
              <div className="mt-1 text-[10px] uppercase tracking-[0.16em] text-[#e6dfd1]/75">
                Game by <span className="text-[#fbbf24] font-bold">K@ushal</span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* COUNTDOWN OVERLAY */}
      {phase === 'COUNTDOWN' && countdownNum !== null && (
        <div className="pointer-events-none fixed inset-0 z-30 flex items-center justify-center">
          <div
            key={countdownNum}
            className="animate-iron-pop font-display text-9xl font-black text-[#f59e0b] drop-shadow-[0_8px_24px_rgba(0,0,0,0.85)] tabular-nums"
          >
            {countdownNum}
          </div>
        </div>
      )}

      {/* COMBAT HUD */}
      {phase === 'PLAYING' && (
        <>
          {/* Dynamic tactical reticle + hit marker (center in Chase, 120Hz cursor-locked in Tactical/Top) */}
          <div className="pointer-events-none fixed inset-0 z-10 overflow-hidden">
            <div
              ref={reticleRef}
              className="absolute -translate-x-1/2 -translate-y-1/2 flex items-center justify-center"
              style={
                !touchMode && activeCameraMode !== 'chase'
                  ? { left: `${hud.aimScreenX * 100}%`, top: `${hud.aimScreenY * 100}%` }
                  : { left: '50%', top: '50%' }
              }
            >
              <Crosshair
                className={`w-9 h-9 transition-colors duration-100 drop-shadow-[0_1px_4px_rgba(0,0,0,0.9)] ${
                  hud.reticleLocked ? 'text-[#ef4444]' : 'text-[#f7f3ea]/85'
                }`}
                strokeWidth={hud.reticleLocked ? 2.4 : 1.75}
              />
              {hud.hitMarkerSeq > 0 && (
                <div
                  key={hud.hitMarkerSeq}
                  className={`animate-iron-pop absolute font-sans text-2xl font-black leading-none ${
                    hud.hitMarkerKill ? 'text-[#ef4444]' : 'text-[#fbbf24]'
                  }`}
                >
                  ×
                </div>
              )}
            </div>
          </div>

          {/* Top bar — unboxed, flat readability */}
          <div className="pointer-events-none fixed top-0 left-0 right-0 z-20 flex items-start justify-between p-3 sm:p-4 gap-3">
            {/* Top-left: Kills / Score + Compact Tactical Minimap */}
            <div className="flex flex-col gap-2 leading-none drop-shadow-[0_2px_6px_rgba(0,0,0,0.92)]">
              <div>
                <div className="flex items-baseline gap-2.5 tabular-nums">
                  <span className="font-display text-3xl sm:text-4xl font-black text-[#f7f3ea]">
                    {hud.kills}
                    <span className="text-lg font-bold text-[#f59e0b]">/{hud.targetKills}</span>
                  </span>
                  <span className="text-[11px] font-bold uppercase tracking-widest text-[#e6dfd1]/85">Kills</span>
                </div>
                <div className="mt-1 flex items-center gap-2.5 text-xs font-bold text-[#e6dfd1]/85 tabular-nums">
                  <span>{hud.score} PTS</span>
                  {room && <span className="text-[#fbbf24]">RM {room.code}</span>}
                  {room && hud.pingMs !== null && (
                    <span className={hud.pingMs < 90 ? 'text-emerald-400' : hud.pingMs < 180 ? 'text-amber-300' : 'text-red-400'}>
                      {hud.pingMs}ms
                    </span>
                  )}
                </div>
              </div>

              {/* Compact tactical radar minimap synced to current battlefield */}
              <div
                className={`relative w-20 h-20 sm:w-24 sm:h-24 rounded-md border border-[#e7e2d5]/24 overflow-hidden ${
                  hud.mapId === 'valley' ? 'bg-[#1e2a1f]/90' : 'bg-[#14181a]/82'
                }`}
              >
                <svg className="absolute inset-0 w-full h-full" viewBox="0 0 100 100" aria-hidden="true">
                  {hud.mapId === 'valley' ? (
                    <>
                      {/* Outer Beltway Loop (±460 => 11.7..88.3) */}
                      <rect x="11.7" y="11.7" width="76.6" height="76.6" fill="none" stroke="#627060" strokeWidth="2.4" />
                      {/* Cross Expressways & District Boulevards (±260 => 28.3/71.7) */}
                      <line x1="50" y1="0" x2="50" y2="100" stroke="#768077" strokeWidth="3.2" />
                      <line x1="0" y1="50" x2="100" y2="50" stroke="#768077" strokeWidth="3.2" />
                      <line x1="28.3" y1="11.7" x2="28.3" y2="88.3" stroke="#5d695c" strokeWidth="1.8" />
                      <line x1="71.7" y1="11.7" x2="71.7" y2="88.3" stroke="#5d695c" strokeWidth="1.8" />
                      <line x1="11.7" y1="73.7" x2="88.3" y2="73.7" stroke="#5d695c" strokeWidth="1.8" />
                      {/* Highland River (z=115 => y=59.6) */}
                      <rect x="0" y="57.9" width="100" height="3.4" fill="#2c7596" />
                      {/* 3 Tank Bridges */}
                      <rect x="26.8" y="57.4" width="3.0" height="4.4" fill="#d0d4d2" />
                      <rect x="48.2" y="57.4" width="3.6" height="4.4" fill="#d0d4d2" />
                      <rect x="70.2" y="57.4" width="3.0" height="4.4" fill="#d0d4d2" />
                      {/* Central Citadel Plaza */}
                      <circle cx="50" cy="50" r="5.4" fill="#5e6463" stroke="#b9c0bd" strokeWidth="0.9" />
                      {/* West Airfield Runway + Helipad */}
                      <rect x="23.5" y="24.6" width="3.8" height="23.3" fill="#464d52" stroke="#9aa3a6" strokeWidth="0.6" />
                      <circle cx="32" cy="40" r="2.2" fill="#464d52" stroke="#e5b94c" strokeWidth="0.6" />
                      {/* East Refinery Silos */}
                      <circle cx="75" cy="41.6" r="1.4" fill="#cbd5e1" />
                      <circle cx="79.3" cy="41.6" r="1.4" fill="#cbd5e1" />
                      <circle cx="75" cy="37" r="1.6" fill="#cbd5e1" />
                      <circle cx="79.6" cy="37" r="1.4" fill="#cbd5e1" />
                      <circle cx="75" cy="32.5" r="1.3" fill="#cbd5e1" />
                      <circle cx="79.3" cy="32.5" r="1.7" fill="#cbd5e1" />
                      {/* South Harbor Container Yards */}
                      <rect x="27" y="76" width="14" height="7" fill="#7c5d41" opacity="0.85" />
                      <rect x="59" y="76" width="14" height="7" fill="#526478" opacity="0.85" />
                    </>
                  ) : (
                    <>
                      <rect x="14" y="14" width="72" height="72" fill="none" stroke={hud.mapId === 'alpine' ? '#6d8aa3' : '#5b554a'} strokeWidth="4" />
                      <line x1="50" y1="0" x2="50" y2="100" stroke={hud.mapId === 'alpine' ? '#95b2c9' : '#6c6558'} strokeWidth="6" />
                      <line x1="0" y1="50" x2="100" y2="50" stroke={hud.mapId === 'alpine' ? '#95b2c9' : '#6c6558'} strokeWidth="6" />
                      {hud.mapId === 'alpine' && (
                        <circle cx="50" cy="50" r="16" fill="#5da0c4" fillOpacity="0.65" stroke="#c8e6f5" strokeWidth="1.5" />
                      )}
                    </>
                  )}
                  {hud.minimap.map((pt, i) => {
                    const mx = (pt.x * 0.5 + 0.5) * 100;
                    const my = (pt.z * 0.5 + 0.5) * 100;
                    if (pt.kind === 'self') {
                      const deg = -((pt.yaw || 0) * 180) / Math.PI + 180;
                      return (
                        <g key={`m_self_${i}`} transform={`translate(${mx} ${my}) rotate(${deg})`}>
                          <polygon points="0,-6 4.5,5 0,2.5 -4.5,5" fill="#fbbf24" stroke="#14181a" strokeWidth="1" />
                        </g>
                      );
                    }
                    if (pt.kind === 'enemy') {
                      return <circle key={`m_e_${i}`} cx={mx} cy={my} r="3.4" fill="#ef4444" stroke="#14181a" strokeWidth="0.9" />;
                    }
                    const color = pt.kind === 'repair' ? '#22c55e' : pt.kind === 'overcharge' ? '#f59e0b' : '#38bdf8';
                    return <rect key={`m_c_${i}`} x={mx - 2} y={my - 2} width="4" height="4" fill={color} opacity="0.85" />;
                  })}
                </svg>
              </div>
            </div>

            {/* Top-center: Clock + slim kill feed */}
            <div className="flex flex-col items-center gap-1.5">
              <div className="font-display text-2xl sm:text-3xl font-black tracking-wider text-[#f7f3ea] drop-shadow-[0_2px_6px_rgba(0,0,0,0.95)] tabular-nums">
                {formatClock(hud.timeRemaining)}
              </div>
              {hud.killFeed.length > 0 && (
                <div className="flex flex-col items-center gap-0.5 max-w-[260px]">
                  {hud.killFeed.slice(0, 3).map((item) => (
                    <div
                      key={item.id}
                      className="animate-iron-slide rounded bg-[#14181a]/78 px-2 py-0.5 text-[11px] font-bold tracking-wide text-[#f3f0e8] whitespace-nowrap"
                    >
                      <span style={{ color: item.killerColor }}>{item.killerName}</span>
                      <span className="mx-1.5 text-[#f59e0b]">KO</span>
                      <span style={{ color: item.victimColor }}>{item.victimName}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Top-right: compact utility controls */}
            <div className="pointer-events-auto flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setBoardOpen((v) => !v)}
                className={`p-2.5 rounded-lg border text-[#f3f0e8] cursor-pointer ${
                  boardOpen
                    ? 'bg-[#2a2318] border-[#f59e0b]'
                    : 'bg-[#14181a]/82 border-[#e7e2d5]/20 hover:bg-[#23292d]'
                }`}
                aria-label="Toggle live scoreboard"
                title="Scoreboard (Tab)"
              >
                <Trophy className="w-4 h-4 text-[#f59e0b]" />
              </button>
              <button
                type="button"
                onClick={handleCycleQuality}
                className="hidden sm:flex items-center gap-1 px-2.5 py-2.5 rounded-lg bg-[#14181a]/82 border border-[#e7e2d5]/20 text-[11px] font-bold uppercase tracking-wider text-[#f3f0e8] hover:bg-[#23292d] cursor-pointer"
                aria-label="Cycle graphics quality"
                title={`Graphics: ${QUALITY_LABEL[quality]}`}
              >
                <SlidersHorizontal className="w-3.5 h-3.5 text-[#f59e0b]" />
                {QUALITY_LABEL[quality]}
              </button>
              <button
                type="button"
                onClick={handleCycleCamera}
                className="flex items-center gap-1 px-2.5 py-2.5 rounded-lg bg-[#14181a]/86 border border-[#f59e0b]/40 text-[11px] font-bold uppercase tracking-wider text-[#f7f3ea] hover:bg-[#23292d] cursor-pointer"
                aria-label="Switch camera view"
                title={`Camera: ${CAMERA_LABEL[activeCameraMode]} (C)`}
              >
                <Camera className="w-3.5 h-3.5 text-[#f59e0b]" />
                <span className="hidden sm:inline">{CAMERA_LABEL[activeCameraMode]}</span>
              </button>
              <button
                type="button"
                onClick={handleCycleLighting}
                className="p-2.5 rounded-lg bg-[#14181a]/82 border border-[#e7e2d5]/20 text-[#f3f0e8] hover:bg-[#23292d] cursor-pointer"
                aria-label="Cycle lighting"
                title={`Lighting: ${LIGHTING_LABEL[lighting]}`}
              >
                <Sun className="w-4 h-4 text-[#f59e0b]" />
              </button>
              <button
                type="button"
                onClick={handleToggleMute}
                className="p-2.5 rounded-lg bg-[#14181a]/82 border border-[#e7e2d5]/20 text-[#f3f0e8] hover:bg-[#23292d] cursor-pointer"
                aria-label={muted ? 'Unmute' : 'Mute'}
              >
                {muted ? <VolumeX className="w-4 h-4 text-[#a8a29e]" /> : <Volume2 className="w-4 h-4 text-[#f59e0b]" />}
              </button>
              <button
                type="button"
                onClick={handleLeaveToTitle}
                className="p-2.5 rounded-lg bg-[#14181a]/82 border border-[#e7e2d5]/20 text-[#f3f0e8] hover:bg-red-950/85 hover:border-red-500/50 cursor-pointer"
                aria-label="Leave match"
                title="Leave match"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Live Scoreboard Drawer */}
          {boardOpen && (
            <div className="fixed inset-x-0 top-16 z-30 flex justify-center px-3 pointer-events-none">
              <div className="pointer-events-auto w-full max-w-md rounded-xl border border-[#f59e0b]/45 bg-[#14181a]/95 shadow-2xl overflow-hidden">
                <div className="flex items-center justify-between border-b border-[#e7e2d5]/12 px-4 py-2.5">
                  <div className="flex items-center gap-2">
                    <Trophy className="w-4 h-4 text-[#f59e0b]" />
                    <span className="font-display text-lg font-extrabold uppercase tracking-wider">Live Standings</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setBoardOpen(false)}
                    className="p-1 rounded text-[#b8b1a3] hover:text-white cursor-pointer"
                    aria-label="Close scoreboard"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
                <table className="w-full text-left text-xs tabular-nums">
                  <thead>
                    <tr className="border-b border-[#e7e2d5]/10 text-[10px] font-bold uppercase tracking-wider text-[#9c9586]">
                      <th className="py-1.5 pl-4 pr-2">#</th>
                      <th className="py-1.5 pr-2">Commander</th>
                      <th className="py-1.5 px-2 text-right">K</th>
                      <th className="py-1.5 px-2 text-right">D</th>
                      <th className="py-1.5 pl-2 pr-4 text-right">PTS</th>
                    </tr>
                  </thead>
                  <tbody>
                    {hud.scoreboard.map((entry, idx) => (
                      <tr
                        key={entry.id}
                        className={`border-b border-[#e7e2d5]/6 ${entry.isSelf ? 'bg-[#2a2318] text-[#fffbeb]' : 'text-[#e2dcd0]'}`}
                      >
                        <td className="py-1.5 pl-4 pr-2 font-display text-sm font-black text-[#f59e0b]">{idx + 1}</td>
                        <td className="py-1.5 pr-2">
                          <div className="flex items-center gap-1.5 min-w-0">
                            <span
                              className="w-2.5 h-2.5 rounded-[2px] border border-black/40 shrink-0"
                              style={{ backgroundColor: entry.hullColor }}
                            />
                            <span className="font-bold truncate">{entry.name}</span>
                            {entry.isBot && <span className="text-[9px] uppercase text-[#8e887b]">AI</span>}
                          </div>
                        </td>
                        <td className="py-1.5 px-2 text-right font-bold">{entry.kills}</td>
                        <td className="py-1.5 px-2 text-right text-[#aba394]">{entry.deaths}</td>
                        <td className="py-1.5 pl-2 pr-4 text-right font-bold text-[#fbbf24]">{entry.score}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Room notice toast (e.g. host transfer) */}
          {roomNotice && (
            <div className="pointer-events-none fixed bottom-24 left-1/2 -translate-x-1/2 z-30 rounded-lg border border-[#f59e0b]/50 bg-[#14181a]/92 px-3.5 py-1.5 text-xs font-bold text-[#fde68a] shadow-lg">
              {roomNotice}
            </div>
          )}

          {/* Center-top transient action banner */}
          {hud.banner && (
            <div
              key={hud.banner.seq}
              className="pointer-events-none fixed top-20 left-1/2 -translate-x-1/2 z-20 text-center animate-iron-pop"
            >
              <div className="font-display text-3xl sm:text-4xl font-black uppercase tracking-wider text-[#fbbf24] drop-shadow-[0_3px_10px_rgba(0,0,0,0.95)]">
                {hud.banner.text}
              </div>
              {hud.banner.sub && (
                <div className="text-xs font-bold uppercase tracking-widest text-[#f3f0e8] drop-shadow-[0_2px_6px_rgba(0,0,0,0.95)]">
                  {hud.banner.sub}
                </div>
              )}
            </div>
          )}

          {/* Respawn countdown */}
          {!hud.alive && (
            <div className="pointer-events-none fixed inset-0 z-20 flex flex-col items-center justify-center bg-[#0d0e10]/45">
              <div className="font-display text-4xl font-black uppercase tracking-wider text-[#ef4444] drop-shadow-[0_4px_12px_rgba(0,0,0,0.95)]">
                Armor Destroyed
              </div>
              <div className="mt-1 font-display text-2xl font-bold text-[#f7f3ea] tabular-nums">
                Respawning in {Math.max(1, Math.ceil(hud.respawnIn))}
              </div>
            </div>
          )}

          {/* Bottom-center slim vehicle telemetry strip */}
          <div className="pointer-events-none fixed bottom-3 left-1/2 -translate-x-1/2 z-20 flex flex-col items-center gap-1.5 w-[210px] sm:w-[290px]">
            {hud.overchargeTimer > 0 && (
              <div className="text-[10px] font-black uppercase tracking-[0.2em] text-[#fb923c] drop-shadow-[0_1px_4px_rgba(0,0,0,0.95)] tabular-nums">
                Overcharge {hud.overchargeTimer.toFixed(1)}s
              </div>
            )}
            <div className="w-full rounded-md bg-[#14181a]/86 border border-[#e7e2d5]/20 px-2.5 py-1.5 space-y-1">
              <div className="flex items-center justify-between text-[11px] font-bold tabular-nums">
                <span className="uppercase tracking-wider text-[#dfd8ca]">Hull</span>
                <span className={hpPct < 30 ? 'text-[#f87171]' : 'text-[#4ade80]'}>
                  {Math.max(0, Math.round(hud.hp))}/{hud.maxHp}
                </span>
                <span className="text-[#f59e0b]">{hud.speedKmh} km/h</span>
              </div>
              <div className="h-2 w-full rounded-[2px] bg-[#2a2f33] overflow-hidden">
                <div
                  className={`h-full transition-[width] duration-75 ${
                    hpPct < 30 ? 'bg-[#ef4444]' : hpPct < 60 ? 'bg-[#f59e0b]' : 'bg-[#22c55e]'
                  }`}
                  style={{ width: `${hpPct}%` }}
                />
              </div>
              <div className="grid grid-cols-2 gap-1.5 pt-0.5">
                <div className="h-1 rounded-[2px] bg-[#2a2f33] overflow-hidden" title="Reload">
                  <div className="h-full bg-[#fbbf24]" style={{ width: `${reloadPct}%` }} />
                </div>
                <div className="h-1 rounded-[2px] bg-[#2a2f33] overflow-hidden" title="Boost">
                  <div className="h-full bg-[#38bdf8]" style={{ width: `${boostPct}%` }} />
                </div>
              </div>
            </div>
          </div>

          {/* Dual-thumb Android landscape controls */}
          <TankTouchControls
            visible={touchMode && hud.alive}
            cameraMode={activeCameraMode}
            reloadProgress={hud.reloadProgress}
            boostEnergy={hud.boostEnergy}
            repairCharge={hud.repairCharge}
            hp={hud.hp}
            maxHp={hud.maxHp}
            onDrive={(x, y) => engineRef.current?.setDriveInput(x, y)}
            onAimDelta={(dx, dy) => engineRef.current?.addTurretDelta(dx, dy)}
            onAimStick={(x, y, active) => engineRef.current?.setAimStick(x, y, active)}
            onFireChange={(f) => engineRef.current?.setTouchFiring(f)}
            onBoostChange={(b) => engineRef.current?.setTouchBoost(b)}
            onRepair={() => engineRef.current?.triggerRepair()}
          />

          {/* Fullscreen landscape lock prompt when phone is held vertically */}
          {isPortrait && !portraitDismissed && (
            <div className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#101214]/96 p-6 text-center">
              <div className="w-16 h-16 rounded-2xl border-2 border-[#f59e0b] bg-[#1e1b16] flex items-center justify-center">
                <Smartphone className="w-8 h-8 text-[#f59e0b] -rotate-90" />
              </div>
              <h2 className="mt-5 font-display text-3xl font-black uppercase tracking-wide text-[#f7f3ea]">
                Rotate to Landscape
              </h2>
              <p className="mt-2 max-w-xs text-sm text-[#c7c0b2]">
                Tank Rush! is built for wide horizontal dual-thumb play. Turn your phone sideways or tap below to lock fullscreen landscape.
              </p>
              <button
                type="button"
                onClick={() => {
                  requestAndroidFullscreen();
                  setPortraitDismissed(true);
                }}
                className="mt-6 flex items-center gap-2 px-6 py-3.5 rounded-lg bg-[#f59e0b] text-[#14181a] font-display text-xl font-extrabold uppercase tracking-wider cursor-pointer"
              >
                <RotateCw className="w-5 h-5" />
                Enter Landscape Fullscreen
              </button>
              <button
                type="button"
                onClick={() => setPortraitDismissed(true)}
                className="mt-4 text-xs font-semibold uppercase tracking-wider text-[#9c9586] underline underline-offset-4 cursor-pointer"
              >
                Continue anyway
              </button>
            </div>
          )}
        </>
      )}

      {/* Landscape nudge on Title screen if opened vertically on a phone */}
      {phase === 'TITLE' && isPortrait && !portraitDismissed && (
        <div className="pointer-events-auto fixed top-3 left-1/2 -translate-x-1/2 z-40 flex items-center gap-2.5 rounded-lg bg-[#14181a]/95 border border-[#f59e0b]/55 px-3.5 py-2 shadow-xl">
          <RotateCw className="w-4 h-4 text-[#f59e0b] shrink-0" />
          <span className="text-xs font-bold uppercase tracking-wider text-[#fde68a] whitespace-nowrap">
            Best in landscape
          </span>
          <button
            type="button"
            onClick={() => {
              requestAndroidFullscreen();
              setPortraitDismissed(true);
            }}
            className="px-2.5 py-1 rounded bg-[#f59e0b] text-[10px] font-black uppercase tracking-wider text-[#14181a] cursor-pointer"
          >
            Lock
          </button>
        </div>
      )}

      {/* ROUND OVER / SCOREBOARD */}
      {phase === 'ROUND_OVER' && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-[#0d0e10]/85 p-3 sm:p-5">
          <div className="w-full max-w-2xl max-h-[92vh] overflow-y-auto rounded-xl border border-[#f59e0b]/40 bg-[#14181a] text-[#f3f0e8] shadow-2xl">
            <div className="flex items-center justify-between border-b border-[#e7e2d5]/12 px-5 py-4">
              <div className="flex items-center gap-3">
                <Trophy className="w-7 h-7 text-[#f59e0b]" />
                <div>
                  <h2 className="font-display text-3xl font-black uppercase tracking-wide leading-none">
                    {results[0]?.isSelf ? 'Victory' : 'Battle Complete'}
                  </h2>
                  <div className="mt-0.5 text-xs font-semibold uppercase tracking-wider text-[#b8b1a3]">
                    {results[0] ? `Top Commander: ${results[0].name}` : 'Final Standings'}
                  </div>
                </div>
              </div>
              <span className="font-display text-xl font-extrabold text-[#f59e0b] tabular-nums">
                {results.find((r) => r.isSelf)?.kills ?? hud.kills} Kills
              </span>
            </div>

            <div className="p-4 sm:p-5 space-y-4">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm tabular-nums">
                  <thead>
                    <tr className="border-b border-[#e7e2d5]/12 text-[11px] font-bold uppercase tracking-wider text-[#9c9586]">
                      <th className="py-2 pr-2">#</th>
                      <th className="py-2 pr-2">Commander</th>
                      <th className="py-2 px-2 text-right">K</th>
                      <th className="py-2 px-2 text-right">D</th>
                      <th className="py-2 px-2 text-right">DMG</th>
                      <th className="py-2 pl-2 text-right">Score</th>
                    </tr>
                  </thead>
                  <tbody>
                    {results.map((entry, idx) => (
                      <tr
                        key={entry.id}
                        className={`border-b border-[#e7e2d5]/8 ${
                          entry.isSelf ? 'bg-[#2a2318] text-[#fffbeb]' : 'text-[#e2dcd0]'
                        }`}
                      >
                        <td className="py-2.5 pr-2 font-display text-lg font-black text-[#f59e0b]">{idx + 1}</td>
                        <td className="py-2.5 pr-2">
                          <div className="flex items-center gap-2">
                            <span
                              className="w-3 h-3 rounded-[2px] border border-black/40 shrink-0"
                              style={{ backgroundColor: entry.hullColor }}
                            />
                            <span className="font-bold">{entry.name}</span>
                            {entry.isSelf && (
                              <span className="text-[10px] font-bold uppercase text-[#fbbf24]">You</span>
                            )}
                            {entry.isBot && (
                              <span className="text-[10px] font-semibold uppercase text-[#8e887b]">AI</span>
                            )}
                          </div>
                        </td>
                        <td className="py-2.5 px-2 text-right font-bold">{entry.kills}</td>
                        <td className="py-2.5 px-2 text-right text-[#aba394]">{entry.deaths}</td>
                        <td className="py-2.5 px-2 text-right text-[#aba394]">{Math.round(entry.damageDealt)}</td>
                        <td className="py-2.5 pl-2 text-right font-bold text-[#fbbf24]">{entry.score}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="flex flex-wrap items-center justify-end gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={handleLeaveToTitle}
                  className="px-4 py-2.5 rounded-lg border border-[#e7e2d5]/20 bg-[#1d2226] text-xs font-bold uppercase tracking-wider text-[#dfd8ca] hover:bg-[#2a3137] cursor-pointer"
                >
                  Title
                </button>
                {room ? (
                  isRoomHost ? (
                    <button
                      type="button"
                      onClick={() => {
                        mpRef.current?.returnToLobby();
                        setMpOpen(true);
                      }}
                      className="flex items-center gap-2 px-6 py-2.5 rounded-lg bg-[#f59e0b] text-[#14181a] font-display text-lg font-extrabold uppercase tracking-wider hover:bg-[#fbbf24] cursor-pointer"
                    >
                      <Users className="w-4 h-4" />
                      Back to Lobby
                    </button>
                  ) : (
                    <span className="px-4 py-2.5 text-xs font-bold uppercase tracking-wider text-[#b8b1a3]">
                      Waiting for host to start next match
                    </span>
                  )
                ) : (
                  <button
                    type="button"
                    onClick={handlePlaySolo}
                    className="flex items-center gap-2 px-6 py-2.5 rounded-lg bg-[#f59e0b] text-[#14181a] font-display text-lg font-extrabold uppercase tracking-wider hover:bg-[#fbbf24] cursor-pointer"
                  >
                    <RotateCcw className="w-4 h-4" />
                    Play Again
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* MULTIPLAYER MODAL */}
      <MultiplayerModal
        open={mpOpen}
        connected={connected}
        pingMs={pingMs}
        room={room}
        selfId={selfId}
        error={mpError}
        notice={roomNotice}
        playerName={playerName}
        loadoutId={loadoutId}
        paintId={paintId}
        mapId={mapId}
        serverUrl={serverUrl}
        initialJoinCode={initialJoinCode}
        onNameChange={handleNameChange}
        onLoadoutChange={handleLoadoutChange}
        onPaintChange={handlePaintChange}
        onServerUrlSave={handleServerUrlSave}
        onReconnect={() => {
          setMpError(null);
          mpRef.current?.reconnectNow();
        }}
        onCreateRoom={() => {
          setMpError(null);
          mpRef.current?.createRoom(playerName.trim() || 'Ranger', loadoutId, selectedPaint.hullColor, mapId);
        }}
        onJoinRoom={(code) => {
          setMpError(null);
          mpRef.current?.joinRoom(code, playerName.trim() || 'Ranger', loadoutId, selectedPaint.hullColor);
        }}
        onUpdateSettings={(settings) => {
          if (settings.mapId) {
            handleMapChange(settings.mapId);
          }
          mpRef.current?.updateSettings(settings);
        }}
        onLeaveRoom={() => {
          mpRef.current?.leaveRoom();
          setRoom(null);
          roomRef.current = null;
        }}
        onStartMatch={() => {
          requestAndroidFullscreen();
          mpRef.current?.startMatch();
        }}
        onClose={() => {
          setMpOpen(false);
          if (phase === 'LOBBY') {
            engineRef.current?.setPhase('TITLE');
          }
        }}
      />
    </div>
  );
}
