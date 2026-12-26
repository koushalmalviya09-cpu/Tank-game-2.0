import type { MapId, RemoteShellEvent, RoomPlayer, RoomState, TankLoadoutId } from './types';

const SERVER_URL_STORAGE_KEY = 'ironjaw_server_url';

export function isPackagedAppOrigin(): boolean {
  if (typeof window === 'undefined') return false;
  const { protocol, hostname, port } = window.location;
  const cap = (window as unknown as { Capacitor?: { isNativePlatform?: () => boolean } }).Capacitor;
  if (cap?.isNativePlatform?.()) return true;
  if (protocol === 'capacitor:' || protocol === 'file:' || protocol === 'ionic:') return true;
  // Capacitor Android defaults to https://localhost (no port)
  if ((hostname === 'localhost' || hostname === '127.0.0.1') && !port) return true;
  return false;
}

export function normalizeWsUrl(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  let candidate = trimmed;
  if (!/^(wss?|https?):\/\//i.test(candidate)) {
    candidate = `https://${candidate}`;
  }
  try {
    const parsed = new URL(candidate);
    if (parsed.protocol === 'https:') parsed.protocol = 'wss:';
    else if (parsed.protocol === 'http:') parsed.protocol = 'ws:';
    else if (parsed.protocol !== 'wss:' && parsed.protocol !== 'ws:') return null;
    parsed.search = '';
    parsed.hash = '';
    const cleanPath = parsed.pathname.replace(/\/+$/, '');
    parsed.pathname = cleanPath.endsWith('/ws') ? cleanPath : `${cleanPath}/ws`;
    return parsed.toString();
  } catch {
    return null;
  }
}

export function getSavedServerUrl(): string {
  try {
    return localStorage.getItem(SERVER_URL_STORAGE_KEY) || '';
  } catch {
    return '';
  }
}

export function getDefaultServerUrl(): string {
  const envUrl = (import.meta.env?.VITE_SERVER_URL as string | undefined) || '';
  if (envUrl.trim()) return envUrl.trim();
  if (isPackagedAppOrigin()) return '';
  if (typeof window === 'undefined') return '';
  return `${window.location.protocol}//${window.location.host}`;
}

export interface IronjawMultiplayerHandlers {
  onConnected?: (id: string) => void;
  onConnectionChange?: (connected: boolean) => void;
  onPing?: (rttMs: number) => void;
  onRoomState?: (room: RoomState) => void;
  onRoomError?: (message: string) => void;
  onRoomNotice?: (message: string) => void;
  onCountdown?: (payload: { endsAt: number; seed: number; roundSeconds: number; targetKills: number; fillBots?: boolean; mapId?: MapId }) => void;
  onRoundStart?: (payload: { startedAt: number; roundSeconds: number; targetKills: number; seed: number; fillBots?: boolean; mapId?: MapId }) => void;
  onRoundEnd?: (results: RoomPlayer[]) => void;
  onTankState?: (player: RoomPlayer) => void;
  onPlayerLeft?: (id: string) => void;
  onShellFire?: (shell: RemoteShellEvent) => void;
  onTankHit?: (payload: { fromId: string; damage: number; fromX: number; fromZ: number }) => void;
  onKill?: (payload: { killerId: string; killerName: string; killerColor: string; victimId: string; victimName: string; victimColor: string }) => void;
}

export class IronjawMultiplayerClient {
  private ws: WebSocket | null = null;
  private handlers: IronjawMultiplayerHandlers;
  private id: string | null = null;
  private roomCode: string | null = null;
  private lastSendMs = 0;
  private queue: string[] = [];
  private closed = false;
  private customServerUrl: string = getSavedServerUrl();
  private profile: { name: string; loadoutId: TankLoadoutId; hullColor: string } = {
    name: 'Ranger',
    loadoutId: 'sandstorm',
    hullColor: '#b5986f',
  };
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null;
  private pingTimer: ReturnType<typeof setInterval> | null = null;
  private reconnectAttempts = 0;

  constructor(handlers: IronjawMultiplayerHandlers) {
    this.handlers = handlers;
  }

  getId(): string | null {
    return this.id;
  }

  getRoomCode(): string | null {
    return this.roomCode;
  }

  getServerUrl(): string {
    return this.customServerUrl || getDefaultServerUrl();
  }

  getResolvedWsUrl(): string | null {
    const raw = this.getServerUrl();
    return raw ? normalizeWsUrl(raw) : null;
  }

  setServerUrl(url: string): boolean {
    const trimmed = url.trim();
    if (!trimmed) {
      this.customServerUrl = '';
      try {
        localStorage.removeItem(SERVER_URL_STORAGE_KEY);
      } catch {
        // ignore
      }
      this.reconnectNow();
      return true;
    }
    const normalized = normalizeWsUrl(trimmed);
    if (!normalized) return false;
    this.customServerUrl = trimmed;
    try {
      localStorage.setItem(SERVER_URL_STORAGE_KEY, trimmed);
    } catch {
      // ignore
    }
    this.reconnectNow();
    return true;
  }

  reconnectNow(): void {
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    this.reconnectAttempts = 0;
    if (this.ws) {
      const old = this.ws;
      this.ws = null;
      old.onclose = null;
      old.onerror = null;
      try {
        old.close();
      } catch {
        // ignore
      }
    }
    this.stopPingLoop();
    this.handlers.onConnectionChange?.(false);
    this.closed = false;
    this.connect();
  }

  private startPingLoop(): void {
    this.stopPingLoop();
    const sendPing = () => {
      if (this.ws && this.ws.readyState === WebSocket.OPEN) {
        this.ws.send(JSON.stringify({ type: 'ping', t: performance.now() }));
      }
    };
    sendPing();
    this.pingTimer = setInterval(sendPing, 2000);
  }

  private stopPingLoop(): void {
    if (this.pingTimer) {
      clearInterval(this.pingTimer);
      this.pingTimer = null;
    }
  }

  connect(): void {
    if (this.ws && (this.ws.readyState === WebSocket.OPEN || this.ws.readyState === WebSocket.CONNECTING)) {
      return;
    }
    this.closed = false;
    const wsUrl = this.getResolvedWsUrl();
    if (!wsUrl) {
      this.handlers.onConnectionChange?.(false);
      return;
    }

    let ws: WebSocket;
    try {
      ws = new WebSocket(wsUrl);
    } catch {
      this.handlers.onConnectionChange?.(false);
      return;
    }
    this.ws = ws;

    ws.onopen = () => {
      this.reconnectAttempts = 0;
      this.handlers.onConnectionChange?.(true);
      this.startPingLoop();
      while (this.queue.length > 0 && ws.readyState === WebSocket.OPEN) {
        const msg = this.queue.shift();
        if (msg) ws.send(msg);
      }
      if (this.roomCode) {
        this.sendNow({
          type: 'room:join',
          code: this.roomCode,
          ...this.profile,
        });
      }
    };

    ws.onmessage = (ev) => {
      let data: Record<string, unknown>;
      try {
        data = JSON.parse(String(ev.data));
      } catch {
        return;
      }

      switch (data.type) {
        case 'connected':
          this.id = String(data.id);
          this.handlers.onConnected?.(this.id);
          break;
        case 'pong': {
          const sent = Number(data.t);
          if (Number.isFinite(sent) && sent > 0) {
            const rtt = Math.max(1, Math.min(999, Math.round(performance.now() - sent)));
            this.handlers.onPing?.(rtt);
          }
          break;
        }
        case 'room:state': {
          const room = data.room as RoomState;
          this.roomCode = room?.code || null;
          this.handlers.onRoomState?.(room);
          break;
        }
        case 'room:error':
          this.handlers.onRoomError?.(String(data.message || 'Room error'));
          break;
        case 'room:notice':
          this.handlers.onRoomNotice?.(String(data.message || ''));
          break;
        case 'round:countdown':
          this.handlers.onCountdown?.(
            data as unknown as { endsAt: number; seed: number; roundSeconds: number; targetKills: number; fillBots?: boolean; mapId?: MapId },
          );
          break;
        case 'round:start':
          this.handlers.onRoundStart?.(
            data as unknown as { startedAt: number; roundSeconds: number; targetKills: number; seed: number; fillBots?: boolean; mapId?: MapId },
          );
          break;
        case 'round:end':
          this.handlers.onRoundEnd?.((data.results as RoomPlayer[]) || []);
          break;
        case 'tank:state':
          if (data.player) this.handlers.onTankState?.(data.player as RoomPlayer);
          break;
        case 'player:left':
          if (typeof data.id === 'string') this.handlers.onPlayerLeft?.(data.id);
          break;
        case 'shell:fire':
          if (data.shell) this.handlers.onShellFire?.(data.shell as RemoteShellEvent);
          break;
        case 'tank:hit':
          this.handlers.onTankHit?.({
            fromId: String(data.fromId || ''),
            damage: Number(data.damage || 0),
            fromX: Number(data.fromX || 0),
            fromZ: Number(data.fromZ || 0),
          });
          break;
        case 'tank:kill':
          this.handlers.onKill?.({
            killerId: String(data.killerId || ''),
            killerName: String(data.killerName || 'Tank'),
            killerColor: String(data.killerColor || '#b5986f'),
            victimId: String(data.victimId || ''),
            victimName: String(data.victimName || 'Tank'),
            victimColor: String(data.victimColor || '#5c6650'),
          });
          break;
      }
    };

    ws.onerror = () => {
      // onclose handles cleanup & retry
    };

    ws.onclose = () => {
      if (this.ws === ws) this.ws = null;
      this.stopPingLoop();
      this.handlers.onConnectionChange?.(false);
      if (!this.closed && (this.roomCode || this.reconnectAttempts < 3)) {
        const delay = Math.min(8000, 1500 * Math.pow(1.6, this.reconnectAttempts));
        this.reconnectAttempts += 1;
        this.reconnectTimer = setTimeout(() => this.connect(), delay);
      }
    };
  }

  private sendNow(payload: Record<string, unknown>): void {
    const raw = JSON.stringify(payload);
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(raw);
    } else {
      if (!this.getResolvedWsUrl()) {
        this.handlers.onRoomError?.('Set a live Battle Server URL to play online from the APK.');
        return;
      }
      this.queue.push(raw);
      this.connect();
    }
  }

  createRoom(name: string, loadoutId: TankLoadoutId, hullColor: string, mapId: MapId = 'desert'): void {
    this.profile = { name, loadoutId, hullColor };
    this.roomCode = null;
    this.sendNow({ type: 'room:create', name, loadoutId, hullColor, mapId });
  }

  joinRoom(code: string, name: string, loadoutId: TankLoadoutId, hullColor: string): void {
    this.profile = { name, loadoutId, hullColor };
    this.roomCode = code.toUpperCase().trim();
    this.sendNow({ type: 'room:join', code: this.roomCode, name, loadoutId, hullColor });
  }

  updateProfile(name: string, loadoutId: TankLoadoutId, hullColor: string): void {
    this.profile = { name, loadoutId, hullColor };
    if (this.ws && this.ws.readyState === WebSocket.OPEN && this.roomCode) {
      this.ws.send(JSON.stringify({ type: 'room:profile', name, loadoutId, hullColor }));
    }
  }

  updateSettings(settings: { fillBots?: boolean; targetKills?: number; mapId?: MapId }): void {
    if (this.ws && this.ws.readyState === WebSocket.OPEN && this.roomCode) {
      this.ws.send(JSON.stringify({ type: 'room:settings', ...settings }));
    }
  }

  leaveRoom(): void {
    this.roomCode = null;
    this.queue = [];
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify({ type: 'room:leave' }));
    }
  }

  startMatch(mapId?: MapId): void {
    this.sendNow(mapId ? { type: 'room:start', mapId } : { type: 'room:start' });
  }

  returnToLobby(): void {
    this.sendNow({ type: 'room:lobby' });
  }

  sendState(state: Omit<RoomPlayer, 'id' | 'name' | 'loadoutId' | 'hullColor'>, force = false): void {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN || !this.roomCode) return;
    const now = performance.now();
    if (!force && now - this.lastSendMs < 28) return;
    this.lastSendMs = now;
    this.ws.send(JSON.stringify({ type: 'tank:state', ...state }));
  }

  sendFire(shell: Omit<RemoteShellEvent, 'ownerId'>): void {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN || !this.roomCode) return;
    this.ws.send(JSON.stringify({ type: 'shell:fire', ...shell }));
  }

  sendHit(targetId: string, damage: number, fromX: number, fromZ: number): void {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN || !this.roomCode) return;
    this.ws.send(JSON.stringify({ type: 'tank:hit', targetId, damage, fromX, fromZ }));
  }

  sendKill(killerId: string, killerName: string, killerColor: string, victimId: string, victimName: string, victimColor: string): void {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN || !this.roomCode) return;
    this.ws.send(JSON.stringify({ type: 'tank:kill', killerId, killerName, killerColor, victimId, victimName, victimColor }));
  }

  dispose(): void {
    this.closed = true;
    this.roomCode = null;
    this.queue = [];
    this.stopPingLoop();
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    if (this.ws) {
      this.ws.close();
      this.ws = null;
    }
  }
}
