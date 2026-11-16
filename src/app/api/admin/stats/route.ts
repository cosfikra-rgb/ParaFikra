import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { requireStaff } from "@/lib/auth/roles";

/** GET /api/admin/stats — KPI summary for the dashboard. */
export async function GET() {
  const { error, status } = await requireStaff(["admin", "confirmateur"]);
  if (error) { const { NextResponse: NR } = await import("next/server"); return NR.json({ error }, { status }); }
  const [
    totalProducts,
    totalOrders,
    orders,
    products,
    lowStockCount,
    pendingOrders,
  ] = await Promise.all([
    db.product.count(),
    db.order.count(),
    db.order.findMany({
      where: {
        createdAt: { gte: new Date(Date.now() - 30 * 86400000) },
      },
      select: { total: true, shippingCost: true, status: true, createdAt: true, carrier: true },
    }),
    db.product.findMany({
      select: {
        id: true,
        name: true,
        price: true,
        costPrice: true,
        importKey: true,
        lots: { select: { quantity: true, costPrice: true } },
        salesCount: true,
        inventory: true,
      },
    }),
    db.inventory.count({ where: { quantity: { lte: 15 } } }),
    db.order.count({ where: { status: "pending" } }),
  ]);

  // Product revenue excluding shipping / delivery fees
  const revenue = orders.reduce(
    (s, o) => s + Math.max(0, (o.total || 0) - (o.shippingCost || 0)),
    0
  );
  const deliveredRevenue = orders
    .filter((o) => o.status === "delivered")
    .reduce(
      (s, o) => s + Math.max(0, (o.total || 0) - (o.shippingCost || 0)),
      0
    );

  const inventoryValue = products.reduce(
    (s, p) => s + (p.importKey ? p.lots.reduce((sum, lot) => sum + lot.quantity * lot.costPrice, 0) : (p.inventory?.quantity ?? 0) * p.costPrice),
    0,
  );
  const stockUnits = products.reduce(
    (s, p) => s + (p.inventory?.quantity ?? 0),
    0,
  );

  // Carrier split
  const carrierSplit = orders.reduce(
    (acc, o) => {
      const k = o.carrier ?? "none";
      acc[k] = (acc[k] ?? 0) + 1;
      return acc;
    },
    {} as Record<string, number>,
  );

  // Status split
  const statusSplit = orders.reduce(
    (acc, o) => {
      acc[o.status] = (acc[o.status] ?? 0) + 1;
      return acc;
    },
    {} as Record<string, number>,
  );

  const avgOrder = orders.length ? revenue / orders.length : 0;

  return NextResponse.json({
    totalProducts,
    totalOrders,
    revenue,
    deliveredRevenue,
    avgOrder,
    lowStockCount,
    pendingOrders,
    stockUnits,
    inventoryValue,
    carrierSplit,
    statusSplit,
    ordersCount30d: orders.length,
  });
}
