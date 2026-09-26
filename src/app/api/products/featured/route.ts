import { publishedProductWhere, publicProduct } from "@/lib/catalog/public";
import { NextResponse } from "next/server";
import { db } from "@/lib/db";

export async function GET() {
  const products = await db.product.findMany({
    where: { ...publishedProductWhere(), isFeatured: true },
    orderBy: { salesCount: "desc" },
    take: 8,
    include: { images: { orderBy: { position: "asc" }, take: 2 }, brands: { orderBy: { position: "asc" } }, colors: true, sizes: { orderBy: { position: "asc" } }, variantGroups: { orderBy: { position: "asc" }, include: { options: { orderBy: { position: "asc" } } } }, category: true, inventory: true, lots: true },
  });
  return NextResponse.json({ products: products.map((product) => publicProduct(product)) });
}
