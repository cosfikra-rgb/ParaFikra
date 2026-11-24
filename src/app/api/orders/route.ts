import { reserveCart, CheckoutError } from "@/lib/catalog/checkout";
import { randomUUID } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { requireStaff } from "@/lib/auth/roles";

export async function GET(req: NextRequest) {
  const { error: authError, status: authStatus, session } = await requireStaff(["admin", "confirmateur"]);
  if (authError) return NextResponse.json({ error: authError }, { status: authStatus });
  const { searchParams } = new URL(req.url);
  const status = searchParams.get("status");
  const carrier = searchParams.get("carrier");
  const q = searchParams.get("q");

  const where: any = session?.role === "confirmateur" ? { assignedToId: session.userId } : {};
  if (status && status !== "all") where.status = status;
  if (carrier && carrier !== "all") where.carrier = carrier;
  if (q) {
    where.OR = [
      { orderNumber: { contains: q } },
      { customerName: { contains: q } },
      { customerPhone: { contains: q } },
      { trackingNumber: { contains: q } },
    ];
  }

  const orders = await db.order.findMany({
    where,
    orderBy: { createdAt: "desc" },
    include: {
      items: {
        include: {
          product: {
            select: { id: true, name: true, slug: true, images: true },
          },
        },
      },
      assignedTo: { select: { id: true, name: true, email: true } },
    },
    take: 200,
  });

  return NextResponse.json({ orders });
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const {
      customerName,
      customerPhone,
      wilaya,
      commune,
      address,
      notes,
      items,
      couponCode,
      paymentMethod = "cod",
      deliveryMode = "home",
      carrier,
      utmSource,
      utmCampaign,
      utmAd,
      landingPath,
      fbc,
      fbp,
      userAgent,
      metaEventId,
    } = body;

    if (!customerName || !customerPhone || !wilaya || !commune || !items?.length) {
      return NextResponse.json(
        { error: "Champs obligatoires manquants" },
        { status: 400 },
      );
    }

    const order = await db.$transaction(async (tx) => {
      const { subtotal, itemRows } = await reserveCart(tx, items);

      // ── Server-side recompute: never trust client totals ──
      // Free shipping: an active offer matching wilaya + subtotal threshold → 0 DA.
      const { isFreeShipping } = await import("@/lib/promos");
      // Shipping is priced from the DB, never from the request body
      // (a client could otherwise send shippingCost: 0).
      const mode = deliveryMode === "stopdesk" ? "stopdesk" : "home";
      const { shippingFor } = await import("@/lib/delivery/fees");
      let finalShipping = Math.max(0, await shippingFor(String(wilaya), carrier, mode, tx));
      const offers = await tx.shippingOffer.findMany({ where: { active: true } });
      if (isFreeShipping(offers, subtotal, wilaya)) finalShipping = 0;

      // Coupon: re-validate server-side, recompute discount, count usage.
      let finalDiscount = 0;
      if (couponCode) {
        const { evaluateCoupon } = await import("@/lib/promos");
        const check = await evaluateCoupon(String(couponCode), subtotal, tx);
        if (check.valid && check.coupon) {
          finalDiscount = check.discount;
          await tx.coupon.update({
            where: { id: check.coupon.id },
            data: { usedCount: { increment: 1 } },
          });
        }
      }

      const total = subtotal + finalShipping - finalDiscount;
      const orderNumber = `PDZ${new Date().getFullYear()}${randomUUID().slice(0, 12)}`;

      return tx.order.create({
        data: {
          orderNumber,
          status: "pending",
          customerName,
          customerPhone,
          wilaya,
          commune,
          address: String(address ?? "").trim() || null,
          notes,
          subtotal,
          shippingCost: finalShipping,
          discount: finalDiscount,
          total,
          paymentMethod,
          deliveryMode: deliveryMode === "stopdesk" ? "stopdesk" : "home",
          carrier: carrier ?? null,
          utmSource,
          utmCampaign,
          utmAd,
          landingPath,
          fbc,
          fbp,
          items: { create: itemRows },
        },
        include: { items: true },
      });

    }, { isolationLevel: "Serializable", timeout: 15000 });

    // Send the server event with the same ID as the browser Pixel event so Meta
    // can deduplicate the two delivery channels.
    let metaEventSent = false;
    try {
      const { sendPurchaseEvent } = await import("@/lib/meta/ads");
      const metaResult = await sendPurchaseEvent({
        orderId: order.id,
        eventId: typeof metaEventId === "string" ? metaEventId : undefined,
        value: Math.max(0, (order.total || 0) - (order.shippingCost || 0)),
        phone: customerPhone,
        fbp,
        fbc,
        userAgent,
        clientIpAddress: req.headers.get("x-forwarded-for")?.split(",")[0]?.trim()
          ?? req.headers.get("x-real-ip")
          ?? undefined,
        sourceUrl: landingPath
          ? `${req.nextUrl.origin}${landingPath}`
          : req.nextUrl.origin,
        contents: order.items.map((item) => ({
          id: item.productId,
          quantity: item.quantity,
          item_price: item.unitPrice,
        })),
      });
      metaEventSent = metaResult.success;
    } catch {}

    return NextResponse.json({
      order,
      metaEventId: typeof metaEventId === "string" ? metaEventId : undefined,
      metaEventSent,
    });
  } catch (e: any) {
    console.error(e);
    return NextResponse.json({ error: e.code === "P2034" ? "Le stock a changé. Vérifiez votre panier et réessayez." : e instanceof CheckoutError ? e.message : "Erreur serveur" }, { status: e instanceof CheckoutError ? e.status : e.code === "P2034" ? 409 : 500 });
  }
}
