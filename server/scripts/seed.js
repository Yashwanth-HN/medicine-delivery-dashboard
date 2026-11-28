// Wipes the database and reloads the demo data: `npm run seed`
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { openDatabase } from '../src/db.js';
import { resetDatabase, seedDatabase, DEMO_USER } from '../src/seed.js';

const serverRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const db = openDatabase(path.resolve(serverRoot, process.env.DATABASE_FILE || 'data/medicine.db'));

resetDatabase(db);
seedDatabase(db);

const count = (t) => db.prepare(`SELECT COUNT(*) AS n FROM ${t}`).get().n;
console.log(`Seeded ${count('customers')} customers, ${count('orders')} orders, ${count('order_items')} order items.`);
console.log(`Demo login: ${DEMO_USER.email} / ${DEMO_USER.password}`);
db.close();
