import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { requireStaff } from "@/lib/auth/roles";

export async function GET() {
  const { error, status } = await requireStaff(["admin", "confirmateur"]);
  if (error) { const { NextResponse: NR } = await import("next/server"); return NR.json({ error }, { status }); }
  const products = await db.product.findMany({
    include: { inventory: true, images: { take: 1, orderBy: { position: "asc" } } },
    orderBy: { inventory: { quantity: "asc" } },
    take: 50,
  });
  const lowStock = products
    .filter((p) => p.inventory && p.inventory.quantity <= p.inventory.lowStockThreshold)
    .map((p) => ({
      id: p.id,
      name: p.name,
      sku: p.sku,
      image: p.images[0]?.url ?? null,
      quantity: p.inventory!.quantity,
      threshold: p.inventory!.lowStockThreshold,
      status:
        p.inventory!.quantity === 0
          ? "rupture"
          : p.inventory!.quantity <= 5
            ? "critique"
            : "bas",
    }));
  return NextResponse.json({ products: lowStock });
}
