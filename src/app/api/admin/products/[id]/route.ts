import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { requireStaff } from "@/lib/auth/roles";
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { error, status } = await requireStaff(["admin"]);
  if (error) return NextResponse.json({ error }, { status });
  const { id } = await params;
  const product = await db.product.findUnique({ where: { id }, include: { lots: { orderBy: { expiresAt: "asc" } }, category: true, images: true, inventory: true, brands: true, colors: true, sizes: true, variantGroups: { include: { options: true } } } });
  return NextResponse.json(product ? { product } : { error: "Produit introuvable" }, { status: product ? 200 : 404, headers: { "Cache-Control": "private, no-store" } });
}
