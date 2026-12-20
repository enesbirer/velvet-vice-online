import http from 'http';
import path from 'path';
import fs from 'fs';
import express from 'express';
import cors from 'cors';
import { Server } from 'socket.io';
import { ClientToServerEvents, ServerToClientEvents } from '@velvet-vice/shared';
import { env } from './env';
import { db } from './db';
import { createSocketServer } from './sockets';

async function bootstrap() {
  await db.init();

  const app = express();
  app.set('trust proxy', 1);

  const allowedOrigins = env.clientOrigin
    .split(',')
    .map((s) => s.trim().replace(/\/+$/, ''))
    .filter(Boolean);

  const isOriginAllowed = (origin?: string): boolean => {
    if (!origin) return true;
    const normalized = origin.replace(/\/+$/, '');
    if (allowedOrigins.includes('*') || allowedOrigins.includes(normalized)) {
      return true;
    }
    if (env.nodeEnv !== 'production') {
      return true;
    }
    return false;
  };

  app.use(
    cors({
      origin: (origin, cb) => {
        if (isOriginAllowed(origin)) {
          return cb(null, true);
        }
        return cb(new Error(`Origin not allowed by CORS: ${origin}`));
      },
      credentials: true,
    }),
  );
  app.use(express.json());

  const server = http.createServer(app);
  const io = new Server<ClientToServerEvents, ServerToClientEvents>(server, {
    cors: {
      origin: (origin, cb) => {
        if (isOriginAllowed(origin)) {
          return cb(null, true);
        }
        return cb(new Error(`Origin not allowed by Socket.IO CORS: ${origin}`));
      },
      credentials: true,
    },
    transports: ['websocket', 'polling'],
    pingTimeout: 25_000,
    pingInterval: 10_000,
  });

  const roomManager = createSocketServer(io);

  app.get('/api/health', (_req, res) => {
    const summary = roomManager.getStatsSummary();
    res.json({
      status: 'ok',
      service: 'velvet-vice-server',
      uptimeSeconds: Math.round(process.uptime()),
      ...summary,
    });
  });

  // Serve production client build if present (optional single-server/Docker mode)
  const clientDistPath = path.resolve(__dirname, '../../client/dist');
  if (fs.existsSync(clientDistPath)) {
    app.use(express.static(clientDistPath));
    app.get('*', (req, res, next) => {
      if (req.path.startsWith('/api') || req.path.startsWith('/socket.io')) {
        return next();
      }
      res.sendFile(path.join(clientDistPath, 'index.html'));
    });
  } else {
    app.get('/', (_req, res) => {
      res.json({
        status: 'ok',
        service: 'velvet-vice-server',
        message: 'Multiplayer Socket.IO backend is running.',
        health: '/api/health',
      });
    });
  }

  server.listen(env.port, () => {
    console.log(`[Velvet Vice] Server listening on http://localhost:${env.port}`);
    console.log(`[Velvet Vice] Allowed client origin(s): ${allowedOrigins.join(', ')}`);
  });

  const shutdown = async () => {
    console.log('\n[Velvet Vice] Shutting down gracefully...');
    io.close();
    server.close();
    await db.close();
    process.exit(0);
  };

  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

bootstrap().catch((err) => {
  console.error('[Velvet Vice] Fatal startup error:', err);
  process.exit(1);
});
