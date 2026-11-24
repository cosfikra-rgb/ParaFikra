import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { requireStaff, canSetStatus, canAccessOrder } from "@/lib/auth/roles";

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const { error, status, session } = await requireStaff(["admin", "confirmateur"]);
  if (error) return NextResponse.json({ error }, { status });
  const { id } = await params;
  const order = await db.order.findUnique({
    where: { id },
    include: { items: { include: { product: { include: { images: true } } } } },
  });
  // 404 (not 403) so a confirmateur can't probe which order IDs exist.
  if (!order || !canAccessOrder(session!, order))
    return NextResponse.json({ error: "Commande introuvable" }, { status: 404 });
  return NextResponse.json({ order });
}

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const { error: authError, status: authStatus, session } = await requireStaff(["admin", "confirmateur"]);
  if (authError) return NextResponse.json({ error: authError }, { status: authStatus });
  const existing = await db.order.findUnique({ where: { id }, select: { assignedToId: true } });
  if (!existing || !canAccessOrder(session!, existing))
    return NextResponse.json({ error: "Commande introuvable" }, { status: 404 });

  const body = await req.json();
  const { status, deliveryStatus, trackingNumber, carrier } = body;
  // Delivery fields are admin-only; confirmateurs may only change status.
  if (session!.role !== "admin" && (deliveryStatus || trackingNumber !== undefined || carrier !== undefined))
    return NextResponse.json({ error: "Rôle non autorisé pour ces champs" }, { status: 403 });

  const data: any = {};
  if (status) {
    if (!canSetStatus(session!.role, status))
      return NextResponse.json({ error: "Rôle non autorisé pour ce statut" }, { status: 403 });
    data.status = status;
    if (["confirmed", "cancelled"].includes(status)) {
      data.confirmedBy = session!.email;
      data.confirmedAt = new Date();
    }
  }
  if (deliveryStatus) data.deliveryStatus = deliveryStatus;
  if (trackingNumber !== undefined) data.trackingNumber = trackingNumber;
  if (carrier !== undefined) data.carrier = carrier;

  const order = await db.order.update({ where: { id }, data });
  return NextResponse.json({ order });
}
