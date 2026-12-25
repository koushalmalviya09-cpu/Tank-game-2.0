export type GamePhase = 'TITLE' | 'LOBBY' | 'COUNTDOWN' | 'PLAYING' | 'ROUND_OVER';

export type LightingPreset = 'golden' | 'midday' | 'duststorm';

export type CameraMode = 'chase' | 'tactical' | 'overhead';

export type MapId = 'desert' | 'alpine' | 'valley';

export type GraphicsQuality = 'fast' | 'high' | 'ultra';

export interface MapOption {
  id: MapId;
  name: string;
  tagline: string;
}

export const MAP_OPTIONS: MapOption[] = [
  { id: 'desert', name: 'Desert Outpost', tagline: '240×240 Crossroads' },
  { id: 'alpine', name: 'Alpine Frostbase', tagline: '240×240 Frozen Lake' },
  { id: 'valley', name: 'Redline Valley', tagline: '1200×1200 Mega Map' },
];

export type TankLoadoutId = 'sandstorm' | 'viper' | 'ironclad';

export interface TankLoadout {
  id: TankLoadoutId;
  name: string;
  role: string;
  hullColor: string;
  camoAccent: string;
  turretColor: string;
  maxHp: number;
  speed: number;
  turnSpeed: number;
  reloadSeconds: number;
  damage: number;
}

export const TANK_LOADOUTS: TankLoadout[] = [
  {
    id: 'sandstorm',
    name: 'M1 Sandstorm',
    role: 'Balanced MBT',
    hullColor: '#b5986f',
    camoAccent: '#7d6647',
    turretColor: '#a3875e',
    maxHp: 120,
    speed: 13.8,
    turnSpeed: 2.35,
    reloadSeconds: 1.05,
    damage: 38,
  },
  {
    id: 'viper',
    name: 'Viper Recon',
    role: 'Fast Flanker',
    hullColor: '#5c6650',
    camoAccent: '#394132',
    turretColor: '#4e5844',
    maxHp: 95,
    speed: 17.5,
    turnSpeed: 2.95,
    reloadSeconds: 0.78,
    damage: 29,
  },
  {
    id: 'ironclad',
    name: 'Ironclad Urban',
    role: 'Heavy Armor',
    hullColor: '#585c60',
    camoAccent: '#36393c',
    turretColor: '#484c50',
    maxHp: 155,
    speed: 11.4,
    turnSpeed: 1.95,
    reloadSeconds: 1.35,
    damage: 48,
  },
];

export type TankPaintId =
  | 'sand'
  | 'olive'
  | 'slate'
  | 'crimson'
  | 'cobalt'
  | 'amber'
  | 'arctic'
  | 'emerald'
  | 'rust'
  | 'obsidian';

export interface TankPaint {
  id: TankPaintId;
  name: string;
  hullColor: string;
  camoAccent: string;
  turretColor: string;
}

export const TANK_PAINTS: TankPaint[] = [
  { id: 'sand', name: 'Desert Sand', hullColor: '#b5986f', camoAccent: '#7d6647', turretColor: '#a3875e' },
  { id: 'olive', name: 'Olive Drab', hullColor: '#5c6650', camoAccent: '#394132', turretColor: '#4e5844' },
  { id: 'slate', name: 'Urban Slate', hullColor: '#585c60', camoAccent: '#36393c', turretColor: '#484c50' },
  { id: 'crimson', name: 'Crimson Raider', hullColor: '#a83c36', camoAccent: '#63211d', turretColor: '#8f302b' },
  { id: 'cobalt', name: 'Cobalt Navy', hullColor: '#36628c', camoAccent: '#1e3954', turretColor: '#2c5175' },
  { id: 'amber', name: 'Hazard Amber', hullColor: '#c98a2e', camoAccent: '#7c5115', turretColor: '#b07824' },
  { id: 'arctic', name: 'Arctic Frost', hullColor: '#cfd6db', camoAccent: '#7b8894', turretColor: '#b5c0c9' },
  { id: 'emerald', name: 'Jungle Ops', hullColor: '#2e6e58', camoAccent: '#1b4235', turretColor: '#255c49' },
  { id: 'rust', name: 'Canyon Rust', hullColor: '#a45739', camoAccent: '#5f311f', turretColor: '#8c482f' },
  { id: 'obsidian', name: 'Shadow Ops', hullColor: '#34373c', camoAccent: '#1a1c20', turretColor: '#272a2f' },
];

export function getPaintById(id: TankPaintId): TankPaint {
  return TANK_PAINTS.find((p) => p.id === id) || TANK_PAINTS[0];
}

export function getPaintFromHex(hullHex: string): TankPaint {
  const lower = hullHex.toLowerCase();
  const match = TANK_PAINTS.find((p) => p.hullColor.toLowerCase() === lower);
  if (match) return match;
  // Derive complementary darker accent & turret tones from any valid hex
  const clean = lower.replace('#', '');
  if (!/^[0-9a-f]{6}$/.test(clean)) return TANK_PAINTS[0];
  const darken = (factor: number) => {
    const r = Math.max(0, Math.min(255, Math.round(parseInt(clean.slice(0, 2), 16) * factor)));
    const g = Math.max(0, Math.min(255, Math.round(parseInt(clean.slice(2, 4), 16) * factor)));
    const b = Math.max(0, Math.min(255, Math.round(parseInt(clean.slice(4, 6), 16) * factor)));
    return `#${r.toString(16).padStart(2, '0')}${g.toString(16).padStart(2, '0')}${b.toString(16).padStart(2, '0')}`;
  };
  return {
    id: 'sand',
    name: 'Custom',
    hullColor: `#${clean}`,
    camoAccent: darken(0.62),
    turretColor: darken(0.86),
  };
}

export interface BoxObstacle {
  id: string;
  cx: number;
  cz: number;
  hx: number;
  hz: number;
  height: number;
  kind: 'container' | 'wall' | 'shed' | 'sandbag' | 'tower';
}

export interface RoomPlayer {
  id: string;
  name: string;
  loadoutId: TankLoadoutId;
  hullColor: string;
  x: number;
  z: number;
  vx: number;
  vz: number;
  hullYaw: number;
  turretYaw: number;
  pitch: number;
  hp: number;
  maxHp: number;
  alive: boolean;
  kills: number;
  deaths: number;
  damageDealt: number;
  score: number;
}

export interface RoomState {
  code: string;
  hostId: string;
  phase: 'lobby' | 'countdown' | 'playing' | 'finished';
  roundSeconds: number;
  targetKills: number;
  fillBots: boolean;
  mapId: MapId;
  countdownEndsAt: number | null;
  startedAt: number | null;
  seed: number;
  players: RoomPlayer[];
}

export interface KillFeedItem {
  id: number;
  killerName: string;
  killerColor: string;
  victimName: string;
  victimColor: string;
}

export interface RemoteShellEvent {
  ownerId: string;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  damage: number;
  overcharge: boolean;
}

export interface ScoreboardEntry {
  id: string;
  name: string;
  loadoutName: string;
  hullColor: string;
  isBot: boolean;
  isSelf: boolean;
  kills: number;
  deaths: number;
  damageDealt: number;
  score: number;
  alive: boolean;
}

export interface MinimapPoint {
  x: number;
  z: number;
  yaw?: number;
  kind: 'self' | 'enemy' | 'repair' | 'overcharge' | 'fuel';
}

export interface HudSnapshot {
  timeRemaining: number;
  targetKills: number;
  hp: number;
  maxHp: number;
  reloadProgress: number; // 0..1 (1 = ready)
  boostEnergy: number; // 0..1
  repairCharge: number; // 0..1 (1 = ready)
  overchargeTimer: number;
  speedKmh: number;
  kills: number;
  deaths: number;
  score: number;
  alive: boolean;
  respawnIn: number;
  reticleLocked: boolean;
  aimScreenX: number; // 0..1 normalized viewport
  aimScreenY: number; // 0..1 normalized viewport
  cameraMode: CameraMode;
  hitMarkerSeq: number;
  hitMarkerKill: boolean;
  damageFlashSeq: number;
  banner: { text: string; sub?: string; seq: number } | null;
  killFeed: KillFeedItem[];
  scoreboard: ScoreboardEntry[];
  minimap: MinimapPoint[];
  mapId: MapId;
  pingMs: number | null;
}
