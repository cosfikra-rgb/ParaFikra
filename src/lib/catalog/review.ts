import type { Prisma, ProductLot } from "@prisma/client";
import { isSaleableLot, catalogDay } from "./public";
import { lotFingerprint, syncLotImportKey } from "./sync-apply";

/** Runs inside a serializable transaction: review and checkout cannot overwrite each other. */
export async function reviewProduct(tx: Prisma.TransactionClient, id: string, body: any, reviewer: string, now = new Date()) {
  const product = await tx.product.findUnique({ where: { id }, include: { lots: true, inventory: true } });
  // Un produit simple avec du stock n'est pas repris ici : ses quantités seraient remplacées par la somme de ses lots (0).
  if (!product || (!product.importKey && !product.codeProduit && product.lots.length === 0 && (product.inventory?.quantity ?? 0) > 0)) throw new Error("Produit géré par lots introuvable");
  if (!Array.isArray(body.lots)) throw new Error("Liste de lots manquante");
  if (!["draft", "published", "archived"].includes(body.publicationStatus)) throw new Error("Statut invalide");
  const name = String(body.name ?? "").trim();
  if (!name || !body.categoryId) throw new Error("Nom et catégorie requis");
  if (body.images !== undefined) {
    if (!Array.isArray(body.images) || body.images.length > 8 || body.images.some((image: any) => {
      try { const url = new URL(image.url); return url.protocol !== "https:" || url.hostname !== "res.cloudinary.com"; }
      catch { return true; }
    })) throw new Error("Images invalides");
  }

  const existingById = new Map(product.lots.map(lot => [lot.id, lot]));
  const seen = new Set<string>();
  const keySource = product.codeProduit ?? product.id;
  const updated: ProductLot[] = [];

  for (const input of body.lots) {
    if (!Number.isInteger(input.quantity) || input.quantity < 0 || input.quantity > 2147483647 || !Number.isFinite(input.price) || input.price < 0 || (input.isEnabled && input.price === 0)) throw new Error("Chaque lot nécessite une quantité entière et un prix positif");
    if (typeof input.isEnabled !== "boolean" || !String(input.label ?? "").trim()) throw new Error("Libellé et activation du lot requis");
    if (input.expiresAt && (!/^\d{4}-\d{2}-\d{2}$/.test(input.expiresAt) || Number.isNaN(Date.parse(input.expiresAt)) || new Date(input.expiresAt).toISOString().slice(0, 10) !== input.expiresAt)) throw new Error("Date de péremption invalide");
    const expiresAt = input.expiresAt ? new Date(`${input.expiresAt}T00:00:00Z`) : null;
    if (input.isEnabled && expiresAt && expiresAt.toISOString().slice(0, 10) < catalogDay(now)) throw new Error("Un lot périmé ne peut pas être activé");

    const isNew = !input.id || String(input.id).startsWith("new-") || !existingById.has(input.id);
    if (isNew) {
      // Ajout d'un lot (alignement Ajouter un produit / Modifier) :
      // le lot est créé avec la même clé d'identité que la synchronisation.
      const erpLot = {
        lotNumber: input.lotNumber ? String(input.lotNumber) : null,
        barcode: input.barcode ? String(input.barcode) : null,
        expiresAt: input.expiresAt || null,
        price: input.price,
        costPrice: Number(input.costPrice) || 0,
        quantity: input.quantity,
        blocked: false,
      };
      updated.push(await tx.productLot.create({ data: {
        importKey: syncLotImportKey(keySource, erpLot),
        fingerprint: lotFingerprint({ ...erpLot, codeProduit: keySource }),
        productId: id,
        label: String(input.label).trim(),
        lotNumber: erpLot.lotNumber,
        barcode: erpLot.barcode,
        expiresAt,
        price: input.price,
        costPrice: erpLot.costPrice,
        quantity: input.quantity,
        isEnabled: input.isEnabled,
        reviewFlags: [],
        sourceData: { identity: { Code: product.codeProduit }, rows: [] },
        reviewedAt: now,
        reviewedBy: reviewer,
      } }));
      continue;
    }

    if (seen.has(input.id)) throw new Error("Liste de lots dupliquée");
    seen.add(input.id);
    const original = existingById.get(input.id)!;
    if (input.updatedAt !== undefined && input.updatedAt !== original.updatedAt.toISOString()) throw new Error("Ce lot a changé (commande ou modification). Actualisez avant de sauvegarder.");
    updated.push(await tx.productLot.update({ where: { id: original.id }, data: {
      label: String(input.label).trim(), price: input.price, quantity: input.quantity, expiresAt,
      isEnabled: input.isEnabled, reviewedAt: now, reviewedBy: reviewer,
      ...(input.lotNumber !== undefined ? { lotNumber: input.lotNumber ? String(input.lotNumber) : null } : {}),
      ...(input.barcode !== undefined ? { barcode: input.barcode ? String(input.barcode) : null } : {}),
      ...(input.costPrice !== undefined ? { costPrice: Number(input.costPrice) || 0 } : {}),
    } }));
  }

  // Lots absents de la liste envoyée = lots retirés par l'utilisateur.
  // Un lot lié à des commandes ne peut pas disparaître (intégrité historique).
  for (const lot of product.lots) {
    if (seen.has(lot.id)) continue;
    const orderItems = await tx.orderItem.count({ where: { lotId: lot.id } });
    if (orderItems > 0) throw new Error(`Le lot « ${lot.label} » est lié à des commandes et ne peut pas être supprimé. Désactivez-le plutôt.`);
    await tx.productLot.delete({ where: { id: lot.id } });
  }

  const available = updated.filter(lot => isSaleableLot(lot, now));
  // Sans lot vendable, le produit reste publiable : il s'affiche en rupture de stock.
  const priced = (available.length ? available : updated).filter(lot => lot.price > 0);
  const productPrice = priced.length ? Math.min(...priced.map(lot => lot.price)) : product.price;
  if (body.publicationStatus === "published" && !(productPrice > 0)) throw new Error("Indiquez un prix de vente avant publication");
  const quantity = updated.reduce((sum, lot) => sum + lot.quantity, 0);
  if (quantity > 2147483647) throw new Error("Quantité totale trop grande");
  if (product.inventory) {
    const delta = quantity - product.inventory.quantity;
    const inventoryData: Prisma.InventoryUpdateInput = { quantity };
    if (body.lowStockThreshold !== undefined) inventoryData.lowStockThreshold = Number(body.lowStockThreshold) || 0;
    await tx.inventory.update({ where: { id: product.inventory.id }, data: inventoryData });
    if (delta) await tx.inventoryMovement.create({ data: { inventoryId: product.inventory.id, type: "set", delta, resultingQty: quantity, reason: "Modification du stock par lot", note: reviewer } });
  }
  if (body.images !== undefined) {
    await tx.productImage.deleteMany({ where: { productId: id } });
    if (body.images.length) await tx.productImage.createMany({ data: body.images.map((image: { url: string }, position: number) => ({ productId: id, url: image.url, alt: name, position })) });
  }

  // Variantes : mêmes capacités que le formulaire d'ajout (parité).
  if (Array.isArray(body.brands)) {
    await tx.brandVariant.deleteMany({ where: { productId: id } });
    if (body.brands.length) await tx.brandVariant.createMany({ data: body.brands.map((variant: any, position: number) => ({ name: String(variant.name), stock: Number(variant.stock) || 0, position, productId: id })) });
  }
  if (Array.isArray(body.colors)) {
    await tx.colorVariant.deleteMany({ where: { productId: id } });
    if (body.colors.length) await tx.colorVariant.createMany({ data: body.colors.map((c: any) => ({ name: String(c.name), hex: String(c.hex || "#000000"), stock: Number(c.stock) || 0, productId: id })) });
  }
  if (Array.isArray(body.sizes)) {
    await tx.sizeVariant.deleteMany({ where: { productId: id } });
    if (body.sizes.length) await tx.sizeVariant.createMany({ data: body.sizes.map((s: any, position: number) => ({ name: String(s.name), stock: Number(s.stock) || 0, position, productId: id })) });
  }
  if (Array.isArray(body.variantGroups)) {
    await tx.productVariantGroup.deleteMany({ where: { productId: id } });
    for (const [position, group] of body.variantGroups.entries()) {
      await tx.productVariantGroup.create({ data: {
        name: String(group.name), position, productId: id,
        options: { create: (group.options ?? []).map((option: any, optionPosition: number) => ({ name: String(option.name), stock: Number(option.stock) || 0, position: optionPosition })) },
      } });
    }
  }

  // Champs produit : parité complète avec le formulaire d'ajout.
  const extra: Prisma.ProductUpdateInput = {};
  if (body.codeProduit !== undefined) {
    const value = body.codeProduit !== null && String(body.codeProduit).trim() !== "" ? String(body.codeProduit).trim() : null;
    if (value) {
      const clash = await tx.product.findFirst({ where: { codeProduit: value, NOT: { id } }, select: { id: true } });
      if (clash) throw new Error(`Code produit déjà utilisé : ${value}`);
    }
    extra.codeProduit = value;
  }
  if (body.brand !== undefined) extra.brand = body.brand ? String(body.brand) : null;
  if (body.longDescription !== undefined) extra.longDescription = body.longDescription ? String(body.longDescription) : null;
  if (body.ingredients !== undefined) extra.ingredients = body.ingredients ? String(body.ingredients) : null;
  if (body.usage !== undefined) extra.usage = body.usage ? String(body.usage) : null;
  if (body.compareAtPrice !== undefined) extra.compareAtPrice = body.compareAtPrice ? Number(body.compareAtPrice) : null;
  if (body.costPrice !== undefined) extra.costPrice = Number(body.costPrice) || 0;
  if (body.landingPageImage !== undefined) extra.landingPageImage = body.landingPageImage || null;
  if (body.isFeatured !== undefined) extra.isFeatured = !!body.isFeatured;
  if (body.isBestseller !== undefined) extra.isBestseller = !!body.isBestseller;
  if (body.isNew !== undefined) extra.isNew = !!body.isNew;

  return tx.product.update({ where: { id }, data: {
    name, description: String(body.description ?? ""), categoryId: body.categoryId,
    publicationStatus: body.publicationStatus,
    price: productPrice,
    ...extra,
  } });
}
