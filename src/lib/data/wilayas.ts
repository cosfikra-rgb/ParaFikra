/**
 * Algeria — 58 wilayas + 1541 communes (baladiyate).
 * Source: Open Admin Data (openadmindata.org/dz) — CC-BY-4.0,
 * via open-admin-data/algeria-administrative-divisions (hierarchy.json).
 * Delivery prices below are ESTIMATES (shared base table) — replace them
 * per carrier in Admin → Livraison, or connect the Yalidine API for live fees.
 */

import divisions from "./algeria-divisions.json";

export interface Wilaya {
  code: number; // 1..58
  name: string;
  nameAr: string;
  communes: string[];
}

export const WILAYAS: Wilaya[] = divisions as Wilaya[];

// Legacy spellings kept as aliases so old orders / inputs still resolve.
const WILAYA_ALIASES: Record<string, string> = {
  "bordj bou arréridj": "Bordj Bou Arreridj",
  "el m'ghair": "El Meghaier",
  "el meniaa": "El Menia",
};

function normalize(s: string): string {
  return s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/['’`]/g, "")
    .trim();
}
/** Realistic delivery pricing per wilaya (home / stopdesk) in DZD. */
const PRICE_SEED: Record<number, [number, number]> = {
  16: [400, 250], // Alger
  31: [600, 350], // Oran
  25: [650, 400], // Constantine
  6: [650, 400], // Béjaïa
  23: [650, 400], // Annaba
  9: [450, 300], // Blida
  35: [450, 300], // Boumerdès
  19: [600, 380], // Sétif
  15: [600, 380], // Tizi Ouzou
  5: [700, 420], // Batna
};

export function getDeliveryFee(wilayaCode: number): { home: number; stopdesk: number } {
  const seed = PRICE_SEED[wilayaCode];
  if (seed) return { home: seed[0], stopdesk: seed[1] };
  // Tiered pricing based on distance from center (north cheaper, south pricier)
  const isSouth = [1, 8, 11, 30, 33, 37, 47, 49, 50, 52, 53, 54, 58].includes(wilayaCode);
  const isEast = [4, 5, 18, 21, 24, 40, 41].includes(wilayaCode);
  if (isSouth) return { home: 1000, stopdesk: 700 };
  if (isEast) return { home: 750, stopdesk: 450 };
  return { home: 650, stopdesk: 400 };
}

export function findWilaya(name: string): Wilaya | undefined {
  const raw = (name ?? "").toLowerCase().trim();
  const aliased = WILAYA_ALIASES[raw] ?? name;
  const norm = normalize(aliased);
  return WILAYAS.find((w) => normalize(w.name) === norm);
}

export function findWilayaByCode(code: number): Wilaya | undefined {
  return WILAYAS.find((w) => w.code === code);
}
