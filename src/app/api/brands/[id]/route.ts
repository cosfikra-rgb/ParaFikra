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
    const existing = await db.brand.findUnique({ where: { id } });
    if (!existing) return NextResponse.json({ error: "Marque introuvable" }, { status: 404 });

    const name = body.name !== undefined ? String(body.name).trim() : existing.name;
    if (!name) return NextResponse.json({ error: "Le nom de la marque ne peut pas être vide" }, { status: 400 });

    let slug = existing.slug;
    if (body.slug !== undefined || body.name !== undefined) {
      const targetSlug = slugify(body.slug || name);
      if (targetSlug && targetSlug !== existing.slug) {
        const collision = await db.brand.findFirst({ where: { slug: targetSlug, NOT: { id } } });
        if (collision) return NextResponse.json({ error: "Ce lien est déjà utilisé" }, { status: 409 });
        slug = targetSlug;
      }
    }

    const brand = await db.brand.update({
      where: { id },
      data: {
        name,
        slug,
        logo: body.logo === undefined ? undefined : String(body.logo ?? "").trim() || null,
        website: body.website === undefined ? undefined : String(body.website ?? "").trim() || null,
        order: body.order === undefined ? undefined : Number(body.order) || 0,
        isActive: body.isActive === undefined ? undefined : Boolean(body.isActive),
      },
    });

    return NextResponse.json({ brand });
  } catch (e: any) {
    return NextResponse.json({ error: e.message ?? "Modification impossible" }, { status: 500 });
  }
}

export async function DELETE(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { error, status } = await requireStaff(["admin"]);
  if (error) return NextResponse.json({ error }, { status });
  const { id } = await params;

  try {
    const existing = await db.brand.findUnique({ where: { id } });
    if (!existing) return NextResponse.json({ error: "Marque introuvable" }, { status: 404 });

    await db.brand.delete({ where: { id } });
    return NextResponse.json({ ok: true });
  } catch (e: any) {
    return NextResponse.json({ error: e.message ?? "Suppression impossible" }, { status: 500 });
  }
}
