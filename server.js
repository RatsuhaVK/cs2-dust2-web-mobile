const http = require('http');
const fs = require('fs');
const path = require('path');
const os = require('os');
const crypto = require('crypto');
const express = require('express');
const { WebSocketServer, WebSocket } = require('ws');

const app = express();
const server = http.createServer(app);

const PORT = Number(process.env.PORT) || 8080;
const HOST = (process.env.K_SERVICE || process.env.LAN === '1' || process.env.HOST === '0.0.0.0')
  ? '0.0.0.0'
  : '127.0.0.1';

const NATIVE_REPO_RELEASE_BASE = process.env.NATIVE_RELEASE_BASE
  || 'https://github.com/RatsuhaVK/cs-dust2-native-godot/releases/latest/download';
const LOCAL_UPDATES_DIR = path.join(__dirname, 'native-updates');
let _cachedManifest = { fetchedAt: 0, data: null };

app.disable('x-powered-by');
app.use(express.json());
app.use('/api', (_req, res, next) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
  next();
});

// Local + Cloud OTA Native Update Endpoint (works both on Cloud Run & offline Wi-Fi LAN via ./native-updates/)
app.get('/api/native/manifest.json', async (req, res) => {
  try {
    const localManifestPath = path.join(LOCAL_UPDATES_DIR, 'manifest.json');
    const proto = req.headers['x-forwarded-proto'] || req.protocol || 'http';
    const host = req.headers.host || `localhost:${PORT}`;
    const selfBase = `${proto}://${host}/api/native/download`;

    if (fs.existsSync(localManifestPath)) {
      const parsed = JSON.parse(fs.readFileSync(localManifestPath, 'utf8'));
      if (Array.isArray(parsed.packs)) {
        for (const p of parsed.packs) {
          const fname = path.basename(String(p.url || `${p.id}.pck`));
          if (fs.existsSync(path.join(LOCAL_UPDATES_DIR, fname))) {
            p.url = `${selfBase}/${fname}`;
          }
        }
      }
      parsed.source = 'local-lan';
      return res.json(parsed);
    }

    const now = Date.now();
    if (!_cachedManifest.data || now - _cachedManifest.fetchedAt > 60000) {
      const resp = await fetch(`${NATIVE_REPO_RELEASE_BASE}/manifest.json`, { redirect: 'follow' });
      if (!resp.ok) {
        return res.status(502).json({ error: `Upstream manifest HTTP ${resp.status}` });
      }
      _cachedManifest = { fetchedAt: now, data: await resp.json() };
    }
    const manifest = JSON.parse(JSON.stringify(_cachedManifest.data));
    manifest.source = 'cloud-mirror';
    return res.json(manifest);
  } catch (err) {
    return res.status(502).json({ error: String(err?.message || err) });
  }
});

app.get('/api/native/download/:filename', (req, res) => {
  const safeName = path.basename(String(req.params.filename || ''));
  if (!/^[A-Za-z0-9._-]+$/.test(safeName)) {
    return res.status(400).send('Invalid filename');
  }
  const localFile = path.join(LOCAL_UPDATES_DIR, safeName);
  if (fs.existsSync(localFile)) {
    return res.sendFile(localFile);
  }
  return res.redirect(302, `${NATIVE_REPO_RELEASE_BASE}/${safeName}`);
});

// Serve Three.js and JSM addons locally so the entire game runs without external CDNs (works on isolated Wi-Fi hotspots)
app.get('/vendor/three.module.js', (_req, res) => {
  res.type('application/javascript');
  res.sendFile(path.join(__dirname, 'node_modules', 'three', 'build', 'three.module.min.js'));
});
app.use('/vendor/addons', express.static(path.join(__dirname, 'node_modules', 'three', 'examples', 'jsm')));
// Serve single-source-of-truth rigged character & arsenal .glb assets directly from assets/ (zero duplication!)
app.use('/assets/characters', express.static(path.join(__dirname, 'assets', 'characters'), { maxAge: '7d' }));
app.use('/assets/arsenal', express.static(path.join(__dirname, 'assets', 'arsenal'), { maxAge: '1h' }));

// Helper to extract client network fingerprint so devices on the same Wi-Fi hotspot discover each other automatically
function getNetworkKey(req) {
  const xff = req.headers['x-forwarded-for'];
  let rawIp = '';
  if (typeof xff === 'string' && xff.length > 0) {
    rawIp = xff.split(',')[0].trim();
  } else {
    rawIp = req.socket?.remoteAddress || '';
  }
  rawIp = rawIp.replace(/^::ffff:/, '');
  if (!rawIp || rawIp === '127.0.0.1' || rawIp === '::1') {
    return 'local-lan';
  }
  // Group private IPv4 LAN subnets (e.g. 192.168.43.x Android hotspot, 172.20.10.x iOS hotspot, 192.168.1.x router)
  if (/^(192\.168\.|10\.|172\.(1[6-9]|2\d|3[0-1])\.)/.test(rawIp)) {
    const parts = rawIp.split('.');
    return `lan-${parts[0]}.${parts[1]}.${parts[2]}.0`;
  }
  // Same public NAT IP when phones connect through an Admin's mobile Wi-Fi hotspot
  return `nat-${crypto.createHash('sha256').update(rawIp).digest('hex').slice(0, 12)}`;
}

function getLocalWifiAddresses() {
  const nets = os.networkInterfaces();
  const addresses = [];
  for (const name of Object.keys(nets)) {
    for (const net of nets[name] || []) {
      if (net.family === 'IPv4' && !net.internal) {
        addresses.push({ interface: name, address: net.address });
      }
    }
  }
  return addresses;
}

// Active Wi-Fi / Multiplayer rooms in memory
const rooms = new Map();

function generateRoomCode() {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  for (let attempt = 0; attempt < 50; attempt++) {
    let code = '';
    for (let i = 0; i < 4; i++) {
      code += alphabet[Math.floor(Math.random() * alphabet.length)];
    }
    if (!rooms.has(code)) return code;
  }
  return crypto.randomBytes(2).toString('hex').toUpperCase();
}

function serializeRoomSummary(room, viewerNetKey) {
  const players = [];
  for (const client of room.clients.values()) {
    players.push({
      id: client.id,
      name: client.name,
      team: client.team,
      skin: client.skin || '',
      platform: client.platform || 'web',
      isHost: client.id === room.hostId
    });
  }
  return {
    code: room.code,
    roomName: room.roomName,
    hostId: room.hostId,
    hostName: room.hostName,
    sameWifi: room.networkKey === viewerNetKey || room.networkKey === 'local-lan' || viewerNetKey === 'local-lan',
    playerCount: room.clients.size,
    maxPlayers: room.maxPlayers,
    settings: room.settings,
    players,
    createdAt: room.createdAt
  };
}

app.get('/api/network-info', (req, res) => {
  const viewerNetKey = getNetworkKey(req);
  const availableRooms = [];
  for (const room of rooms.values()) {
    availableRooms.push(serializeRoomSummary(room, viewerNetKey));
  }
  availableRooms.sort((a, b) => Number(b.sameWifi) - Number(a.sameWifi) || b.createdAt - a.createdAt);
  res.json({
    port: PORT,
    lanAddresses: getLocalWifiAddresses(),
    sameWifiCount: availableRooms.filter((r) => r.sameWifi).length,
    rooms: availableRooms
  });
});

app.get('/favicon.ico', (_req, res) => {
  res.status(204).end();
});

app.use((req, res, next) => {
  res.setHeader('Cache-Control', 'no-store');
  if (process.env.LOG_REQ === '1') {
    console.log(`[HTTP] ${req.method} ${req.url}`);
  }
  next();
});

app.use(express.static(path.join(__dirname, 'public'), {
  etag: false,
  lastModified: false,
  cacheControl: false
}));

app.get('/healthz', (_req, res) => {
  res.status(200).json({ ok: true, rooms: rooms.size });
});

// WebSocket Relay & Wi-Fi Room Coordinator
const wss = new WebSocketServer({ server, path: '/ws' });
const lobbyWatchers = new Set();

function sendJson(ws, payload) {
  if (ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(payload));
  }
}

function broadcastLobbyRooms() {
  for (const watcher of lobbyWatchers) {
    if (watcher.ws.readyState !== WebSocket.OPEN) continue;
    const list = [];
    for (const room of rooms.values()) {
      list.push(serializeRoomSummary(room, watcher.networkKey));
    }
    list.sort((a, b) => Number(b.sameWifi) - Number(a.sameWifi) || b.createdAt - a.createdAt);
    sendJson(watcher.ws, { type: 'rooms_list', rooms: list });
  }
}

function broadcastToRoom(room, payload, excludeId = null) {
  const encoded = JSON.stringify(payload);
  for (const client of room.clients.values()) {
    if (client.id !== excludeId && client.ws.readyState === WebSocket.OPEN) {
      client.ws.send(encoded);
    }
  }
}

function removeClientFromRoom(client) {
  if (!client.roomCode) return;
  const room = rooms.get(client.roomCode);
  client.roomCode = null;
  if (!room) return;

  room.clients.delete(client.id);

  if (room.clients.size === 0) {
    rooms.delete(room.code);
    broadcastLobbyRooms();
    return;
  }

  let hostChanged = false;
  if (room.hostId === client.id) {
    const nextHost = room.clients.values().next().value;
    room.hostId = nextHost.id;
    room.hostName = nextHost.name;
    hostChanged = true;
  }

  broadcastToRoom(room, {
    type: 'room_updated',
    room: serializeRoomSummary(room, room.networkKey),
    leftPlayerId: client.id,
    hostChanged
  });
  broadcastLobbyRooms();
}

wss.on('connection', (ws, req) => {
  const clientId = 'p_' + crypto.randomBytes(5).toString('hex');
  const networkKey = getNetworkKey(req);

  const client = {
    id: clientId,
    ws,
    networkKey,
    name: 'Игрок',
    team: 'CT',
    roomCode: null,
    isAlive: true
  };

  const watcherEntry = { ws, networkKey };
  lobbyWatchers.add(watcherEntry);

  sendJson(ws, {
    type: 'welcome',
    clientId,
    lanAddresses: getLocalWifiAddresses()
  });

  // Immediately push rooms visible on this Wi-Fi network
  const initialRooms = [];
  for (const room of rooms.values()) {
    initialRooms.push(serializeRoomSummary(room, networkKey));
  }
  initialRooms.sort((a, b) => Number(b.sameWifi) - Number(a.sameWifi) || b.createdAt - a.createdAt);
  sendJson(ws, { type: 'rooms_list', rooms: initialRooms });

  ws.on('message', (raw) => {
    let msg;
    try {
      const text = typeof raw === 'string' ? raw : raw.toString('utf8');
      if (text.length > 65536) return;
      msg = JSON.parse(text);
    } catch {
      return;
    }

    if (!msg || typeof msg.type !== 'string') return;

    switch (msg.type) {
      case 'list_rooms': {
        const list = [];
        for (const room of rooms.values()) {
          list.push(serializeRoomSummary(room, networkKey));
        }
        list.sort((a, b) => Number(b.sameWifi) - Number(a.sameWifi) || b.createdAt - a.createdAt);
        sendJson(ws, { type: 'rooms_list', rooms: list });
        break;
      }

      case 'create_room': {
        removeClientFromRoom(client);
        const code = generateRoomCode();
        client.name = String(msg.name || 'Админ').trim().slice(0, 20) || 'Админ';
        client.team = msg.team === 'T' ? 'T' : 'CT';
        client.skin = String(msg.skin || '').slice(0, 24);
        client.platform = String(msg.platform || 'web').slice(0, 16);

        const settings = {
          botDifficulty: Math.max(0, Math.min(4, Number(msg.settings?.botDifficulty ?? 2))),
          ctBots: Math.max(0, Math.min(8, Number(msg.settings?.ctBots ?? 2))),
          tBots: Math.max(0, Math.min(8, Number(msg.settings?.tBots ?? 3))),
          roundTimeSec: Math.max(60, Math.min(180, Number(msg.settings?.roundTimeSec ?? 115))),
          startMoney: [800, 2400, 8000, 16000].includes(Number(msg.settings?.startMoney))
            ? Number(msg.settings.startMoney)
            : 800,
          friendlyFire: Boolean(msg.settings?.friendlyFire)
        };

        const room = {
          code,
          roomName: String(msg.roomName || `Wi-Fi Точка: ${client.name}`).trim().slice(0, 32),
          hostId: client.id,
          hostName: client.name,
          networkKey,
          maxPlayers: 10,
          settings,
          clients: new Map([[client.id, client]]),
          createdAt: Date.now()
        };

        rooms.set(code, room);
        client.roomCode = code;

        sendJson(ws, {
          type: 'room_joined',
          isHost: true,
          clientId: client.id,
          room: serializeRoomSummary(room, networkKey)
        });
        broadcastLobbyRooms();
        break;
      }

      case 'join_room': {
        const code = String(msg.code || '').trim().toUpperCase();
        const room = rooms.get(code);
        if (!room) {
          sendJson(ws, { type: 'room_error', message: `Комната ${code || '—'} не найдена. Проверьте код или подключение к точке доступа Wi-Fi.` });
          return;
        }
        if (room.clients.size >= room.maxPlayers) {
          sendJson(ws, { type: 'room_error', message: 'Комната заполнена (макс. 10 игроков).' });
          return;
        }

        removeClientFromRoom(client);
        client.name = String(msg.name || 'Боец').trim().slice(0, 20) || 'Боец';
        client.team = msg.team === 'T' ? 'T' : 'CT';
        client.skin = String(msg.skin || '').slice(0, 24);
        client.platform = String(msg.platform || 'web').slice(0, 16);
        room.clients.set(client.id, client);
        client.roomCode = room.code;

        sendJson(ws, {
          type: 'room_joined',
          isHost: room.hostId === client.id,
          clientId: client.id,
          room: serializeRoomSummary(room, networkKey)
        });

        broadcastToRoom(room, {
          type: 'room_updated',
          room: serializeRoomSummary(room, room.networkKey),
          joinedPlayer: { id: client.id, name: client.name, team: client.team }
        }, client.id);

        broadcastLobbyRooms();
        break;
      }

      case 'leave_room': {
        removeClientFromRoom(client);
        sendJson(ws, { type: 'room_left' });
        break;
      }

      case 'switch_team': {
        if (!client.roomCode) return;
        const room = rooms.get(client.roomCode);
        if (!room) return;
        client.team = msg.team === 'T' ? 'T' : 'CT';
        broadcastToRoom(room, {
          type: 'room_updated',
          room: serializeRoomSummary(room, room.networkKey),
          switchedPlayer: { id: client.id, team: client.team }
        });
        break;
      }

      case 'update_settings': {
        if (!client.roomCode) return;
        const room = rooms.get(client.roomCode);
        if (!room || room.hostId !== client.id) return;

        if (msg.settings && typeof msg.settings === 'object') {
          if (msg.settings.botDifficulty !== undefined) {
            room.settings.botDifficulty = Math.max(0, Math.min(4, Number(msg.settings.botDifficulty)));
          }
          if (msg.settings.ctBots !== undefined) {
            room.settings.ctBots = Math.max(0, Math.min(8, Number(msg.settings.ctBots)));
          }
          if (msg.settings.tBots !== undefined) {
            room.settings.tBots = Math.max(0, Math.min(8, Number(msg.settings.tBots)));
          }
          if (msg.settings.startMoney !== undefined) {
            room.settings.startMoney = Number(msg.settings.startMoney) || 800;
          }
          if (msg.settings.friendlyFire !== undefined) {
            room.settings.friendlyFire = Boolean(msg.settings.friendlyFire);
          }
        }

        broadcastToRoom(room, {
          type: 'settings_updated',
          settings: room.settings,
          room: serializeRoomSummary(room, room.networkKey)
        });
        broadcastLobbyRooms();
        break;
      }

      // High-frequency player state relay (20-30Hz)
      case 'player_state': {
        if (!client.roomCode) return;
        const room = rooms.get(client.roomCode);
        if (!room) return;
        broadcastToRoom(room, {
          type: 'remote_player_state',
          id: client.id,
          state: msg.state
        }, client.id);
        break;
      }

      // Client gameplay actions (shoot, damage request, buy, plant, defuse, grenade, chat/radio)
      case 'player_action': {
        if (!client.roomCode) return;
        const room = rooms.get(client.roomCode);
        if (!room) return;
        const hostClient = room.clients.get(room.hostId);
        if (room.hostId === client.id) {
          broadcastToRoom(room, {
            type: 'game_event',
            fromId: client.id,
            event: msg.action
          }, client.id);
        } else if (hostClient) {
          sendJson(hostClient.ws, {
            type: 'client_action_for_host',
            fromId: client.id,
            action: msg.action
          });
        }
        break;
      }

      // Host authoritative world snapshot & instant round/kill/bomb/damage events
      case 'world_snapshot': {
        if (!client.roomCode) return;
        const room = rooms.get(client.roomCode);
        if (!room || room.hostId !== client.id) return;
        broadcastToRoom(room, {
          type: 'world_snapshot',
          snapshot: msg.snapshot
        }, client.id);
        break;
      }

      case 'host_event': {
        if (!client.roomCode) return;
        const room = rooms.get(client.roomCode);
        if (!room || room.hostId !== client.id) return;
        broadcastToRoom(room, {
          type: 'game_event',
          fromId: client.id,
          event: msg.event
        }, client.id);
        break;
      }

      case 'ping_check': {
        sendJson(ws, { type: 'pong_check', t: msg.t });
        break;
      }

      default:
        break;
    }
  });

  const heartbeat = setInterval(() => {
    if (ws.readyState === WebSocket.OPEN) {
      ws.ping();
    }
  }, 25000);

  ws.on('close', () => {
    clearInterval(heartbeat);
    lobbyWatchers.delete(watcherEntry);
    removeClientFromRoom(client);
  });

  ws.on('error', () => {
    clearInterval(heartbeat);
    lobbyWatchers.delete(watcherEntry);
    removeClientFromRoom(client);
  });
});

server.listen(PORT, HOST, () => {
  console.log(`Server listening on http://localhost:${PORT}`);
});
