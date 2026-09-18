import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { requireStaff } from "@/lib/auth/roles";

/** GET /api/shipping-offers — public: active free-shipping offers for the storefront. */
export async function GET() {
  const offers = await db.shippingOffer.findMany({
    where: { active: true },
    orderBy: { minSubtotal: "asc" },
  });
  return NextResponse.json({ offers });
}

/** POST — admin creates an offer. { name, minSubtotal, wilaya?, active? } */
export async function POST(req: NextRequest) {
  const { error, status } = await requireStaff(["admin"]);
  if (error) return NextResponse.json({ error }, { status });
  const body = await req.json();
  const { name, minSubtotal, wilaya = "ALL", active = true } = body ?? {};
  if (!name || minSubtotal == null || Number(minSubtotal) < 0) {
    return NextResponse.json({ error: "Nom et seuil requis" }, { status: 400 });
  }
  const offer = await db.shippingOffer.create({
    data: { name, minSubtotal: Number(minSubtotal), wilaya, active: !!active },
  });
  return NextResponse.json({ offer });
}

/** PATCH — admin updates an offer. { id, name?, minSubtotal?, wilaya?, active? } */
export async function PATCH(req: NextRequest) {
  const { error, status } = await requireStaff(["admin"]);
  if (error) return NextResponse.json({ error }, { status });
  const body = await req.json();
  const { id, ...data } = body ?? {};
  if (!id) return NextResponse.json({ error: "ID requis" }, { status: 400 });
  if (data.minSubtotal != null) data.minSubtotal = Number(data.minSubtotal);
  const offer = await db.shippingOffer.update({ where: { id }, data });
  return NextResponse.json({ offer });
}

/** DELETE — admin removes an offer. ?id= */
export async function DELETE(req: NextRequest) {
  const { error, status } = await requireStaff(["admin"]);
  if (error) return NextResponse.json({ error }, { status });
  const { searchParams } = new URL(req.url);
  const id = searchParams.get("id");
  if (!id) return NextResponse.json({ error: "ID requis" }, { status: 400 });
  await db.shippingOffer.delete({ where: { id } });
  return NextResponse.json({ ok: true });
}
