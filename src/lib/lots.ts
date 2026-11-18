import type { ProductLot } from "./types";

/**
 * Parses an expiry date into a timestamp in milliseconds.
 * Returns null if missing or invalid.
 */
export function parseLotExpiry(expiresAt?: string | Date | null): number | null {
  if (!expiresAt) return null;
  const time = new Date(expiresAt).getTime();
  return Number.isNaN(time) ? null : time;
}

/**
 * Compares two lots to sort newest first:
 * 1. In-stock / saleable lots (quantity > 0, price > 0) come before depleted lots.
 * 2. If both have valid expiry dates, later expiry date comes first.
 * 3. Lots with expiry dates come before lots without expiry dates.
 * 4. If neither has an expiry date, preserve / place later lot first.
 */
export function compareLotsNewestFirst(a: ProductLot, b: ProductLot): number {
  const aSaleable = (a.quantity ?? 0) > 0 && (a.price ?? 0) > 0;
  const bSaleable = (b.quantity ?? 0) > 0 && (b.price ?? 0) > 0;

  if (aSaleable && !bSaleable) return -1;
  if (!aSaleable && bSaleable) return 1;

  const aTime = parseLotExpiry(a.expiresAt);
  const bTime = parseLotExpiry(b.expiresAt);

  if (aTime !== null && bTime !== null) {
    if (bTime !== aTime) return bTime - aTime;
    return 0;
  }
  if (aTime !== null && bTime === null) return -1;
  if (aTime === null && bTime !== null) return 1;

  return 0;
}

/**
 * Sorts lots so the newest saleable lot appears first.
 */
export function sortLotsByNewest(lots?: ProductLot[] | null): ProductLot[] {
  if (!lots || lots.length === 0) return [];
  // Stable sort: keep original index as tie-breaker (preferring later in list)
  return [...lots].map((lot, index) => ({ lot, index })).sort((a, b) => {
    const diff = compareLotsNewestFirst(a.lot, b.lot);
    if (diff !== 0) return diff;
    return b.index - a.index; // Later lot in original array takes precedence
  }).map(({ lot }) => lot);
}

/**
 * Finds the newest lot among the provided lots.
 *
 * Rules:
 * 1. Prioritize saleable lots (quantity > 0, price > 0) if any exist; otherwise consider all lots.
 * 2. If lots have valid `expiresAt` dates, the lot with the latest expiry date is chosen.
 * 3. Lots with valid expiry dates take precedence over lots without expiry dates.
 * 4. If neither has an expiry date, or if expiry dates are identical, the latest lot
 *    (most recently added / higher index) is chosen.
 * 5. Handles all edge cases: 0 lots, 1 lot, undefined/null, multiple lots with or without dates.
 */
export function getNewestLot(lots?: ProductLot[] | null): ProductLot | undefined {
  if (!lots || lots.length === 0) return undefined;
  const sorted = sortLotsByNewest(lots);
  return sorted[0];
}

/**
 * Returns the ID of the newest saleable lot, or an empty string if none exist.
 */
export function getDefaultLotId(lots?: ProductLot[] | null): string {
  return getNewestLot(lots)?.id ?? "";
}
