import express from 'express';
import fs from 'fs';
import http from 'http';
import path from 'path';
import { WebSocketServer } from 'ws';
import { handleRoomMessage, RoomManager } from './src/server/roomManager.ts';

const PORT = 3000;
const WIN_ZIP_NAME = 'ZeroPointArena-Windows.zip';
const WIN_ZIP_PATH = path.resolve(process.cwd(), 'downloads', WIN_ZIP_NAME);

async function bootstrap() {
  const app = express();
  app.use(express.json());
  app.use((_req, res, next) => {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET,POST,OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
    next();
  });

  const roomManager = new RoomManager();

  app.get('/api/rooms', (_req, res) => {
    res.json({ rooms: roomManager.listRooms() });
  });

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  const DOWNLOAD_CHUNK_SIZE = 4 * 1024 * 1024;

  app.get('/api/download/info', (_req, res) => {
    try {
      const stat = fs.statSync(WIN_ZIP_PATH);
      res.json({
        available: stat.isFile() && stat.size > 0,
        sizeBytes: stat.size,
        chunkSize: DOWNLOAD_CHUNK_SIZE,
        filename: WIN_ZIP_NAME,
      });
    } catch {
      res.json({
        available: false,
        sizeBytes: 0,
        chunkSize: DOWNLOAD_CHUNK_SIZE,
        filename: WIN_ZIP_NAME,
      });
    }
  });

  app.get('/api/download/windows-chunk', (req, res) => {
    if (!fs.existsSync(WIN_ZIP_PATH)) {
      res.status(404).json({ error: 'Windows package not built yet.' });
      return;
    }
    const stat = fs.statSync(WIN_ZIP_PATH);
    const totalSize = stat.size;
    const rawOffset = Number(req.query.offset ?? 0);
    const rawLength = Number(req.query.length ?? DOWNLOAD_CHUNK_SIZE);
    if (!Number.isFinite(rawOffset) || !Number.isFinite(rawLength) || rawOffset < 0 || rawLength <= 0) {
      res.status(400).json({ error: 'Invalid chunk range.' });
      return;
    }
    const start = Math.floor(rawOffset);
    if (start >= totalSize) {
      res.status(416).json({ error: 'Offset out of range.' });
      return;
    }
    const cappedLen = Math.min(8 * 1024 * 1024, Math.floor(rawLength));
    const end = Math.min(totalSize - 1, start + cappedLen - 1);
    const chunkBytes = end - start + 1;

    res.setHeader('Content-Type', 'application/octet-stream');
    res.setHeader('Content-Length', String(chunkBytes));
    res.setHeader('Cache-Control', 'no-store');
    fs.createReadStream(WIN_ZIP_PATH, { start, end }).pipe(res);
  });

  app.get('/api/download/windows', (req, res) => {
    if (!fs.existsSync(WIN_ZIP_PATH)) {
      res.status(404).json({ error: 'Windows package not built yet.' });
      return;
    }
    const stat = fs.statSync(WIN_ZIP_PATH);
    const totalSize = stat.size;
    const range = req.headers.range;
    if (range) {
      const m = /^bytes=(\d+)-(\d*)$/.exec(range);
      if (m) {
        const start = Number(m[1]);
        const end = m[2] ? Math.min(totalSize - 1, Number(m[2])) : totalSize - 1;
        if (start <= end && start < totalSize) {
          res.status(206);
          res.setHeader('Content-Range', `bytes ${start}-${end}/${totalSize}`);
          res.setHeader('Accept-Ranges', 'bytes');
          res.setHeader('Content-Length', String(end - start + 1));
          res.setHeader('Content-Type', 'application/zip');
          res.setHeader('Cache-Control', 'no-store');
          fs.createReadStream(WIN_ZIP_PATH, { start, end }).pipe(res);
          return;
        }
      }
    }
    res.setHeader('Content-Type', 'application/zip');
    res.setHeader('Content-Disposition', `attachment; filename="${WIN_ZIP_NAME}"`);
    res.setHeader('Content-Length', String(totalSize));
    res.setHeader('Accept-Ranges', 'bytes');
    res.setHeader('Cache-Control', 'no-store');
    fs.createReadStream(WIN_ZIP_PATH).pipe(res);
  });

  const server = http.createServer(app);
  const wss = new WebSocketServer({
    server,
    path: '/ws',
    perMessageDeflate: false,
  });

  // 15s WebSocket heartbeat keeps connections alive through Cloud Run & mobile Wi-Fi NATs
  const heartbeatInterval = setInterval(() => {
    for (const client of wss.clients) {
      const session = roomManager.getClient(client);
      if (session && !session.isAlive) {
        client.terminate();
        continue;
      }
      if (session) session.isAlive = false;
      if (client.readyState === 1) {
        client.ping();
      }
    }
  }, 15000);

  wss.on('close', () => {
    clearInterval(heartbeatInterval);
  });

  wss.on('connection', (ws) => {
    const session = roomManager.registerClient(ws, ws);
    ws.send(JSON.stringify({ type: 'rooms', data: roomManager.listRooms() }));

    ws.on('pong', () => {
      session.isAlive = true;
    });

    ws.on('message', (raw) => {
      handleRoomMessage(roomManager, session, raw.toString());
    });

    ws.on('close', () => {
      roomManager.handleDisconnect(ws);
    });
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true, hmr: false },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`ZeroPoint Arena 64Hz server listening on http://0.0.0.0:${PORT}`);
  });
}

bootstrap();
