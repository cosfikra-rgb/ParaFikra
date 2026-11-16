import { test } from 'node:test';
import assert from 'node:assert/strict';

test('Revenue Calculation: shippingCost (frais de livraison) is strictly subtracted from order revenue', () => {
  const sampleOrders = [
    { id: '1', total: 5600, shippingCost: 600, status: 'delivered' },
    { id: '2', total: 3200, shippingCost: 0, status: 'delivered' },
    { id: '3', total: 4800, shippingCost: 800, status: 'pending' },
    { id: '4', total: 1500, shippingCost: 600, status: 'cancelled' },
  ];

  // Helper calculating net product revenue per order
  const getOrderNetRevenue = (o) => Math.max(0, (o.total || 0) - (o.shippingCost || 0));

  // 1. Verify individual order net revenue
  assert.equal(getOrderNetRevenue(sampleOrders[0]), 5000, 'Order 1 net revenue should be 5000 DA (5600 - 600)');
  assert.equal(getOrderNetRevenue(sampleOrders[1]), 3200, 'Order 2 net revenue with free shipping should remain 3200 DA');
  assert.equal(getOrderNetRevenue(sampleOrders[2]), 4000, 'Order 3 net revenue should be 4000 DA (4800 - 800)');
  assert.equal(getOrderNetRevenue(sampleOrders[3]), 900, 'Order 4 net revenue should be 900 DA (1500 - 600)');

  // 2. Dashboard Stats calculation (matching /api/admin/stats)
  const activeOrders = sampleOrders.filter((o) => o.status !== 'cancelled');
  const revenue = activeOrders.reduce((s, o) => s + getOrderNetRevenue(o), 0);
  const deliveredRevenue = activeOrders
    .filter((o) => o.status === 'delivered')
    .reduce((s, o) => s + getOrderNetRevenue(o), 0);
  const avgOrder = activeOrders.length ? revenue / activeOrders.length : 0;

  // Expected without shipping fee: 5000 + 3200 + 4000 = 12200
  // If shipping fees were NOT removed, it would have been: 5600 + 3200 + 4800 = 13600
  assert.equal(revenue, 12200, 'Total revenue must exclude delivery fees');
  assert.equal(deliveredRevenue, 8200, 'Delivered revenue must exclude delivery fees');
  assert.equal(Math.round(avgOrder), Math.round(12200 / 3), 'Average order value must be based on net product revenue');

  // 3. Orders view summary calculation (matching orders-view.tsx)
  let ordersViewRevenue = 0;
  for (const o of sampleOrders) {
    ordersViewRevenue += Math.max(0, (o.total || 0) - (o.shippingCost || 0));
  }
  // 5000 + 3200 + 4000 + 900 = 13100
  assert.equal(ordersViewRevenue, 13100, 'Orders view summary revenue must exclude shippingCost');
});

test('Sales Chart Buckets: daily revenue excludes shippingCost', () => {
  const d = '2026-11-16';
  const buckets = {
    [d]: { date: d, revenue: 0, orders: 0, delivered: 0 },
  };

  const dayOrders = [
    { createdAt: new Date('2026-11-16T10:00:00Z'), total: 6500, shippingCost: 700, status: 'delivered' },
    { createdAt: new Date('2026-11-16T12:00:00Z'), total: 2400, shippingCost: 500, status: 'pending' },
  ];

  for (const o of dayOrders) {
    const day = o.createdAt.toISOString().slice(0, 10);
    if (!buckets[day]) continue;
    const orderRevenue = Math.max(0, (o.total || 0) - (o.shippingCost || 0));
    buckets[day].revenue += orderRevenue;
    buckets[day].orders += 1;
    if (o.status === 'delivered') buckets[day].delivered += orderRevenue;
  }

  // Order 1: 6500 - 700 = 5800 (delivered)
  // Order 2: 2400 - 500 = 1900 (pending)
  // Day total revenue = 5800 + 1900 = 7700 (NOT 8900)
  // Day delivered = 5800 (NOT 6500)
  assert.equal(buckets[d].revenue, 7700, 'Daily revenue bucket must exclude shipping fees');
  assert.equal(buckets[d].delivered, 5800, 'Daily delivered bucket must exclude shipping fees');
  assert.equal(buckets[d].orders, 2, 'Orders count should be 2');
});
