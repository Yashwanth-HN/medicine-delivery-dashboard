import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { openDatabase } from './db.js';
import { isEmpty, seedDatabase, DEMO_USER } from './seed.js';
import { createApp } from './app.js';

const serverRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PORT = Number(process.env.PORT) || 4000;
const DB_FILE = path.resolve(serverRoot, process.env.DATABASE_FILE || 'data/medicine.db');

let jwtSecret = process.env.JWT_SECRET;
if (!jwtSecret) {
  if (process.env.NODE_ENV === 'production') {
    console.error('JWT_SECRET must be set in production.');
    process.exit(1);
  }
  jwtSecret = 'dev-only-secret-change-me';
  console.warn('[medidash] JWT_SECRET not set; using a development secret.');
}

const db = openDatabase(DB_FILE);
if (isEmpty(db)) {
  seedDatabase(db);
  console.log(`[medidash] Seeded demo data. Sign in with ${DEMO_USER.email} / ${DEMO_USER.password}`);
}

const app = createApp({ db, jwtSecret, clientDist: path.resolve(serverRoot, '../client/dist') });
app.listen(PORT, () => console.log(`[medidash] API listening on http://localhost:${PORT}`));
