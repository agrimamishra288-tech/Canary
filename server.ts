import cookieParser from 'cookie-parser';
import express from 'express';
import http from 'http';
import jwt from 'jsonwebtoken';
import path from 'path';
import { Server as SocketIOServer } from 'socket.io';
import { createServer as createViteServer } from 'vite';
import { connectDatabase, disconnectDatabase } from './src/server/config/database.ts';
import { env } from './src/server/config/env.ts';
import { intrusionBus } from './src/server/events/intrusionBus.ts';
import { apiErrorHandler } from './src/server/middleware/errorHandler.ts';
import adminRoutes from './src/server/routes/adminRoutes.ts';
import authRoutes from './src/server/routes/authRoutes.ts';
import decoyRoutes from './src/server/routes/decoyRoutes.ts';
import firewallRoutes from './src/server/routes/firewallRoutes.ts';
import intrusionRoutes from './src/server/routes/intrusionRoutes.ts';
import trapRoutes, { dynamicDecoyMatcher } from './src/server/routes/trapRoutes.ts';

async function startServer(): Promise<void> {
  await connectDatabase();

  const app = express();
  app.set('trust proxy', 1);

  const server = http.createServer(app);
  const io = new SocketIOServer(server, {
    cors: {
      origin: true,
      credentials: true,
    },
  });

  // Authenticate Socket.IO War-Room clients via JWT Access Token
  io.use((socket, next) => {
    const token = socket.handshake.auth?.token;
    if (typeof token !== 'string' || !token) {
      next(new Error('Unauthorized Socket.IO connection: missing token'));
      return;
    }
    try {
      const decoded = jwt.verify(token, env.JWT_ACCESS_SECRET) as {
        sub: string;
        email: string;
        role: string;
        type: string;
      };
      if (decoded.type !== 'access') {
        next(new Error('Invalid token type'));
        return;
      }
      socket.data.user = decoded;
      next();
    } catch {
      next(new Error('Invalid or expired Socket.IO token'));
    }
  });

  io.on('connection', (socket) => {
    socket.join('soc-war-room');
    socket.emit('warroom:connected', {
      operator: socket.data.user?.email,
      role: socket.data.user?.role,
      connectedAt: new Date().toISOString(),
    });
  });

  // Bridge Node.js EventEmitter -> Socket.IO War-Room broadcast
  intrusionBus.on('intrusion_detected', (event) => {
    io.to('soc-war-room').emit('intrusion_detected', event);
  });

  intrusionBus.on('ai_brief_ready', (event) => {
    io.to('soc-war-room').emit('ai_brief_ready', event);
  });

  intrusionBus.on('firewall_updated', (rule) => {
    io.to('soc-war-room').emit('firewall_updated', rule);
  });

  // Core Express body & cookie parsers
  app.use(express.json({ limit: '1mb' }));
  app.use(express.urlencoded({ extended: true, limit: '1mb' }));
  app.use(cookieParser());

  // Healthcheck
  app.get('/api/health', (_req, res) => {
    res.json({
      success: true,
      service: 'CanaryTrap',
      uptimeSeconds: Math.round(process.uptime()),
    });
  });

  // Authenticated REST APIs (MVC)
  app.use('/api/auth', authRoutes);
  app.use('/api/decoys', decoyRoutes);
  app.use('/api/intrusions', intrusionRoutes);
  app.use('/api/firewall', firewallRoutes);
  app.use('/api/admin', adminRoutes);

  // Unauthenticated Honeypot Trap Endpoints (Middleware Chaining)
  app.use(trapRoutes);
  app.use(dynamicDecoyMatcher);

  // Unmatched /api/* routes return clean JSON 404
  app.use('/api', (_req, res) => {
    res.status(404).json({
      success: false,
      error: 'API endpoint not found.',
    });
  });

  // Frontend serving (Vite dev middleware in development, static dist/ in production)
  if (env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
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

  // Global Express Error Handler
  app.use(apiErrorHandler);

  server.listen(env.PORT, '0.0.0.0', () => {
    console.log(`[CanaryTrap] HTTP + Socket.IO War-Room listening on http://0.0.0.0:${env.PORT}`);
  });

  const shutdown = async () => {
    console.log('\n[CanaryTrap] Shutting down gracefully...');
    io.close();
    server.close();
    await disconnectDatabase();
    process.exit(0);
  };

  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

startServer().catch((err) => {
  console.error('[CanaryTrap Fatal Startup Error]', err);
  process.exit(1);
});
