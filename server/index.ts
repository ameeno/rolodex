// Server entry point: creates the Express app (API + optional static hosting
// of the built frontend) and starts listening.

import express from 'express';
import type { Express } from 'express';
import type { DatabaseSync } from 'node:sqlite';
import path from 'node:path';
import { existsSync } from 'node:fs';
import { openDb } from './db';
import { createApiRouter } from './routes';
import { seedIfEmpty } from './seed';

export const API_PORT = Number(process.env.PORT ?? 3000);
export const DB_PATH = process.env.TOUCHBASE_DB ?? process.env.ROLODEX_DB ?? path.resolve(process.cwd(), 'data', 'touchbase.db');

export function createApp(db: DatabaseSync): Express {
  const app = express();
  app.use(express.json({ limit: '25mb' }));

  // Request logging in development
  if (process.env.NODE_ENV !== 'production') {
    app.use((req, _res, next) => {
      if (req.path.startsWith('/api')) console.log(req.method + ' ' + req.path);
      next();
    });
  }

  app.use('/api', createApiRouter(db));

  // API 404s should be JSON, not the SPA fallback.
  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'Not found' });
  });

  // Serve the built frontend when it exists (production / 'npm start').
  const dist = path.resolve(process.cwd(), 'dist');
  if (existsSync(path.join(dist, 'index.html'))) {
    app.use(express.static(dist));
    app.get(/.*/, (_req, res) => {
      res.sendFile(path.join(dist, 'index.html'));
    });
  } else {
    app.get('/', (_req, res) => {
      res
        .status(200)
        .type('text/plain')
        .send('TouchBase API is running. Start the Vite dev server with `npm run dev` or build the frontend with `npm run build` and restart.');
    });
  }

  return app;
}

function main() {
  const db = openDb(DB_PATH);
  // ROLODEX_SKIP_SEED=1 starts the app with an empty database (useful for
  // testing the empty states); normally the app seeds itself on first launch.
  if (process.env.ROLODEX_SKIP_SEED !== '1') seedIfEmpty(db);
  const app = createApp(db);
  app.listen(API_PORT, '0.0.0.0', () => {
    console.log('TouchBase server listening on http://0.0.0.0:' + API_PORT);
    console.log('Database: ' + DB_PATH);
  });
}

// Only start listening when run directly (not when imported by tests).
if (process.argv[1] && import.meta.url.endsWith(process.argv[1].split('/').pop()!)) {
  main();
}
