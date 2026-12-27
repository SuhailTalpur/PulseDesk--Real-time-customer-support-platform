import http from 'http';
import path from 'path';
import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import { createServer as createViteServer } from 'vite';
import { initDatabase } from './server/db.ts';
import { initSocketIO } from './server/socket.ts';
import { createApiRouter } from './server/routes.ts';
import { UPLOADS_DIR } from './server/upload.ts';
import { buildEmbeddableWidgetScript } from './server/widgetScript.ts';

dotenv.config();

async function startServer() {
  await initDatabase();

  const app = express();
  const httpServer = http.createServer(app);
  const PORT = Number(process.env.PORT) || 3000;

  app.set('trust proxy', 1);

  // Public CORS only for public widget routes & widget.js; same-origin/credentials for app API
  app.use(
    cors({
      origin: (origin, callback) => {
        callback(null, origin || true);
      },
      credentials: true,
    })
  );

  app.use(express.json({ limit: '4mb' }));
  app.use(express.urlencoded({ extended: true }));

  // Serve uploaded files safely
  app.use('/uploads', express.static(UPLOADS_DIR));

  // Standalone embeddable live chat script
  app.get('/widget.js', (req, res) => {
    const baseUrl =
      process.env.FRONTEND_URL?.trim().replace(/\/$/, '') ||
      `${(req.headers['x-forwarded-proto'] as string) || req.protocol}://${
        (req.headers['x-forwarded-host'] as string) || req.headers.host
      }`;
    res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache');
    res.send(buildEmbeddableWidgetScript(baseUrl));
  });

  // Mount REST API
  app.use('/api', createApiRouter());

  // Attach Socket.IO to HTTP server
  initSocketIO(httpServer);

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`PulseDesk server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start PulseDesk server:', err);
  process.exit(1);
});
