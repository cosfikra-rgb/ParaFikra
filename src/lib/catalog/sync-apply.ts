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
 * Retrait d'un produit à quantité zéro (règle client) :
 *  - sans aucune ligne de commande → suppression réelle du produit
 *    (cascade : lots, inventaire, images, variantes) ;
 *  - avec un historique de commandes → archivage + lots désactivés +
 *    stock à zéro (la suppression casserait l'historique), signalé
 *    comme « archived » dans le rapport.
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
  removedDeleted: number;
  removedArchived: number;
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

async function refreshProductStock(
  tx: Prisma.TransactionClient,
  productId: string,
  reviewer: string,
) {
  const lots = await tx.productLot.findMany({ where: { productId } });
  const total = lots.reduce((sum, lot) => sum + lot.quantity, 0);
  const saleable = lots.filter(
    (lot) => lot.isEnabled && lot.quantity > 0 && lot.price > 0,
  );
  const priced = lots.filter((lot) => lot.price > 0);
  const pricePool = saleable.length ? saleable : priced;
  if (pricePool.length) {
    await tx.product.update({
      where: { id: productId },
      data: { price: Math.min(...pricePool.map((lot) => lot.price)) },
    });
  }
  const inventory = await tx.inventory.findUnique({ where: { productId } });
  if (inventory) {
    const delta = total - inventory.quantity;
    if (delta !== 0) {
      await tx.inventory.update({ where: { id: inventory.id }, data: { quantity: total } });
      await tx.inventoryMovement.create({
        data: {
          inventoryId: inventory.id,
          type: "set",
          delta,
          resultingQty: total,
          reason: "Synchronisation logiciel",
          note: reviewer,
        },
      });
    }
  } else {
    await tx.inventory.create({
      data: { productId, quantity: total, lowStockThreshold: 15 },
    });
  }
  return total;
}

export async function applySyncPlan(
  tx: Prisma.TransactionClient,
  plan: SyncPlan,
  reviewer: string,
  now = new Date(),
): Promise<SyncApplyReport> {
  const report: SyncApplyReport = {
    updatedProducts: 0,
    lotsUpdated: 0,
    lotsCreated: 0,
    lotsVanished: 0,
    removedDeleted: 0,
    removedArchived: 0,
  };

  for (const update of plan.updates) {
    for (const upsert of update.upserts) {
      const { isEnabled, reviewFlags } = lotEligibility(upsert.lot, now);
      if (upsert.siteLotId) {
        await tx.productLot.update({
          where: { id: upsert.siteLotId },
          data: {
            lotNumber: upsert.lot.lotNumber,
            barcode: upsert.lot.barcode,
            expiresAt: toDate(upsert.lot.expiresAt),
            price: upsert.lot.price,
            costPrice: upsert.lot.costPrice,
            quantity: upsert.lot.quantity,
            isEnabled,
            reviewFlags,
            reviewedAt: now,
            reviewedBy: reviewer,
          },
        });
        report.lotsUpdated += 1;
      } else {
        await tx.productLot.create({
          data: {
            importKey: syncLotImportKey(update.codeProduit, upsert.lot),
            fingerprint: lotFingerprint({ ...upsert.lot, codeProduit: update.codeProduit }),
            productId: update.productId,
            label: `Lot ${upsert.lot.lotNumber ?? "sans numéro"} · ${update.codeProduit}`,
            lotNumber: upsert.lot.lotNumber,
            barcode: upsert.lot.barcode,
            expiresAt: toDate(upsert.lot.expiresAt),
            price: upsert.lot.price,
            costPrice: upsert.lot.costPrice,
            quantity: upsert.lot.quantity,
            isEnabled,
            reviewFlags,
            sourceData: { identity: { Code: update.codeProduit }, rows: [] },
            reviewedAt: now,
            reviewedBy: reviewer,
          },
        });
        report.lotsCreated += 1;
      }
    }
    for (const lotId of update.vanishedLotIds) {
      await tx.productLot.update({
        where: { id: lotId },
        data: { quantity: 0, isEnabled: false, reviewedAt: now, reviewedBy: reviewer },
      });
      report.lotsVanished += 1;
    }
    await refreshProductStock(tx, update.productId, reviewer);
    report.updatedProducts += 1;
  }

  for (const removal of plan.removals) {
    const orderItems = await tx.orderItem.count({ where: { productId: removal.productId } });
    if (orderItems === 0) {
      await tx.product.delete({ where: { id: removal.productId } });
      report.removedDeleted += 1;
    } else {
      await tx.productLot.updateMany({
        where: { productId: removal.productId },
        data: { quantity: 0, isEnabled: false, reviewedAt: now, reviewedBy: reviewer },
      });
      await refreshProductStock(tx, removal.productId, reviewer);
      await tx.product.update({
        where: { id: removal.productId },
        data: { publicationStatus: "archived" },
      });
      report.removedArchived += 1;
    }
  }

  return report;
}
