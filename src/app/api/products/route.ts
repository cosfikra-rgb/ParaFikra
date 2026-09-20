import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { slugify } from "@/lib/format";
import { requireStaff } from "@/lib/auth/roles";

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const category = searchParams.get("category");
  const search = searchParams.get("q");
  const featured = searchParams.get("featured");
  const bestseller = searchParams.get("bestseller");
  const isNew = searchParams.get("new");
  const sort = searchParams.get("sort") ?? "popular";
  const limit = parseInt(searchParams.get("limit") ?? "0");

  const where: any = {};
  if (category) {
    const cat = await db.category.findUnique({ where: { slug: category } });
    if (cat) where.categoryId = cat.id;
  }
  if (search) {
    where.OR = [
      { name: { contains: search } },
      { description: { contains: search } },
      { brand: { contains: search } },
    ];
  }
  if (featured === "true") where.isFeatured = true;
  if (bestseller === "true") where.isBestseller = true;
  if (isNew === "true") where.isNew = true;

  let orderBy: any = { salesCount: "desc" };
  if (sort === "price-asc") orderBy = { price: "asc" };
  if (sort === "price-desc") orderBy = { price: "desc" };
  if (sort === "newest") orderBy = { createdAt: "desc" };
  if (sort === "rating") orderBy = { rating: "desc" };

  const products = await db.product.findMany({
    where,
    orderBy,
    include: {
      images: { orderBy: { position: "asc" } },
      colors: true,
      sizes: { orderBy: { position: "asc" } },
      category: true,
      inventory: true,
    },
    ...(limit ? { take: limit } : {}),
  });

  return NextResponse.json({ products });
}

export async function POST(req: NextRequest) {
  const { error, status } = await requireStaff(["admin"]);
  if (error) return NextResponse.json({ error }, { status });
  try {
    const body = await req.json();
    const {
      name,
      description,
      longDescription,
      brand,
      ingredients,
      usage,
      price,
      compareAtPrice,
      costPrice,
      categoryId,
      images = [],
      colors = [],
      sizes = [],
      landingPageImage,
      stock = 0,
      lowStockThreshold = 15,
      isFeatured,
      isBestseller,
      isNew,
    } = body;

    if (!name || !description || !categoryId || price == null) {
      return NextResponse.json(
        { error: "Champs requis manquants" },
        { status: 400 },
      );
    }

    const baseSlug = slugify(name);
    let slug = baseSlug;
    let n = 1;
    while (await db.product.findUnique({ where: { slug } })) {
      slug = `${baseSlug}-${n++}`;
    }

    const product = await db.product.create({
      data: {
        name,
        slug,
        description,
        longDescription,
        brand,
        ingredients,
        usage,
        price: Number(price),
        compareAtPrice: compareAtPrice ? Number(compareAtPrice) : null,
        costPrice: costPrice ? Number(costPrice) : 0,
        sku: `PDZ-${Math.floor(1000 + Math.random() * 9000)}`,
        categoryId,
        landingPageImage: landingPageImage || null,
        isFeatured: !!isFeatured,
        isBestseller: !!isBestseller,
        isNew: !!isNew,
        images: {
          create: images.map((url: string, i: number) => ({
            url,
            alt: name,
            position: i,
          })),
        },
        colors: {
          create: colors.length
            ? colors.map((c: { name: string; hex: string; stock?: number }) => ({
                name: c.name,
                hex: c.hex,
                stock: c.stock ?? stock,
              }))
            : [{ name: "Standard", hex: "#0B5C3B", stock }],
        },
        sizes: {
          create: sizes.map((s: { name: string; stock?: number }, i: number) => ({
            name: s.name,
            stock: s.stock ?? stock,
            position: i,
          })),
        },
        inventory: {
          create: {
            quantity: stock,
            lowStockThreshold,
            location: "Dépôt Alger",
          },
        },
      },
      include: { images: true, colors: true, sizes: true, inventory: true, category: true },
    });

    if (stock !== 0) {
      await db.inventoryMovement.create({
        data: {
          type: "set",
          delta: stock,
          resultingQty: stock,
          reason: "Création produit",
          inventoryId: product.inventory!.id,
        },
      });
    }

    return NextResponse.json({ product });
  } catch (e: any) {
    console.error(e);
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}
