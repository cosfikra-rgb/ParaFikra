import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { requireStaff, canAccessOrder } from "@/lib/auth/roles";
import { getCarrier, type CarrierCode } from "@/lib/delivery/carriers";

/**
 * GET /api/orders/:id/verify-parcel — vérifie que le colis existe toujours
 * chez le transporteur AVANT de générer le bordereau.
 *
 * Réponse : { existence: "exists" | "not_found" | "unknown", carrier, tracking }
 *  - not_found : le colis a été supprimé chez le transporteur → bloquer.
 *  - unknown   : vérification impossible (mock / pas d'identifiants /
 *                erreur réseau) → ne pas bloquer sur ce seul motif.
 */
export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const { error, status, session } = await requireStaff(["admin", "confirmateur"]);
  if (error) return NextResponse.json({ error }, { status });
  const { id } = await params;
  const order = await db.order.findUnique({ where: { id } });
  if (!order || !canAccessOrder(session!, order))
    return NextResponse.json({ error: "Commande introuvable" }, { status: 404 });

  if (!order.carrier || !order.trackingNumber) {
    return NextResponse.json(
      { error: "Aucun colis associé à cette commande" },
      { status: 400 },
    );
  }

  const carrier = getCarrier(order.carrier as CarrierCode);
  const existence = await carrier.verifyParcel(order.trackingNumber);
  return NextResponse.json({
    existence,
    carrier: order.carrier,
    tracking: order.trackingNumber,
  });
}
