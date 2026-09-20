import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { requireStaff } from "@/lib/auth/roles";
import { slugify } from "@/lib/format";

export async function PUT(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { error, status } = await requireStaff(["admin"]);
  if (error) return NextResponse.json({ error }, { status });
  const { id } = await params;
  try {
    const body = await req.json();
    const existing = await db.category.findUnique({ where: { id } });
    if (!existing) return NextResponse.json({ error: "Catégorie introuvable" }, { status: 404 });
    const name = String(body.name ?? existing.name).trim();
    const slug = slugify(body.slug ?? existing.slug);
    if (!name || !slug) return NextResponse.json({ error: "Nom ou lien invalide" }, { status: 400 });
    const collision = await db.category.findFirst({ where: { slug, NOT: { id } } });
    if (collision) return NextResponse.json({ error: "Ce lien est déjà utilisé" }, { status: 409 });
    const category = await db.category.update({
      where: { id },
      data: {
        name,
        slug,
        description: body.description === undefined ? undefined : String(body.description ?? "").trim() || null,
        color: body.color === undefined ? undefined : String(body.color ?? "").trim() || null,
        image: body.image === undefined ? undefined : String(body.image ?? "").trim() || null,
        order: body.order === undefined ? undefined : Number(body.order) || 0,
      },
      include: { _count: { select: { products: true } } },
    });
    return NextResponse.json({ category });
  } catch (e: any) {
    return NextResponse.json({ error: e.message ?? "Modification impossible" }, { status: 500 });
  }
}

export async function DELETE(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { error, status } = await requireStaff(["admin"]);
  if (error) return NextResponse.json({ error }, { status });
  const { id } = await params;
  const products = await db.product.count({ where: { categoryId: id } });
  if (products > 0) {
    return NextResponse.json({ error: `Déplacez d'abord les ${products} produit(s) de cette catégorie.` }, { status: 409 });
  }
  await db.category.delete({ where: { id } });
  return NextResponse.json({ ok: true });
}
