import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type { RoomTransport } from '../server/gameRoom.ts';
import {
  handleRoomMessage,
  RoomManager,
  type ClientSession,
} from '../server/roomManager.ts';
import { EMBEDDED_ASSETS } from './embeddedAssets.generated.ts';

interface BunWsData {
  session?: ClientSession;
}

interface BunServerWebSocket {
  data: BunWsData;
  readyState: number;
  send: (data: string) => void;
}

interface BunLike {
  serve: (opts: {
    port: number;
    hostname: string;
    fetch: (req: Request, server: { upgrade: (r: Request, opt?: { data?: BunWsData }) => boolean }) => Response | undefined;
    websocket: {
      open: (ws: BunServerWebSocket) => void;
      message: (ws: BunServerWebSocket, message: string | Uint8Array) => void;
      close: (ws: BunServerWebSocket) => void;
    };
  }) => { port: number; stop: () => void };
}

const bunRuntime: BunLike = (() => {
  const b = (globalThis as unknown as { Bun?: BunLike }).Bun;
  if (!b) {
    throw new Error('ZeroPoint Arena desktop runtime requires the compiled Bun executable.');
  }
  return b;
})();

const decodedAssets = new Map<string, { mime: string; bytes: Uint8Array }>();
for (const [assetPath, entry] of Object.entries(EMBEDDED_ASSETS)) {
  const buf = Buffer.from(entry.base64, 'base64');
  decodedAssets.set(assetPath, {
    mime: entry.mime,
    bytes: new Uint8Array(buf.buffer, buf.byteOffset, buf.byteLength),
  });
}

const roomManager = new RoomManager();

function startDesktopServer(preferredPort: number) {
  const createHandlers = () => ({
    fetch(
      req: Request,
      server: { upgrade: (r: Request, opt?: { data?: BunWsData }) => boolean }
    ): Response | undefined {
      const url = new URL(req.url);
      if (url.pathname === '/ws') {
        const upgraded = server.upgrade(req, { data: {} });
        if (upgraded) return undefined;
        return new Response('WebSocket upgrade failed', { status: 400 });
      }

      if (url.pathname === '/api/rooms') {
        return new Response(JSON.stringify({ rooms: roomManager.listRooms() }), {
          headers: {
            'Content-Type': 'application/json',
            'Access-Control-Allow-Origin': '*',
          },
        });
      }

      if (url.pathname === '/api/health') {
        return new Response(JSON.stringify({ ok: true, desktop: true }), {
          headers: { 'Content-Type': 'application/json' },
        });
      }

      const requestedPath = url.pathname === '/' ? '/index.html' : url.pathname;
      const asset = decodedAssets.get(requestedPath) ?? decodedAssets.get('/index.html');
      if (!asset) {
        return new Response('ZeroPoint Arena assets not embedded.', { status: 404 });
      }

      return new Response(new Uint8Array(asset.bytes), {
        headers: {
          'Content-Type': asset.mime,
          'Cache-Control': requestedPath === '/index.html' ? 'no-cache' : 'public, max-age=31536000',
        },
      });
    },
    websocket: {
      open(ws: BunServerWebSocket) {
        const transport: RoomTransport = {
          get readyState() {
            return ws.readyState === 1 ? 1 : 3;
          },
          send(data: string) {
            ws.send(data);
          },
        };
        const session = roomManager.registerClient(ws, transport);
        ws.data.session = session;
        transport.send(JSON.stringify({ type: 'rooms', data: roomManager.listRooms() }));
      },
      message(ws: BunServerWebSocket, message: string | Uint8Array) {
        const session = ws.data.session;
        if (!session) return;
        const text =
          typeof message === 'string'
            ? message
            : Buffer.from(message).toString('utf8');
        handleRoomMessage(roomManager, session, text);
      },
      close(ws: BunServerWebSocket) {
        roomManager.handleDisconnect(ws);
      },
    },
  });

  const handlers = createHandlers();
  try {
    return bunRuntime.serve({
      port: preferredPort,
      hostname: '127.0.0.1',
      ...handlers,
    });
  } catch {
    return bunRuntime.serve({
      port: 0,
      hostname: '127.0.0.1',
      ...handlers,
    });
  }
}

function findWindowsAppBrowser(): string | null {
  const localAppData = process.env.LOCALAPPDATA || '';
  const programFiles = process.env.PROGRAMFILES || 'C:\\Program Files';
  const programFilesX86 = process.env['PROGRAMFILES(X86)'] || 'C:\\Program Files (x86)';

  const candidates = [
    path.join(programFilesX86, 'Microsoft', 'Edge', 'Application', 'msedge.exe'),
    path.join(programFiles, 'Microsoft', 'Edge', 'Application', 'msedge.exe'),
    path.join(programFiles, 'Google', 'Chrome', 'Application', 'chrome.exe'),
    path.join(programFilesX86, 'Google', 'Chrome', 'Application', 'chrome.exe'),
    localAppData ? path.join(localAppData, 'Google', 'Chrome', 'Application', 'chrome.exe') : '',
  ].filter(Boolean);

  for (const exePath of candidates) {
    if (fs.existsSync(exePath)) {
      return exePath;
    }
  }
  return null;
}

const server = startDesktopServer(3000);
const appUrl = `http://127.0.0.1:${server.port}`;
console.log(`ZeroPoint Arena desktop runtime listening on ${appUrl}`);

if (process.platform === 'win32') {
  const browserExe = findWindowsAppBrowser();
  if (browserExe) {
    const profileDir = path.join(os.tmpdir(), `ZeroPointArenaAppProfile_${server.port}`);
    const launchedAt = Date.now();
    const child = spawn(
      browserExe,
      [
        `--app=${appUrl}`,
        `--user-data-dir=${profileDir}`,
        '--no-first-run',
        '--no-default-browser-check',
        '--window-size=1366,840',
      ],
      { stdio: 'ignore' }
    );
    child.on('exit', () => {
      if (Date.now() - launchedAt > 2500) {
        try {
          fs.rmSync(profileDir, { recursive: true, force: true });
        } catch {
          // ignore cleanup failure on Windows file locks
        }
        server.stop();
        process.exit(0);
      }
    });
  } else {
    spawn('cmd.exe', ['/c', 'start', '""', appUrl], {
      detached: true,
      stdio: 'ignore',
    }).unref();
  }
}
