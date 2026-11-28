import express from 'express';
import { ORDER_STATUSES } from '../db.js';

const SORTS = {
  recent: 's.last_order_at IS NULL, s.last_order_at DESC, c.id DESC',
  name: 'c.name COLLATE NOCASE ASC, c.id ASC',
  orders: 'order_count DESC, s.last_order_at DESC, c.id ASC',
};
const TABS = ['all', ...ORDER_STATUSES];
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

function isValidDate(s) {
  if (!DATE_RE.test(s)) return false;
  const d = new Date(`${s}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s;
}

function nextDay(s) {
  const d = new Date(`${s}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + 1);
  return d.toISOString().slice(0, 10);
}

function escapeLike(s) {
  return s.replace(/[\\%_]/g, (ch) => `\\${ch}`);
}

/**
 * Turns raw query-string values into a validated filter object.
 * Returns { errors } when something is invalid, otherwise { filters }.
 */
export function parseCustomerQuery(query = {}) {
  const errors = {};
  const str = (v) => (typeof v === 'string' ? v.trim() : '');

  const search = str(query.search);
  if (search.length > 100) errors.search = 'Search must be at most 100 characters.';

  const status = str(query.status) || 'all';
  if (!TABS.includes(status)) errors.status = `Status must be one of: ${TABS.join(', ')}.`;

  const from = str(query.from);
  const to = str(query.to);
  if (from && !isValidDate(from)) errors.from = 'From date must be YYYY-MM-DD.';
  if (to && !isValidDate(to)) errors.to = 'To date must be YYYY-MM-DD.';
  if (from && to && !errors.from && !errors.to && from > to) errors.to = 'To date must be on or after the from date.';

  const city = str(query.city);
  const sort = str(query.sort) || 'recent';
  if (!SORTS[sort]) errors.sort = `Sort must be one of: ${Object.keys(SORTS).join(', ')}.`;

  const page = query.page === undefined || query.page === '' ? 1 : Number(query.page);
  const pageSize = query.pageSize === undefined || query.pageSize === '' ? 10 : Number(query.pageSize);
  if (!Number.isInteger(page) || page < 1) errors.page = 'Page must be a positive whole number.';
  if (!Number.isInteger(pageSize) || pageSize < 1 || pageSize > 100) errors.pageSize = 'Page size must be 1–100.';

  if (Object.keys(errors).length) return { errors };
  return { filters: { search, status, from, to, city, sort, page, pageSize } };
}

/**
 * Builds the WHERE clause. `statusOverride` lets the tab-count query reuse the
 * same search/city/date conditions while varying only the status.
 */
function buildWhere({ search, from, to, city }, status) {
  const clauses = [];
  const params = {};

  if (search) {
    const nameClause = "c.name LIKE $q ESCAPE '\\'";
    params.q = `%${escapeLike(search)}%`;
    const digits = search.replace(/\D/g, '');
    // Only search phones when the term contains digits ("Rao" shouldn't match every phone).
    if (digits.length >= 2) {
      params.phone = `%${digits}%`;
      clauses.push(`(${nameClause} OR c.phone LIKE $phone)`);
    } else {
      clauses.push(nameClause);
    }
  }
  if (city) {
    clauses.push('c.city = $city');
    params.city = city;
  }

  const orderConds = [];
  if (from) {
    orderConds.push('o.created_at >= $from');
    params.from = from;
  }
  if (to) {
    orderConds.push('o.created_at < $toExclusive');
    params.toExclusive = nextDay(to);
  }
  if (status && status !== 'all') {
    orderConds.push('o.status = $status');
    params.status = status;
  }
  // A customer matches if they have at least one order meeting the status/date conditions.
  if (orderConds.length) {
    clauses.push(`EXISTS (SELECT 1 FROM orders o WHERE o.customer_id = c.id AND ${orderConds.join(' AND ')})`);
  }

  return { sql: clauses.length ? `WHERE ${clauses.join(' AND ')}` : '', params };
}

/** Same filters as the list, minus status, then counted once per tab. */
function getTabCounts(db, filters) {
  const base = buildWhere(filters, 'all');
  const dateConds = [];
  if (filters.from) dateConds.push('o.created_at >= $from');
  if (filters.to) dateConds.push('o.created_at < $toExclusive');
  const dateSql = dateConds.length ? ` AND ${dateConds.join(' AND ')}` : '';
  const has = (s) =>
    `COALESCE(SUM(EXISTS (SELECT 1 FROM orders o WHERE o.customer_id = c.id AND o.status = '${s}'${dateSql})), 0)`;

  return db
    .prepare(
      `SELECT COUNT(*) AS "all", ${ORDER_STATUSES.map((s) => `${has(s)} AS ${s}`).join(', ')}
         FROM customers c ${base.sql}`,
    )
    .get(base.params);
}

export function listCustomers(db, filters) {
  const where = buildWhere(filters, filters.status);
  const offset = (filters.page - 1) * filters.pageSize;

  const rows = db
    .prepare(
      `WITH s AS (
         SELECT customer_id, COUNT(*) AS order_count, MAX(created_at) AS last_order_at
           FROM orders GROUP BY customer_id
       )
       SELECT c.id, c.name, c.phone, c.email, c.city,
              COALESCE(s.order_count, 0) AS order_count,
              s.last_order_at,
              (SELECT o2.status FROM orders o2
                WHERE o2.customer_id = c.id
                ORDER BY o2.created_at DESC, o2.id DESC LIMIT 1) AS last_order_status
         FROM customers c
         LEFT JOIN s ON s.customer_id = c.id
         ${where.sql}
         ORDER BY ${SORTS[filters.sort]}
         LIMIT $limit OFFSET $offset`,
    )
    .all({ ...where.params, limit: filters.pageSize, offset });

  const { total } = db.prepare(`SELECT COUNT(*) AS total FROM customers c ${where.sql}`).get(where.params);

  return {
    customers: rows.map((r) => ({
      id: r.id,
      name: r.name,
      phone: r.phone,
      email: r.email,
      city: r.city,
      orderCount: r.order_count,
      lastOrderAt: r.last_order_at,
      lastOrderStatus: r.last_order_status,
    })),
    pagination: {
      page: filters.page,
      pageSize: filters.pageSize,
      total,
      totalPages: Math.max(1, Math.ceil(total / filters.pageSize)),
    },
    tabCounts: getTabCounts(db, filters),
  };
}

export function getCustomerDetails(db, id) {
  const customer = db
    .prepare('SELECT id, name, phone, email, address, city, created_at AS createdAt FROM customers WHERE id = ?')
    .get(id);
  if (!customer) return null;

  const orders = db
    .prepare(
      `SELECT id, order_number AS orderNumber, status, payment_method AS paymentMethod,
              total_paise AS totalPaise, created_at AS createdAt, delivered_at AS deliveredAt
         FROM orders WHERE customer_id = ? ORDER BY created_at DESC, id DESC`,
    )
    .all(id);

  const items = db
    .prepare(
      `SELECT oi.order_id AS orderId, oi.medicine_name AS name, oi.quantity,
              oi.unit_price_paise AS unitPricePaise, oi.requires_prescription AS requiresPrescription
         FROM order_items oi JOIN orders o ON o.id = oi.order_id
        WHERE o.customer_id = ? ORDER BY oi.id`,
    )
    .all(id);

  const itemsByOrder = new Map();
  for (const { orderId, requiresPrescription, ...item } of items) {
    if (!itemsByOrder.has(orderId)) itemsByOrder.set(orderId, []);
    itemsByOrder.get(orderId).push({ ...item, requiresPrescription: Boolean(requiresPrescription) });
  }

  const stats = { totalOrders: orders.length, pending: 0, delivered: 0, cancelled: 0, totalSpentPaise: 0 };
  for (const o of orders) {
    stats[o.status] += 1;
    if (o.status === 'delivered') stats.totalSpentPaise += o.totalPaise;
  }
  stats.lastOrderAt = orders[0]?.createdAt ?? null;
  stats.firstOrderAt = orders.at(-1)?.createdAt ?? null;

  return {
    customer,
    stats,
    orders: orders.map((o) => ({ ...o, items: itemsByOrder.get(o.id) ?? [] })),
  };
}

export function customersRouter(db) {
  const router = express.Router();

  router.get('/', (req, res) => {
    const { errors, filters } = parseCustomerQuery(req.query);
    if (errors) return res.status(400).json({ message: 'Invalid filters.', fieldErrors: errors });
    res.json(listCustomers(db, filters));
  });

  router.get('/cities', (req, res) => {
    const rows = db.prepare('SELECT DISTINCT city FROM customers ORDER BY city').all();
    res.json({ cities: rows.map((r) => r.city) });
  });

  router.get('/:id', (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id < 1) return res.status(400).json({ message: 'Invalid customer id.' });
    const details = getCustomerDetails(db, id);
    if (!details) return res.status(404).json({ message: 'Customer not found.' });
    res.json(details);
  });

  return router;
}
