import express from 'express';
import fs from 'fs';
import http from 'http';
import path from 'path';
import {WebSocket, WebSocketServer} from 'ws';
import {fileURLToPath} from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';

// Ensure data directory exists for persistent leaderboard
const DATA_DIR = path.resolve(__dirname, 'data');
const LEADERBOARD_FILE = path.join(DATA_DIR, 'leaderboard.json');

interface AvatarPayload {
  skinTone: string;
  hairStyle: string;
  hairColor: string;
  expression: string;
  bgColor: string;
  frameId: string;
  accentColor: string;
}

interface VehiclePayload {
  classId: string;
  paintId: string;
  rimId: string;
  decalId: string;
  headlightId: string;
}

interface LeaderboardRecord {
  id: string;
  playerId: string;
  playerName: string;
  avatar: AvatarPayload;
  vehicleClass: string;
  paintId: string;
  levelId: number;
  score: number;
  stars: number;
  timeSec: number;
  precisionPct: number;
  createdAt: string;
}

const SEED_ENTRIES: LeaderboardRecord[] = [
  {
    id: 'seed-1',
    playerId: 'seed-driver-1',
    playerName: 'Raka Pratama',
    avatar: {
      skinTone: '#EAB892',
      hairStyle: 'helmet',
      hairColor: '#1E293B',
      expression: 'focused',
      bgColor: '#1E3A8A',
      frameId: 'crown',
      accentColor: '#F59E0B',
    },
    vehicleClass: 'sport',
    paintId: 'gold',
    levelId: 1,
    score: 2890,
    stars: 3,
    timeSec: 11.4,
    precisionPct: 98,
    createdAt: '2026-11-20T09:15:00.000Z',
  },
  {
    id: 'seed-2',
    playerId: 'seed-driver-2',
    playerName: 'Nadia Kusuma',
    avatar: {
      skinTone: '#C68B59',
      hairStyle: 'hijab',
      hairColor: '#1D4ED8',
      expression: 'confident',
      bgColor: '#065F46',
      frameId: 'emerald',
      accentColor: '#10B981',
    },
    vehicleClass: 'sedan',
    paintId: 'emerald',
    levelId: 1,
    score: 2740,
    stars: 3,
    timeSec: 13.8,
    precisionPct: 96,
    createdAt: '2026-11-21T14:22:00.000Z',
  },
  {
    id: 'seed-3',
    playerId: 'seed-driver-3',
    playerName: 'Dimas Wijaya',
    avatar: {
      skinTone: '#FCD5B5',
      hairStyle: 'cap',
      hairColor: '#451A03',
      expression: 'shades',
      bgColor: '#92400E',
      frameId: 'amber',
      accentColor: '#F59E0B',
    },
    vehicleClass: 'hatchback',
    paintId: 'crimson',
    levelId: 3,
    score: 2620,
    stars: 3,
    timeSec: 19.6,
    precisionPct: 94,
    createdAt: '2026-11-22T18:05:00.000Z',
  },
  {
    id: 'seed-4',
    playerId: 'seed-driver-4',
    playerName: 'Siti Rahma',
    avatar: {
      skinTone: '#EAB892',
      hairStyle: 'ponytail',
      hairColor: '#1E293B',
      expression: 'smile',
      bgColor: '#4C1D95',
      frameId: 'silver',
      accentColor: '#F59E0B',
    },
    vehicleClass: 'suv',
    paintId: 'pearl',
    levelId: 5,
    score: 2490,
    stars: 3,
    timeSec: 25.1,
    precisionPct: 91,
    createdAt: '2026-11-23T11:40:00.000Z',
  },
  {
    id: 'seed-5',
    playerId: 'seed-driver-5',
    playerName: 'Bima Santoso',
    avatar: {
      skinTone: '#9E6240',
      hairStyle: 'pompadour',
      hairColor: '#1E293B',
      expression: 'aviator',
      bgColor: '#7F1D1D',
      frameId: 'carbon',
      accentColor: '#F59E0B',
    },
    vehicleClass: 'pickup',
    paintId: 'cobalt',
    levelId: 10,
    score: 2950,
    stars: 3,
    timeSec: 36.2,
    precisionPct: 97,
    createdAt: '2026-11-25T20:10:00.000Z',
  },
];

function loadLeaderboard(): LeaderboardRecord[] {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, {recursive: true});
    }
    if (!fs.existsSync(LEADERBOARD_FILE)) {
      fs.writeFileSync(LEADERBOARD_FILE, JSON.stringify(SEED_ENTRIES, null, 2), 'utf8');
      return [...SEED_ENTRIES];
    }
    const raw = fs.readFileSync(LEADERBOARD_FILE, 'utf8');
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [...SEED_ENTRIES];
  } catch {
    return [...SEED_ENTRIES];
  }
}

function saveLeaderboard(records: LeaderboardRecord[]) {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, {recursive: true});
    }
    const tmp = `${LEADERBOARD_FILE}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(records, null, 2), 'utf8');
    fs.renameSync(tmp, LEADERBOARD_FILE);
  } catch (err) {
    console.error('Failed saving leaderboard:', err);
  }
}

let leaderboardStore = loadLeaderboard();

function sanitizeStr(val: unknown, maxLen: number, fallback: string): string {
  if (typeof val !== 'string') return fallback;
  const cleaned = val.replace(/[<>]/g, '').trim().slice(0, maxLen);
  return cleaned || fallback;
}

function sanitizeAvatar(av: unknown): AvatarPayload {
  const a = (av && typeof av === 'object' ? av : {}) as Record<string, unknown>;
  return {
    skinTone: sanitizeStr(a.skinTone, 16, '#EAB892'),
    hairStyle: sanitizeStr(a.hairStyle, 20, 'neat'),
    hairColor: sanitizeStr(a.hairColor, 16, '#1E293B'),
    expression: sanitizeStr(a.expression, 20, 'confident'),
    bgColor: sanitizeStr(a.bgColor, 16, '#1E293B'),
    frameId: sanitizeStr(a.frameId, 20, 'silver'),
    accentColor: sanitizeStr(a.accentColor, 16, '#F59E0B'),
  };
}

// ==========================================
// MULTIPLAYER ROOM STATE (SERVER AUTHORITATIVE)
// ==========================================
interface RoomPlayer {
  id: string;
  ws: WebSocket;
  name: string;
  avatar: AvatarPayload;
  vehicle: VehiclePayload;
  ready: boolean;
  slotIndex: number;
  x: number;
  y: number;
  angle: number;
  steerAngle: number;
  speed: number;
  braking: boolean;
  reversing: boolean;
  progressPct: number;
  finished: boolean;
  finishTimeSec: number | null;
  collisions: number;
  precisionPct: number;
  rank: number | null;
}

interface Room {
  code: string;
  levelId: number;
  hostId: string;
  status: 'waiting' | 'countdown' | 'playing' | 'finished';
  players: Map<string, RoomPlayer>;
  countdownSec: number;
  createdAt: number;
  startedAt: number | null;
  countdownTimer?: NodeJS.Timeout;
  finishTimer?: NodeJS.Timeout;
}

const rooms = new Map<string, Room>();
const socketMeta = new Map<WebSocket, {playerId: string; roomCode: string | null}>();

function generateRoomCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 6; i++) {
    code += chars[Math.floor(Math.random() * chars.length)];
  }
  return rooms.has(code) ? generateRoomCode() : code;
}

function serializeRoom(room: Room) {
  return {
    code: room.code,
    levelId: room.levelId,
    hostId: room.hostId,
    status: room.status,
    countdownSec: room.countdownSec,
    createdAt: room.createdAt,
    players: Array.from(room.players.values()).map((p) => ({
      id: p.id,
      name: p.name,
      avatar: p.avatar,
      vehicle: p.vehicle,
      ready: p.ready,
      slotIndex: p.slotIndex,
      x: p.x,
      y: p.y,
      angle: p.angle,
      steerAngle: p.steerAngle,
      speed: p.speed,
      braking: p.braking,
      reversing: p.reversing,
      progressPct: p.progressPct,
      finished: p.finished,
      finishTimeSec: p.finishTimeSec,
      collisions: p.collisions,
      precisionPct: p.precisionPct,
      rank: p.rank,
    })),
  };
}

function broadcastRoom(room: Room, event: string, payload: unknown, excludePlayerId?: string) {
  const msg = JSON.stringify({type: event, payload});
  for (const p of room.players.values()) {
    if (excludePlayerId && p.id === excludePlayerId) continue;
    if (p.ws.readyState === WebSocket.OPEN) {
      p.ws.send(msg);
    }
  }
}

function leaveCurrentRoom(ws: WebSocket) {
  const meta = socketMeta.get(ws);
  if (!meta || !meta.roomCode) return;
  const room = rooms.get(meta.roomCode);
  meta.roomCode = null;
  if (!room) return;

  room.players.delete(meta.playerId);
  if (room.players.size === 0) {
    if (room.countdownTimer) clearInterval(room.countdownTimer);
    if (room.finishTimer) clearTimeout(room.finishTimer);
    rooms.delete(room.code);
    return;
  }

  // Reassign host if needed
  if (room.hostId === meta.playerId) {
    const first = room.players.values().next().value;
    if (first) room.hostId = first.id;
  }

  // Re-index slots if waiting
  if (room.status === 'waiting') {
    let idx = 0;
    for (const p of room.players.values()) {
      p.slotIndex = idx++;
    }
  }

  broadcastRoom(room, 'room:updated', serializeRoom(room));
}

function startCountdown(room: Room) {
  if (room.status !== 'waiting') return;
  room.status = 'countdown';
  room.countdownSec = 3;
  broadcastRoom(room, 'room:updated', serializeRoom(room));

  room.countdownTimer = setInterval(() => {
    room.countdownSec -= 1;
    if (room.countdownSec > 0) {
      broadcastRoom(room, 'room:updated', serializeRoom(room));
    } else {
      if (room.countdownTimer) clearInterval(room.countdownTimer);
      room.status = 'playing';
      room.startedAt = Date.now();
      for (const p of room.players.values()) {
        p.finished = false;
        p.finishTimeSec = null;
        p.rank = null;
        p.progressPct = 0;
      }
      broadcastRoom(room, 'race:start', serializeRoom(room));
    }
  }, 1000);
}

function finishRace(room: Room) {
  if (room.status === 'finished') return;
  room.status = 'finished';
  if (room.finishTimer) clearTimeout(room.finishTimer);

  // Assign ranks to unfinished players by progressPct
  const finishedList = Array.from(room.players.values()).sort((a, b) => {
    if (a.finished && !b.finished) return -1;
    if (!a.finished && b.finished) return 1;
    if (a.finished && b.finished) return (a.finishTimeSec ?? 999) - (b.finishTimeSec ?? 999);
    return b.progressPct - a.progressPct;
  });

  finishedList.forEach((p, idx) => {
    p.rank = idx + 1;
  });

  broadcastRoom(room, 'race:results', serializeRoom(room));
}

async function startServer() {
  const app = express();
  app.use(express.json({limit: '256kb'}));

  // Health endpoint
  app.get('/api/health', (_req, res) => {
    res.json({ok: true, rooms: rooms.size, entries: leaderboardStore.length});
  });

  // GET Global Leaderboard
  app.get('/api/leaderboard', (req, res) => {
    const levelId = Number(req.query.levelId ?? 0);
    if (!Number.isFinite(levelId) || levelId < 0 || levelId > 10) {
      return res.status(400).json({error: 'Invalid levelId'});
    }

    if (levelId === 0) {
      // Aggregate best score per player across all levels
      const byPlayer = new Map<
        string,
        {
          playerId: string;
          playerName: string;
          avatar: AvatarPayload;
          vehicleClass: string;
          paintId: string;
          totalScore: number;
          totalStars: number;
          bestLevelMap: Map<number, LeaderboardRecord>;
          latestAt: string;
        }
      >();

      for (const entry of leaderboardStore) {
        let agg = byPlayer.get(entry.playerId);
        if (!agg) {
          agg = {
            playerId: entry.playerId,
            playerName: entry.playerName,
            avatar: entry.avatar,
            vehicleClass: entry.vehicleClass,
            paintId: entry.paintId,
            totalScore: 0,
            totalStars: 0,
            bestLevelMap: new Map(),
            latestAt: entry.createdAt,
          };
          byPlayer.set(entry.playerId, agg);
        }
        const prev = agg.bestLevelMap.get(entry.levelId);
        if (!prev || entry.score > prev.score) {
          agg.bestLevelMap.set(entry.levelId, entry);
        }
        if (entry.createdAt > agg.latestAt) {
          agg.latestAt = entry.createdAt;
          agg.playerName = entry.playerName;
          agg.avatar = entry.avatar;
          agg.vehicleClass = entry.vehicleClass;
          agg.paintId = entry.paintId;
        }
      }

      const aggregated: LeaderboardRecord[] = Array.from(byPlayer.values())
        .map((agg) => {
          let sumScore = 0;
          let sumStars = 0;
          let sumTime = 0;
          let avgPrec = 0;
          const count = agg.bestLevelMap.size || 1;
          for (const rec of agg.bestLevelMap.values()) {
            sumScore += rec.score;
            sumStars += rec.stars;
            sumTime += rec.timeSec;
            avgPrec += rec.precisionPct;
          }
          return {
            id: `agg-${agg.playerId}`,
            playerId: agg.playerId,
            playerName: agg.playerName,
            avatar: agg.avatar,
            vehicleClass: agg.vehicleClass,
            paintId: agg.paintId,
            levelId: 0,
            score: sumScore,
            stars: sumStars,
            timeSec: Number(sumTime.toFixed(1)),
            precisionPct: Math.round(avgPrec / count),
            createdAt: agg.latestAt,
          };
        })
        .sort((a, b) => b.score - a.score)
        .slice(0, 50);

      return res.json({entries: aggregated});
    }

    // Specific level top 50 (best run per player)
    const bestPerPlayer = new Map<string, LeaderboardRecord>();
    for (const entry of leaderboardStore) {
      if (entry.levelId !== levelId) continue;
      const prev = bestPerPlayer.get(entry.playerId);
      if (!prev || entry.score > prev.score) {
        bestPerPlayer.set(entry.playerId, entry);
      }
    }
    const entries = Array.from(bestPerPlayer.values())
      .sort((a, b) => b.score - a.score || a.timeSec - b.timeSec)
      .slice(0, 50);

    return res.json({entries});
  });

  // POST Score to Global Leaderboard
  app.post('/api/leaderboard', (req, res) => {
    const body = req.body as Record<string, unknown>;
    const playerId = sanitizeStr(body.playerId, 64, '');
    const playerName = sanitizeStr(body.playerName, 24, 'Pengemudi');
    const levelId = Number(body.levelId);
    const score = Number(body.score);
    const stars = Number(body.stars);
    const timeSec = Number(body.timeSec);
    const precisionPct = Number(body.precisionPct);
    const vehicleClass = sanitizeStr(body.vehicleClass, 20, 'hatchback');
    const paintId = sanitizeStr(body.paintId, 20, 'crimson');

    if (
      !playerId ||
      !Number.isInteger(levelId) ||
      levelId < 1 ||
      levelId > 10 ||
      !Number.isFinite(score) ||
      score < 100 ||
      score > 4500 ||
      !Number.isInteger(stars) ||
      stars < 1 ||
      stars > 3 ||
      !Number.isFinite(timeSec) ||
      timeSec < 2 ||
      timeSec > 600 ||
      !Number.isFinite(precisionPct) ||
      precisionPct < 0 ||
      precisionPct > 100
    ) {
      return res.status(400).json({error: 'Invalid score payload'});
    }

    const record: LeaderboardRecord = {
      id: `${playerId}-${levelId}-${Date.now()}`,
      playerId,
      playerName,
      avatar: sanitizeAvatar(body.avatar),
      vehicleClass,
      paintId,
      levelId,
      score: Math.round(score),
      stars,
      timeSec: Number(timeSec.toFixed(1)),
      precisionPct: Math.round(precisionPct),
      createdAt: new Date().toISOString(),
    };

    // Keep highest per player+level or append
    const existingIdx = leaderboardStore.findIndex(
      (r) => r.playerId === record.playerId && r.levelId === record.levelId
    );
    if (existingIdx >= 0) {
      if (record.score >= leaderboardStore[existingIdx].score) {
        leaderboardStore[existingIdx] = record;
      } else {
        // Still update player profile display info
        leaderboardStore[existingIdx].playerName = record.playerName;
        leaderboardStore[existingIdx].avatar = record.avatar;
      }
    } else {
      leaderboardStore.push(record);
    }

    // Cap stored records
    if (leaderboardStore.length > 500) {
      leaderboardStore = leaderboardStore.sort((a, b) => b.score - a.score).slice(0, 500);
    }
    saveLeaderboard(leaderboardStore);

    return res.status(201).json({ok: true, entry: record});
  });

  const server = http.createServer(app);

  // WebSocket Server mounted cleanly on /ws path
  const wss = new WebSocketServer({noServer: true});

  server.on('upgrade', (request, socket, head) => {
    const reqUrl = new URL(request.url ?? '/', `http://${request.headers.host ?? 'localhost'}`);
    if (reqUrl.pathname === '/ws') {
      wss.handleUpgrade(request, socket, head, (ws) => {
        wss.emit('connection', ws, request);
      });
    }
  });

  wss.on('connection', (ws) => {
    const tempId = `p-${Math.random().toString(36).slice(2, 10)}`;
    socketMeta.set(ws, {playerId: tempId, roomCode: null});

    ws.on('message', (raw) => {
      try {
        const msg = JSON.parse(raw.toString()) as {type: string; payload?: Record<string, unknown>};
        const payload = msg.payload ?? {};
        const meta = socketMeta.get(ws)!;

        if (msg.type === 'room:list') {
          const publicRooms = Array.from(rooms.values())
            .filter((r) => r.status === 'waiting' && r.players.size < 4)
            .map((r) => ({
              code: r.code,
              levelId: r.levelId,
              playerCount: r.players.size,
              hostName: r.players.get(r.hostId)?.name ?? 'Host',
            }));
          ws.send(JSON.stringify({type: 'room:list', payload: publicRooms}));
          return;
        }

        if (msg.type === 'room:create') {
          leaveCurrentRoom(ws);
          const playerId = sanitizeStr(payload.playerId, 64, meta.playerId);
          meta.playerId = playerId;
          const levelId = Math.min(10, Math.max(1, Number(payload.levelId) || 1));
          const code = generateRoomCode();

          const v = (payload.vehicle ?? {}) as Record<string, unknown>;
          const player: RoomPlayer = {
            id: playerId,
            ws,
            name: sanitizeStr(payload.playerName, 24, 'Pengemudi'),
            avatar: sanitizeAvatar(payload.avatar),
            vehicle: {
              classId: sanitizeStr(v.classId, 20, 'hatchback'),
              paintId: sanitizeStr(v.paintId, 20, 'crimson'),
              rimId: sanitizeStr(v.rimId, 20, 'steel'),
              decalId: sanitizeStr(v.decalId, 20, 'none'),
              headlightId: sanitizeStr(v.headlightId, 20, 'halogen'),
            },
            ready: true,
            slotIndex: 0,
            x: 0,
            y: 0,
            angle: 0,
            steerAngle: 0,
            speed: 0,
            braking: false,
            reversing: false,
            progressPct: 0,
            finished: false,
            finishTimeSec: null,
            collisions: 0,
            precisionPct: 0,
            rank: null,
          };

          const room: Room = {
            code,
            levelId,
            hostId: playerId,
            status: 'waiting',
            players: new Map([[playerId, player]]),
            countdownSec: 3,
            createdAt: Date.now(),
            startedAt: null,
          };
          rooms.set(code, room);
          meta.roomCode = code;
          ws.send(JSON.stringify({type: 'room:joined', payload: serializeRoom(room)}));
          return;
        }

        if (msg.type === 'room:join') {
          const code = sanitizeStr(payload.code, 8, '').toUpperCase();
          const room = rooms.get(code);
          if (!room) {
            ws.send(JSON.stringify({type: 'room:error', payload: {message: 'Kode ruangan tidak ditemukan.'}}));
            return;
          }
          if (room.status !== 'waiting') {
            ws.send(JSON.stringify({type: 'room:error', payload: {message: 'Balapan sudah dimulai di ruangan ini.'}}));
            return;
          }
          if (room.players.size >= 4) {
            ws.send(JSON.stringify({type: 'room:error', payload: {message: 'Ruangan sudah penuh (maks 4 pemain).'}}));
            return;
          }

          leaveCurrentRoom(ws);
          const playerId = sanitizeStr(payload.playerId, 64, meta.playerId);
          meta.playerId = playerId;
          const v = (payload.vehicle ?? {}) as Record<string, unknown>;

          const player: RoomPlayer = {
            id: playerId,
            ws,
            name: sanitizeStr(payload.playerName, 24, 'Pengemudi'),
            avatar: sanitizeAvatar(payload.avatar),
            vehicle: {
              classId: sanitizeStr(v.classId, 20, 'hatchback'),
              paintId: sanitizeStr(v.paintId, 20, 'cobalt'),
              rimId: sanitizeStr(v.rimId, 20, 'steel'),
              decalId: sanitizeStr(v.decalId, 20, 'none'),
              headlightId: sanitizeStr(v.headlightId, 20, 'halogen'),
            },
            ready: false,
            slotIndex: room.players.size,
            x: 0,
            y: 0,
            angle: 0,
            steerAngle: 0,
            speed: 0,
            braking: false,
            reversing: false,
            progressPct: 0,
            finished: false,
            finishTimeSec: null,
            collisions: 0,
            precisionPct: 0,
            rank: null,
          };

          room.players.set(playerId, player);
          meta.roomCode = code;
          ws.send(JSON.stringify({type: 'room:joined', payload: serializeRoom(room)}));
          broadcastRoom(room, 'room:updated', serializeRoom(room), playerId);
          return;
        }

        if (msg.type === 'room:leave') {
          leaveCurrentRoom(ws);
          ws.send(JSON.stringify({type: 'room:left'}));
          return;
        }

        const room = meta.roomCode ? rooms.get(meta.roomCode) : null;
        if (!room) return;
        const player = room.players.get(meta.playerId);
        if (!player) return;

        if (msg.type === 'room:ready') {
          if (room.status !== 'waiting') return;
          player.ready = Boolean(payload.ready);
          broadcastRoom(room, 'room:updated', serializeRoom(room));
          return;
        }

        if (msg.type === 'room:level') {
          if (room.hostId !== player.id || room.status !== 'waiting') return;
          room.levelId = Math.min(10, Math.max(1, Number(payload.levelId) || 1));
          broadcastRoom(room, 'room:updated', serializeRoom(room));
          return;
        }

        if (msg.type === 'room:start') {
          if (room.hostId !== player.id || room.status !== 'waiting') return;
          if (room.players.size < 2) {
            ws.send(JSON.stringify({type: 'room:error', payload: {message: 'Butuh minimal 2 pemain untuk memulai.'}}));
            return;
          }
          startCountdown(room);
          return;
        }

        if (msg.type === 'room:rematch') {
          if (room.hostId !== player.id) return;
          if (room.finishTimer) clearTimeout(room.finishTimer);
          room.status = 'waiting';
          room.startedAt = null;
          for (const p of room.players.values()) {
            p.finished = false;
            p.finishTimeSec = null;
            p.rank = null;
            p.ready = p.id === room.hostId;
          }
          broadcastRoom(room, 'room:updated', serializeRoom(room));
          return;
        }

        if (msg.type === 'room:chat') {
          const text = sanitizeStr(payload.text, 120, '');
          if (!text) return;
          broadcastRoom(room, 'room:chat', {
            id: `${player.id}-${Date.now()}`,
            playerId: player.id,
            playerName: player.name,
            text,
            timestamp: Date.now(),
          });
          return;
        }

        if (msg.type === 'player:state' && room.status === 'playing') {
          player.x = Number(payload.x) || 0;
          player.y = Number(payload.y) || 0;
          player.angle = Number(payload.angle) || 0;
          player.steerAngle = Number(payload.steerAngle) || 0;
          player.speed = Number(payload.speed) || 0;
          player.braking = Boolean(payload.braking);
          player.reversing = Boolean(payload.reversing);
          player.progressPct = Math.min(100, Math.max(0, Number(payload.progressPct) || 0));
          player.collisions = Number(payload.collisions) || 0;

          broadcastRoom(
            room,
            'player:sync',
            {
              id: player.id,
              x: player.x,
              y: player.y,
              angle: player.angle,
              steerAngle: player.steerAngle,
              speed: player.speed,
              braking: player.braking,
              reversing: player.reversing,
              progressPct: player.progressPct,
              collisions: player.collisions,
            },
            player.id
          );
          return;
        }

        if (msg.type === 'player:parked' && room.status === 'playing' && !player.finished) {
          const elapsed = room.startedAt ? (Date.now() - room.startedAt) / 1000 : Number(payload.timeSec) || 10;
          player.finished = true;
          player.finishTimeSec = Number(elapsed.toFixed(2));
          player.precisionPct = Math.min(100, Math.max(0, Number(payload.precisionPct) || 90));
          player.collisions = Number(payload.collisions) || 0;
          player.progressPct = 100;

          const finishedCount = Array.from(room.players.values()).filter((p) => p.finished).length;
          player.rank = finishedCount;

          broadcastRoom(room, 'room:updated', serializeRoom(room));

          if (finishedCount === room.players.size) {
            finishRace(room);
          } else if (finishedCount === 1 && !room.finishTimer) {
            room.finishTimer = setTimeout(() => {
              finishRace(room);
            }, 20000);
          }
        }
      } catch {
        // Ignore malformed packets
      }
    });

    ws.on('close', () => {
      leaveCurrentRoom(ws);
      socketMeta.delete(ws);
    });
  });

  // Frontend serving (Vite dev middleware or static dist)
  if (!IS_PROD) {
    const vite = await import('vite');
    const viteServer = await vite.createServer({
      server: {middlewareMode: true},
      appType: 'spa',
    });
    app.use(viteServer.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`ParkirPro server listening on http://localhost:${PORT}`);
  });
}

startServer();
