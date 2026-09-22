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
      items: true,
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
      shippingCost,
      discount,
      couponCode,
      paymentMethod = "cod",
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

    // Validate products & compute subtotal
    let subtotal = 0;
    const itemRows: any[] = [];
    for (const it of items) {
      const product = await db.product.findUnique({
        where: { id: it.productId },
        include: {
          images: true,
          inventory: true,
          brands: true,
          colors: true,
          sizes: true,
          variantGroups: { include: { options: true } },
        },
      });
      if (!product) continue;
      const qty = Math.max(1, Number(it.quantity) || 1);
      const chosenBrand = product.brands.find((variant) => variant.name === it.brandName);
      const chosenColor = product.colors.find((variant) => variant.name === it.colorName);
      const chosenSize = product.sizes.find((variant) => variant.name === it.sizeName);
      const customSelections =
        it.customVariants && typeof it.customVariants === "object"
          ? (it.customVariants as Record<string, string>)
          : {};
      const chosenCustomOptions = product.variantGroups.map((group) => {
        const optionName = customSelections[group.name];
        const option = group.options.find((candidate) => candidate.name === optionName);
        return { group, option };
      });
      if (product.brands.length && !chosenBrand)
        return NextResponse.json({ error: `Choisissez une marque pour ${product.name}` }, { status: 400 });
      if (product.colors.length && !chosenColor)
        return NextResponse.json({ error: `Choisissez une couleur pour ${product.name}` }, { status: 400 });
      if (product.sizes.length && !chosenSize)
        return NextResponse.json({ error: `Choisissez une taille pour ${product.name}` }, { status: 400 });
      const missingCustom = chosenCustomOptions.find(({ option }) => !option);
      if (missingCustom)
        return NextResponse.json({ error: `Choisissez ${missingCustom.group.name} pour ${product.name}` }, { status: 400 });
      const available = Math.min(
        product.inventory?.quantity ?? 0,
        chosenBrand?.stock ?? Number.POSITIVE_INFINITY,
        chosenColor?.stock ?? Number.POSITIVE_INFINITY,
        chosenSize?.stock ?? Number.POSITIVE_INFINITY,
        ...chosenCustomOptions.map(({ option }) => option?.stock ?? Number.POSITIVE_INFINITY),
      );
      if (qty > available)
        return NextResponse.json({ error: `Stock insuffisant pour la variante de ${product.name}` }, { status: 409 });
      subtotal += product.price * qty;
      itemRows.push({
        productId: product.id,
        productName: product.name,
        productImage: product.images[0]?.url ?? null,
        brandName: it.brandName ?? null,
        colorName: it.colorName ?? null,
        sizeName: it.sizeName ?? null,
        customVariants: Object.keys(customSelections).length ? customSelections : undefined,
        unitPrice: product.price,
        quantity: qty,
      });
      if (chosenBrand) {
        await db.brandVariant.update({
          where: { id: chosenBrand.id },
          data: { stock: Math.max(0, chosenBrand.stock - qty) },
        });
      }
      if (chosenColor) {
        await db.colorVariant.update({
          where: { id: chosenColor.id },
          data: { stock: Math.max(0, chosenColor.stock - qty) },
        });
      }
      if (chosenSize) {
        await db.sizeVariant.update({
          where: { id: chosenSize.id },
          data: { stock: Math.max(0, chosenSize.stock - qty) },
        });
      }
      for (const { option } of chosenCustomOptions) {
        if (!option) continue;
        await db.productVariantOption.update({
          where: { id: option.id },
          data: { stock: Math.max(0, option.stock - qty) },
        });
      }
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
        wilaya,
        commune,
        address: String(address ?? "").trim() || null,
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
        landingPath,
        fbc,
        fbp,
        items: { create: itemRows },
      },
      include: { items: true },
    });

    // Send the server event with the same ID as the browser Pixel event so Meta
    // can deduplicate the two delivery channels.
    let metaEventSent = false;
    try {
      const { sendPurchaseEvent } = await import("@/lib/meta/ads");
      const metaResult = await sendPurchaseEvent({
        orderId: order.id,
        eventId: typeof metaEventId === "string" ? metaEventId : undefined,
        value: total,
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
        contents: itemRows.map((item) => ({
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
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}
