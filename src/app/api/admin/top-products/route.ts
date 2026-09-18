import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { requireStaff } from "@/lib/auth/roles";

export async function GET() {
  const { error, status } = await requireStaff(["admin", "confirmateur"]);
  if (error) { const { NextResponse: NR } = await import("next/server"); return NR.json({ error }, { status }); }
  const products = await db.product.findMany({
    orderBy: { salesCount: "desc" },
    take: 6,
    include: { images: { take: 1, orderBy: { position: "asc" } } },
  });
  const data = products.map((p) => ({
    id: p.id,
    name: p.name,
    image: p.images[0]?.url ?? null,
    sales: p.salesCount,
    revenue: p.salesCount * p.price,
    price: p.price,
  }));
  return NextResponse.json({ products: data });
}
