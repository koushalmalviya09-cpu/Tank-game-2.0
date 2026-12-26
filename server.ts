import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import { WebSocket, WebSocketServer } from 'ws';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT || 3000);
const IS_PROD = process.env.NODE_ENV === 'production';

type RoomPhase = 'lobby' | 'countdown' | 'playing' | 'finished';
type LoadoutId = 'sandstorm' | 'viper' | 'ironclad';
type MapId = 'desert' | 'alpine' | 'valley';

interface RoomPlayerRecord {
  id: string;
  name: string;
  loadoutId: LoadoutId;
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

interface RoomRecord {
  code: string;
  hostId: string;
  phase: RoomPhase;
  roundSeconds: number;
  targetKills: number;
  fillBots: boolean;
  mapId: MapId;
  countdownEndsAt: number | null;
  startedAt: number | null;
  seed: number;
  players: Map<string, RoomPlayerRecord>;
  sockets: Map<string, WebSocket>;
  recentKills: Map<string, number>;
  countdownTimer: ReturnType<typeof setTimeout> | null;
  roundTimer: ReturnType<typeof setTimeout> | null;
  emptyTimer: ReturnType<typeof setTimeout> | null;
}

const rooms = new Map<string, RoomRecord>();
const clientMeta = new WeakMap<WebSocket, { id: string; roomCode: string | null }>();

const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const MAX_PLAYERS = 8;
const ROUND_SECONDS = 180;
const TARGET_KILLS = 15;

const SPAWN_SLOTS: Array<{ x: number; z: number; yaw: number }> = [
  { x: -82, z: -64, yaw: Math.PI * 0.25 },
  { x: 82, z: 64, yaw: -Math.PI * 0.75 },
  { x: 82, z: -64, yaw: -Math.PI * 0.25 },
  { x: -82, z: 64, yaw: Math.PI * 0.75 },
  { x: 0, z: -92, yaw: 0 },
  { x: 0, z: 92, yaw: Math.PI },
  { x: -92, z: 0, yaw: Math.PI * 0.5 },
  { x: 92, z: 0, yaw: -Math.PI * 0.5 },
];

const VALLEY_SPAWN_SLOTS: Array<{ x: number; z: number; yaw: number }> = [
  { x: -135, z: -85, yaw: Math.PI * 0.3 },
  { x: 135, z: 75, yaw: -Math.PI * 0.7 },
  { x: 135, z: -85, yaw: -Math.PI * 0.3 },
  { x: -135, z: 75, yaw: Math.PI * 0.7 },
  { x: 0, z: -175, yaw: 0 },
  { x: 0, z: 215, yaw: Math.PI },
  { x: -210, z: 0, yaw: Math.PI * 0.5 },
  { x: 210, z: 0, yaw: -Math.PI * 0.5 },
];

function spawnSlotsForMap(mapId: MapId) {
  return mapId === 'valley' ? VALLEY_SPAWN_SLOTS : SPAWN_SLOTS;
}

function makeRoomCode(): string {
  for (let attempt = 0; attempt < 24; attempt++) {
    let code = '';
    for (let i = 0; i < 4; i++) {
      code += CODE_CHARS[crypto.randomInt(0, CODE_CHARS.length)];
    }
    if (!rooms.has(code)) return code;
  }
  return crypto.randomBytes(3).toString('hex').toUpperCase().slice(0, 5);
}

function cleanName(raw: unknown): string {
  if (typeof raw !== 'string') return 'Ranger';
  const s = raw.replace(/[^\w\s\-']/g, '').trim().slice(0, 14);
  return s || 'Ranger';
}

function cleanLoadout(raw: unknown): LoadoutId {
  if (raw === 'viper' || raw === 'ironclad') return raw;
  return 'sandstorm';
}

function cleanMapId(raw: unknown): MapId {
  const s = typeof raw === 'string' ? raw.trim().toLowerCase() : '';
  if (s === 'alpine' || s === 'valley') return s;
  return 'desert';
}

function maxHpForLoadout(id: LoadoutId): number {
  if (id === 'viper') return 95;
  if (id === 'ironclad') return 155;
  return 120;
}

function cleanHex(raw: unknown, fallback: string): string {
  if (typeof raw === 'string' && /^#[0-9a-fA-F]{6}$/.test(raw)) return raw;
  return fallback;
}

function safeNum(raw: unknown, fallback = 0, min = -5000, max = 5000): number {
  const n = typeof raw === 'number' && Number.isFinite(raw) ? raw : fallback;
  return n < min ? min : n > max ? max : n;
}

function send(ws: WebSocket, payload: Record<string, unknown>) {
  if (ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(payload));
  }
}

function broadcast(room: RoomRecord, payload: Record<string, unknown>, excludeId?: string) {
  const data = JSON.stringify(payload);
  for (const [id, ws] of room.sockets) {
    if (excludeId && id === excludeId) continue;
    if (ws.readyState === WebSocket.OPEN) ws.send(data);
  }
}

function serializeRoom(room: RoomRecord) {
  return {
    code: room.code,
    hostId: room.hostId,
    phase: room.phase,
    roundSeconds: room.roundSeconds,
    targetKills: room.targetKills,
    fillBots: room.fillBots,
    mapId: room.mapId,
    countdownEndsAt: room.countdownEndsAt,
    startedAt: room.startedAt,
    seed: room.seed,
    players: Array.from(room.players.values()),
  };
}

function clearTimers(room: RoomRecord) {
  if (room.countdownTimer) {
    clearTimeout(room.countdownTimer);
    room.countdownTimer = null;
  }
  if (room.roundTimer) {
    clearTimeout(room.roundTimer);
    room.roundTimer = null;
  }
  if (room.emptyTimer) {
    clearTimeout(room.emptyTimer);
    room.emptyTimer = null;
  }
}

function resetPlayersForMatch(room: RoomRecord) {
  const arr = Array.from(room.players.values());
  const slots = spawnSlotsForMap(room.mapId);
  arr.forEach((p, idx) => {
    const slot = slots[idx % slots.length];
    p.x = slot.x;
    p.z = slot.z;
    p.vx = 0;
    p.vz = 0;
    p.hullYaw = slot.yaw;
    p.turretYaw = slot.yaw;
    p.pitch = 0;
    p.maxHp = maxHpForLoadout(p.loadoutId);
    p.hp = p.maxHp;
    p.alive = true;
    p.kills = 0;
    p.deaths = 0;
    p.damageDealt = 0;
    p.score = 0;
  });
}

function leaveRoom(ws: WebSocket) {
  const meta = clientMeta.get(ws);
  if (!meta || !meta.roomCode) return;
  const room = rooms.get(meta.roomCode);
  meta.roomCode = null;
  if (!room) return;

  room.players.delete(meta.id);
  room.sockets.delete(meta.id);

  if (room.players.size === 0) {
    clearTimers(room);
    room.emptyTimer = setTimeout(() => {
      if (room.players.size === 0) rooms.delete(room.code);
    }, 120_000);
    return;
  }

  if (room.hostId === meta.id) {
    const nextHost = room.players.keys().next().value;
    if (nextHost) {
      room.hostId = nextHost;
      const nextName = room.players.get(nextHost)?.name || 'Commander';
      broadcast(room, { type: 'room:notice', message: `${nextName} is now the room host.` });
    }
  }

  broadcast(room, { type: 'player:left', id: meta.id });
  broadcast(room, { type: 'room:state', room: serializeRoom(room) });
}

function endMatch(room: RoomRecord) {
  if (room.roundTimer) {
    clearTimeout(room.roundTimer);
    room.roundTimer = null;
  }
  room.phase = 'finished';
  const results = Array.from(room.players.values()).sort((a, b) =>
    b.kills !== a.kills ? b.kills - a.kills : b.score - a.score,
  );
  broadcast(room, { type: 'round:end', results });
  broadcast(room, { type: 'room:state', room: serializeRoom(room) });
}

async function startServer() {
  const app = express();
  app.use(express.json());
  app.use('/api', (_req, res, next) => {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET,OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
    if (_req.method === 'OPTIONS') {
      res.status(204).end();
      return;
    }
    next();
  });

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, rooms: rooms.size, maps: ['desert', 'alpine', 'valley'] });
  });

  app.get('/api/rooms/:code', (req, res) => {
    const code = String(req.params.code || '').toUpperCase().trim();
    const room = rooms.get(code);
    if (!room) {
      res.status(404).json({ exists: false });
      return;
    }
    res.json({
      exists: true,
      code: room.code,
      phase: room.phase,
      playerCount: room.players.size,
      maxPlayers: MAX_PLAYERS,
    });
  });

  const server = http.createServer(app);
  const wss = new WebSocketServer({ noServer: true, perMessageDeflate: false });

  server.on('upgrade', (req, socket, head) => {
    try {
      const url = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);
      if (url.pathname === '/ws') {
        if ('setNoDelay' in socket && typeof socket.setNoDelay === 'function') {
          socket.setNoDelay(true);
        }
        wss.handleUpgrade(req, socket, head, (ws) => {
          wss.emit('connection', ws, req);
        });
      }
    } catch {
      socket.destroy();
    }
  });

  wss.on('connection', (ws) => {
    const id = crypto.randomUUID().slice(0, 10);
    clientMeta.set(ws, { id, roomCode: null });
    send(ws, { type: 'connected', id });

    ws.on('message', (raw) => {
      let msg: Record<string, unknown>;
      try {
        msg = JSON.parse(String(raw));
      } catch {
        return;
      }

      const meta = clientMeta.get(ws);
      if (!meta || typeof msg.type !== 'string') return;

      switch (msg.type) {
        case 'ping': {
          send(ws, { type: 'pong', t: typeof msg.t === 'number' ? msg.t : 0 });
          break;
        }

        case 'room:create': {
          leaveRoom(ws);
          const code = makeRoomCode();
          const mapId = cleanMapId(msg.mapId);
          const loadoutId = cleanLoadout(msg.loadoutId);
          const maxHp = maxHpForLoadout(loadoutId);
          const slot = spawnSlotsForMap(mapId)[0];
          const player: RoomPlayerRecord = {
            id: meta.id,
            name: cleanName(msg.name),
            loadoutId,
            hullColor: cleanHex(msg.hullColor, '#b5986f'),
            x: slot.x,
            z: slot.z,
            vx: 0,
            vz: 0,
            hullYaw: slot.yaw,
            turretYaw: slot.yaw,
            pitch: 0,
            hp: maxHp,
            maxHp,
            alive: true,
            kills: 0,
            deaths: 0,
            damageDealt: 0,
            score: 0,
          };

          const room: RoomRecord = {
            code,
            hostId: meta.id,
            phase: 'lobby',
            roundSeconds: ROUND_SECONDS,
            targetKills: TARGET_KILLS,
            fillBots: true,
            mapId,
            countdownEndsAt: null,
            startedAt: null,
            seed: crypto.randomInt(1, 2_000_000_000),
            players: new Map([[meta.id, player]]),
            sockets: new Map([[meta.id, ws]]),
            recentKills: new Map(),
            countdownTimer: null,
            roundTimer: null,
            emptyTimer: null,
          };

          rooms.set(code, room);
          meta.roomCode = code;
          send(ws, { type: 'room:state', room: serializeRoom(room) });
          break;
        }

        case 'room:join': {
          const code = typeof msg.code === 'string' ? msg.code.toUpperCase().trim() : '';
          const room = rooms.get(code);
          if (!room) {
            send(ws, { type: 'room:error', message: `Room ${code || ''} not found.` });
            return;
          }
          if (room.players.size >= MAX_PLAYERS && !room.players.has(meta.id)) {
            send(ws, { type: 'room:error', message: 'This room is full (8/8).' });
            return;
          }

          leaveRoom(ws);
          if (room.emptyTimer) {
            clearTimeout(room.emptyTimer);
            room.emptyTimer = null;
          }

          const slots = spawnSlotsForMap(room.mapId);
          const slot = slots[room.players.size % slots.length];
          const loadoutId = cleanLoadout(msg.loadoutId);
          const maxHp = maxHpForLoadout(loadoutId);
          const player: RoomPlayerRecord = {
            id: meta.id,
            name: cleanName(msg.name),
            loadoutId,
            hullColor: cleanHex(msg.hullColor, '#5c6650'),
            x: slot.x,
            z: slot.z,
            vx: 0,
            vz: 0,
            hullYaw: slot.yaw,
            turretYaw: slot.yaw,
            pitch: 0,
            hp: maxHp,
            maxHp,
            alive: true,
            kills: 0,
            deaths: 0,
            damageDealt: 0,
            score: 0,
          };

          room.players.set(meta.id, player);
          room.sockets.set(meta.id, ws);
          meta.roomCode = code;

          send(ws, { type: 'room:state', room: serializeRoom(room) });
          broadcast(room, { type: 'room:state', room: serializeRoom(room) }, meta.id);

          // If a friend joins a match already in progress, drop them straight into the arena!
          if (room.phase === 'playing' && room.startedAt) {
            const elapsedSec = Math.floor((Date.now() - room.startedAt) / 1000);
            const remaining = Math.max(15, room.roundSeconds - elapsedSec);
            send(ws, {
              type: 'round:start',
              startedAt: room.startedAt,
              roundSeconds: remaining,
              targetKills: room.targetKills,
              fillBots: room.fillBots,
              mapId: room.mapId,
              seed: room.seed,
            });
          } else if (room.phase === 'countdown' && room.countdownEndsAt) {
            send(ws, {
              type: 'round:countdown',
              endsAt: room.countdownEndsAt,
              seed: room.seed,
              roundSeconds: room.roundSeconds,
              targetKills: room.targetKills,
              fillBots: room.fillBots,
              mapId: room.mapId,
            });
          }
          break;
        }

        case 'room:profile': {
          if (!meta.roomCode) return;
          const room = rooms.get(meta.roomCode);
          const p = room?.players.get(meta.id);
          if (!room || !p) return;
          p.name = cleanName(msg.name);
          p.loadoutId = cleanLoadout(msg.loadoutId);
          p.hullColor = cleanHex(msg.hullColor, p.hullColor);
          if (room.phase === 'lobby') {
            p.maxHp = maxHpForLoadout(p.loadoutId);
            p.hp = p.maxHp;
          }
          broadcast(room, { type: 'room:state', room: serializeRoom(room) });
          break;
        }

        case 'room:settings': {
          if (!meta.roomCode) return;
          const room = rooms.get(meta.roomCode);
          if (!room || room.hostId !== meta.id || room.phase !== 'lobby') return;
          if (typeof msg.fillBots === 'boolean') {
            room.fillBots = msg.fillBots;
          }
          if (typeof msg.targetKills === 'number' && Number.isFinite(msg.targetKills)) {
            const tk = Math.round(msg.targetKills);
            room.targetKills = Math.min(30, Math.max(5, tk));
          }
          if (typeof msg.mapId === 'string') {
            room.mapId = cleanMapId(msg.mapId);
          }
          broadcast(room, { type: 'room:state', room: serializeRoom(room) });
          break;
        }

        case 'room:leave': {
          leaveRoom(ws);
          break;
        }

        case 'room:start': {
          if (!meta.roomCode) return;
          const room = rooms.get(meta.roomCode);
          if (!room || room.hostId !== meta.id || room.phase === 'countdown') return;

          if (typeof msg.mapId === 'string') {
            room.mapId = cleanMapId(msg.mapId);
          }
          if (room.countdownTimer) clearTimeout(room.countdownTimer);
          if (room.roundTimer) clearTimeout(room.roundTimer);

          room.seed = crypto.randomInt(1, 2_000_000_000);
          room.phase = 'countdown';
          room.countdownEndsAt = Date.now() + 3000;
          room.startedAt = null;
          room.recentKills.clear();
          resetPlayersForMatch(room);

          broadcast(room, {
            type: 'round:countdown',
            endsAt: room.countdownEndsAt,
            seed: room.seed,
            roundSeconds: room.roundSeconds,
            targetKills: room.targetKills,
            fillBots: room.fillBots,
            mapId: room.mapId,
          });
          broadcast(room, { type: 'room:state', room: serializeRoom(room) });

          room.countdownTimer = setTimeout(() => {
            if (room.players.size === 0) return;
            room.phase = 'playing';
            room.startedAt = Date.now();
            room.countdownEndsAt = null;
            broadcast(room, {
              type: 'round:start',
              startedAt: room.startedAt,
              roundSeconds: room.roundSeconds,
              targetKills: room.targetKills,
              fillBots: room.fillBots,
              mapId: room.mapId,
              seed: room.seed,
            });
            broadcast(room, { type: 'room:state', room: serializeRoom(room) });

            room.roundTimer = setTimeout(() => {
              if (room.phase === 'playing') endMatch(room);
            }, room.roundSeconds * 1000);
          }, 3000);
          break;
        }

        case 'room:lobby': {
          if (!meta.roomCode) return;
          const room = rooms.get(meta.roomCode);
          if (!room || room.hostId !== meta.id) return;
          if (room.countdownTimer) clearTimeout(room.countdownTimer);
          if (room.roundTimer) clearTimeout(room.roundTimer);
          room.phase = 'lobby';
          room.countdownEndsAt = null;
          room.startedAt = null;
          resetPlayersForMatch(room);
          broadcast(room, { type: 'room:state', room: serializeRoom(room) });
          break;
        }

        case 'tank:state': {
          if (!meta.roomCode) return;
          const room = rooms.get(meta.roomCode);
          const p = room?.players.get(meta.id);
          if (!room || !p) return;

          p.x = safeNum(msg.x, p.x, -620, 620);
          p.z = safeNum(msg.z, p.z, -620, 620);
          p.vx = safeNum(msg.vx, p.vx, -60, 60);
          p.vz = safeNum(msg.vz, p.vz, -60, 60);
          p.hullYaw = safeNum(msg.hullYaw, p.hullYaw, -Math.PI * 100, Math.PI * 100);
          p.turretYaw = safeNum(msg.turretYaw, p.turretYaw, -Math.PI * 100, Math.PI * 100);
          p.pitch = safeNum(msg.pitch, 0, -0.35, 0.35);
          p.hp = safeNum(msg.hp, p.hp, 0, 220);
          p.maxHp = safeNum(msg.maxHp, p.maxHp, 50, 220);
          p.alive = Boolean(msg.alive);
          // Never let stale client state overwrite server-awarded kills/score downward
          p.kills = Math.max(p.kills, Math.round(safeNum(msg.kills, p.kills, 0, 999)));
          p.deaths = Math.max(p.deaths, Math.round(safeNum(msg.deaths, p.deaths, 0, 999)));
          p.damageDealt = Math.max(p.damageDealt, Math.round(safeNum(msg.damageDealt, p.damageDealt, 0, 99999)));
          p.score = Math.max(p.score, Math.round(safeNum(msg.score, p.score, 0, 99999)));

          broadcast(room, { type: 'tank:state', player: p }, meta.id);
          break;
        }

        case 'shell:fire': {
          if (!meta.roomCode) return;
          const room = rooms.get(meta.roomCode);
          if (!room || room.phase !== 'playing') return;
          broadcast(
            room,
            {
              type: 'shell:fire',
              shell: {
                ownerId: meta.id,
                x: safeNum(msg.x, 0, -620, 620),
                y: safeNum(msg.y, 1.9, 0, 20),
                z: safeNum(msg.z, 0, -620, 620),
                vx: safeNum(msg.vx, 0, -180, 180),
                vy: safeNum(msg.vy, 0, -80, 80),
                vz: safeNum(msg.vz, 0, -180, 180),
                damage: safeNum(msg.damage, 38, 10, 90),
                overcharge: Boolean(msg.overcharge),
              },
            },
            meta.id,
          );
          break;
        }

        case 'tank:hit': {
          if (!meta.roomCode) return;
          const room = rooms.get(meta.roomCode);
          if (!room || room.phase !== 'playing') return;
          const targetId = typeof msg.targetId === 'string' ? msg.targetId : '';
          if (targetId === meta.id) return;
          const targetSocket = room.sockets.get(targetId);
          if (!targetSocket) return;
          send(targetSocket, {
            type: 'tank:hit',
            fromId: meta.id,
            damage: safeNum(msg.damage, 35, 5, 95),
            fromX: safeNum(msg.fromX, 0, -620, 620),
            fromZ: safeNum(msg.fromZ, 0, -620, 620),
          });
          break;
        }

        case 'tank:kill': {
          if (!meta.roomCode) return;
          const room = rooms.get(meta.roomCode);
          if (!room || room.phase !== 'playing') return;
          const victimId = typeof msg.victimId === 'string' ? msg.victimId : meta.id;
          const killerId = typeof msg.killerId === 'string' ? msg.killerId : meta.id;
          if (killerId === victimId) return;
          // Duplicate-kill guard: prevent double-counting the same victim within 1.5s
          const nowMs = Date.now();
          const lastKillMs = room.recentKills.get(victimId) || 0;
          if (nowMs - lastKillMs < 1500) return;
          room.recentKills.set(victimId, nowMs);
          const victim = room.players.get(victimId);
          if (victim) {
            victim.alive = false;
            victim.hp = 0;
            victim.deaths += 1;
          }
          const killer = room.players.get(killerId);
          if (killer) {
            killer.kills += 1;
            killer.score += 100;
            if (killer.kills >= room.targetKills) {
              broadcast(room, {
                type: 'tank:kill',
                killerId,
                killerName: cleanName(msg.killerName),
                killerColor: cleanHex(msg.killerColor, killer.hullColor),
                victimId,
                victimName: cleanName(msg.victimName),
                victimColor: cleanHex(msg.victimColor, victim?.hullColor || '#5c6650'),
              });
              endMatch(room);
              return;
            }
          }
          broadcast(room, {
            type: 'tank:kill',
            killerId,
            killerName: cleanName(msg.killerName),
            killerColor: cleanHex(msg.killerColor, killer?.hullColor || '#b5986f'),
            victimId,
            victimName: cleanName(msg.victimName),
            victimColor: cleanHex(msg.victimColor, victim?.hullColor || '#5c6650'),
          });
          break;
        }
      }
    });

    ws.on('close', () => leaveRoom(ws));
    ws.on('error', () => leaveRoom(ws));
  });

  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: false,
        ws: {
          server,
          path: '/__vite_hmr',
        },
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get('*', (_req, res) => {
        res.sendFile(path.join(distDir, 'index.html'));
      });
    }
  }

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`Tank Rush! server running on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
