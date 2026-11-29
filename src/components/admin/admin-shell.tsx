"use client";
import { LotProductFormDialog } from "./views/lot-product-form-dialog";
import { ExpertProductFormDialog } from "./views/expert-product-form-dialog";

import * as React from "react";
import { ArrowUpRight, RefreshCw, Plus } from "lucide-react";
import "./admin.css";
import { useAdminUI } from "@/lib/store/admin-ui";
import { Sidebar, MobileSidebar, MobileTopBar } from "./sidebar";
import { DashboardView } from "./views/dashboard-view";
import { InventoryView } from "./views/inventory-view";
import { LotsView } from "./views/lots-view";
import { ProductsView } from "./views/products-view";
import { ProductFormDialog } from "./views/product-form-dialog";
import { OrdersView } from "./views/orders-view";
import { OrderDetailDialog } from "./views/order-detail-dialog";
import { DeliveryView } from "./views/delivery-view";
import { MetaAdsView } from "./views/meta-ads-view";
import { AbandonedCartsView } from "./views/abandoned-carts-view";
import { AddToCartView } from "./views/add-to-cart-view";
import { PromosView } from "./views/promos-view";
import { TeamView } from "./views/team-view";
import { SettingsView } from "./views/settings-view";
import { AffiliatesView } from "./views/affiliates-view";
import { motion, AnimatePresence, useReducedMotion } from "framer-motion";
import { toast } from "sonner";
import type { AdminView } from "@/lib/store/admin-ui";

const VIEWS: Record<string, React.ComponentType> = {
  dashboard: DashboardView,
  inventory: InventoryView,
  lots: LotsView,
  products: ProductsView,
  orders: OrdersView,
  addtocart: AddToCartView,
  carts: AbandonedCartsView,
  delivery: DeliveryView,
  meta: MetaAdsView,
  promos: PromosView,
  affiliates: AffiliatesView,
  team: TeamView,
  settings: SettingsView,
};

const VIEW_TITLES: Record<string, { title: string; subtitle: string }> = {
  dashboard: { title: "Vue d’ensemble", subtitle: "Les chiffres essentiels de votre boutique." },
  inventory: { title: "Inventaire", subtitle: "Gérez les stocks produits en temps réel" },
  lots: { title: "Lots", subtitle: "Synchronisation des lots avec le logiciel de la pharmacie" },
  products: { title: "Produits", subtitle: "Catalogue produits & créations" },
  addtocart: { title: "Ajouts panier", subtitle: "Chaque ajout au panier sur le site — par produit et par source" },
  carts: { title: "Paniers abandonnés", subtitle: "Clients qui ont ajouté au panier sans commander — relancez-les sur WhatsApp" },
  orders: { title: "Commandes", subtitle: "Suivi & expédition des commandes clients" },
  delivery: { title: "Livraison", subtitle: "Transporteurs Yalidine & ZR Express" },
  meta: { title: "Meta Ads", subtitle: "Performance publicitaire & CAPI" },
  promos: { title: "Promos", subtitle: "Livraison offerte & codes promo" },
  affiliates: { title: "Affiliés", subtitle: "Inscriptions, statuts & campagnes email" },
  team: { title: "Équipe", subtitle: "Comptes confirmateurs de commandes & admins" },
  settings: { title: "Paramètres", subtitle: "Carrousels d’accueil, coordonnées, transporteurs, Meta & profil" },
};

export function AdminShell({ initialView, gmailResult }: { initialView?: AdminView; gmailResult?: string }) {
  const { view, refresh, setProductFormOpen, setView } = useAdminUI();
  const reduceMotion = useReducedMotion();
  const Current = VIEWS[view] ?? DashboardView;
  const meta = VIEW_TITLES[view] ?? VIEW_TITLES.dashboard;

  React.useEffect(() => {
    if (initialView) setView(initialView);
    if (gmailResult === "connected") toast.success("Compte Google connecté avec succès");
    if (gmailResult === "cancelled") toast.info("Connexion Google annulée");
    if (gmailResult && !["connected", "cancelled"].includes(gmailResult)) {
      toast.error("Connexion Google impossible", {
        description: "Vérifiez l’autorisation OAuth puis réessayez.",
      });
    }
  }, [gmailResult, initialView, setView]);

  return (
    <div className="pf-admin flex min-h-screen w-full bg-background text-foreground">
      <Sidebar />
      <MobileSidebar />

      <div className="flex min-w-0 flex-1 flex-col">
        <MobileTopBar />
        <header className="pf-admin-topbar"><span>ESPACE ÉQUIPE <span>/</span> {meta.title}</span><a href="/">Voir la boutique <ArrowUpRight size={16}/></a></header>
        <div className="pf-admin-page-heading"><div><span className="pf-admin-kicker">PARAFIKRA · ADMINISTRATION</span><h1>{meta.title}</h1><p>{meta.subtitle}</p></div><div className="pf-admin-page-actions"><button className="pf-admin-refresh" onClick={refresh} aria-label="Actualiser les données"><RefreshCw size={17}/></button><button className="pf-admin-add" onClick={() => setProductFormOpen(true)}><Plus size={17}/>Ajouter un produit</button></div></div>

        <main className="flex-1 overflow-x-hidden p-4 sm:p-6">
          <AnimatePresence mode="wait">
            <motion.div
              key={view}
              initial={reduceMotion ? false : { opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={reduceMotion ? undefined : { opacity: 0, y: -6 }}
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
      <ExpertProductFormDialog />
      <LotProductFormDialog />
      <OrderDetailDialog />
    </div>
  );
}
