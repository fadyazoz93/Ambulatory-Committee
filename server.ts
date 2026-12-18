import 'dotenv/config';
import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  handleArchive,
  handleBackup,
  handleBootstrap,
  handleCenters,
  handleCommittees,
  handleMinutes,
} from './server/handlers.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PORT = Number(process.env.PORT) || 3000;

async function startServer() {
  const app = express();

  app.disable('x-powered-by');
  app.use(express.json({ limit: '2mb' }));

  app.all('/api/centers', (req, res) => {
    void handleCenters(req, res);
  });
  app.all('/api/bootstrap', (req, res) => {
    void handleBootstrap(req, res);
  });
  app.all('/api/archive', (req, res) => {
    void handleArchive(req, res);
  });
  app.all('/api/committees', (req, res) => {
    void handleCommittees(req, res);
  });
  app.all('/api/minutes', (req, res) => {
    void handleMinutes(req, res);
  });
  app.all('/api/backup', (req, res) => {
    void handleBackup(req, res);
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (req, res, next) => {
      if (req.path.startsWith('/api/')) {
        next();
        return;
      }
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build output not found');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on http://0.0.0.0:${PORT}`);
  });
}

void startServer();
