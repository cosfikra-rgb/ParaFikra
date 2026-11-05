import { publishedProductWhere, publicProduct, saleableLotWhere } from "@/lib/catalog/public";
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
  const requestedLimit = Number(searchParams.get("limit") ?? 12);
  // The storefront increases this limit for "load more"; a 200-item cap hid the rest of the catalogue.
  const limit = Number.isSafeInteger(requestedLimit) && requestedLimit > 0 && requestedLimit <= 2147483647 ? requestedLimit : 12;
  const minPrice = searchParams.get("minPrice");
  const maxPrice = searchParams.get("maxPrice");
  const inStock = searchParams.get("inStock") === "true";
  const onSale = searchParams.get("onSale") === "true";
  const minPriceNumber = minPrice ? Number(minPrice) : null;
  const maxPriceNumber = maxPrice ? Number(maxPrice) : null;

  const where: any = { AND: [publishedProductWhere()] };
  if (category) {
    const cat = await db.category.findUnique({ where: { slug: category } });
    if (cat) where.categoryId = cat.id;
  }
  if (search) {
    where.OR = [
      { name: { contains: search, mode: "insensitive" as const } },
      { description: { contains: search, mode: "insensitive" as const } },
      { brand: { contains: search, mode: "insensitive" as const } },
    ];
  }
  if (featured === "true") where.isFeatured = true;
  if (bestseller === "true") where.isBestseller = true;
  if (isNew === "true") where.isNew = true;

  // Facets are based on category/search context, before the shopper's filters.
  const facetWhere = { ...where, AND: [...where.AND] };

  const hasMinPrice = minPriceNumber !== null && Number.isFinite(minPriceNumber);
  const hasMaxPrice = maxPriceNumber !== null && Number.isFinite(maxPriceNumber);
  if (hasMinPrice || hasMaxPrice) {
    const price = {
      ...(hasMinPrice ? { gte: minPriceNumber } : {}),
      ...(hasMaxPrice ? { lte: maxPriceNumber } : {}),
    };
    where.AND.push({ OR: [{ importKey: null, price }, { lots: { some: { ...saleableLotWhere(), price: { ...price, gt: 0 } } } }] });
  }
  if (inStock) where.AND.push({ OR: [{ importKey: null, inventory: { is: { quantity: { gt: 0 } } } }, { lots: { some: saleableLotWhere() } }] });
  if (onSale) where.compareAtPrice = { not: null };

  let orderBy: any = { salesCount: "desc" };
  if (sort === "price-asc") orderBy = { price: "asc" };
  if (sort === "price-desc") orderBy = { price: "desc" };
  if (sort === "newest") orderBy = { createdAt: "desc" };

  // Price sorting uses currently saleable lots, not a cached price from an expired/depleted lot.
  let sortedIds: string[] | undefined;
  if (sort === "price-asc" || sort === "price-desc") {
    const candidates = await db.product.findMany({ where, select: {
      id: true, price: true, importKey: true,
      lots: { where: saleableLotWhere(), select: { price: true } },
    } });
    const effectivePrice = (product: typeof candidates[number]) => product.importKey
      ? Math.min(...product.lots.map(lot => lot.price)) : product.price;
    candidates.sort((a, b) => (sort === "price-asc" ? 1 : -1) * (effectivePrice(a) - effectivePrice(b)) || a.id.localeCompare(b.id));
    sortedIds = candidates.slice(0, limit).map(product => product.id);
  }

  const [products, total, facetProducts] = await Promise.all([
    db.product.findMany({
      where: sortedIds ? { AND: [where, { id: { in: sortedIds } }] } : where,
      orderBy,
      include: {
        images: { orderBy: { position: "asc" } },
        brands: { orderBy: { position: "asc" } },
        colors: true,
        sizes: { orderBy: { position: "asc" } },
        variantGroups: { orderBy: { position: "asc" }, include: { options: { orderBy: { position: "asc" } } } },
        category: true,
        inventory: true,
        lots: true,
      },
      ...(limit ? { take: limit } : {}),
    }),
    db.product.count({ where }),
    db.product.findMany({
      where: facetWhere,
      select: {
        price: true,
        importKey: true,
        lots: { where: saleableLotWhere(), select: { price: true } },
      },
    }),
  ]);

  let priceMin = Number.POSITIVE_INFINITY;
  let priceMax = 0;
  for (const product of facetProducts) {
    const prices = product.importKey ? product.lots.map((lot) => lot.price) : [product.price];
    for (const price of prices) { priceMin = Math.min(priceMin, price); priceMax = Math.max(priceMax, price); }
  }

  const facets = {
    priceMin: Number.isFinite(priceMin) ? priceMin : 0,
    priceMax,
  };

  if (sortedIds) products.sort((a, b) => sortedIds!.indexOf(a.id) - sortedIds!.indexOf(b.id));
  return NextResponse.json({ products: products.map((product) => publicProduct(product)), total, facets });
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
      brands = [],
      colors = [],
      sizes = [],
      variantGroups = [],
      landingPageImage,
      stock = 0,
      lowStockThreshold = 15,
      isFeatured,
      isBestseller,
      isNew,
    } = body;

    if (!name || !categoryId || !Number.isFinite(Number(price)) || Number(price) <= 0) {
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
        description: String(description ?? ""),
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
        brands: {
          create: brands.map((variant: { name: string; stock?: number }, position: number) => ({
            name: variant.name,
            stock: variant.stock ?? stock,
            position,
          })),
        },
        colors: {
          create: colors.map((c: { name: string; hex: string; stock?: number }) => ({
            name: c.name,
            hex: c.hex,
            stock: c.stock ?? stock,
          })),
        },
        sizes: {
          create: sizes.map((s: { name: string; stock?: number }, i: number) => ({
            name: s.name,
            stock: s.stock ?? stock,
            position: i,
          })),
        },
        variantGroups: {
          create: variantGroups.map((group: { name: string; options?: { name: string; stock?: number }[] }, position: number) => ({
            name: group.name,
            position,
            options: {
              create: (group.options ?? []).map((option, optionPosition) => ({
                name: option.name,
                stock: option.stock ?? 0,
                position: optionPosition,
              })),
            },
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
      include: { images: true, brands: true, colors: true, sizes: true, variantGroups: { include: { options: true } }, inventory: true, category: true },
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
