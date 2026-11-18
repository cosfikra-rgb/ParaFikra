import { publishedProductWhere } from "@/lib/catalog/public";
import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { requireStaff } from "@/lib/auth/roles";
import { slugify } from "@/lib/format";

export async function GET() {
  try {
    const categories = await db.category.findMany({
      orderBy: { order: "asc" },
      include: { _count: { select: { products: { where: publishedProductWhere() } } } },
    });
    return NextResponse.json({ categories });
  } catch (e: any) {
    console.error("GET /api/categories error:", e);
    return NextResponse.json(
      { error: e.message ?? "Erreur lors du chargement des catégories", code: e.code },
      { status: 500 },
    );
  }
}

export async function POST(req: NextRequest) {
  const { error, status } = await requireStaff(["admin"]);
  if (error) return NextResponse.json({ error }, { status });

  try {
    const body = await req.json();
    const name = String(body.name ?? "").trim();
    if (!name) return NextResponse.json({ error: "Le nom est obligatoire" }, { status: 400 });

    const baseSlug = slugify(body.slug || name);
    if (!baseSlug) return NextResponse.json({ error: "Lien de catégorie invalide" }, { status: 400 });
    let slug = baseSlug;
    let suffix = 1;
    while (await db.category.findUnique({ where: { slug } })) slug = `${baseSlug}-${suffix++}`;

    const max = await db.category.aggregate({ _max: { order: true } });
    const category = await db.category.create({
      data: {
        name,
        slug,
        description: String(body.description ?? "").trim() || null,
        color: String(body.color ?? "").trim() || "#073570",
        image: String(body.image ?? "").trim() || null,
        order: Number.isFinite(Number(body.order)) ? Number(body.order) : (max._max.order ?? -1) + 1,
      },
      include: { _count: { select: { products: true } } },
    });
    return NextResponse.json({ category });
  } catch (e: any) {
    return NextResponse.json({ error: e.message ?? "Création impossible" }, { status: 500 });
  }
}
