import type { Prisma, ProductLot } from "@prisma/client";
import { isSaleableLot, catalogDay } from "./public";

/** Runs inside a serializable transaction: review and checkout cannot overwrite each other. */
export async function reviewProduct(tx: Prisma.TransactionClient, id: string, body: any, reviewer: string, now = new Date()) {
  const product = await tx.product.findUnique({ where: { id }, include: { lots: true, inventory: true } });
  if (!product?.importKey) throw new Error("Produit importé introuvable");
  if (!Array.isArray(body.lots) || body.lots.length !== product.lots.length || new Set(body.lots.map((l: any) => l.id)).size !== product.lots.length) throw new Error("Liste de lots incomplète ou dupliquée");
  if (!["draft", "published", "archived"].includes(body.publicationStatus)) throw new Error("Statut invalide");
  const name = String(body.name ?? "").trim();
  if (!name || !body.categoryId) throw new Error("Nom et catégorie requis");
  if (body.images !== undefined) {
    if (!Array.isArray(body.images) || body.images.length > 8 || body.images.some((image: any) => {
      try { const url = new URL(image.url); return url.protocol !== "https:" || url.hostname !== "res.cloudinary.com"; }
      catch { return true; }
    })) throw new Error("Images invalides");
  }
  const updated: ProductLot[] = [];
  for (const input of body.lots) {
    const original = product.lots.find(l => l.id === input.id);
    if (!original) throw new Error("Lot étranger au produit");
    if (input.updatedAt !== original.updatedAt.toISOString()) throw new Error("Ce lot a changé (commande ou modification). Actualisez avant de sauvegarder.");
    if (!Number.isInteger(input.quantity) || input.quantity < 0 || input.quantity > 2147483647 || !Number.isFinite(input.price) || input.price < 0 || (input.isEnabled && input.price === 0)) throw new Error("Chaque lot nécessite une quantité entière et un prix positif");
    if (typeof input.isEnabled !== "boolean" || !String(input.label ?? "").trim()) throw new Error("Libellé et activation du lot requis");
    if (input.expiresAt && (!/^\d{4}-\d{2}-\d{2}$/.test(input.expiresAt) || Number.isNaN(Date.parse(input.expiresAt)) || new Date(input.expiresAt).toISOString().slice(0, 10) !== input.expiresAt)) throw new Error("Date de péremption invalide");
    const expiresAt = input.expiresAt ? new Date(`${input.expiresAt}T00:00:00Z`) : null;
    if (input.isEnabled && !body.acknowledgeReview) throw new Error("Confirmez la vérification des lots avant de les activer");
    if (input.isEnabled && expiresAt && expiresAt.toISOString().slice(0, 10) < catalogDay(now)) throw new Error("Un lot périmé ne peut pas être activé");
    updated.push(await tx.productLot.update({ where: { id: original.id }, data: {
      label: String(input.label).trim(), price: input.price, quantity: input.quantity, expiresAt,
      isEnabled: input.isEnabled, reviewedAt: now, reviewedBy: reviewer,
    } }));
  }
  const available = updated.filter(lot => isSaleableLot(lot, now));
  if (body.publicationStatus === "published" && !available.length) throw new Error("Activez au moins un lot disponible avant publication");
  const quantity = updated.reduce((sum, lot) => sum + lot.quantity, 0);
  if (quantity > 2147483647) throw new Error("Quantité totale trop grande");
  if (product.inventory) {
    const delta = quantity - product.inventory.quantity;
    await tx.inventory.update({ where: { id: product.inventory.id }, data: { quantity } });
    if (delta) await tx.inventoryMovement.create({ data: { inventoryId: product.inventory.id, type: "set", delta, resultingQty: quantity, reason: "Révision des lots", note: reviewer } });
  }
  if (body.images !== undefined) {
    await tx.productImage.deleteMany({ where: { productId: id } });
    if (body.images.length) await tx.productImage.createMany({ data: body.images.map((image: { url: string }, position: number) => ({ productId: id, url: image.url, alt: name, position })) });
  }
  return tx.product.update({ where: { id }, data: {
    name, description: String(body.description ?? ""), categoryId: body.categoryId,
    publicationStatus: body.publicationStatus,
    price: Math.min(...(available.length ? available : updated).map(lot => lot.price)),
  } });
}
