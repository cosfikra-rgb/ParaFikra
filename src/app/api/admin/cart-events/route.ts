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

  // Who: group by visitor, then attach name/phone/state from the cart snapshot (same session id).
  const byVisitor = await db.cartEvent.groupBy({
    by: ["sessionId"],
    where,
    _count: { _all: true },
    _max: { createdAt: true },
    orderBy: { _max: { createdAt: "desc" } },
    take: 100,
  });
  const ids = byVisitor.map((v) => v.sessionId);
  const [carts, visitorEvents] = await Promise.all([
    db.cartSession.findMany({
      where: { id: { in: ids } },
      select: { id: true, customerName: true, customerPhone: true, wilaya: true, status: true, itemCount: true, lastActivityAt: true, contactedAt: true },
    }),
    db.cartEvent.findMany({ where: { ...where, sessionId: { in: ids } }, select: { sessionId: true, productName: true, quantity: true }, take: 2000 }),
  ]);
  const cartById = new Map(carts.map((c) => [c.id, c]));
  const now = Date.now();
  const visitorsList = byVisitor.map((v) => {
    const c = cartById.get(v.sessionId);
    const prods = new Map<string, number>();
    visitorEvents.filter((e) => e.sessionId === v.sessionId).forEach((e) => prods.set(e.productName, (prods.get(e.productName) ?? 0) + e.quantity));
    return {
      sessionId: v.sessionId,
      adds: v._count._all,
      lastAt: v._max.createdAt,
      customerName: c?.customerName ?? null,
      customerPhone: c?.customerPhone ?? null,
      wilaya: c?.wilaya ?? null,
      state: !c
        ? "unknown"
        : c.status === "converted"
          ? "converted"
          : c.itemCount === 0
            ? "emptied"
            : now - c.lastActivityAt.getTime() >= 30 * 60 * 1000
              ? "abandoned"
              : "active",
      products: [...prods.entries()].map(([name, quantity]) => ({ name, quantity })),
    };
  });

  return NextResponse.json({
    visitors: visitorsList,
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
