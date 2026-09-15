"use client";

import { useEffect, useState, useCallback } from "react";
import { Search, X, SlidersHorizontal, Loader2, PackageSearch } from "lucide-react";
import type { Category, Product } from "@/lib/types";
import { ScrollReveal } from "@/components/pharma/scroll-reveal";
import { ProductCard } from "@/components/store/product-card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useUI } from "@/lib/store/ui";
import { cn } from "@/lib/utils";

type SortKey = "popular" | "price-asc" | "price-desc" | "newest" | "rating";

const SORT_OPTIONS: { value: SortKey; label: string }[] = [
  { value: "popular", label: "Pertinence" },
  { value: "price-asc", label: "Prix croissant" },
  { value: "price-desc", label: "Prix décroissant" },
  { value: "newest", label: "Nouveautés" },
  { value: "rating", label: "Mieux notés" },
];

interface ProductGridProps {
  initialProducts: Product[];
  categories: Category[];
}

const PAGE_SIZE = 8;

export function ProductGrid({ initialProducts, categories }: ProductGridProps) {
  const {
    activeCategory,
    setActiveCategory,
    searchQuery,
    setSearchQuery,
  } = useUI();

  const [sort, setSort] = useState<SortKey>("popular");
  const [limit, setLimit] = useState(PAGE_SIZE);
  const [products, setProducts] = useState<Product[]>(initialProducts);
  const [loading, setLoading] = useState(false);

  const fetchProducts = useCallback(
    async (signal?: AbortSignal) => {
      setLoading(true);
      try {
        const params = new URLSearchParams();
        if (activeCategory) params.set("category", activeCategory);
        if (searchQuery.trim()) params.set("q", searchQuery.trim());
        params.set("sort", sort);
        params.set("limit", String(limit));
        const res = await fetch(`/api/products?${params.toString()}`, {
          signal,
        });
        const data = await res.json();
        setProducts((data.products ?? []) as Product[]);
      } catch {
        // ignore abort errors
      } finally {
        setLoading(false);
      }
    },
    [activeCategory, searchQuery, sort, limit],
  );

  useEffect(() => {
    const ctrl = new AbortController();
    fetchProducts(ctrl.signal);
    return () => ctrl.abort();
  }, [activeCategory, searchQuery, sort, limit, fetchProducts]);

  const activeCat = categories.find((c) => c.slug === activeCategory);

  return (
    <section
      id="boutique"
      className="relative scroll-mt-24 border-t border-white/5 bg-[oklch(0.12_0.015_160)] py-16 sm:py-24"
    >
      {/* subtle top glow */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-64 bg-gradient-to-b from-[oklch(0.55_0.13_158_0.08)] to-transparent"
      />

      <div className="mx-auto max-w-7xl px-4 sm:px-6">
        {/* Heading */}
        <ScrollReveal y={28} className="flex flex-col gap-3">
          <span className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.2em] text-primary">
            <span className="h-px w-8 bg-primary" />
            Boutique
          </span>
          <h2 className="font-display text-[clamp(2rem,5vw,3.4rem)] font-semibold leading-[1.05] tracking-tight text-foreground">
            Toute la parapharmacie
          </h2>
          <p className="max-w-2xl text-base text-muted-foreground">
            Filtrez par catégorie, triez par prix ou par note.
          </p>
        </ScrollReveal>

        {/* Filter bar */}
        <div className="sticky top-[4.5rem] z-30 mt-8 lg:top-24">
          <div className="glass flex flex-col gap-3 rounded-2xl border border-white/10 p-3 shadow-lg lg:flex-row lg:items-center lg:justify-between lg:gap-4">
            {/* Category pills */}
            <div className="flex items-center gap-2 overflow-x-auto pb-1 lg:pb-0 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
              <button
                onClick={() => setActiveCategory(null)}
                className={cn(
                  "shrink-0 rounded-full px-3.5 py-1.5 text-xs font-medium transition-colors",
                  !activeCategory
                    ? "gradient-pharma text-white"
                    : "bg-white/5 text-muted-foreground hover:bg-white/10 hover:text-foreground",
                )}
              >
                Tout
              </button>
              {categories.map((cat) => {
                const active = activeCategory === cat.slug;
                return (
                  <button
                    key={cat.id}
                    onClick={() => setActiveCategory(cat.slug)}
                    className={cn(
                      "shrink-0 rounded-full px-3.5 py-1.5 text-xs font-medium transition-colors",
                      active
                        ? "text-white"
                        : "bg-white/5 text-muted-foreground hover:bg-white/10 hover:text-foreground",
                    )}
                    style={
                      active
                        ? { backgroundColor: cat.color ?? "#0B5C3B" }
                        : undefined
                    }
                  >
                    {cat.name}
                  </button>
                );
              })}
            </div>

            <div className="flex items-center gap-2">
              {/* Search */}
              <div className="relative flex-1 lg:w-56 lg:flex-none">
                <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Rechercher…"
                  className="h-9 rounded-full border-white/10 bg-white/5 pl-9 pr-8 text-sm text-foreground placeholder:text-muted-foreground focus-visible:border-primary"
                />
                {searchQuery && (
                  <button
                    onClick={() => setSearchQuery("")}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                    aria-label="Effacer la recherche"
                  >
                    <X className="size-3.5" />
                  </button>
                )}
              </div>

              {/* Sort */}
              <Select value={sort} onValueChange={(v) => setSort(v as SortKey)}>
                <SelectTrigger
                  size="sm"
                  className="h-9 w-[150px] rounded-full border-white/10 bg-white/5 text-foreground sm:w-[180px]"
                  aria-label="Trier les produits"
                >
                  <SlidersHorizontal className="size-3.5 text-muted-foreground" />
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {SORT_OPTIONS.map((o) => (
                    <SelectItem key={o.value} value={o.value}>
                      {o.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
        </div>

        {/* Result meta */}
        <div className="mt-6 flex items-center justify-between text-xs text-muted-foreground">
          <span>
            {loading ? (
              <span className="inline-flex items-center gap-1.5">
                <Loader2 className="size-3 animate-spin" />
                Chargement…
              </span>
            ) : (
              <>
                <span className="font-medium text-foreground">
                  {products.length}
                </span>{" "}
                produit{products.length > 1 ? "s" : ""}
                {activeCat && (
                  <>
                    {" "}dans{" "}
                    <span className="font-medium text-foreground">
                      {activeCat.name}
                    </span>
                  </>
                )}
                {searchQuery && (
                  <>
                    {" "}pour «&nbsp;<span className="text-foreground">{searchQuery}</span>&nbsp;»
                  </>
                )}
              </>
            )}
          </span>
        </div>

        {/* Grid */}
        {products.length === 0 && !loading ? (
          <div className="mt-12 flex flex-col items-center justify-center gap-3 rounded-2xl border border-dashed border-white/10 bg-card/30 p-12 text-center">
            <PackageSearch className="size-10 text-muted-foreground/60" />
            <p className="font-display text-lg text-foreground">Aucun produit trouvé</p>
            <p className="max-w-sm text-sm text-muted-foreground">
              Modifiez votre recherche ou réinitialisez les filtres.
            </p>
            <Button
              variant="outline"
              size="sm"
              className="mt-2 rounded-full border-white/15 bg-white/5 text-foreground hover:bg-white/10"
              onClick={() => {
                setActiveCategory(null);
                setSearchQuery("");
                setSort("popular");
              }}
            >
              Réinitialiser les filtres
            </Button>
          </div>
        ) : (
          <div className="mt-6 grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 lg:grid-cols-4">
            {products.map((p, i) => (
              <ProductCard key={p.id} product={p} index={i} />
            ))}
          </div>
        )}

        {/* Load more */}
        {products.length >= limit && products.length > 0 && (
          <div className="mt-10 flex justify-center">
            <Button
              variant="outline"
              size="lg"
              onClick={() => setLimit((l) => l + PAGE_SIZE)}
              disabled={loading}
              className="h-12 gap-2 rounded-full border-white/15 bg-white/5 px-7 text-sm font-medium text-foreground hover:bg-white/10"
            >
              {loading ? (
                <Loader2 className="size-4 animate-spin" />
              ) : (
                <Badge className="rounded-full bg-primary/15 text-primary">
                  +{PAGE_SIZE}
                </Badge>
              )}
              Voir plus de produits
            </Button>
          </div>
        )}
      </div>
    </section>
  );
}
