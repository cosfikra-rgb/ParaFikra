"use client";

import * as React from "react";
import Link from "next/link";
import {
  LayoutDashboard,
  Package,
  Boxes,
  Truck,
  ShoppingBag,
  Megaphone,
  Settings,
  Pill,
  Menu,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useAdminUI, type AdminView } from "@/lib/store/admin-ui";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet";

interface NavItem {
  id: AdminView;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}

const NAV: NavItem[] = [
  { id: "dashboard", label: "Tableau de bord", icon: LayoutDashboard },
  { id: "inventory", label: "Inventaire", icon: Boxes },
  { id: "products", label: "Produits", icon: Package },
  { id: "orders", label: "Commandes", icon: ShoppingBag },
  { id: "delivery", label: "Livraison", icon: Truck },
  { id: "meta", label: "Meta Ads", icon: Megaphone },
  { id: "settings", label: "Paramètres", icon: Settings },
];

function NavList({ onNavigate }: { onNavigate?: () => void }) {
  const { view, setView } = useAdminUI();
  return (
    <nav className="flex flex-col gap-1 px-3">
      {NAV.map((item) => {
        const Icon = item.icon;
        const active = view === item.id;
        return (
          <button
            key={item.id}
            onClick={() => {
              setView(item.id);
              onNavigate?.();
            }}
            className={cn(
              "group relative flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-all",
              active
                ? "bg-primary/10 text-primary"
                : "text-muted-foreground hover:bg-accent/60 hover:text-foreground",
            )}
          >
            {active && (
              <span className="absolute left-0 top-1/2 h-6 -translate-y-1/2 rounded-r-full bg-primary"
                style={{ width: 3 }} />
            )}
            <Icon
              className={cn(
                "size-4 shrink-0 transition-colors",
                active
                  ? "text-primary"
                  : "text-muted-foreground/70 group-hover:text-foreground",
              )}
            />
            <span className="truncate">{item.label}</span>
          </button>
        );
      })}
    </nav>
  );
}

function Brand() {
  return (
    <Link
      href="/admin"
      className="flex items-center gap-2.5 px-5 py-5"
      onClick={(e) => {
        e.preventDefault();
        useAdminUI.getState().setView("dashboard");
      }}
    >
      <div className="flex size-9 items-center justify-center rounded-xl bg-gradient-pharma shadow-pharma">
        <Pill className="size-5 text-primary-foreground" />
      </div>
      <div className="flex flex-col leading-none">
        <span className="font-display text-base font-semibold tracking-tight text-foreground">
          Pharma DZ
        </span>
        <span className="mt-0.5 text-[10px] font-medium uppercase tracking-widest text-muted-foreground">
          Admin
        </span>
      </div>
    </Link>
  );
}

export function Sidebar() {
  return (
    <aside className="hidden h-screen w-64 shrink-0 flex-col border-r border-border/60 bg-sidebar/80 backdrop-blur-xl lg:flex">
      <Brand />
      <div className="flex-1 overflow-y-auto py-2">
        <NavList />
      </div>
      <AdminSidebarFooter />
    </aside>
  );
}

function AdminSidebarFooter() {
  return (
    <div className="border-t border-border/60 p-4">
      <div className="flex items-center gap-3 rounded-lg border border-border/60 bg-card/40 p-3">
        <div className="flex size-9 items-center justify-center rounded-full bg-primary/15 text-primary">
          <span className="font-display text-sm font-semibold">A</span>
        </div>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-medium text-foreground">
            Admin Pharma
          </p>
          <p className="truncate text-xs text-muted-foreground">
            admin@pharmadz.dz
          </p>
        </div>
      </div>
    </div>
  );
}

/** Mobile sidebar drawer. */
export function MobileSidebar() {
  const { sidebarOpen, setSidebarOpen } = useAdminUI();
  return (
    <Sheet open={sidebarOpen} onOpenChange={setSidebarOpen}>
      <SheetContent
        side="left"
        className="w-72 border-border/60 bg-sidebar p-0 sm:max-w-xs"
      >
        <SheetTitle className="sr-only">Navigation</SheetTitle>
        <div className="pt-4">
          <Brand />
        </div>
        <div className="flex-1 overflow-y-auto py-2">
          <NavList onNavigate={() => setSidebarOpen(false)} />
        </div>
        <AdminSidebarFooter />
      </SheetContent>
    </Sheet>
  );
}

/** Mobile top bar with hamburger. */
export function MobileTopBar() {
  const { setSidebarOpen } = useAdminUI();
  return (
    <div className="sticky top-0 z-30 flex h-14 items-center gap-3 border-b border-border/60 bg-background/90 px-4 backdrop-blur-xl lg:hidden">
      <Button
        variant="ghost"
        size="icon"
        className="size-9"
        onClick={() => setSidebarOpen(true)}
      >
        <Menu className="size-5" />
      </Button>
      <Link
        href="/admin"
        className="flex items-center gap-2"
        onClick={(e) => {
          e.preventDefault();
          useAdminUI.getState().setView("dashboard");
        }}
      >
        <div className="flex size-7 items-center justify-center rounded-lg bg-gradient-pharma">
          <Pill className="size-4 text-primary-foreground" />
        </div>
        <span className="font-display text-base font-semibold text-foreground">
          Pharma DZ
        </span>
      </Link>
    </div>
  );
}
