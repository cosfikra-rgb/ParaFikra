import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { requireStaff } from "@/lib/auth/roles";

export async function GET(req: NextRequest) {
  const { error: authError, status: authStatus } = await requireStaff(["admin", "confirmateur"]);
  if (authError) return NextResponse.json({ error: authError }, { status: authStatus });
  const { searchParams } = new URL(req.url);
  const status = searchParams.get("status");
  const carrier = searchParams.get("carrier");
  const q = searchParams.get("q");

  const where: any = {};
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
    include: { items: true },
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
      customerEmail,
      wilaya,
      commune,
      address,
      notes,
      items,
      shippingCost,
      discount,
      couponCode,
      paymentMethod = "cod",
      carrier,
      utmSource,
      utmCampaign,
      utmAd,
      fbc,
      fbp,
      userAgent,
    } = body;

    if (!customerName || !customerPhone || !wilaya || !address || !items?.length) {
      return NextResponse.json(
        { error: "Champs obligatoires manquants" },
        { status: 400 },
      );
    }

    // Validate products & compute subtotal
    let subtotal = 0;
    const itemRows: any[] = [];
    for (const it of items) {
      const product = await db.product.findUnique({
        where: { id: it.productId },
        include: { images: true, inventory: true, colors: true },
      });
      if (!product) continue;
      const qty = Math.max(1, Number(it.quantity) || 1);
      subtotal += product.price * qty;
      itemRows.push({
        productId: product.id,
        productName: product.name,
        productImage: product.images[0]?.url ?? null,
        colorName: it.colorName ?? null,
        unitPrice: product.price,
        quantity: qty,
      });
      // decrement inventory
      if (product.inventory) {
        const newQty = Math.max(0, product.inventory.quantity - qty);
        await db.inventory.update({
          where: { id: product.inventory.id },
          data: { quantity: newQty },
        });
        await db.inventoryMovement.create({
          data: {
            type: "order",
            delta: -qty,
            resultingQty: newQty,
            reason: "Commande client",
            inventoryId: product.inventory.id,
          },
        });
      }
      // increment sales
      await db.product.update({
        where: { id: product.id },
        data: { salesCount: { increment: qty } },
      });
    }

    // ── Server-side recompute: never trust client totals ──
    // Free shipping: an active offer matching wilaya + subtotal threshold → 0 DA.
    const { isFreeShipping } = await import("@/lib/promos");
    let finalShipping = Math.max(0, Number(shippingCost) || 0);
    const offers = await db.shippingOffer.findMany({ where: { active: true } });
    if (isFreeShipping(offers, subtotal, wilaya)) finalShipping = 0;

    // Coupon: re-validate server-side, recompute discount, count usage.
    let finalDiscount = 0;
    if (couponCode) {
      const { evaluateCoupon } = await import("@/lib/promos");
      const check = await evaluateCoupon(String(couponCode), subtotal);
      if (check.valid && check.coupon) {
        finalDiscount = check.discount;
        await db.coupon.update({
          where: { id: check.coupon.id },
          data: { usedCount: { increment: 1 } },
        });
      }
    }

    const total = subtotal + finalShipping - finalDiscount;
    const orderNumber = `PDZ${new Date().getFullYear()}${Date.now().toString().slice(-6)}`;

    const order = await db.order.create({
      data: {
        orderNumber,
        status: "pending",
        customerName,
        customerPhone,
        customerEmail,
        wilaya,
        commune,
        address,
        notes,
        subtotal,
        shippingCost: finalShipping,
        discount: finalDiscount,
        total,
        paymentMethod,
        carrier: carrier ?? null,
        utmSource,
        utmCampaign,
        utmAd,
        fbc,
        fbp,
        items: { create: itemRows },
      },
      include: { items: true },
    });

    // Fire-and-forget Meta CAPI purchase event
    try {
      const { sendPurchaseEvent } = await import("@/lib/meta/ads");
      sendPurchaseEvent({
        orderId: order.id,
        value: total,
        email: customerEmail,
        phone: customerPhone,
        fbp,
        fbc,
        userAgent,
      }).catch(() => {});
    } catch {}

    return NextResponse.json({ order });
  } catch (e: any) {
    console.error(e);
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}
