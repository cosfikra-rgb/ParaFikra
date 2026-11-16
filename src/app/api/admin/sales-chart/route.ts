import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { requireStaff } from "@/lib/auth/roles";

/** GET /api/admin/sales-chart?days=14 — daily revenue & order counts. */
export async function GET(req: NextRequest) {
  const { error, status } = await requireStaff(["admin", "confirmateur"]);
  if (error) { const { NextResponse: NR } = await import("next/server"); return NR.json({ error }, { status }); }
  const { searchParams } = new URL(req.url);
  const days = parseInt(searchParams.get("days") ?? "14");
  const since = new Date(Date.now() - days * 86400000);

  const orders = await db.order.findMany({
    where: { createdAt: { gte: since } },
    select: { total: true, status: true, createdAt: true, shippingCost: true, discount: true },
  });

  const buckets: Record<
    string,
    { date: string; revenue: number; orders: number; delivered: number }
  > = {};

  for (let i = days - 1; i >= 0; i--) {
    const d = new Date(Date.now() - i * 86400000).toISOString().slice(0, 10);
    buckets[d] = { date: d, revenue: 0, orders: 0, delivered: 0 };
  }

  for (const o of orders) {
    const d = o.createdAt.toISOString().slice(0, 10);
    if (!buckets[d]) continue;
    const orderRevenue = Math.max(0, (o.total || 0) - (o.shippingCost || 0));
    buckets[d].revenue += orderRevenue;
    buckets[d].orders += 1;
    if (o.status === "delivered") buckets[d].delivered += orderRevenue;
  }

  return NextResponse.json({ series: Object.values(buckets) });
}
