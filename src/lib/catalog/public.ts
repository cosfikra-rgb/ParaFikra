import type { Prisma } from "@prisma/client";

export function catalogDay(now = new Date()) {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Algiers", year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
}

export function saleableLotWhere(now = new Date()): Prisma.ProductLotWhereInput {
  const today = new Date(`${catalogDay(now)}T00:00:00.000Z`);
  return { isEnabled: true, quantity: { gt: 0 }, price: { gt: 0 }, OR: [{ expiresAt: null }, { expiresAt: { gte: today } }] };
}

export function publishedProductWhere(now = new Date()): Prisma.ProductWhereInput {
  return { publicationStatus: "published", OR: [{ importKey: null }, { lots: { some: saleableLotWhere(now) } }] };
}

export function isSaleableLot(lot: { isEnabled: boolean; quantity: number; price: number; expiresAt: Date | string | null }, now = new Date()) {
  const expiry = lot.expiresAt ? new Date(lot.expiresAt).toISOString().slice(0, 10) : null;
  return lot.isEnabled && lot.quantity > 0 && lot.price > 0 && (!expiry || expiry >= catalogDay(now));
}

/** All storefront boundaries use this projection, including server-rendered props. */
export function publicProduct(product: any, now = new Date()) {
  const { costPrice, importKey, importFingerprint, reviewFlags, lots: rawLots, ...safe } = product;
  const lotManaged = !!importKey || !!rawLots?.length;
  const lots = (rawLots ?? []).filter((lot: any) => isSaleableLot(lot, now)).map((lot: any) => ({
    id: lot.id, label: lot.label, lotNumber: lot.lotNumber, expiresAt: lot.expiresAt,
    price: lot.price, quantity: lot.quantity,
  }));
  return {
    ...safe, lotManaged, lots,
    ...(lotManaged ? { price: lots.length ? Math.min(...lots.map((lot: any) => lot.price)) : (Number(safe.price) > 0 ? Number(safe.price) : 0),
      compareAtPrice: null, inventory: safe.inventory ? { ...safe.inventory, quantity: lots.reduce((sum: number, lot: any) => sum + lot.quantity, 0) } : null } : {}),
  };
}
