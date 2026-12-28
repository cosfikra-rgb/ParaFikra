import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { requireStaff } from "@/lib/auth/roles";
import { parseErpExport } from "@/lib/catalog/erp";
import { planSync, type SiteProduct } from "@/lib/catalog/sync-plan";
import { applyBackfills, applySyncPlan } from "@/lib/catalog/sync-apply";
import { computeBackfills } from "@/lib/catalog/backfill";
import type { ErpProduct } from "@/lib/catalog/erp";

export const maxDuration = 300;

/**
 * POST /api/admin/lots/sync — synchronisation des lots avec le logiciel.
 *
 * Corps : multipart/form-data { file: <export .xlsx>, mode: "preview" | "apply" }
 *  - preview : calcule et renvoie le plan, n'écrit rien.
 *  - apply   : applique le plan dans une transaction sérialisable.
 *
 * Règles : correspondance par CODE PRODUIT ; quantité totale 0 → rupture de stock ;
 * produit inconnu du site → ignoré (jamais créé) ; produit du site absent
 * de l'export → intact.
 *
 * Backfill : les produits importés avant l'existence de la colonne
 * codeProduit sont retrouvés par couches (voir lib/catalog/backfill.ts) :
 * 1) Code stocké dans ProductLot.sourceData.identity, 2) nom normalisé
 * égal à un produit de l'export, 3) pont code-barres lot ↔ export.
 * Un seul code distinct par produit, sans conflit avec un code déjà
 * attribué, sinon le produit est signalé (conflits) et laissé de côté.
 */

async function buildSiteState(erpProducts: ErpProduct[]) {
  const [coded, uncoded] = await Promise.all([
    db.product.findMany({
      where: { codeProduit: { not: null } },
      include: { lots: true },
    }),
    db.product.findMany({
      where: { codeProduit: null, importKey: { not: null } },
      include: { lots: true },
    }),
  ]);

  const taken = new Set(coded.map((p) => p.codeProduit!));
  const { backfills, conflicts } = computeBackfills(
    uncoded.map((p) => ({ id: p.id, name: p.name, lots: p.lots })),
    erpProducts,
    taken,
  );

  const backfillById = new Map(backfills.map((b) => [b.productId, b.codeProduit]));
  const siteProducts: SiteProduct[] = [...coded, ...uncoded]
    .filter((p) => p.codeProduit || backfillById.has(p.id))
    .map((p) => ({
      id: p.id,
      codeProduit: p.codeProduit ?? backfillById.get(p.id)!,
      name: p.name,
      lots: p.lots.map((lot) => ({
        id: lot.id,
        lotNumber: lot.lotNumber,
        barcode: lot.barcode,
        expiresAt: lot.expiresAt ? lot.expiresAt.toISOString().slice(0, 10) : null,
        quantity: lot.quantity,
        isEnabled: lot.isEnabled,
      })),
    }));

  return { siteProducts, backfills, conflicts };
}

export async function POST(req: Request) {
  const { error, status, session } = await requireStaff(["admin"]);
  if (error) return NextResponse.json({ error }, { status });

  const form = await req.formData().catch(() => null);
  const file = form?.get("file");
  const mode = form?.get("mode") === "apply" ? "apply" : "preview";
  if (!(file instanceof File)) {
    return NextResponse.json({ error: "Fichier Excel manquant" }, { status: 400 });
  }

  let parsed;
  try {
    parsed = parseErpExport(Buffer.from(await file.arrayBuffer()));
  } catch (e: any) {
    return NextResponse.json({ error: `Lecture du fichier impossible : ${e.message}` }, { status: 400 });
  }

  const { siteProducts, backfills, conflicts } = await buildSiteState(parsed.products);
  const plan = planSync(parsed.products, siteProducts);

  const payload = {
    parse: parsed.stats,
    backfills: { count: backfills.length, items: backfills.slice(0, 200), conflicts },
    plan: {
      totals: plan.totals,
      updates: plan.updates.map((u) => ({
        codeProduit: u.codeProduit,
        newLots: u.upserts.filter((x) => !x.siteLotId).length,
        updatedLots: u.upserts.filter((x) => x.siteLotId).length,
        vanishedLots: u.vanishedLotIds.length,
        newTotalQuantity: u.newTotalQuantity,
      })),
      outOfStock: plan.outOfStock,
      ignored: plan.ignored.slice(0, 300),
      absentFromExport: plan.absentFromExport.slice(0, 300),
    },
  };

  if (mode === "preview") {
    return NextResponse.json({ mode, ...payload });
  }

  try {
    const report = await db.$transaction(
      async (tx) => {
        await applyBackfills(tx, backfills);
        return applySyncPlan(tx, plan, session!.userId);
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable, timeout: 120_000, maxWait: 20_000 },
    );
    return NextResponse.json({ mode, ...payload, report });
  } catch (e: any) {
    console.error("Lots sync failed", e);
    // 40001 = conflit de sérialisation remonté par une requête SQL brute.
    const conflict = e.code === "P2034" || e.meta?.code === "40001";
    const timedOut = e.code === "P2028" || /Transaction (API error|not found|already closed)/i.test(e.message ?? "");
    return NextResponse.json(
      {
        error: conflict
          ? "Une commande a modifié le stock pendant la synchronisation. Rien n'a été changé, réessayez."
          : timedOut
            ? "La synchronisation a pris trop de temps. Rien n'a été changé, réessayez."
            : e.message,
      },
      { status: 409 },
    );
  }
}
