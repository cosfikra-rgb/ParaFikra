/**
 * Récupération du code produit des produits déjà en base.
 *
 * Les produits importés avant l'existence de la colonne `codeProduit`
 * n'ont pas de code. On le reconstitue, sans jamais deviner, par couches :
 *  1. le Code stocké dans `ProductLot.sourceData.identity` (si l'import
 *     d'origine l'avait conservé) — un seul code distinct par produit ;
 *  2. le NOM exact normalisé : le fichier du logiciel et le site partagent
 *     les mêmes noms (l'import d'origine est clé par nom) et, dans
 *     l'export, un nom normalisé correspond à un seul code ;
 *  3. le pont par codes-barres de lots : un code-barres de lot présent à
 *     la fois dans les lots du site et dans les lignes du fichier désigne
 *     un seul code produit.
 * Toute ambiguïté (plusieurs candidats, code déjà pris) → le produit est
 * signalé en conflit et laissé de côté : il pourra être rattaché à la main
 * via le champ « Code produit » du formulaire de modification.
 */
import type { ErpProduct } from "./sync-plan";

export interface BackfillCandidateProduct {
  id: string;
  name: string;
  lots: { barcode: string | null; sourceData: unknown }[];
}

export interface BackfillResult {
  backfills: { productId: string; codeProduit: string; name: string; via: string }[];
  conflicts: { productId: string; name: string; codes: string[] }[];
}

/** Même nettoyage que prepare.py (clean + casefold). */
export function normalizeProductName(value: string): string {
  return value
    .normalize("NFC")
    .replace(/_x000D_/g, " ")
    .split(/\s+/)
    .join(" ")
    .trim()
    .toLowerCase();
}

function canonicalCode(value: unknown): string | null {
  if (value === null || value === undefined || String(value).trim() === "") return null;
  const s = String(value).trim();
  return /^\d+$/.test(s) ? String(Number(s)) : s;
}

function identityCodes(lots: { sourceData: unknown }[]): Set<string> {
  const codes = new Set<string>();
  for (const lot of lots) {
    const code = canonicalCode((lot.sourceData as any)?.identity?.Code);
    if (code) codes.add(code);
  }
  return codes;
}

export function computeBackfills(
  candidates: BackfillCandidateProduct[],
  erpProducts: ErpProduct[],
  takenCodes: Set<string>,
): BackfillResult {
  // Index du fichier : nom normalisé → code (uniquement si unique),
  // code-barres de lot → codes.
  const nameToCodes = new Map<string, Set<string>>();
  const barcodeToCodes = new Map<string, Set<string>>();
  for (const erp of erpProducts) {
    const key = normalizeProductName(erp.name);
    if (!nameToCodes.has(key)) nameToCodes.set(key, new Set());
    nameToCodes.get(key)!.add(erp.codeProduit);
    for (const lot of erp.lots) {
      if (!lot.barcode) continue;
      if (!barcodeToCodes.has(lot.barcode)) barcodeToCodes.set(lot.barcode, new Set());
      barcodeToCodes.get(lot.barcode)!.add(erp.codeProduit);
    }
  }

  const backfills: BackfillResult["backfills"] = [];
  const conflicts: BackfillResult["conflicts"] = [];
  const claimed = new Map<string, string>();

  for (const product of candidates) {
    const possible = new Set<string>();
    let via = "";

    const fromIdentity = identityCodes(product.lots);
    if (fromIdentity.size === 1) {
      possible.add([...fromIdentity][0]);
      via = "sourceData";
    } else if (fromIdentity.size > 1) {
      conflicts.push({ productId: product.id, name: product.name, codes: [...fromIdentity] });
      continue;
    }

    if (possible.size === 0) {
      const byName = nameToCodes.get(normalizeProductName(product.name));
      if (byName && byName.size === 1) {
        possible.add([...byName][0]);
        via = "nom";
      }
    }

    if (possible.size === 0) {
      const byBarcode = new Set<string>();
      for (const lot of product.lots) {
        if (!lot.barcode) continue;
        for (const code of barcodeToCodes.get(lot.barcode) ?? []) byBarcode.add(code);
      }
      if (byBarcode.size === 1) {
        possible.add([...byBarcode][0]);
        via = "code-barres";
      } else if (byBarcode.size > 1) {
        conflicts.push({ productId: product.id, name: product.name, codes: [...byBarcode] });
        continue;
      }
    }

    if (possible.size !== 1) continue; // aucun candidat : produit laissé de côté
    const [code] = [...possible];
    if (takenCodes.has(code) || claimed.has(code)) {
      conflicts.push({ productId: product.id, name: product.name, codes: [code] });
      continue;
    }
    claimed.set(code, product.id);
    backfills.push({ productId: product.id, codeProduit: code, name: product.name, via });
  }

  return { backfills, conflicts };
}
