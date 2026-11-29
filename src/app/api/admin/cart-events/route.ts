import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { requireStaff } from "@/lib/auth/roles";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const { error, status } = await requireStaff(["admin", "confirmateur"]);
  if (error) return NextResponse.json({ error }, { status });

  const days = Math.min(90, Math.max(1, parseInt(new URL(req.url).searchParams.get("days") ?? "7") || 7));
  const since = new Date(Date.now() - days * 86400000);
  const where = { createdAt: { gte: since } };

  const [events, totals, products, sources, visitors] = await Promise.all([
    db.cartEvent.findMany({ where, orderBy: { createdAt: "desc" }, take: 200 }),
    db.cartEvent.aggregate({ where, _count: { _all: true }, _sum: { quantity: true, value: true } }),
    db.cartEvent.groupBy({
      by: ["productId", "productName"],
      where,
      _count: { _all: true },
      _sum: { quantity: true, value: true },
      orderBy: { _count: { productId: "desc" } },
      take: 50,
    }),
    db.cartEvent.groupBy({ by: ["utmSource"], where, _count: { _all: true }, orderBy: { _count: { utmSource: "desc" } } }),
    db.cartEvent.groupBy({ by: ["sessionId"], where }),
  ]);

  return NextResponse.json({
    events,
    totals: {
      events: totals._count._all,
      quantity: totals._sum.quantity ?? 0,
      value: totals._sum.value ?? 0,
      visitors: visitors.length,
    },
    products: products.map((p) => ({
      productId: p.productId,
      name: p.productName,
      events: p._count._all,
      quantity: p._sum.quantity ?? 0,
      value: p._sum.value ?? 0,
    })),
    sources: sources.map((s) => ({ source: s.utmSource ?? "direct", events: s._count._all })),
  });
}

/** Delete one event ({ id }) or every event older than N days / all ({ all: true }). */
export async function DELETE(req: NextRequest) {
  const { error, status } = await requireStaff(["admin"]);
  if (error) return NextResponse.json({ error }, { status });
  const body = await req.json().catch(() => ({}));
  if (typeof body?.id === "string") {
    await db.cartEvent.deleteMany({ where: { id: body.id } });
  } else if (body?.all === true) {
    await db.cartEvent.deleteMany({});
  } else {
    return NextResponse.json({ error: "id ou all requis" }, { status: 400 });
  }
  return NextResponse.json({ ok: true });
}
