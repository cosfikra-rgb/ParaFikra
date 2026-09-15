"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { Plus, Search, ShoppingBag, Menu, X } from "lucide-react";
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
    const onScroll = () => setScrolled(window.scrollY > 8);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const scrollTo = (href: string) => {
    setMobileMenuOpen(false);
    const el = document.querySelector(href);
    if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const handleSearchFocus = () => {
    const el = document.querySelector("#boutique");
    if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  return (
    <header
      className={`sticky top-0 z-40 w-full border-b transition-colors ${
        scrolled
          ? "border-white/10 bg-background/80 backdrop-blur-md"
          : "border-transparent"
      }`}
    >
      <div className="mx-auto flex h-16 max-w-7xl items-center gap-4 px-4 sm:px-6">
        {/* Logo */}
        <Link
          href="#accueil"
          onClick={(e) => {
            e.preventDefault();
            window.scrollTo({ top: 0, behavior: "smooth" });
          }}
          className="flex shrink-0 items-center gap-2"
          aria-label="Pharma DZ accueil"
        >
          <span className="grid size-8 place-items-center rounded-lg gradient-pharma text-white">
            <Plus className="size-4 rotate-45" strokeWidth={3} />
          </span>
          <span className="font-display text-base font-semibold tracking-tight text-foreground">
            Pharma DZ
          </span>
        </Link>

        {/* Desktop nav */}
        <nav className="hidden items-center gap-1 md:flex">
          {NAV_LINKS.map((l) => (
            <button
              key={l.href}
              onClick={() => scrollTo(l.href)}
              className="rounded-full px-3 py-1.5 text-sm font-medium text-foreground/70 transition-colors hover:text-foreground"
            >
              {l.label}
            </button>
          ))}
          <Link
            href="/admin"
            prefetch={false}
            className="rounded-full px-3 py-1.5 text-sm font-medium text-foreground/70 transition-colors hover:text-foreground"
          >
            Admin
          </Link>
        </nav>

        {/* Search */}
        <div className="relative ml-auto hidden max-w-xs flex-1 items-center sm:flex">
          <Search className="pointer-events-none absolute left-3 size-4 text-muted-foreground" />
          <Input
            value={searchQuery}
            onFocus={handleSearchFocus}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Rechercher…"
            className="h-9 rounded-full border-white/10 bg-white/5 pl-9 pr-3 text-sm text-foreground placeholder:text-muted-foreground focus-visible:ring-primary/30"
            aria-label="Rechercher un produit"
          />
        </div>

        {/* Actions */}
        <div className="ml-auto flex items-center gap-1 sm:ml-2">
          <Button
            variant="ghost"
            size="icon"
            className="relative size-10 rounded-full hover:bg-white/10"
            onClick={() => openCart()}
            aria-label={`Panier — ${mounted ? cartCount : 0} article(s)`}
          >
            <ShoppingBag className="size-5 text-foreground" />
            {mounted && cartCount > 0 && (
              <Badge className="absolute -right-1 -top-1 size-5 min-w-5 justify-center rounded-full bg-dz-red px-1 text-[10px] font-bold text-white">
                {cartCount > 99 ? "99+" : cartCount}
              </Badge>
            )}
          </Button>

          {/* Mobile menu trigger */}
          <Button
            variant="ghost"
            size="icon"
            className="size-10 rounded-full hover:bg-white/10 md:hidden"
            onClick={() => setMobileMenuOpen(true)}
            aria-label="Ouvrir le menu"
          >
            <Menu className="size-5" />
          </Button>
        </div>
      </div>

      {/* Mobile search row */}
      <div className="border-t border-white/10 px-4 pb-3 pt-2 sm:hidden">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={searchQuery}
            onFocus={handleSearchFocus}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Rechercher…"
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
          <SheetHeader className="flex flex-row items-center justify-between gap-2 border-b border-white/10 p-5">
            <SheetTitle className="flex items-center gap-2 font-display text-lg">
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
                className="rounded-xl px-4 py-3 text-left text-[15px] font-medium text-foreground transition-colors hover:bg-white/5"
              >
                {l.label}
              </button>
            ))}
            <Link
              href="/admin"
              prefetch={false}
              className="rounded-xl px-4 py-3 text-left text-[15px] font-medium text-foreground transition-colors hover:bg-white/5"
              onClick={() => setMobileMenuOpen(false)}
            >
              Admin
            </Link>
          </nav>
        </SheetContent>
      </Sheet>
    </header>
  );
}
