"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";

export interface CartItem {
  productId: string;
  name: string;
  slug: string;
  image: string;
  price: number;
  brandName?: string;
  colorName?: string;
  colorHex?: string;
  sizeName?: string;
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
  remove: (productId: string, brandName?: string, colorName?: string, sizeName?: string) => void;
  setQty: (productId: string, brandName: string | undefined, colorName: string | undefined, sizeName: string | undefined, qty: number) => void;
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
          (i) => i.productId === item.productId && i.brandName === item.brandName && i.colorName === item.colorName && i.sizeName === item.sizeName,
        );
        if (idx >= 0) {
          items[idx].quantity = Math.min(items[idx].maxStock, items[idx].quantity + qty);
        } else {
          items.push({ ...item, quantity: qty });
        }
        set({ items, isOpen: true });
      },
      remove: (productId, brandName, colorName, sizeName) =>
        set({
          items: get().items.filter(
            (i) => !(i.productId === productId && i.brandName === brandName && i.colorName === colorName && i.sizeName === sizeName),
          ),
        }),
      setQty: (productId, brandName, colorName, sizeName, qty) =>
        set({
          items: get()
            .items.map((i) => {
              if (i.productId === productId && i.brandName === brandName && i.colorName === colorName && i.sizeName === sizeName) {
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
