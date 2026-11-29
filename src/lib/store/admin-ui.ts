"use client";

import { create } from "zustand";

export type AdminView =
  | "dashboard"
  | "inventory"
  | "lots"
  | "products"
  | "orders"
  | "carts"
  | "addtocart"
  | "delivery"
  | "meta"
  | "promos"
  | "affiliates"
  | "team"
  | "settings";

interface AdminUIState {
  /** Active sidebar view */
  view: AdminView;
  setView: (v: AdminView) => void;

  /** Mobile sidebar open */
  sidebarOpen: boolean;
  setSidebarOpen: (open: boolean) => void;

  /** Currently selected order id (for detail dialog) */
  selectedOrderId: string | null;
  openOrder: (id: string) => void;
  closeOrder: () => void;

  /** Currently selected product id (for edit dialog) */
  selectedProductId: string | null;
  openProductEdit: (id: string) => void;
  closeProductEdit: () => void;

  selectedLotProductId: string | null;
  openLotProductEdit: (id: string) => void;
  closeLotProductEdit: () => void;

  /** Product form open (create or edit) */
  productFormOpen: boolean;
  setProductFormOpen: (open: boolean) => void;

  /** Expert product form open (création d'un produit géré par lots) */
  expertProductFormOpen: boolean;
  setExpertProductFormOpen: (open: boolean) => void;

  /** Bump counter — used to refresh views after mutations */
  refreshTick: number;
  refresh: () => void;
}

export const useAdminUI = create<AdminUIState>((set) => ({
  view: "dashboard",
  setView: (view) => set({ view }),

  sidebarOpen: false,
  setSidebarOpen: (sidebarOpen) => set({ sidebarOpen }),

  selectedOrderId: null,
  openOrder: (id) => set({ selectedOrderId: id }),
  closeOrder: () => set({ selectedOrderId: null }),

  selectedProductId: null,
  openProductEdit: (id) =>
    set({ selectedProductId: id, productFormOpen: true }),
  closeProductEdit: () =>
    set({ selectedProductId: null, productFormOpen: false }),

  selectedLotProductId: null,
  openLotProductEdit: (id) => set({ selectedLotProductId: id }),
  closeLotProductEdit: () => set({ selectedLotProductId: null }),

  productFormOpen: false,
  setProductFormOpen: (productFormOpen) =>
    set((s) =>
      productFormOpen
        ? { productFormOpen: true }
        : { productFormOpen: false, selectedProductId: null },
    ),

  expertProductFormOpen: false,
  setExpertProductFormOpen: (expertProductFormOpen) =>
    set({ expertProductFormOpen }),

  refreshTick: 0,
  refresh: () => {
    // Manual refresh = hard refresh: drop cached API data too.
    import("@/components/admin/lib").then((m) => m.bustApiCache());
    set((s) => ({ refreshTick: s.refreshTick + 1 }));
  },
}));
