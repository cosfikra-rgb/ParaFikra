import { publishedProductWhere, publicProduct, saleableLotWhere } from "@/lib/catalog/public";
import { lotEligibility, lotFingerprint, syncLotImportKey } from "@/lib/catalog/sync-apply";
import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { slugify } from "@/lib/format";
import { requireStaff } from "@/lib/auth/roles";

export async function GET(req: NextRequest) {
  try {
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
    where.AND.push({ OR: [{ importKey: null, price }, { lots: { some: { ...saleableLotWhere(), price: { ...price, gt: 0 } } } }, { price, lots: { none: saleableLotWhere() } }] });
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
    const effectivePrice = (product: typeof candidates[number]) => product.importKey && product.lots.length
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
    const prices = product.importKey && product.lots.length ? product.lots.map((lot) => lot.price) : [product.price];
    for (const price of prices) { priceMin = Math.min(priceMin, price); priceMax = Math.max(priceMax, price); }
  }

  const facets = {
    priceMin: Number.isFinite(priceMin) ? priceMin : 0,
    priceMax,
  };

  if (sortedIds) products.sort((a, b) => sortedIds!.indexOf(a.id) - sortedIds!.indexOf(b.id));
    return NextResponse.json({ products: products.map((product) => publicProduct(product)), total, facets });
  } catch (err: any) {
    console.error("GET /api/products error:", err);
    return NextResponse.json(
      { error: err.message ?? "Erreur lors du chargement des produits", code: err.code },
      { status: 500 },
    );
  }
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
      codeProduit,
      lots: rawLots,
    } = body;

    // Lots initiaux (formulaire d'ajout aligné sur le système de lots) :
    // si des lots sont fournis, le produit est géré par lots dès la création
    // et son stock initial est la somme des quantités des lots.
    const initialLots = Array.isArray(rawLots)
      ? rawLots.map((lot: any) => ({
          lotNumber: lot?.lotNumber ? String(lot.lotNumber) : null,
          barcode: lot?.barcode ? String(lot.barcode) : null,
          quantity: Math.trunc(Number(lot?.quantity) || 0),
          price: Number(lot?.price) || 0,
          costPrice: Number(lot?.costPrice) || 0,
          expiresAt: lot?.expiresAt ? String(lot.expiresAt).slice(0, 10) : null,
          blocked: false,
        }))
      : [];
    if (initialLots.some((lot) => lot.quantity < 0 || lot.price < 0)) {
      return NextResponse.json(
        { error: "Lots invalides : quantité et prix doivent être positifs" },
        { status: 400 },
      );
    }
    const effectiveStock = initialLots.length
      ? initialLots.reduce((sum, lot) => sum + lot.quantity, 0)
      : stock;

    if (!name || !categoryId || !Number.isFinite(Number(price)) || Number(price) <= 0) {
      return NextResponse.json(
        { error: "Champs requis manquants" },
        { status: 400 },
      );
    }

    const codeProduitValue =
      codeProduit !== undefined && codeProduit !== null && String(codeProduit).trim() !== ""
        ? String(codeProduit).trim()
        : null;
    if (codeProduitValue) {
      const clash = await db.product.findUnique({
        where: { codeProduit: codeProduitValue },
        select: { id: true },
      });
      if (clash) {
        return NextResponse.json(
          { error: `Code produit déjà utilisé : ${codeProduitValue}` },
          { status: 409 },
        );
      }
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
        codeProduit: codeProduitValue,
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
            quantity: effectiveStock,
            lowStockThreshold,
            location: "Dépôt Alger",
          },
        },
      },
      include: { images: true, brands: true, colors: true, sizes: true, variantGroups: { include: { options: true } }, inventory: true, category: true },
    });

    if (initialLots.length) {
      const keySource = codeProduitValue ?? product.id;
      for (const lot of initialLots) {
        const pricedLot = { ...lot, price: lot.price > 0 ? lot.price : Number(price) };
        const { isEnabled, reviewFlags } = lotEligibility(pricedLot);
        await db.productLot.create({
          data: {
            importKey: syncLotImportKey(keySource, pricedLot),
            fingerprint: lotFingerprint({ ...pricedLot, codeProduit: keySource }),
            productId: product.id,
            label: `Lot ${pricedLot.lotNumber ?? "sans numéro"} · ${keySource}`,
            lotNumber: pricedLot.lotNumber,
            barcode: pricedLot.barcode,
            expiresAt: pricedLot.expiresAt ? new Date(`${pricedLot.expiresAt}T00:00:00.000Z`) : null,
            price: pricedLot.price,
            costPrice: pricedLot.costPrice,
            quantity: pricedLot.quantity,
            isEnabled,
            reviewFlags,
            sourceData: { identity: { Code: codeProduitValue }, rows: [] },
            reviewedBy: "creation-manuelle",
          },
        });
      }
      const saleablePrices = initialLots
        .map((lot) => (lot.price > 0 ? lot.price : Number(price)))
        .filter((p) => p > 0);
      if (saleablePrices.length) {
        await db.product.update({
          where: { id: product.id },
          data: { price: Math.min(...saleablePrices) },
        });
      }
    }

    if (effectiveStock !== 0) {
      await db.inventoryMovement.create({
        data: {
          type: "set",
          delta: effectiveStock,
          resultingQty: effectiveStock,
          reason: initialLots.length ? "Création produit (lots)" : "Création produit",
          inventoryId: product.inventory!.id,
        },
      });
    }

    const created = await db.product.findUnique({
      where: { id: product.id },
      include: { images: true, brands: true, colors: true, sizes: true, variantGroups: { include: { options: true } }, inventory: true, category: true, lots: true },
    });
    return NextResponse.json({ product: created ?? product });
  } catch (e: any) {
    console.error(e);
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}
