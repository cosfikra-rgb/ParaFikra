import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { requireStaff } from "@/lib/auth/roles";
import { parseErpExport } from "@/lib/catalog/erp";
import { planSync, type SiteProduct } from "@/lib/catalog/sync-plan";
import { applySyncPlan } from "@/lib/catalog/sync-apply";

/**
 * POST /api/admin/lots/sync — synchronisation des lots avec le logiciel.
 *
 * Corps : multipart/form-data { file: <export .xlsx>, mode: "preview" | "apply" }
 *  - preview : calcule et renvoie le plan, n'écrit rien.
 *  - apply   : applique le plan dans une transaction sérialisable.
 *
 * Règles : correspondance par CODE PRODUIT ; quantité totale 0 → retrait ;
 * produit inconnu du site → ignoré (jamais créé) ; produit du site absent
 * de l'export → intact.
 *
 * Backfill : les produits importés avant l'existence de la colonne
 * codeProduit sont retrouvés via le Code stocké dans
 * ProductLot.sourceData.identity (un seul code distinct par produit,
 * sans conflit, sinon le produit est signalé et laissé de côté).
 */

function extractSourceCodes(lots: { sourceData: unknown }[]): Set<string> {
  const codes = new Set<string>();
  for (const lot of lots) {
    const data = lot.sourceData as any;
    const code = data?.identity?.Code;
    if (code !== null && code !== undefined && String(code).trim() !== "") {
      const s = String(code).trim();
      codes.add(/^\d+$/.test(s) ? String(Number(s)) : s);
    }
  }
  return codes;
}

async function buildSiteState() {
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
  const backfills: { productId: string; codeProduit: string; name: string }[] = [];
  const conflicts: { productId: string; name: string; codes: string[] }[] = [];
  const claimed = new Map<string, string>();

  for (const product of uncoded) {
    const codes = extractSourceCodes(product.lots);
    if (codes.size !== 1) {
      if (codes.size > 1) {
        conflicts.push({ productId: product.id, name: product.name, codes: [...codes] });
      }
      continue;
    }
    const [code] = [...codes];
    if (taken.has(code) || claimed.has(code)) {
      conflicts.push({ productId: product.id, name: product.name, codes: [code] });
      continue;
    }
    claimed.set(code, product.id);
    backfills.push({ productId: product.id, codeProduit: code, name: product.name });
  }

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

  const { siteProducts, backfills, conflicts } = await buildSiteState();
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
      removals: plan.removals,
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
        for (const backfill of backfills) {
          await tx.product.updateMany({
            where: { id: backfill.productId, codeProduit: null },
            data: { codeProduit: backfill.codeProduit },
          });
        }
        return applySyncPlan(tx, plan, session!.userId);
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable, timeout: 120_000, maxWait: 20_000 },
    );
    return NextResponse.json({ mode, ...payload, report });
  } catch (e: any) {
    return NextResponse.json(
      { error: e.code === "P2034" ? "Stock modifié simultanément. Réessayez." : e.message },
      { status: 409 },
    );
  }
}
