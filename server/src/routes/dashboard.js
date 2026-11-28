import express from 'express';

/**
 * The 4 summary cards come from one pass over `orders` (conditional counts)
 * plus a COUNT on `customers`. Both are indexed and cheap at this scale.
 */
export function getSummary(db) {
  const orders = db
    .prepare(
      `SELECT COUNT(*)                                     AS totalOrders,
              COALESCE(SUM(status = 'pending'),   0)       AS pendingOrders,
              COALESCE(SUM(status = 'delivered'), 0)       AS deliveredOrders,
              COALESCE(SUM(status = 'cancelled'), 0)       AS cancelledOrders
         FROM orders`,
    )
    .get();
  const { totalCustomers } = db.prepare('SELECT COUNT(*) AS totalCustomers FROM customers').get();
  return { ...orders, totalCustomers };
}

export function dashboardRouter(db) {
  const router = express.Router();
  router.get('/summary', (req, res) => res.json(getSummary(db)));
  return router;
}
