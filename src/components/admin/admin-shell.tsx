"use client";

import * as React from "react";
import { useAdminUI } from "@/lib/store/admin-ui";
import { Sidebar, MobileSidebar, MobileTopBar } from "./sidebar";
import { DashboardView } from "./views/dashboard-view";
import { InventoryView } from "./views/inventory-view";
import { ProductsView } from "./views/products-view";
import { ProductFormDialog } from "./views/product-form-dialog";
import { OrdersView } from "./views/orders-view";
import { OrderDetailDialog } from "./views/order-detail-dialog";
import { DeliveryView } from "./views/delivery-view";
import { MetaAdsView } from "./views/meta-ads-view";
import { SettingsView } from "./views/settings-view";
import { motion, AnimatePresence } from "framer-motion";

const VIEWS: Record<string, React.ComponentType> = {
  dashboard: DashboardView,
  inventory: InventoryView,
  products: ProductsView,
  orders: OrdersView,
  delivery: DeliveryView,
  meta: MetaAdsView,
  settings: SettingsView,
};

const VIEW_TITLES: Record<string, { title: string; subtitle: string }> = {
  dashboard: { title: "Tableau de bord", subtitle: "Vue d'ensemble des opérations Pharma DZ" },
  inventory: { title: "Inventaire", subtitle: "Gérez les stocks produits en temps réel" },
  products: { title: "Produits", subtitle: "Catalogue produits & créations" },
  orders: { title: "Commandes", subtitle: "Suivi & expédition des commandes clients" },
  delivery: { title: "Livraison", subtitle: "Transporteurs Yalidine & ZR Express" },
  meta: { title: "Meta Ads", subtitle: "Performance publicitaire & CAPI" },
  settings: { title: "Paramètres", subtitle: "Profil, Meta & clés API transporteurs" },
};

export function AdminShell() {
  const { view } = useAdminUI();
  const Current = VIEWS[view] ?? DashboardView;
  const meta = VIEW_TITLES[view] ?? VIEW_TITLES.dashboard;

  return (
    <div className="dark flex min-h-screen w-full bg-background text-foreground">
      <Sidebar />
      <MobileSidebar />

      <div className="flex min-w-0 flex-1 flex-col">
        <MobileTopBar />
        {/* Header */}
        <header className="sticky top-0 z-20 hidden border-b border-border/60 bg-background/80 px-6 py-4 backdrop-blur-xl lg:block">
          <div className="flex items-center justify-between gap-4">
            <div className="min-w-0">
              <h1 className="font-display text-xl font-semibold tracking-tight text-foreground">
                {meta.title}
              </h1>
              <p className="mt-0.5 truncate text-xs text-muted-foreground">
                {meta.subtitle}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <span className="hidden items-center gap-2 rounded-full border border-primary/30 bg-primary/10 px-3 py-1 text-xs text-primary md:flex">
                <span className="relative flex size-2">
                  <span className="absolute inline-flex size-full animate-ping rounded-full bg-primary opacity-60" />
                  <span className="relative inline-flex size-2 rounded-full bg-primary" />
                </span>
                En ligne
              </span>
              <a
                href="/"
                target="_blank"
                rel="noreferrer"
                className="rounded-md border border-border/60 px-3 py-1.5 text-xs font-medium text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
              >
                Voir la boutique ↗
              </a>
            </div>
          </div>
        </header>

        <main className="flex-1 overflow-x-hidden p-4 sm:p-6">
          <AnimatePresence mode="wait">
            <motion.div
              key={view}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.28, ease: [0.22, 0.61, 0.36, 1] }}
              className="mx-auto w-full max-w-[1400px]"
            >
              <Current />
            </motion.div>
          </AnimatePresence>
        </main>
      </div>

      {/* Global overlays — always mounted so they react to store state */}
      <ProductFormDialog />
      <OrderDetailDialog />
    </div>
  );
}
