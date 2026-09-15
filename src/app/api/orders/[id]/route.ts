import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const order = await db.order.findUnique({
    where: { id },
    include: { items: { include: { product: { include: { images: true } } } } },
  });
  if (!order)
    return NextResponse.json({ error: "Commande introuvable" }, { status: 404 });
  return NextResponse.json({ order });
}

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const body = await req.json();
  const { status, deliveryStatus, trackingNumber, carrier } = body;

  const data: any = {};
  if (status) data.status = status;
  if (deliveryStatus) data.deliveryStatus = deliveryStatus;
  if (trackingNumber !== undefined) data.trackingNumber = trackingNumber;
  if (carrier !== undefined) data.carrier = carrier;

  const order = await db.order.update({ where: { id }, data });
  return NextResponse.json({ order });
}
