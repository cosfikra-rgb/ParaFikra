/**
 * Lecture de l'export Excel du logiciel de la pharmacie (format Lots_filtre).
 *
 * Une ligne du fichier = un lot. Les colonnes attendues sont celles de
 * l'export réel : Code, Type, Produit, Référence, Lot, Date Péremp., Bloqué,
 * Qte, Cout Achat, Prix Vente, Code Barre Lot, Magasin, …
 *
 * Aucune écriture : ce module transforme le fichier en produits ERP
 * normalisés (voir sync-plan.ts) que le planificateur compare au site.
 */
import * as XLSX from "xlsx";
import { groupErpRows, type ErpLot, type ErpProduct } from "./sync-plan";

export type { ErpProduct, ErpLot };

export interface ErpParseResult {
  products: ErpProduct[];
  stats: {
    sourceRows: number;
    skippedRows: number;
    products: number;
    lots: number;
    totalQuantity: number;
  };
}

function clean(value: unknown): string {
  if (value === null || value === undefined) return "";
  return String(value).replace(/_x000D_/g, " ").split(/\s+/).join(" ").trim();
}

function toNumber(value: unknown): number {
  if (typeof value === "number") return value;
  const n = Number(clean(value).replace(/\s/g, "").replace(",", "."));
  return Number.isFinite(n) ? n : 0;
}

function toCode(value: unknown): string | null {
  if (typeof value === "number" && Number.isFinite(value)) return String(Math.trunc(value));
  const s = clean(value);
  if (!s) return null;
  // Le code produit est numérique dans le logiciel source ; on conserve la
  // forme canonique sans espaces ni zéros superflus en tête.
  return /^\d+$/.test(s) ? String(Number(s)) : s;
}

function toDateISO(value: unknown): string | null {
  if (value === null || value === undefined || value === "") return null;
  if (value instanceof Date && !Number.isNaN(value.getTime())) {
    return value.toISOString().slice(0, 10);
  }
  if (typeof value === "number" && value > 20000 && value < 80000) {
    // Numéro de série Excel.
    const parsed = XLSX.SSF.parse_date_code(value);
    if (parsed) {
      const mm = String(parsed.m).padStart(2, "0");
      const dd = String(parsed.d).padStart(2, "0");
      return `${parsed.y}-${mm}-${dd}`;
    }
    return null;
  }
  const s = clean(value);
  const fr = s.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/);
  if (fr) return `${fr[3]}-${fr[2].padStart(2, "0")}-${fr[1].padStart(2, "0")}`;
  const iso = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (iso) return `${iso[1]}-${iso[2]}-${iso[3]}`;
  return null;
}

function toBool(value: unknown): boolean {
  if (value === true) return true;
  const s = clean(value).toLowerCase();
  return s === "oui" || s === "true" || s === "1";
}

export function parseErpExport(buffer: Buffer | ArrayBuffer | Uint8Array): ErpParseResult {
  const workbook = XLSX.read(buffer, { type: "buffer", cellDates: true });
  const sheetName = workbook.SheetNames[0];
  if (!sheetName) throw new Error("Fichier Excel vide ou illisible");
  const sheet = workbook.Sheets[sheetName];
  const rawRows = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, {
    defval: null,
    raw: true,
  });

  const rows: (ErpLot & { codeProduit: string; name: string })[] = [];
  let skipped = 0;
  for (const raw of rawRows) {
    const codeProduit = toCode(raw["Code"]);
    const name = clean(raw["Produit"]);
    if (!codeProduit || !name) {
      skipped += 1;
      continue;
    }
    rows.push({
      codeProduit,
      name,
      lotNumber: clean(raw["Lot"]) || null,
      barcode: clean(raw["Code Barre Lot"]) || null,
      expiresAt: toDateISO(raw["Date Péremp."]),
      quantity: Math.max(0, Math.trunc(toNumber(raw["Qte"]))),
      price: toNumber(raw["Prix Vente"]),
      costPrice: toNumber(raw["Cout Achat"]),
      blocked: toBool(raw["Bloqué"]),
    });
  }

  const products = groupErpRows(rows);
  return {
    products,
    stats: {
      sourceRows: rawRows.length,
      skippedRows: skipped,
      products: products.length,
      lots: products.reduce((n, p) => n + p.lots.length, 0),
      totalQuantity: products.reduce(
        (n, p) => n + p.lots.reduce((m, lot) => m + lot.quantity, 0),
        0,
      ),
    },
  };
}
