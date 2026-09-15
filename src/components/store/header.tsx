"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { Plus, Search, ShoppingBag, Menu, X, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetClose,
} from "@/components/ui/sheet";
import { useCart } from "@/lib/store/cart";
import { useUI } from "@/lib/store/ui";
import { useHydrated } from "@/lib/hooks/use-hydrated";

const NAV_LINKS = [
  { label: "Accueil", href: "#accueil" },
  { label: "Catégories", href: "#categories" },
  { label: "Best-sellers", href: "#bestsellers" },
  { label: "Nouveautés", href: "#nouveautes" },
  { label: "Boutique", href: "#boutique" },
  { label: "Contact", href: "#contact" },
];

export function Header() {
  const [scrolled, setScrolled] = useState(false);
  const mounted = useHydrated();
  const cartCount = useCart((s) => s.items.reduce((n, i) => n + i.quantity, 0));
  const openCart = useCart((s) => s.open);
  const searchQuery = useUI((s) => s.searchQuery);
  const setSearchQuery = useUI((s) => s.setSearchQuery);
  const mobileMenuOpen = useUI((s) => s.mobileMenuOpen);
  const setMobileMenuOpen = useUI((s) => s.setMobileMenuOpen);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 12);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const scrollTo = (href: string) => {
    setMobileMenuOpen(false);
    const el = document.querySelector(href);
    if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const handleSearchFocus = () => {
    // Scroll to the boutique section so the live grid is visible
    const el = document.querySelector("#boutique");
    if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  return (
    <header
      className={`sticky top-0 z-40 w-full transition-all duration-300 ${
        scrolled
          ? "glass-strong border-b border-white/10 shadow-sm"
          : "bg-transparent"
      }`}
    >
      <div className="mx-auto flex h-16 max-w-7xl items-center gap-3 px-4 sm:px-6 lg:h-20 lg:gap-6">
        {/* Logo */}
        <Link
          href="#accueil"
          onClick={(e) => {
            e.preventDefault();
            scrollTo("#accueil");
          }}
          className="flex shrink-0 items-center gap-2.5"
          aria-label="Pharma DZ accueil"
        >
          <span className="grid size-9 place-items-center rounded-xl gradient-pharma text-white shadow-pharma">
            <Plus className="size-5 rotate-45" strokeWidth={3} />
          </span>
          <span className="hidden flex-col leading-none sm:flex">
            <span className="font-display text-lg font-semibold tracking-tight text-foreground">
              Pharma DZ
            </span>
            <span className="text-[10px] uppercase tracking-[0.2em] text-muted-foreground">
              Parapharmacie · DZ
            </span>
          </span>
        </Link>

        {/* Desktop nav */}
        <nav className="ml-2 hidden items-center gap-1 lg:flex">
          {NAV_LINKS.map((l) => (
            <button
              key={l.href}
              onClick={() => scrollTo(l.href)}
              className="rounded-full px-3 py-1.5 text-sm font-medium text-foreground/80 transition-colors hover:bg-accent hover:text-foreground"
            >
              {l.label}
            </button>
          ))}
        </nav>

        {/* Search */}
        <div className="relative ml-auto hidden max-w-xs flex-1 items-center md:flex lg:max-w-sm">
          <Search className="pointer-events-none absolute left-3 size-4 text-muted-foreground" />
          <Input
            value={searchQuery}
            onFocus={handleSearchFocus}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Rechercher un produit…"
            className="h-9 rounded-full border-white/10 bg-white/5 pl-9 pr-3 text-sm text-foreground placeholder:text-muted-foreground focus-visible:ring-primary/30"
            aria-label="Rechercher un produit"
          />
        </div>

        {/* Actions */}
        <div className="ml-auto flex items-center gap-1.5 md:ml-2">
          <Button
            asChild
            variant="ghost"
            size="sm"
            className="hidden h-9 rounded-full px-3 text-xs font-medium text-foreground/70 hover:text-foreground md:inline-flex"
          >
            <Link href="/admin" prefetch={false}>
              <ShieldCheck className="size-4" />
              Admin
            </Link>
          </Button>

          <Button
            variant="ghost"
            size="icon"
            className="relative size-10 rounded-full hover:bg-accent"
            onClick={() => openCart()}
            aria-label={`Panier — ${mounted ? cartCount : 0} article(s)`}
          >
            <ShoppingBag className="size-5 text-foreground" />
            {mounted && cartCount > 0 && (
              <Badge className="absolute -right-1 -top-1 size-5 min-w-5 justify-center rounded-full bg-dz-red px-1 text-[10px] font-bold text-white shadow-sm">
                {cartCount > 99 ? "99+" : cartCount}
              </Badge>
            )}
          </Button>

          {/* Mobile menu trigger */}
          <Button
            variant="ghost"
            size="icon"
            className="size-10 rounded-full hover:bg-accent lg:hidden"
            onClick={() => setMobileMenuOpen(true)}
            aria-label="Ouvrir le menu"
          >
            <Menu className="size-5" />
          </Button>
        </div>
      </div>

      {/* Mobile search row */}
      <div className="border-t border-white/10 px-4 pb-3 pt-2 md:hidden">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={searchQuery}
            onFocus={handleSearchFocus}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Rechercher un produit…"
            className="h-9 rounded-full border-white/10 bg-white/5 pl-9 pr-3 text-sm text-foreground placeholder:text-muted-foreground"
            aria-label="Rechercher un produit"
          />
        </div>
      </div>

      {/* Mobile sheet */}
      <Sheet
        open={mobileMenuOpen}
        onOpenChange={(o) => setMobileMenuOpen(o)}
      >
        <SheetContent
          side="right"
          className="w-[86%] max-w-sm gap-0 border-l-border bg-background p-0"
        >
          <SheetHeader className="flex flex-row items-center justify-between gap-2 border-b border-border/60 p-5">
            <SheetTitle className="flex items-center gap-2 font-display text-lg">
              <span className="grid size-8 place-items-center rounded-lg gradient-pharma text-white">
                <Plus className="size-4 rotate-45" strokeWidth={3} />
              </span>
              Pharma DZ
            </SheetTitle>
            <SheetClose asChild>
              <Button variant="ghost" size="icon" className="size-8 rounded-full">
                <X className="size-4" />
              </Button>
            </SheetClose>
          </SheetHeader>

          <nav className="flex flex-col gap-1 p-4">
            {NAV_LINKS.map((l) => (
              <button
                key={l.href}
                onClick={() => scrollTo(l.href)}
                className="rounded-xl px-4 py-3 text-left text-[15px] font-medium text-foreground transition-colors hover:bg-accent"
              >
                {l.label}
              </button>
            ))}
          </nav>

          <div className="mt-auto border-t border-border/60 p-4">
            <Button asChild variant="outline" className="w-full justify-start">
              <Link href="/admin" prefetch={false}>
                <ShieldCheck className="size-4" />
                Espace administrateur
              </Link>
            </Button>
            <p className="mt-3 text-center text-[11px] text-muted-foreground">
              Livraison disponible partout en Algérie
            </p>
          </div>
        </SheetContent>
      </Sheet>
    </header>
  );
}
