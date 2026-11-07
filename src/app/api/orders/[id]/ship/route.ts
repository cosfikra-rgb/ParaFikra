import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { requireStaff } from "@/lib/auth/roles";
import { getCarrier, type CarrierCode } from "@/lib/delivery/carriers";

/** POST /api/orders/:id/ship — create a parcel with the selected carrier (admin only). */
export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const { error, status } = await requireStaff(["admin"]);
  if (error) return NextResponse.json({ error }, { status });
  const { id } = await params;
  const { carrier: carrierCode } = await req.json();

  const order = await db.order.findUnique({
    where: { id },
    include: { items: true },
  });
  if (!order)
    return NextResponse.json({ error: "Commande introuvable" }, { status: 404 });

  if (!["yalidine", "zrexpress"].includes(carrierCode)) {
    return NextResponse.json({ error: "Transporteur invalide" }, { status: 400 });
  }

  // Refuse les transporteurs désactivés en boutique
  const storefront = await db.carrierSetting
    .findUnique({ where: { carrier: carrierCode } })
    .catch(() => null);
  if (storefront && storefront.active === false) {
    return NextResponse.json({ error: "Transporteur désactivé" }, { status: 400 });
  }

  const carrier = getCarrier(carrierCode as CarrierCode);
  const productLabel = order.items
    .map((i) => `${i.productName} x${i.quantity}`)
    .join(", ");

  const result = await carrier.createParcel({
    reference: order.orderNumber,
    fullName: order.customerName,
    phone: order.customerPhone,
    wilaya: order.wilaya,
    commune: order.commune,
    address: order.address ?? `${order.commune}, ${order.wilaya}`,
    product: productLabel,
    price: order.total,
    quantity: order.items.reduce((s, i) => s + i.quantity, 0),
    note: order.notes ?? undefined,
    isStopdesk: order.deliveryMode === "stopdesk",
    freeshipping: order.shippingCost === 0,
  });

  if (result.success) {
    const updated = await db.order.update({
      where: { id },
      data: {
        carrier: carrierCode,
        trackingNumber: result.tracking,
        status: "shipped",
        deliveryStatus: "created",
      },
    });
    return NextResponse.json({ order: updated, parcel: result });
  }

  return NextResponse.json(
    { error: result.error || "Échec de création du colis", parcel: result },
    { status: 400 },
  );
}
