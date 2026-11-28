import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import { addCustomer, addOrder, makeApp, signedInAgent } from './helpers.js';

let db, agent;
let ids = {};

before(async () => {
  const made = makeApp();
  db = made.db;
  agent = await signedInAgent(made.app);

  ids.asha = addCustomer(db, { name: 'Asha Rao', phone: '9876543210', city: 'Mysuru' });
  ids.rahul = addCustomer(db, { name: 'Rahul Sharma', phone: '9123456780', city: 'Bengaluru' });
  ids.zero = addCustomer(db, { name: 'Zoya Khan', phone: '9000011111', city: 'Bengaluru' });
  ids.big = addCustomer(db, { name: 'Vikram Patel', phone: '9555512345', city: 'Pune' });
  ids.pct = addCustomer(db, { name: '100% Pure_Test', phone: '9444400000', city: 'Pune' });

  addOrder(db, ids.asha, { status: 'pending', createdAt: '2026-11-27T09:00:00.000Z' });
  addOrder(db, ids.asha, { status: 'delivered', createdAt: '2026-10-05T09:00:00.000Z', totalPaise: 25000,
    items: [{ name: 'Paracetamol', quantity: 2, unitPricePaise: 3200 }, { name: 'Amoxicillin', rx: true }] });
  addOrder(db, ids.rahul, { status: 'delivered', createdAt: '2026-11-15T23:30:00.000Z' });
  // 40 orders for one customer, all delivered.
  for (let i = 0; i < 40; i++) {
    const day = String((i % 28) + 1).padStart(2, '0');
    addOrder(db, ids.big, { status: 'delivered', createdAt: `2026-09-${day}T08:00:00.000Z`, totalPaise: 1000 });
  }
});

test('summary cards count orders by status and all customers', async () => {
  const res = await agent.get('/api/dashboard/summary').expect(200);
  assert.deepEqual(res.body, {
    totalOrders: 43, pendingOrders: 1, deliveredOrders: 42, cancelledOrders: 0, totalCustomers: 5,
  });
});

test('summary on an empty database is all zeros, not nulls', async () => {
  const { app } = makeApp();
  const a = await signedInAgent(app);
  const res = await a.get('/api/dashboard/summary').expect(200);
  assert.deepEqual(res.body, { totalOrders: 0, pendingOrders: 0, deliveredOrders: 0, cancelledOrders: 0, totalCustomers: 0 });
});

test('list returns order count and last order for each customer', async () => {
  const res = await agent.get('/api/customers?sort=name').expect(200);
  const asha = res.body.customers.find((c) => c.id === ids.asha);
  assert.equal(asha.orderCount, 2);
  assert.equal(asha.lastOrderAt, '2026-11-27T09:00:00.000Z');
  assert.equal(asha.lastOrderStatus, 'pending');
  assert.equal(res.body.pagination.total, 5);
});

test('customer with zero orders is listed with 0 and no last order', async () => {
  const res = await agent.get('/api/customers?search=zoya').expect(200);
  assert.equal(res.body.customers.length, 1);
  assert.equal(res.body.customers[0].orderCount, 0);
  assert.equal(res.body.customers[0].lastOrderAt, null);
  assert.equal(res.body.customers[0].lastOrderStatus, null);
});

test('search matches name case-insensitively and phone by digits', async () => {
  const byName = await agent.get('/api/customers?search=RAHUL').expect(200);
  assert.deepEqual(byName.body.customers.map((c) => c.id), [ids.rahul]);
  const byPhone = await agent.get(`/api/customers?search=${encodeURIComponent('98765 432')}`).expect(200);
  assert.deepEqual(byPhone.body.customers.map((c) => c.id), [ids.asha]);
});

test('search with no results returns an empty list and zero tab counts', async () => {
  const res = await agent.get('/api/customers?search=nobody-by-this-name').expect(200);
  assert.deepEqual(res.body.customers, []);
  assert.equal(res.body.pagination.total, 0);
  assert.equal(res.body.pagination.totalPages, 1);
  assert.deepEqual(res.body.tabCounts, { all: 0, pending: 0, delivered: 0, cancelled: 0 });
});

test('LIKE wildcards in the search term are treated literally', async () => {
  const pct = await agent.get('/api/customers?search=%25').expect(200);
  assert.deepEqual(pct.body.customers.map((c) => c.id), [ids.pct]);
  const underscore = await agent.get('/api/customers?search=_').expect(200);
  assert.deepEqual(underscore.body.customers.map((c) => c.id), [ids.pct]);
});

test('status tab keeps customers with at least one order in that status', async () => {
  const pending = await agent.get('/api/customers?status=pending').expect(200);
  assert.deepEqual(pending.body.customers.map((c) => c.id), [ids.asha]);
  const delivered = await agent.get('/api/customers?status=delivered&sort=name').expect(200);
  assert.deepEqual(delivered.body.customers.map((c) => c.name), ['Asha Rao', 'Rahul Sharma', 'Vikram Patel']);
});

test('a tab with no data returns an empty list, and tab counts show it', async () => {
  const res = await agent.get('/api/customers?status=cancelled').expect(200);
  assert.deepEqual(res.body.customers, []);
  assert.deepEqual(res.body.tabCounts, { all: 5, pending: 1, delivered: 3, cancelled: 0 });
});

test('date filter is inclusive of the whole "to" day and combines with tabs', async () => {
  const nov15 = await agent.get('/api/customers?from=2026-11-15&to=2026-11-15').expect(200);
  assert.deepEqual(nov15.body.customers.map((c) => c.id), [ids.rahul]); // order at 23:30 still counts
  const novPending = await agent.get('/api/customers?from=2026-11-01&to=2026-11-30&status=pending').expect(200);
  assert.deepEqual(novPending.body.customers.map((c) => c.id), [ids.asha]);
  assert.deepEqual(novPending.body.tabCounts, { all: 2, pending: 1, delivered: 1, cancelled: 0 });
});

test('city filter and sort by most orders', async () => {
  const res = await agent.get('/api/customers?city=Pune&sort=orders').expect(200);
  assert.deepEqual(res.body.customers.map((c) => c.id), [ids.big, ids.pct]);
});

test('pagination splits results and reports total pages', async () => {
  const p1 = await agent.get('/api/customers?sort=name&pageSize=2&page=1').expect(200);
  const p3 = await agent.get('/api/customers?sort=name&pageSize=2&page=3').expect(200);
  assert.equal(p1.body.customers.length, 2);
  assert.equal(p3.body.customers.length, 1);
  assert.equal(p1.body.pagination.totalPages, 3);
  const beyond = await agent.get('/api/customers?pageSize=2&page=99').expect(200);
  assert.deepEqual(beyond.body.customers, []);
});

test('invalid filters are rejected with 400', async () => {
  for (const qs of ['status=lost', 'from=2026-13-01', 'from=2026-11-10&to=2026-11-01', 'page=0', 'pageSize=1000', 'sort=price']) {
    const res = await agent.get(`/api/customers?${qs}`);
    assert.equal(res.status, 400, qs);
    assert.ok(res.body.fieldErrors, qs);
  }
});

test('customer details include profile, stats and order history with items', async () => {
  const res = await agent.get(`/api/customers/${ids.asha}`).expect(200);
  assert.equal(res.body.customer.name, 'Asha Rao');
  assert.equal(res.body.customer.phone, '9876543210');
  assert.deepEqual(
    { ...res.body.stats },
    { totalOrders: 2, pending: 1, delivered: 1, cancelled: 0, totalSpentPaise: 25000,
      lastOrderAt: '2026-11-27T09:00:00.000Z', firstOrderAt: '2026-10-05T09:00:00.000Z' },
  );
  assert.deepEqual(res.body.orders.map((o) => o.status), ['pending', 'delivered']); // newest first
  assert.deepEqual(res.body.orders[1].items, [
    { name: 'Paracetamol', quantity: 2, unitPricePaise: 3200, requiresPrescription: false },
    { name: 'Amoxicillin', quantity: 1, unitPricePaise: 100, requiresPrescription: true },
  ]);
});

test('customer with zero orders has empty history and zeroed stats', async () => {
  const res = await agent.get(`/api/customers/${ids.zero}`).expect(200);
  assert.deepEqual(res.body.orders, []);
  assert.equal(res.body.stats.totalOrders, 0);
  assert.equal(res.body.stats.totalSpentPaise, 0);
  assert.equal(res.body.stats.lastOrderAt, null);
});

test('customer with many orders returns all of them', async () => {
  const res = await agent.get(`/api/customers/${ids.big}`).expect(200);
  assert.equal(res.body.orders.length, 40);
  assert.equal(res.body.stats.delivered, 40);
  assert.equal(res.body.stats.totalSpentPaise, 40000);
});

test('unknown or invalid customer id', async () => {
  assert.equal((await agent.get('/api/customers/99999')).status, 404);
  assert.equal((await agent.get('/api/customers/abc')).status, 400);
});

test('cities endpoint lists distinct cities for the filter dropdown', async () => {
  const res = await agent.get('/api/customers/cities').expect(200);
  assert.deepEqual(res.body.cities, ['Bengaluru', 'Mysuru', 'Pune']);
});
