import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";

const str = (v: unknown, max = 200) =>
  typeof v === "string" && v.trim() ? v.trim().slice(0, max) : null;

/** Storefront → one row per add-to-cart click. Public write-only; never breaks the shop. */
export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => null);
  const eventId = str(body?.eventId, 100);
  const sessionId = str(body?.sessionId, 64);
  const productId = str(body?.productId, 64);
  const productName = str(body?.productName, 200);
  if (!eventId || !sessionId || !productId || !productName || !/^[A-Za-z0-9_-]{8,64}$/.test(sessionId)) {
    return NextResponse.json({ error: "invalide" }, { status: 400 });
  }
  const quantity = Math.max(1, Math.min(999, Math.floor(Number(body.quantity) || 1)));
  const unitPrice = Math.max(0, Number(body.unitPrice) || 0);
  try {
    await db.cartEvent.create({
      data: {
        eventId,
        sessionId,
        productId,
        productName,
        brandName: str(body.brandName, 100),
        quantity,
        unitPrice,
        value: unitPrice * quantity,
        utmSource: str(body.utmSource, 100),
        utmCampaign: str(body.utmCampaign, 150),
        utmAd: str(body.utmAd, 150),
      },
    });
  } catch (e: any) {
    if (e?.code !== "P2002") console.error("cart-events:", e); // duplicate eventId = already logged
    return NextResponse.json({ ok: false }, { status: 202 });
  }
  return NextResponse.json({ ok: true });
}
