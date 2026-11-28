import request from 'supertest';
import { openDatabase } from '../src/db.js';
import { createApp } from '../src/app.js';

export const STAFF = { name: 'Test Staff', email: 'staff@test.dev', password: 'Str0ng!Pass' };

/** Fresh in-memory DB + app for each test file. */
export function makeApp() {
  const db = openDatabase(':memory:');
  const app = createApp({ db, jwtSecret: 'test-secret', rateLimit: false });
  return { db, app };
}

/** Returns a supertest agent that is signed in (cookie stored on the agent). */
export async function signedInAgent(app) {
  const agent = request.agent(app);
  const res = await agent.post('/api/auth/signup').send(STAFF);
  if (res.status !== 201) throw new Error(`signup failed: ${res.status} ${JSON.stringify(res.body)}`);
  return agent;
}

let phoneSeq = 9000000000;

export function addCustomer(db, { name, city = 'Bengaluru', phone = String(phoneSeq++) }) {
  const { lastInsertRowid } = db
    .prepare('INSERT INTO customers (name, phone, email, address, city) VALUES (?, ?, ?, ?, ?)')
    .run(name, phone, null, null, city);
  return Number(lastInsertRowid);
}

let orderSeq = 1;

export function addOrder(db, customerId, { status = 'delivered', createdAt = '2026-11-01T10:00:00.000Z', totalPaise = 10000, items = [] } = {}) {
  const { lastInsertRowid } = db
    .prepare(
      `INSERT INTO orders (order_number, customer_id, status, payment_method, total_paise, created_at, delivered_at)
       VALUES (?, ?, ?, 'upi', ?, ?, ?)`,
    )
    .run(`T-${orderSeq++}`, customerId, status, totalPaise, createdAt, status === 'delivered' ? createdAt : null);
  for (const it of items) {
    db.prepare(
      'INSERT INTO order_items (order_id, medicine_name, quantity, unit_price_paise, requires_prescription) VALUES (?, ?, ?, ?, ?)',
    ).run(lastInsertRowid, it.name, it.quantity ?? 1, it.unitPricePaise ?? 100, it.rx ? 1 : 0);
  }
  return Number(lastInsertRowid);
}
