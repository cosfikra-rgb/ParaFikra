/**
 * Planificateur de synchronisation des lots (logique pure, sans base de données).
 *
 * Règles métier du client (confirmées le 09/11/2026) :
 *  1. La clé de correspondance est le CODE PRODUIT.
 *  2. Produit connu dont la quantité totale (somme des lots) tombe à 0
 *     → le produit RESTE sur le site, en rupture de stock (modifié le
 *     24/12/2026 ; auparavant il était retiré). Il redevient commandable
 *     dès qu'un export contient à nouveau du stock.
 *  3. Produit présent dans l'export mais ABSENT du site → IGNORÉ
 *     (jamais créé, jamais mis en staging).
 *  4. Produit du site absent de l'export → laissé intact (simplement listé).
 *
 * Ce module ne fait que CALCULER le plan. L'application en base est dans
 * `sync-apply.ts`. Toute la logique de décision est ici pour être testable.
 */

export interface ErpLot {
  /** Numéro de lot tel qu'exporté (null si la ligne n'en a pas). */
  lotNumber: string | null;
  /** Code Barre Lot. */
  barcode: string | null;
  /** Date de péremption ISO (yyyy-mm-dd) ou null. */
  expiresAt: string | null;
  quantity: number;
  price: number;
  costPrice: number;
  /** Ligne marquée « Bloqué » dans le logiciel source. */
  blocked: boolean;
}

export interface ErpProduct {
  codeProduit: string;
  name: string;
  lots: ErpLot[];
}

export interface SiteLot {
  id: string;
  lotNumber: string | null;
  barcode: string | null;
  expiresAt: string | null;
  quantity: number;
  isEnabled: boolean;
}

export interface SiteProduct {
  id: string;
  codeProduit: string | null;
  name: string;
  lots: SiteLot[];
}

export interface LotUpsert {
  /** Lot du site à mettre à jour (null = nouveau lot pour un produit connu). */
  siteLotId: string | null;
  lot: ErpLot;
}

export interface ProductUpdate {
  productId: string;
  codeProduit: string;
  upserts: LotUpsert[];
  /** Lots du site absents de l'export : quantité ramenée à 0 et lot désactivé. */
  vanishedLotIds: string[];
  newTotalQuantity: number;
}

export interface OutOfStockProduct {
  productId: string;
  codeProduit: string;
  name: string;
}

export interface IgnoredProduct {
  codeProduit: string;
  name: string;
  totalQuantity: number;
}

export interface SyncPlan {
  updates: ProductUpdate[];
  /** Produits à zéro dans l'export : conservés, en rupture (aussi présents dans updates). */
  outOfStock: OutOfStockProduct[];
  ignored: IgnoredProduct[];
  /** Produits du site absents de l'export : intacts, listés pour visibilité. */
  absentFromExport: { productId: string; codeProduit: string | null; name: string }[];
  totals: {
    erpProducts: number;
    erpLots: number;
    matched: number;
    updatedLots: number;
    newLots: number;
    vanishedLots: number;
    outOfStock: number;
    ignored: number;
    absent: number;
  };
}

/** Clé naturelle d'un lot à l'intérieur d'un produit. */
export function lotNaturalKey(lot: {
  lotNumber: string | null;
  barcode: string | null;
  expiresAt: string | null;
}): string {
  return [lot.lotNumber ?? "", lot.barcode ?? "", lot.expiresAt ?? ""].join("|");
}

/**
 * Regroupe les lignes brutes de l'export (une ligne = un lot) par code produit,
 * puis par clé naturelle de lot, en sommant les quantités des lignes qui
 * partagent la même identité de lot.
 */
export function groupErpRows(
  rows: (ErpLot & { codeProduit: string; name: string })[],
): ErpProduct[] {
  const byCode = new Map<string, ErpProduct & { lotMap: Map<string, ErpLot> }>();
  for (const row of rows) {
    let product = byCode.get(row.codeProduit);
    if (!product) {
      product = {
        codeProduit: row.codeProduit,
        name: row.name,
        lots: [],
        lotMap: new Map(),
      };
      byCode.set(row.codeProduit, product);
    }
    const key = lotNaturalKey(row);
    const existing = product.lotMap.get(key);
    if (existing) {
      existing.quantity += row.quantity;
    } else {
      const lot: ErpLot = {
        lotNumber: row.lotNumber,
        barcode: row.barcode,
        expiresAt: row.expiresAt,
        quantity: row.quantity,
        price: row.price,
        costPrice: row.costPrice,
        blocked: row.blocked,
      };
      product.lotMap.set(key, lot);
      product.lots.push(lot);
    }
  }
  return [...byCode.values()].map(({ lotMap: _lotMap, ...p }) => p);
}

export function planSync(erpProducts: ErpProduct[], siteProducts: SiteProduct[]): SyncPlan {
  const siteByCode = new Map<string, SiteProduct>();
  for (const product of siteProducts) {
    if (product.codeProduit) siteByCode.set(product.codeProduit, product);
  }

  const updates: ProductUpdate[] = [];
  const outOfStock: OutOfStockProduct[] = [];
  const ignored: IgnoredProduct[] = [];
  const matchedSiteIds = new Set<string>();
  let updatedLots = 0;
  let newLots = 0;
  let vanishedLots = 0;

  for (const erp of erpProducts) {
    const total = erp.lots.reduce((sum, lot) => sum + lot.quantity, 0);
    const site = siteByCode.get(erp.codeProduit);

    // Règle 3 : inconnu du site → ignoré, quoi qu'il arrive.
    if (!site) {
      ignored.push({ codeProduit: erp.codeProduit, name: erp.name, totalQuantity: total });
      continue;
    }
    matchedSiteIds.add(site.id);

    // Règle 2 : quantité totale à zéro → conservé, en rupture de stock.
    if (total <= 0) {
      outOfStock.push({ productId: site.id, codeProduit: erp.codeProduit, name: site.name });
    }

    // Règle 1 : produit connu → mise à jour de ses lots.
    const siteLotByKey = new Map(site.lots.map((lot) => [lotNaturalKey(lot), lot]));
    const erpKeys = new Set(erp.lots.map((lot) => lotNaturalKey(lot)));
    const upserts: LotUpsert[] = erp.lots.map((lot) => {
      const match = siteLotByKey.get(lotNaturalKey(lot));
      if (match) updatedLots += 1;
      else newLots += 1;
      return { siteLotId: match?.id ?? null, lot };
    });
    const vanishedLotIds = site.lots
      .filter((lot) => !erpKeys.has(lotNaturalKey(lot)))
      .map((lot) => lot.id);
    vanishedLots += vanishedLotIds.length;

    updates.push({
      productId: site.id,
      codeProduit: erp.codeProduit,
      upserts,
      vanishedLotIds,
      newTotalQuantity: total,
    });
  }

  // Règle 4 : produits du site absents de l'export → intacts.
  const absentFromExport = siteProducts
    .filter((p) => !matchedSiteIds.has(p.id))
    .map((p) => ({ productId: p.id, codeProduit: p.codeProduit, name: p.name }));

  return {
    updates,
    outOfStock,
    ignored,
    absentFromExport,
    totals: {
      erpProducts: erpProducts.length,
      erpLots: erpProducts.reduce((n, p) => n + p.lots.length, 0),
      matched: matchedSiteIds.size,
      updatedLots,
      newLots,
      vanishedLots,
      outOfStock: outOfStock.length,
      ignored: ignored.length,
      absent: absentFromExport.length,
    },
  };
}
