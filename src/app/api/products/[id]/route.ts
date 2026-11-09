import { publishedProductWhere, publicProduct } from "@/lib/catalog/public";
import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { requireStaff } from "@/lib/auth/roles";
import { Prisma } from "@prisma/client";

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const product = await db.product.findFirst({
    where: { id, ...publishedProductWhere() },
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
  });
  if (!product)
    return NextResponse.json({ error: "Produit introuvable" }, { status: 404 });
  return NextResponse.json({ product: publicProduct(product) });
}

export async function PUT(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const { error, status } = await requireStaff(["admin"]);
  if (error) return NextResponse.json({ error }, { status });
  const existing = await db.product.findUnique({ where: { id }, select: { importKey: true } });
  if (existing?.importKey) return NextResponse.json({ error: "Modifiez ce produit via Produits → Modifier." }, { status: 409 });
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
    isFeatured,
    isBestseller,
    isNew,
    images,
    brands,
    colors,
    sizes,
    variantGroups,
    landingPageImage,
    lowStockThreshold,
    codeProduit,
  } = body;

  const data: any = {};
  if (name !== undefined) data.name = name;
  if (description !== undefined) data.description = description;
  if (longDescription !== undefined) data.longDescription = longDescription;
  if (brand !== undefined) data.brand = brand;
  if (ingredients !== undefined) data.ingredients = ingredients;
  if (usage !== undefined) data.usage = usage;
  if (price !== undefined) data.price = Number(price);
  if (compareAtPrice !== undefined)
    data.compareAtPrice = compareAtPrice ? Number(compareAtPrice) : null;
  if (costPrice !== undefined) data.costPrice = Number(costPrice);
  if (categoryId !== undefined) data.categoryId = categoryId;
  if (landingPageImage !== undefined) data.landingPageImage = landingPageImage || null;
  if (isFeatured !== undefined) data.isFeatured = isFeatured;
  if (isBestseller !== undefined) data.isBestseller = isBestseller;
  if (isNew !== undefined) data.isNew = isNew;
  if (codeProduit !== undefined) {
    const value =
      codeProduit !== null && String(codeProduit).trim() !== ""
        ? String(codeProduit).trim()
        : null;
    if (value) {
      const clash = await db.product.findUnique({
        where: { codeProduit: value },
        select: { id: true },
      });
      if (clash && clash.id !== id) {
        return NextResponse.json(
          { error: `Code produit déjà utilisé : ${value}` },
          { status: 409 },
        );
      }
    }
    data.codeProduit = value;
  }

  const product = await db.product.update({
    where: { id },
    data,
    include: { images: true, brands: true, colors: true, sizes: true, variantGroups: { include: { options: true } }, inventory: true, category: true },
  });

  if (Array.isArray(images)) {
    await db.productImage.deleteMany({ where: { productId: id } });
    await db.productImage.createMany({
      data: images.map((url: string, i: number) => ({
        url,
        alt: product.name,
        position: i,
        productId: id,
      })),
    });
  }

  if (Array.isArray(colors)) {
    await db.colorVariant.deleteMany({ where: { productId: id } });
    if (colors.length) {
      await db.colorVariant.createMany({
        data: colors.map((c: { name: string; hex: string; stock?: number }) => ({
          name: c.name,
          hex: c.hex,
          stock: c.stock ?? 0,
          productId: id,
        })),
      });
    }
  }

  if (Array.isArray(brands)) {
    await db.brandVariant.deleteMany({ where: { productId: id } });
    if (brands.length) {
      await db.brandVariant.createMany({
        data: brands.map((variant: { name: string; stock?: number }, position: number) => ({
          name: variant.name,
          stock: variant.stock ?? 0,
          position,
          productId: id,
        })),
      });
    }
  }

  if (Array.isArray(sizes)) {
    await db.sizeVariant.deleteMany({ where: { productId: id } });
    if (sizes.length) {
      await db.sizeVariant.createMany({
        data: sizes.map((s: { name: string; stock?: number }, position: number) => ({
          name: s.name,
          stock: s.stock ?? 0,
          position,
          productId: id,
        })),
      });
    }
  }

  if (Array.isArray(variantGroups)) {
    await db.productVariantGroup.deleteMany({ where: { productId: id } });
    for (const [position, group] of variantGroups.entries()) {
      await db.productVariantGroup.create({
        data: {
          name: group.name,
          position,
          productId: id,
          options: {
            create: (group.options ?? []).map((option: { name: string; stock?: number }, optionPosition: number) => ({
              name: option.name,
              stock: option.stock ?? 0,
              position: optionPosition,
            })),
          },
        },
      });
    }
  }

  if (lowStockThreshold !== undefined && product.inventory) {
    await db.inventory.update({
      where: { id: product.inventory.id },
      data: { lowStockThreshold: Number(lowStockThreshold) },
    });
  }

  const refreshed = await db.product.findUnique({
    where: { id },
    include: { images: true, brands: { orderBy: { position: "asc" } }, colors: true, sizes: { orderBy: { position: "asc" } }, variantGroups: { orderBy: { position: "asc" }, include: { options: { orderBy: { position: "asc" } } } }, inventory: true, category: true },
  });
  return NextResponse.json({ product: refreshed });
}

export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const { error: delError, status: delStatus } = await requireStaff(["admin"]);
  if (delError) return NextResponse.json({ error: delError }, { status: delStatus });
  try {
    const product = await db.product.findUnique({ where: { id }, select: { importKey: true } });
    if (!product) return NextResponse.json({ error: "Produit introuvable" }, { status: 404 });
    if (product.importKey) return NextResponse.json({ error: "Archivez ce produit via Produits → Modifier pour conserver ses sources." }, { status: 409 });
    await db.product.delete({ where: { id } });
    return NextResponse.json({ ok: true });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError) {
      if (error.code === "P2003") {
        return NextResponse.json({ error: "Ce produit est lié à des commandes et ne peut pas être supprimé." }, { status: 409 });
      }
      if (error.code === "P2025") {
        return NextResponse.json({ error: "Produit introuvable" }, { status: 404 });
      }
    }
    console.error("Product deletion failed", error);
    return NextResponse.json({ error: "Impossible de supprimer le produit. Réessayez plus tard." }, { status: 500 });
  }
}
