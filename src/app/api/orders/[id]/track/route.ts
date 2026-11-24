import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { requireStaff, canAccessOrder } from "@/lib/auth/roles";
import { getCarrier, DELIVERY_STATE_LABELS, type CarrierCode } from "@/lib/delivery/carriers";

/** GET /api/orders/:id/track — fetch live tracking from the carrier. */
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
    return NextResponse.json({
      tracking: null,
      state: order.deliveryStatus,
      history: [],
      label: DELIVERY_STATE_LABELS[order.deliveryStatus] ?? order.deliveryStatus,
    });
  }

  const carrier = getCarrier(order.carrier as CarrierCode);
  const result = await carrier.track(order.trackingNumber);

  // Persist the latest state
  await db.order.update({
    where: { id },
    data: { deliveryStatus: result.state },
  });

  return NextResponse.json({ ...result, order });
}
