// Pastèque panique : sert la page du jeu et relaie les messages entre les téléphones d'une même partie.
// Le serveur ne calcule pas le jeu : c'est le téléphone de l'hôte qui le fait.
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { WebSocketServer } from 'ws';

const PORT = process.env.PORT || 3000;
const PUBLIC = new URL('./public/', import.meta.url);
const FILES = {
  '/': ['index.html', 'text/html; charset=utf-8'],
  '/net.js': ['net.js', 'text/javascript; charset=utf-8'],
  '/manifest.webmanifest': ['manifest.webmanifest', 'application/manifest+json'],
  '/icon-192.png': ['icon-192.png', 'image/png'],
  '/icon-512.png': ['icon-512.png', 'image/png'],
};

const MAX_MSG = 6 * 1024;      // taille maximale d'un message
const MAX_PEERS = 8;           // téléphones par partie (4 jouent, les autres regardent)
const MAX_ROOMS = 500;
const MAX_RATE = 60;           // messages par seconde et par téléphone
const GRACE = 8000;            // temps laissé pour revenir après une coupure

/** nom de la partie -> Map(id du joueur -> { ws, presence, timer }) */
const rooms = new Map();

const server = http.createServer(async (req, res) => {
  const path = req.url.split('?')[0];
  if (path === '/healthz') return res.writeHead(200, { 'content-type': 'text/plain' }).end('ok');
  const file = Object.hasOwn(FILES, path) ? FILES[path] : null;
  if (!file || (req.method !== 'GET' && req.method !== 'HEAD')) return res.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' }).end('Introuvable');
  try {
    const body = await readFile(new URL(file[0], PUBLIC));
    res.writeHead(200, { 'content-type': file[1], 'cache-control': 'no-cache', 'x-content-type-options': 'nosniff' });
    res.end(req.method === 'HEAD' ? undefined : body);
  } catch {
    res.writeHead(500).end();
  }
});

const wss = new WebSocketServer({ server, path: '/ws', maxPayload: MAX_MSG });
const send = (ws, msg) => { if (ws && ws.readyState === 1) ws.send(typeof msg === 'string' ? msg : JSON.stringify(msg)); };

function broadcast(room, msg, except) {
  const text = JSON.stringify(msg);
  for (const [id, p] of room) {
    // un téléphone trop lent saute des images au lieu d'accumuler du retard
    if (id !== except && !(msg.t === 'p' && p.ws && p.ws.bufferedAmount > 64 * 1024)) send(p.ws, text);
  }
}

function remove(name, id) {
  const room = rooms.get(name);
  const peer = room?.get(id);
  if (!peer) return;
  clearTimeout(peer.timer);
  room.delete(id);
  if (room.size) broadcast(room, { t: 'left', id });
  else rooms.delete(name);
}

wss.on('connection', ws => {
  let name = null, id = null, count = 0, since = Date.now();
  ws.alive = true;
  ws.on('pong', () => { ws.alive = true; });
  ws.on('error', () => {});

  ws.on('message', raw => {
    const now = Date.now();
    if (now - since > 1000) { since = now; count = 0; }
    if (++count > MAX_RATE) return;
    let m;
    try { m = JSON.parse(raw); } catch { return; }
    if (!m || typeof m !== 'object') return;

    if (m.t === 'join' && !name) {
      if (typeof m.room !== 'string' || !/^[a-z0-9-]{1,20}$/.test(m.room) || typeof m.key !== 'string' || m.key.length < 16 || m.key.length > 64) return ws.close(1008, 'invalide');
      let room = rooms.get(m.room);
      // l'identifiant public vient d'une clé secrète : on garde sa place après une coupure, sans pouvoir prendre celle d'un autre
      const pid = createHash('sha256').update(m.key).digest('hex').slice(0, 12);
      const old = room?.get(pid);
      if (!old && ((room?.size ?? 0) >= MAX_PEERS || (!room && rooms.size >= MAX_ROOMS))) { send(ws, { t: 'full' }); return ws.close(1013, 'plein'); }
      if (!room) rooms.set(m.room, room = new Map());
      name = m.room; id = pid;
      if (old) { clearTimeout(old.timer); if (old.ws !== ws) old.ws?.close(4000, 'remplacé'); }
      const presence = m.presence && typeof m.presence === 'object' && !Array.isArray(m.presence) ? m.presence : {};
      room.set(id, { ws, presence, timer: null });
      send(ws, { t: 'hello', id, peers: [...room].map(([k, p]) => [k, p.presence]) });
      broadcast(room, { t: 'p', id, presence }, id);
      return;
    }

    const room = rooms.get(name), me = room?.get(id);
    if (!me || me.ws !== ws) return;
    if (m.t === 'p' && m.presence && typeof m.presence === 'object' && !Array.isArray(m.presence)) {
      me.presence = m.presence;
      broadcast(room, { t: 'p', id, presence: me.presence }, id);
    } else if (m.t === 'leave') {
      remove(name, id);
      ws.close(1000);
    }
  });

  ws.on('close', () => {
    const me = rooms.get(name)?.get(id);
    if (!me || me.ws !== ws) return;
    me.ws = null;
    me.timer = setTimeout(remove, GRACE, name, id);
  });
});

// coupe les connexions mortes (téléphone éteint, tunnel...)
const beat = setInterval(() => {
  for (const ws of wss.clients) {
    if (!ws.alive) { ws.terminate(); continue; }
    ws.alive = false;
    ws.ping();
  }
}, 15000);

export function stop() {
  clearInterval(beat);
  for (const room of rooms.values()) for (const p of room.values()) clearTimeout(p.timer);
  for (const ws of wss.clients) ws.terminate();
  return new Promise(r => server.close(r));
}
export { server };

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  server.listen(PORT, '0.0.0.0', () => console.log(`Pastèque panique tourne sur le port ${PORT}`));
  process.on('SIGTERM', () => stop().then(() => process.exit(0)));
}
