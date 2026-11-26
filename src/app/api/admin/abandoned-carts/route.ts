import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { requireStaff } from "@/lib/auth/roles";

export const dynamic = "force-dynamic";

/** A cart untouched for this long (and not converted) counts as abandoned. */
const ABANDON_AFTER_MS = 30 * 60 * 1000;

export async function GET(req: NextRequest) {
  const { error, status } = await requireStaff(["admin", "confirmateur"]);
  if (error) return NextResponse.json({ error }, { status });

  const days = Math.min(90, Math.max(1, parseInt(new URL(req.url).searchParams.get("days") ?? "30") || 30));
  const since = new Date(Date.now() - days * 86400000);
  const rows = await db.cartSession.findMany({
    where: { itemCount: { gt: 0 }, lastActivityAt: { gte: since } },
    orderBy: { lastActivityAt: "desc" },
    take: 500,
  });

  const now = Date.now();
  const carts = rows.map((c) => ({
    id: c.id,
    items: c.items,
    itemCount: c.itemCount,
    total: c.total,
    customerName: c.customerName,
    customerPhone: c.customerPhone,
    wilaya: c.wilaya,
    utmSource: c.utmSource,
    utmCampaign: c.utmCampaign,
    contactedAt: c.contactedAt,
    orderId: c.orderId,
    lastActivityAt: c.lastActivityAt,
    createdAt: c.createdAt,
    state:
      c.status === "converted"
        ? "converted"
        : now - c.lastActivityAt.getTime() >= ABANDON_AFTER_MS
          ? "abandoned"
          : "active",
  }));
  return NextResponse.json({ carts });
}

export async function PATCH(req: NextRequest) {
  const { error, status } = await requireStaff(["admin", "confirmateur"]);
  if (error) return NextResponse.json({ error }, { status });
  const body = await req.json().catch(() => ({}));
  if (typeof body?.id !== "string") return NextResponse.json({ error: "id requis" }, { status: 400 });
  await db.cartSession.update({
    where: { id: body.id },
    data: { contactedAt: body.contacted === false ? null : new Date() },
  });
  return NextResponse.json({ ok: true });
}
