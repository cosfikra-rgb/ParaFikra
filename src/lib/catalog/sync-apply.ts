/**
 * Application d'un plan de synchronisation (voir sync-plan.ts) en base,
 * dans la transaction sérialisable de l'appelant.
 *
 * Conventions reprises de review.ts :
 *  - Inventory.quantity d'un produit géré par lots = somme des quantités
 *    de TOUS ses lots ; tout écart est journalisé (InventoryMovement "set").
 *  - Product.price = prix minimum des lots vendables (à défaut, des lots
 *    ayant un prix positif).
 *  - Un lot n'est jamais supprimé physiquement (OrderItem.lotId est en
 *    Restrict) : un lot disparu de l'export est ramené à quantité 0 et
 *    désactivé.
 *
 * Produit à quantité zéro (règle client) : jamais supprimé ni archivé. Ses lots
 * passent à 0 et sont désactivés, il s'affiche en rupture de stock ; le prochain
 * export avec du stock réactive ses lots (voir lotEligibility).
 */
import { createHash } from "node:crypto";
import type { Prisma } from "@prisma/client";
import { catalogDay } from "./public";
import type { ErpLot, SyncPlan } from "./sync-plan";

export interface SyncApplyReport {
  updatedProducts: number;
  lotsUpdated: number;
  lotsCreated: number;
  lotsVanished: number;
  outOfStock: number;
}

export function syncLotImportKey(codeProduit: string, lot: ErpLot): string {
  const raw = [codeProduit, lot.lotNumber ?? "", lot.barcode ?? "", lot.expiresAt ?? ""].join("|");
  return `sync_${createHash("sha256").update(raw).digest("hex").slice(0, 24)}`;
}

export function lotFingerprint(lot: ErpLot & { codeProduit: string }): string {
  return createHash("sha256")
    .update(
      JSON.stringify({
        code: lot.codeProduit,
        lotNumber: lot.lotNumber,
        barcode: lot.barcode,
        expiresAt: lot.expiresAt,
        price: lot.price,
        costPrice: lot.costPrice,
        quantity: lot.quantity,
      }),
    )
    .digest("hex");
}

/** Éligibilité d'un lot issu de l'export (mêmes critères que publishManifest). */
export function lotEligibility(
  lot: ErpLot,
  now = new Date(),
): { isEnabled: boolean; reviewFlags: string[] } {
  const flags: string[] = [];
  if (!lot.expiresAt) flags.push("expiry_missing");
  else if (lot.expiresAt < catalogDay(now)) flags.push("expired");
  else if (Number(lot.expiresAt.slice(0, 4)) >= 2040) flags.push("expiry_placeholder");
  if (!lot.lotNumber) flags.push("lot_number_missing_or_placeholder");
  if (!(lot.price > 0)) flags.push("zero_price");
  if (lot.blocked) flags.push("blocked_in_source");
  const isEnabled =
    lot.quantity > 0 && lot.price > 0 && !lot.blocked &&
    (!lot.expiresAt || lot.expiresAt >= catalogDay(now));
  return { isEnabled, reviewFlags: flags };
}

function toDate(iso: string | null): Date | null {
  return iso ? new Date(`${iso}T00:00:00.000Z`) : null;
}

/** Lignes par requête : un export complet compte des milliers de lots. */
const BATCH = 1000;

function batches<T>(rows: T[]): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < rows.length; i += BATCH) out.push(rows.slice(i, i + BATCH));
  return out;
}

/**
 * Recalcule stock et prix des produits à partir de leurs lots, en lot.
 * Mêmes règles qu'à l'unité : seuls les écarts sont écrits et journalisés.
 */
async function refreshProductStocks(tx: Prisma.TransactionClient, productIds: string[], reviewer: string, now: Date) {
  for (const ids of batches(productIds)) {
    const products = await tx.product.findMany({
      where: { id: { in: ids } },
      select: {
        id: true, price: true,
        inventory: { select: { id: true, quantity: true } },
        lots: { select: { quantity: true, price: true, isEnabled: true } },
      },
    });

    const prices: { id: string; price: number }[] = [];
    const stocks: { id: string; quantity: number }[] = [];
    const movements: Prisma.InventoryMovementCreateManyInput[] = [];
    const missing: Prisma.InventoryCreateManyInput[] = [];
    for (const product of products) {
      const priced = product.lots.filter((lot) => lot.price > 0);
      const saleable = priced.filter((lot) => lot.isEnabled && lot.quantity > 0);
      const pool = saleable.length ? saleable : priced;
      const price = pool.length ? Math.min(...pool.map((lot) => lot.price)) : product.price;
      if (price !== product.price) prices.push({ id: product.id, price });

      const total = product.lots.reduce((sum, lot) => sum + lot.quantity, 0);
      if (!product.inventory) {
        missing.push({ productId: product.id, quantity: total, lowStockThreshold: 15 });
      } else if (total !== product.inventory.quantity) {
        stocks.push({ id: product.inventory.id, quantity: total });
        movements.push({
          inventoryId: product.inventory.id,
          type: "set",
          delta: total - product.inventory.quantity,
          resultingQty: total,
          reason: "Synchronisation logiciel",
          note: reviewer,
        });
      }
    }

    if (prices.length) await tx.$executeRaw`
      UPDATE "Product" AS p SET "price" = r."price", "updatedAt" = ${now.toISOString()}::timestamp
      FROM jsonb_to_recordset(${JSON.stringify(prices)}::jsonb) AS r("id" text, "price" float8)
      WHERE p."id" = r."id"`;
    if (stocks.length) await tx.$executeRaw`
      UPDATE "Inventory" AS i SET "quantity" = r."quantity", "updatedAt" = ${now.toISOString()}::timestamp
      FROM jsonb_to_recordset(${JSON.stringify(stocks)}::jsonb) AS r("id" text, "quantity" int)
      WHERE i."id" = r."id"`;
    if (movements.length) await tx.inventoryMovement.createMany({ data: movements });
    if (missing.length) await tx.inventory.createMany({ data: missing });
  }
}

/** Attribue en lot les codes produit retrouvés (voir backfill.ts), sans écraser un code existant. */
export async function applyBackfills(tx: Prisma.TransactionClient, backfills: { productId: string; codeProduit: string }[], now = new Date()) {
  for (const rows of batches(backfills)) await tx.$executeRaw`
    UPDATE "Product" AS p SET "codeProduit" = r."codeProduit", "updatedAt" = ${now.toISOString()}::timestamp
    FROM jsonb_to_recordset(${JSON.stringify(rows)}::jsonb) AS r("productId" text, "codeProduit" text)
    WHERE p."id" = r."productId" AND p."codeProduit" IS NULL`;
}

/**
 * Écritures groupées : une requête par lot dépassait le délai de la
 * transaction (« Transaction not found ») sur un export de 7 500 lots.
 */
export async function applySyncPlan(
  tx: Prisma.TransactionClient,
  plan: SyncPlan,
  reviewer: string,
  now = new Date(),
): Promise<SyncApplyReport> {
  const updates: { id: string; lot: ErpLot }[] = [];
  const creates: Prisma.ProductLotCreateManyInput[] = [];
  const createdLots = new Map<string, ErpLot>();
  for (const update of plan.updates) {
    for (const { siteLotId, lot } of update.upserts) {
      if (siteLotId) {
        updates.push({ id: siteLotId, lot });
        continue;
      }
      const importKey = syncLotImportKey(update.codeProduit, lot);
      createdLots.set(importKey, lot);
      creates.push({
        importKey,
        fingerprint: lotFingerprint({ ...lot, codeProduit: update.codeProduit }),
        productId: update.productId,
        label: `Lot ${lot.lotNumber ?? "sans numéro"} · ${update.codeProduit}`,
        lotNumber: lot.lotNumber,
        barcode: lot.barcode,
        expiresAt: toDate(lot.expiresAt),
        price: lot.price,
        costPrice: lot.costPrice,
        quantity: lot.quantity,
        ...lotEligibility(lot, now),
        sourceData: { identity: { Code: update.codeProduit }, rows: [] },
        reviewedAt: now,
        reviewedBy: reviewer,
      });
    }
  }

  // Un lot synchronisé puis corrigé à la main (n°, date…) garde sa clé d'origine :
  // le recréer violerait l'unicité, on met donc à jour le lot existant.
  const existing = new Map<string, string>();
  for (const rows of batches(creates)) {
    const found = await tx.productLot.findMany({
      where: { importKey: { in: rows.map((row) => row.importKey) } },
      select: { id: true, importKey: true },
    });
    for (const lot of found) existing.set(lot.importKey, lot.id);
  }
  for (const [importKey, id] of existing) updates.push({ id, lot: createdLots.get(importKey)! });
  const newLots = creates.filter((row) => !existing.has(row.importKey));
  const reused = new Set(existing.values());
  const vanished = plan.updates.flatMap((update) => update.vanishedLotIds).filter((id) => !reused.has(id));

  for (const rows of batches(updates)) {
    const data = rows.map(({ id, lot }) => ({
      id, lotNumber: lot.lotNumber, barcode: lot.barcode, expiresAt: lot.expiresAt,
      price: lot.price, costPrice: lot.costPrice, quantity: lot.quantity, ...lotEligibility(lot, now),
    }));
    await tx.$executeRaw`
      UPDATE "ProductLot" AS l SET
        "lotNumber" = r."lotNumber", "barcode" = r."barcode", "expiresAt" = r."expiresAt",
        "price" = r."price", "costPrice" = r."costPrice", "quantity" = r."quantity",
        "isEnabled" = r."isEnabled", "reviewFlags" = r."reviewFlags",
        "reviewedAt" = ${now.toISOString()}::timestamp, "reviewedBy" = ${reviewer}, "updatedAt" = ${now.toISOString()}::timestamp
      FROM jsonb_to_recordset(${JSON.stringify(data)}::jsonb) AS r(
        "id" text, "lotNumber" text, "barcode" text, "expiresAt" date, "price" float8,
        "costPrice" float8, "quantity" int, "isEnabled" boolean, "reviewFlags" jsonb)
      WHERE l."id" = r."id"`;
  }
  for (const rows of batches(newLots)) await tx.productLot.createMany({ data: rows });
  for (const ids of batches(vanished)) await tx.productLot.updateMany({
    where: { id: { in: ids } },
    data: { quantity: 0, isEnabled: false, reviewedAt: now, reviewedBy: reviewer },
  });

  await refreshProductStocks(tx, plan.updates.map((update) => update.productId), reviewer, now);

  return {
    updatedProducts: plan.updates.length,
    lotsUpdated: updates.length,
    lotsCreated: newLots.length,
    lotsVanished: vanished.length,
    outOfStock: plan.outOfStock.length,
  };
}
