import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";

const str = (v: unknown, max = 200) =>
  typeof v === "string" && v.trim() ? v.trim().slice(0, max) : null;

function cleanPhone(v: unknown) {
  const digits = String(v ?? "").replace(/\D/g, "");
  return digits.length >= 9 && digits.length <= 15 ? digits : null;
}

/**
 * Storefront → server cart snapshot (debounced by the browser). Public on purpose:
 * it only ever writes a CartSession row keyed by a random client id, never reads.
 */
export async function POST(req: NextRequest) {
  let body: any;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "JSON invalide" }, { status: 400 });
  }
  const id = str(body?.id, 64);
  if (!id || !/^[A-Za-z0-9_-]{8,64}$/.test(id)) {
    return NextResponse.json({ error: "id invalide" }, { status: 400 });
  }

  // Order placed: flip the cart to "converted" (never deletes — we keep the recovery rate).
  if (body.converted === true) {
    await db.cartSession
      .updateMany({
        where: { id },
        data: { status: "converted", orderId: str(body.orderId, 64), lastActivityAt: new Date() },
      })
      .catch(() => {});
    return NextResponse.json({ ok: true });
  }

  const rawItems = Array.isArray(body.items) ? body.items.slice(0, 50) : [];
  const items = rawItems
    .map((i: any) => ({
      productId: str(i?.productId, 64),
      name: str(i?.name, 200),
      slug: str(i?.slug, 200),
      image: str(i?.image, 500),
      price: Math.max(0, Number(i?.price) || 0),
      quantity: Math.max(1, Math.min(999, Math.floor(Number(i?.quantity) || 1))),
      brandName: str(i?.brandName, 100),
      lotLabel: str(i?.lotLabel, 100),
    }))
    .filter((i: any) => i.productId && i.name);

  const itemCount = items.reduce((s: number, i: any) => s + i.quantity, 0);
  const total = items.reduce((s: number, i: any) => s + i.price * i.quantity, 0);
  const contact = {
    ...(str(body.customerName, 120) ? { customerName: str(body.customerName, 120) } : {}),
    ...(cleanPhone(body.customerPhone) ? { customerPhone: cleanPhone(body.customerPhone) } : {}),
    ...(str(body.wilaya, 80) ? { wilaya: str(body.wilaya, 80) } : {}),
  };
  const tracking = {
    ...(str(body.fbp) ? { fbp: str(body.fbp) } : {}),
    ...(str(body.fbc) ? { fbc: str(body.fbc) } : {}),
    ...(str(body.utmSource, 100) ? { utmSource: str(body.utmSource, 100) } : {}),
    ...(str(body.utmCampaign, 150) ? { utmCampaign: str(body.utmCampaign, 150) } : {}),
    ...(str(body.utmAd, 150) ? { utmAd: str(body.utmAd, 150) } : {}),
  };

  try {
    const existing = await db.cartSession.findUnique({ where: { id }, select: { status: true } });
    if (!existing) {
      if (itemCount === 0) return NextResponse.json({ ok: true });
      await db.cartSession.create({
        data: { id, items, itemCount, total, ...contact, ...tracking },
      });
    } else if (itemCount === 0) {
      // Empty cart never reopens/overrides a converted one; just record the emptiness.
      await db.cartSession.update({
        where: { id },
        data: { items, itemCount: 0, total: 0, lastActivityAt: new Date(), ...contact },
      });
    } else {
      await db.cartSession.update({
        where: { id },
        data: {
          items,
          itemCount,
          total,
          // New items after an order = a brand-new cart cycle.
          ...(existing.status === "converted" ? { status: "open", orderId: null, contactedAt: null } : {}),
          lastActivityAt: new Date(),
          ...contact,
          ...tracking,
        },
      });
    }
  } catch (e) {
    console.error("cart-sessions:", e);
    return NextResponse.json({ ok: false }, { status: 202 }); // never break the shop for tracking
  }
  return NextResponse.json({ ok: true });
}
