import 'dotenv/config';
import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import { createServer as createViteServer } from 'vite';
import { initDatabase, ROOT_DIR, STORAGE_DIR } from './database/db';
import { createApiRouter } from './backend/routes';

async function startServer() {
  initDatabase();

  const app = express();
  app.set('trust proxy', true);

  // Origin-validated CORS for cross-device Electron desktop, Android, and hosted frontend clients
  app.use((req, res, next) => {
    const origin = req.headers.origin;
    const configuredAppUrl = process.env.APP_URL?.trim();
    const isAllowed =
      !origin ||
      origin === 'null' ||
      origin.startsWith('http://127.0.0.1:') ||
      origin.startsWith('http://localhost:') ||
      origin.startsWith('https://ais-') ||
      origin.endsWith('.pages.dev') ||
      origin.endsWith('.run.app') ||
      (configuredAppUrl && origin === configuredAppUrl.replace(/\/+$/, ''));

    if (origin && isAllowed) {
      res.setHeader('Access-Control-Allow-Origin', origin);
      res.setHeader('Vary', 'Origin');
      res.setHeader('Access-Control-Allow-Headers', 'Authorization, Content-Type, Accept');
      res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, PATCH, DELETE, OPTIONS');
    }
    if (req.method === 'OPTIONS') {
      res.status(204).end();
      return;
    }
    next();
  });

  app.use(express.json({ limit: '25mb' }));
  app.use(express.urlencoded({ extended: true }));

  // Serve safe media uploads, rendered MP4 exports, and generated assets
  app.use('/storage', express.static(STORAGE_DIR));
  app.use('/src/assets', express.static(path.resolve(ROOT_DIR, 'src/assets')));

  // Mount API routes
  app.use('/api', createApiRouter());

  const isProd = process.env.NODE_ENV === 'production' && fs.existsSync(path.resolve(ROOT_DIR, 'dist/index.html'));

  if (isProd) {
    const distDir = path.resolve(ROOT_DIR, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.resolve(distDir, 'index.html'));
    });
  } else {
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: process.env.DISABLE_HMR !== 'true',
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  const port = Number(process.env.PORT) || 3000;
  app.listen(port, '0.0.0.0', () => {
    console.log(`ANIMAL BYTE AI — Creator Studio running on http://0.0.0.0:${port}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start ANIMAL BYTE AI server:', err);
  process.exit(1);
});
