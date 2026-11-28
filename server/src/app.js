import express from 'express';
import cookieParser from 'cookie-parser';
import fs from 'node:fs';
import path from 'node:path';
import { createAuthRouter, requireAuth } from './auth.js';
import { dashboardRouter } from './routes/dashboard.js';
import { customersRouter } from './routes/customers.js';

/**
 * Builds the Express app around a given database. Tests pass an in-memory DB;
 * index.js passes the file-backed one.
 */
export function createApp({ db, jwtSecret, rateLimit = true, clientDist } = {}) {
  if (!db) throw new Error('createApp needs a database');
  if (!jwtSecret) throw new Error('createApp needs a jwtSecret');

  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '10kb' }));
  app.use(cookieParser());

  app.get('/api/health', (req, res) => res.json({ ok: true }));
  app.use('/api/auth', createAuthRouter({ db, jwtSecret, rateLimit }));

  // Everything below this line requires a signed-in staff member.
  app.use('/api', requireAuth(jwtSecret));
  app.use('/api/dashboard', dashboardRouter(db));
  app.use('/api/customers', customersRouter(db));
  app.use('/api', (req, res) => res.status(404).json({ message: 'Not found.' }));

  // In production the built React app is served from the same origin as the API.
  if (clientDist && fs.existsSync(path.join(clientDist, 'index.html'))) {
    app.use(express.static(clientDist));
    app.get('/{*splat}', (req, res) => res.sendFile(path.join(clientDist, 'index.html')));
  }

  // eslint-disable-next-line no-unused-vars
  app.use((err, req, res, next) => {
    if (err.type === 'entity.parse.failed') return res.status(400).json({ message: 'Request body is not valid JSON.' });
    if (err.type === 'entity.too.large') return res.status(413).json({ message: 'Request body is too large.' });
    console.error(err);
    res.status(500).json({ message: 'Something went wrong on our side. Please try again.' });
  });

  return app;
}
