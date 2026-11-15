import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { requireStaff } from "@/lib/auth/roles";
import { slugify } from "@/lib/format";

const DEFAULT_BRANDS = [
  { name: "La Roche-Posay", order: 1 },
  { name: "Avène", order: 2 },
  { name: "CeraVe", order: 3 },
  { name: "Bioderma", order: 4 },
  { name: "SVR Laboratoire", order: 5 },
  { name: "Vichy", order: 6 },
  { name: "Mustela", order: 7 },
  { name: "Eucerin", order: 8 },
];

export async function POST(_req: NextRequest) {
  const { error, status } = await requireStaff(["admin"]);
  if (error) return NextResponse.json({ error }, { status });

  try {
    const created: any[] = [];
    for (const b of DEFAULT_BRANDS) {
      const slug = slugify(b.name);
      const existing = await db.brand.findFirst({ where: { OR: [{ slug }, { name: b.name }] } });
      if (!existing) {
        const item = await db.brand.create({
          data: {
            name: b.name,
            slug,
            order: b.order,
            isActive: true,
          },
        });
        created.push(item);
      }
    }
    return NextResponse.json({ ok: true, createdCount: created.length });
  } catch (e: any) {
    return NextResponse.json({ error: e.message ?? "Erreur d'initialisation" }, { status: 500 });
  }
}
