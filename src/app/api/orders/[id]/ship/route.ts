import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { requireStaff } from "@/lib/auth/roles";
import { getCarrier, type CarrierCode } from "@/lib/delivery/carriers";

/**
 * POST /api/orders/:id/ship — create a parcel with the selected carrier (admin only).
 *
 * Corps : { carrier: "yalidine" | "zrexpress", recreate?: boolean }
 *
 * Si la commande a DÉJÀ un colis (réexpédition) : l'ancien colis est
 * d'abord vérifié chez son transporteur.
 *  - il existe toujours → 409, recréation refusée (risque de double envoi) ;
 *  - il a été supprimé (cas du client qui efface le colis chez Yalidine)
 *    → un nouveau colis est créé, avec le transporteur choisi (le même
 *    ou un autre), et le numéro de suivi de la commande est remplacé ;
 *  - vérification impossible → recréation seulement si recreate = true
 *    (action explicite depuis le panneau « colis supprimé »).
 */
export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const { error, status } = await requireStaff(["admin"]);
  if (error) return NextResponse.json({ error }, { status });
  const { id } = await params;
  const { carrier: carrierCode, recreate } = await req.json();

  const order = await db.order.findUnique({
    where: { id },
    include: { items: true },
  });
  if (!order)
    return NextResponse.json({ error: "Commande introuvable" }, { status: 404 });

  if (!["yalidine", "zrexpress"].includes(carrierCode)) {
    return NextResponse.json({ error: "Transporteur invalide" }, { status: 400 });
  }

  // Réexpédition : ne jamais créer un second colis si l'ancien existe encore.
  let previousTracking: string | null = null;
  if (order.carrier && order.trackingNumber) {
    previousTracking = order.trackingNumber;
    const previousCarrier = getCarrier(order.carrier as CarrierCode);
    const existence = await previousCarrier.verifyParcel(order.trackingNumber);
    if (existence === "exists") {
      return NextResponse.json(
        {
          error:
            "Le colis existe toujours chez le transporteur : recréation refusée pour éviter un double envoi.",
        },
        { status: 409 },
      );
    }
    if (existence === "unknown" && recreate !== true) {
      return NextResponse.json(
        {
          error:
            "Impossible de vérifier l'ancien colis chez le transporteur. Si vous êtes sûr qu'il a été supprimé, lancez la recréation depuis le panneau « colis supprimé ».",
        },
        { status: 409 },
      );
    }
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
    // Assurance : ce que le client paie pour les produits (remise déduite), sans la livraison.
    declaredValue: order.total - order.shippingCost,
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
    return NextResponse.json({
      order: updated,
      parcel: result,
      recreated: previousTracking !== null,
      previousTracking,
    });
  }

  return NextResponse.json(
    { error: result.error || "Échec de création du colis", parcel: result },
    { status: 400 },
  );
}
