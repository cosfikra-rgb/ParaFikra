import type { Prisma } from "@prisma/client";
import { isSaleableLot } from "./public";

export class CheckoutError extends Error {
  constructor(message: string, public status = 409) { super(message); }
}

export async function reserveCart(tx: Prisma.TransactionClient, items: any[], now = new Date()) {
  if (!Array.isArray(items) || !items.length || items.length > 100) throw new CheckoutError("Panier invalide", 400);
  let subtotal = 0;
  const itemRows: Prisma.OrderItemUncheckedCreateWithoutOrderInput[] = [];
  // Stable lock order reduces conflicts when two baskets contain the same products.
  for (const it of [...items].sort((a, b) => String(a.productId).localeCompare(String(b.productId)))) {
    const qty = it.quantity;
    if (!Number.isSafeInteger(qty) || qty < 1 || qty > 2147483647 || typeof it.productId !== "string") throw new CheckoutError("Quantité ou produit invalide", 400);
    const product = await tx.product.findUnique({ where: { id: it.productId }, include: { images: true, inventory: true, lots: true, brands: true, colors: true, sizes: true, variantGroups: { include: { options: true } } } });
    if (!product || product.publicationStatus !== "published") throw new CheckoutError("Produit indisponible");
    const lotManaged = !!product.importKey || product.lots.length > 0;
    const lot = product.lots.find(l => l.id === it.lotId);
    if (lotManaged && (!lot || !isSaleableLot(lot, now))) throw new CheckoutError(`Choisissez un lot disponible pour ${product.name}`);
    if (!lotManaged && it.lotId) throw new CheckoutError("Lot invalide", 400);
    const unitPrice = lot?.price ?? product.price;
    if (it.expectedUnitPrice !== undefined && it.expectedUnitPrice !== unitPrice) throw new CheckoutError(`Le prix de ${product.name} a changé. Actualisez votre panier.`);
    const brand = product.brands.find(v => v.name === it.brandName);
    const color = product.colors.find(v => v.name === it.colorName);
    const size = product.sizes.find(v => v.name === it.sizeName);
    const selections = it.customVariants && typeof it.customVariants === "object" && !Array.isArray(it.customVariants) ? it.customVariants : {};
    const custom = product.variantGroups.map(group => ({ group, option: group.options.find(o => o.name === selections[group.name]) }));
    if ((product.brands.length && !brand) || (product.colors.length && !color) || (product.sizes.length && !size) || custom.some(v => !v.option)) throw new CheckoutError(`Choisissez les variantes de ${product.name}`, 400);
    if (!product.inventory) throw new CheckoutError("Stock indisponible");
    const inventoryUpdate = await tx.inventory.updateMany({ where: { id: product.inventory.id, quantity: { gte: qty } }, data: { quantity: { decrement: qty } } });
    if (inventoryUpdate.count !== 1) throw new CheckoutError(`Stock insuffisant : ${product.name}`);
    if (lot) {
      const result = await tx.productLot.updateMany({ where: { id: lot.id, isEnabled: true, quantity: { gte: qty } }, data: { quantity: { decrement: qty } } });
      if (result.count !== 1) throw new CheckoutError(`Stock insuffisant pour ${lot.label}`);
    }
    if (brand && (await tx.brandVariant.updateMany({ where: { id: brand.id, stock: { gte: qty } }, data: { stock: { decrement: qty } } })).count !== 1) throw new CheckoutError("Stock de variante insuffisant");
    if (color && (await tx.colorVariant.updateMany({ where: { id: color.id, stock: { gte: qty } }, data: { stock: { decrement: qty } } })).count !== 1) throw new CheckoutError("Stock de variante insuffisant");
    if (size && (await tx.sizeVariant.updateMany({ where: { id: size.id, stock: { gte: qty } }, data: { stock: { decrement: qty } } })).count !== 1) throw new CheckoutError("Stock de variante insuffisant");
    for (const { option } of custom) if (option && (await tx.productVariantOption.updateMany({ where: { id: option.id, stock: { gte: qty } }, data: { stock: { decrement: qty } } })).count !== 1) throw new CheckoutError("Stock de variante insuffisant");
    const inventory = await tx.inventory.findUniqueOrThrow({ where: { id: product.inventory.id } });
    await tx.inventoryMovement.create({ data: { inventoryId: inventory.id, type: "order", delta: -qty, resultingQty: inventory.quantity, reason: "Commande client", note: lot ? `${lot.id} · ${lot.label}` : null } });
    await tx.product.update({ where: { id: product.id }, data: { salesCount: { increment: qty } } });
    itemRows.push({ productId: product.id, productName: product.name, productImage: product.images[0]?.url ?? null,
      lotId: lot?.id ?? null, lotLabel: lot?.label ?? null, lotExpiresAt: lot?.expiresAt ?? null,
      brandName: brand?.name ?? null, colorName: color?.name ?? null, sizeName: size?.name ?? null,
      customVariants: Object.fromEntries(custom.map(({ group, option }) => [group.name, option!.name])), unitPrice, quantity: qty });
    subtotal += unitPrice * qty;
  }
  return { subtotal: Math.round(subtotal * 100) / 100, itemRows };
}
