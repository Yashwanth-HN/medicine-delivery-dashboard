import bcrypt from 'bcryptjs';
import { transaction } from './db.js';

export const DEMO_USER = { name: 'Demo Staff', email: 'demo@medidash.test', password: 'Demo@1234' };

// Small deterministic PRNG so every seed run produces the same dummy data.
function mulberry32(seed) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const FIRST = ['Aarav', 'Ananya', 'Rohan', 'Priya', 'Vikram', 'Sneha', 'Arjun', 'Kavya', 'Rahul', 'Meera',
  'Karthik', 'Divya', 'Siddharth', 'Lakshmi', 'Nikhil', 'Pooja', 'Aditya', 'Shreya', 'Manoj', 'Neha',
  'Suresh', 'Isha', 'Harish', 'Bhavana', 'Gautam', 'Ritu', 'Varun', 'Asha', 'Imran', 'Fatima'];
const LAST = ['Sharma', 'Reddy', 'Iyer', 'Nair', 'Patel', 'Rao', 'Gowda', 'Menon', 'Kulkarni', 'Singh',
  'Shetty', 'Joshi', 'Hegde', 'Das', 'Khan', 'Pillai', 'Bhat', 'Verma'];
const CITIES = ['Bengaluru', 'Mysuru', 'Mumbai', 'Chennai', 'Hyderabad', 'Pune', 'Delhi'];
const STREETS = ['MG Road', 'Residency Road', 'Church Street', 'Brigade Road', 'Station Road', 'Lake View Layout',
  '2nd Cross, Jayanagar', '5th Main, Indiranagar', 'Ring Road', 'Temple Street'];

// [name, price in rupees, requires prescription]
const MEDICINES = [
  ['Paracetamol 650mg (15 tabs)', 32, false], ['Cetirizine 10mg (10 tabs)', 22, false],
  ['Amoxicillin 500mg (10 caps)', 95, true], ['Metformin 500mg (20 tabs)', 48, true],
  ['Atorvastatin 10mg (15 tabs)', 120, true], ['Pantoprazole 40mg (15 tabs)', 110, true],
  ['ORS Sachet (pack of 5)', 60, false], ['Vitamin D3 60K (4 caps)', 135, false],
  ['Azithromycin 500mg (3 tabs)', 78, true], ['Insulin Glargine Pen', 680, true],
  ['Cough Syrup 100ml', 105, false], ['Digital Thermometer', 199, false],
  ['Amlodipine 5mg (15 tabs)', 42, true], ['Multivitamin (30 tabs)', 299, false],
  ['Hand Sanitizer 500ml', 150, false], ['Salbutamol Inhaler', 165, true],
];

const DAY = 24 * 60 * 60 * 1000;

/** Fills an empty database with demo data. Safe to call only on an empty DB. */
export function seedDatabase(db, { now = new Date(), customerCount = 60 } = {}) {
  const rand = mulberry32(20261128);
  const pick = (arr) => arr[Math.floor(rand() * arr.length)];
  const between = (min, max) => min + Math.floor(rand() * (max - min + 1));

  const insertUser = db.prepare('INSERT INTO users (name, email, password_hash) VALUES (?, ?, ?)');
  const insertCustomer = db.prepare(
    'INSERT INTO customers (name, phone, email, address, city, created_at) VALUES (?, ?, ?, ?, ?, ?)',
  );
  const insertOrder = db.prepare(
    `INSERT INTO orders (order_number, customer_id, status, payment_method, total_paise, created_at, delivered_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
  );
  const insertItem = db.prepare(
    `INSERT INTO order_items (order_id, medicine_name, quantity, unit_price_paise, requires_prescription)
     VALUES (?, ?, ?, ?, ?)`,
  );

  let orderSeq = 10001;

  transaction(db, () => {
    insertUser.run(DEMO_USER.name, DEMO_USER.email, bcrypt.hashSync(DEMO_USER.password, 10));

    const usedPhones = new Set();
    const usedNames = new Set();
    for (let i = 0; i < customerCount; i++) {
      let name;
      do name = `${pick(FIRST)} ${pick(LAST)}`;
      while (usedNames.has(name));
      usedNames.add(name);

      let phone;
      do phone = `${between(6, 9)}${String(between(0, 999999999)).padStart(9, '0')}`;
      while (usedPhones.has(phone));
      usedPhones.add(phone);

      const city = pick(CITIES);
      const joinedDaysAgo = between(130, 400);
      const createdAt = new Date(now.getTime() - joinedDaysAgo * DAY).toISOString();
      const email = `${name.toLowerCase().replace(/[^a-z]+/g, '.')}@example.com`;
      const address = `${between(1, 250)}, ${pick(STREETS)}, ${city}`;
      const { lastInsertRowid: customerId } = insertCustomer.run(name, phone, email, address, city, createdAt);

      // Edge cases on purpose: a few customers with no orders, one very frequent buyer.
      let orderCount;
      if (i % 20 === 7) orderCount = 0;
      else if (i === 3) orderCount = 42;
      else orderCount = between(1, 8);

      for (let n = 0; n < orderCount; n++) {
        // ~12% of orders are from the last 3 days, so there is live work in the queue.
        const ageMs = Math.floor(rand() * (rand() < 0.12 ? 3 : 120) * DAY);
        const created = new Date(now.getTime() - ageMs);
        // Recent orders may still be on their way; older ones are settled.
        let status;
        if (ageMs < 3 * DAY) status = rand() < 0.6 ? 'pending' : 'delivered';
        else status = rand() < 0.9 ? 'delivered' : 'cancelled';
        const deliveredAt =
          status === 'delivered' ? new Date(created.getTime() + between(3, 30) * 60 * 60 * 1000) : null;

        const items = [];
        const itemCount = between(1, 4);
        const usedMeds = new Set();
        while (items.length < itemCount) {
          const med = pick(MEDICINES);
          if (usedMeds.has(med[0])) continue;
          usedMeds.add(med[0]);
          items.push({ name: med[0], qty: between(1, 3), price: med[1] * 100, rx: med[2] ? 1 : 0 });
        }
        const total = items.reduce((sum, it) => sum + it.qty * it.price, 0);

        const { lastInsertRowid: orderId } = insertOrder.run(
          `MD-${orderSeq++}`, customerId, status, pick(['cod', 'upi', 'upi', 'card']), total,
          created.toISOString(), deliveredAt && deliveredAt.toISOString(),
        );
        for (const it of items) insertItem.run(orderId, it.name, it.qty, it.price, it.rx);
      }
    }
  });
}

export function isEmpty(db) {
  return db.prepare('SELECT COUNT(*) AS n FROM customers').get().n === 0;
}

export function resetDatabase(db) {
  db.exec('DELETE FROM order_items; DELETE FROM orders; DELETE FROM customers; DELETE FROM users;');
  db.exec("DELETE FROM sqlite_sequence WHERE name IN ('order_items', 'orders', 'customers', 'users');");
}
