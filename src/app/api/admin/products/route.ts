import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { requireStaff } from "@/lib/auth/roles";

export async function GET() {
  const { error, status } = await requireStaff(["admin"]);
  if (error) return NextResponse.json({ error }, { status });
  const products = await db.product.findMany({
    orderBy: { createdAt: "desc" },
    include: { category: true, images: true, inventory: true, brands: true, colors: true, sizes: true, variantGroups: { include: { options: true } }, lots: { select: { id: true } } },
  });
  return NextResponse.json({ products }, { headers: { "Cache-Control": "private, no-store" } });
}
