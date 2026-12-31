import { NextRequest, NextResponse } from "next/server";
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

/**
 * PATCH { ids, publicationStatus: "published" | "draft" } — affiche ou masque une sélection sur ParaFikra.
 * Fikracos a sa propre visibilité et n'est pas touché. Un produit sans prix n'est jamais publié (il s'afficherait à 0 DA).
 */
export async function PATCH(req: NextRequest) {
  const { error, status } = await requireStaff(["admin"]);
  if (error) return NextResponse.json({ error }, { status });
  const body = await req.json().catch(() => null);
  const ids: string[] = Array.isArray(body?.ids) ? [...new Set<string>(body.ids.filter((id: unknown) => typeof id === "string"))].slice(0, 5000) : [];
  const publicationStatus = body?.publicationStatus;
  if (!ids.length) return NextResponse.json({ error: "Aucun produit sélectionné" }, { status: 400 });
  if (publicationStatus !== "published" && publicationStatus !== "draft") return NextResponse.json({ error: "Statut invalide" }, { status: 400 });

  const { count } = await db.product.updateMany({
    where: { id: { in: ids }, ...(publicationStatus === "published" ? { price: { gt: 0 } } : {}) },
    data: { publicationStatus },
  });
  return NextResponse.json({ updated: count, skipped: ids.length - count });
}
