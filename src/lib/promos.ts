import { db } from "@/lib/db";

export interface ShippingOffer {
  id: string;
  name: string;
  minSubtotal: number;
  wilaya: string;
  active: boolean;
}

/** Is this order eligible for free shipping under the active offers? */
export function isFreeShipping(
  offers: Pick<ShippingOffer, "minSubtotal" | "wilaya">[],
  subtotal: number,
  wilaya: string,
): boolean {
  return offers.some(
    (o) =>
      subtotal >= o.minSubtotal &&
      (o.wilaya === "ALL" || o.wilaya.toLowerCase() === String(wilaya).toLowerCase()),
  );
}

/** Shared coupon evaluation (validate endpoint + order creation). */
export async function evaluateCoupon(code: string, subtotal: number, client: Pick<typeof db, "coupon"> = db): Promise<{
  valid: boolean;
  discount: number;
  error?: string;
  coupon?: { id: string; code: string; type: string; value: number };
}> {
  const coupon = await client.coupon.findUnique({
    where: { code: code.trim().toUpperCase() },
  });
  if (!coupon || !coupon.active)
    return { valid: false, discount: 0, error: "Code promo invalide" };
  if (coupon.expiresAt && coupon.expiresAt < new Date())
    return { valid: false, discount: 0, error: "Code promo expiré" };
  if (coupon.usageLimit != null && coupon.usedCount >= coupon.usageLimit)
    return { valid: false, discount: 0, error: "Code promo épuisé" };
  const discount =
    coupon.type === "percent"
      ? Math.min(Math.round((subtotal * Math.min(Math.max(coupon.value, 0), 100)) / 100), Math.round(subtotal))
      : Math.min(Math.round(coupon.value), Math.round(subtotal));
  return {
    valid: true,
    discount,
    coupon: { id: coupon.id, code: coupon.code, type: coupon.type, value: coupon.value },
  };
}
