import type { Product } from "@/lib/types";
import type { CartItem } from "@/lib/store/cart";
import { getNewestLot } from "@/lib/lots";

type QuickItem = Pick<CartItem, "price" | "maxStock"> & Partial<CartItem>;
export type QuickChoice = { status: "ready"; item: QuickItem } | { status: "choose" } | { status: "out" };

/**
 * Ce qu'on peut mettre au panier depuis une carte produit, sans passer par la fiche.
 * "choose" dès que le client a un vrai choix à faire : plusieurs variantes, ou des lots à prix différents.
 * Lots au même prix : on prend celui que la fiche présélectionne (péremption la plus lointaine).
 */
export function getQuickChoice(product: Product): QuickChoice {
  const lots = product.lots ?? [];
  if (product.lotManaged && !lots.length) return { status: "out" };
  const groups = product.variantGroups ?? [];
  const dimensions = [product.brands ?? [], product.colors ?? [], product.sizes ?? [], ...groups.map((group) => group.options)];
  if (dimensions.some((options) => options.length > 1) || groups.some((group) => !group.options.length)) return { status: "choose" };
  if (product.lotManaged && new Set(lots.map((lot) => lot.price)).size > 1) return { status: "choose" };

  const lot = product.lotManaged ? getNewestLot(lots) : undefined;
  const maxStock = Math.min(
    product.lotManaged ? lot?.quantity ?? 0 : product.inventory?.quantity ?? 0,
    ...dimensions.flatMap((options) => options.map((option) => option.stock)),
  );
  if (maxStock <= 0) return { status: "out" };
  return {
    status: "ready",
    item: {
      price: lot?.price ?? product.price,
      maxStock,
      lotId: lot?.id,
      lotLabel: lot?.label,
      lotExpiresAt: lot?.expiresAt,
      brandName: product.brands?.[0]?.name,
      colorName: product.colors?.[0]?.name,
      colorHex: product.colors?.[0]?.hex,
      sizeName: product.sizes?.[0]?.name,
      customVariants: Object.fromEntries(groups.map((group) => [group.name, group.options[0].name])),
    },
  };
}
