"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";
import { trackMetaEvent, createMetaEventId } from "@/lib/meta/pixel";
import { logCartEvent } from "@/lib/store/cart-events";

export interface CartItem {
  productId: string;
  lotId?: string;
  lotLabel?: string;
  lotExpiresAt?: string | null;
  name: string;
  slug: string;
  image: string;
  price: number;
  categoryName?: string;
  brandName?: string;
  colorName?: string;
  colorHex?: string;
  sizeName?: string;
  customVariants?: Record<string, string>;
  quantity: number;
  maxStock: number;
}

interface CartState {
  items: CartItem[];
  isOpen: boolean;
  open: () => void;
  close: () => void;
  toggle: () => void;
  add: (item: Omit<CartItem, "quantity">, qty?: number) => void;
  remove: (productId: string, brandName?: string, colorName?: string, sizeName?: string, customVariants?: Record<string, string>, lotId?: string) => void;
  setQty: (productId: string, brandName: string | undefined, colorName: string | undefined, sizeName: string | undefined, customVariants: Record<string, string> | undefined, qty: number, lotId?: string) => void;
  clear: () => void;
  count: () => number;
  subtotal: () => number;
}

export const useCart = create<CartState>()(
  persist(
    (set, get) => ({
      items: [],
      isOpen: false,
      open: () => set({ isOpen: true }),
      close: () => set({ isOpen: false }),
      toggle: () => set((s) => ({ isOpen: !s.isOpen })),
      add: (item, qty = 1) => {
        const items = [...get().items];
        const idx = items.findIndex(
          (i) => i.productId === item.productId && i.lotId === item.lotId && i.brandName === item.brandName && i.colorName === item.colorName && i.sizeName === item.sizeName && variantKey(i.customVariants) === variantKey(item.customVariants),
        );
        let addedQuantity = qty;
        if (idx >= 0) {
          const previousQuantity = items[idx].quantity;
          items[idx] = { ...items[idx], ...item, quantity: Math.min(item.maxStock, items[idx].quantity + qty) };
          addedQuantity = items[idx].quantity - previousQuantity;
        } else {
          items.push({ ...item, quantity: Math.min(item.maxStock, qty) });
        }
        set({ items, isOpen: true });
        if (addedQuantity > 0) {
          const eventId = createMetaEventId("atc");
          logCartEvent({
            eventId,
            productId: item.productId,
            productName: item.name,
            brandName: item.brandName,
            quantity: addedQuantity,
            unitPrice: item.price,
          });
          trackMetaEvent("AddToCart", {
            content_ids: [item.productId],
            content_name: item.name,
            content_category: item.categoryName,
            content_type: "product",
            contents: [{ id: item.productId, quantity: addedQuantity, item_price: item.price }],
            value: item.price * addedQuantity,
            currency: "DZD",
          }, { eventId });
        }
      },
      remove: (productId, brandName, colorName, sizeName, customVariants, lotId) =>
        set({
          items: get().items.filter(
            (i) => !(i.productId === productId && i.lotId === lotId && i.brandName === brandName && i.colorName === colorName && i.sizeName === sizeName && variantKey(i.customVariants) === variantKey(customVariants)),
          ),
        }),
      setQty: (productId, brandName, colorName, sizeName, customVariants, qty, lotId) =>
        set({
          items: get()
            .items.map((i) => {
              if (i.productId === productId && i.lotId === lotId && i.brandName === brandName && i.colorName === colorName && i.sizeName === sizeName && variantKey(i.customVariants) === variantKey(customVariants)) {
                return {
                  ...i,
                  quantity: Math.max(0, Math.min(i.maxStock, qty)),
                };
              }
              return i;
            })
            .filter((i) => i.quantity > 0),
        }),
      clear: () => set({ items: [] }),
      count: () => get().items.reduce((s, i) => s + i.quantity, 0),
      subtotal: () =>
        get().items.reduce((s, i) => s + i.price * i.quantity, 0),
    }),
    { name: "pharma-dz-cart" },
  ),
);

function variantKey(value?: Record<string, string>) {
  if (!value) return "";
  return JSON.stringify(Object.entries(value).sort(([a], [b]) => a.localeCompare(b)));
}
