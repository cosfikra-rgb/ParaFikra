import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { requireStaff } from "@/lib/auth/roles";
import { slugify } from "@/lib/format";

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const showAll = searchParams.get("all") === "true";

  const brands = await db.brand.findMany({
    where: showAll ? undefined : { isActive: true },
    orderBy: [{ order: "asc" }, { name: "asc" }],
  });

  return NextResponse.json(
    { brands },
    { headers: { "Cache-Control": "no-store, max-age=0" } },
  );
}

export async function POST(req: NextRequest) {
  const { error, status } = await requireStaff(["admin"]);
  if (error) return NextResponse.json({ error }, { status });

  try {
    const body = await req.json();
    const name = String(body.name ?? "").trim();
    if (!name) return NextResponse.json({ error: "Le nom de la marque est obligatoire" }, { status: 400 });

    const baseSlug = slugify(body.slug || name);
    if (!baseSlug) return NextResponse.json({ error: "Lien de marque invalide" }, { status: 400 });
    let slug = baseSlug;
    let suffix = 1;
    while (await db.brand.findUnique({ where: { slug } })) {
      slug = `${baseSlug}-${suffix++}`;
    }

    const max = await db.brand.aggregate({ _max: { order: true } });
    const order = Number.isFinite(Number(body.order)) ? Number(body.order) : (max._max.order ?? -1) + 1;

    const brand = await db.brand.create({
      data: {
        name,
        slug,
        logo: String(body.logo ?? "").trim() || null,
        website: String(body.website ?? "").trim() || null,
        order,
        isActive: body.isActive !== undefined ? Boolean(body.isActive) : true,
      },
    });

    return NextResponse.json({ brand });
  } catch (e: any) {
    return NextResponse.json({ error: e.message ?? "Création impossible" }, { status: 500 });
  }
}
