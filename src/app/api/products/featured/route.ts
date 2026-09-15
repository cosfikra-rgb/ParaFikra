import { NextResponse } from "next/server";
import { db } from "@/lib/db";

export async function GET() {
  const products = await db.product.findMany({
    where: { isFeatured: true },
    orderBy: { salesCount: "desc" },
    take: 8,
    include: { images: { orderBy: { position: "asc" }, take: 2 }, colors: true, category: true, inventory: true },
  });
  return NextResponse.json({ products });
}
