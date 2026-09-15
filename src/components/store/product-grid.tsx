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

  // Fetch with current filters/sort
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
      } catch (e) {
        // ignore abort errors
      } finally {
        setLoading(false);
      }
    },
    [activeCategory, searchQuery, sort, limit],
  );

  // Refetch when filters change
  useEffect(() => {
    const ctrl = new AbortController();
    fetchProducts(ctrl.signal);
    return () => ctrl.abort();
  }, [activeCategory, searchQuery, sort, limit, fetchProducts]);

  return (
    <section id="boutique" className="scroll-mt-24 py-16 sm:py-20">
      <div className="mx-auto max-w-7xl px-4 sm:px-6">
        {/* Heading */}
        <ScrollReveal y={28} className="flex flex-col gap-3">
          <span className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.2em] text-primary">
            <span className="h-px w-8 bg-primary" />
            Boutique
          </span>
          <h2 className="font-display text-[clamp(2rem,4.5vw,3.4rem)] font-semibold leading-[1.05] tracking-tight text-ink">
            Toute la parapharmacie
          </h2>
          <p className="max-w-2xl text-base text-muted-foreground">
            Filtrez par catégorie, triez par prix ou par note, et découvrez des
            produits sélectionnés par nos pharmaciens.
          </p>
        </ScrollReveal>

        {/* Filter bar */}
        <div className="sticky top-16 z-30 -mx-4 mt-8 px-4 py-3 lg:top-20">
          <div className="glass-strong flex flex-col gap-3 rounded-2xl border border-border/60 p-3 shadow-sm lg:flex-row lg:items-center lg:justify-between lg:gap-4">
            {/* Category pills (scrollable on mobile) */}
            <div className="flex items-center gap-2 overflow-x-auto pb-1 lg:pb-0 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
              <button
                onClick={() => setActiveCategory(null)}
                className={cn(
                  "shrink-0 rounded-full px-3.5 py-1.5 text-xs font-medium transition-colors",
                  !activeCategory
                    ? "bg-ink text-white"
                    : "bg-background text-foreground/70 hover:bg-accent",
                )}
              >
                Tout
              </button>
              {categories.map((cat) => (
                <button
                  key={cat.id}
                  onClick={() => setActiveCategory(cat.slug)}
                  className={cn(
                    "shrink-0 rounded-full px-3.5 py-1.5 text-xs font-medium transition-colors",
                    activeCategory === cat.slug
                      ? "bg-ink text-white"
                      : "bg-background text-foreground/70 hover:bg-accent",
                  )}
                  style={
                    activeCategory === cat.slug
                      ? { backgroundColor: cat.color ?? "#0B5C3B" }
                      : undefined
                  }
                >
                  {cat.name}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-2">
              {/* Search (inline for mobile) */}
              <div className="relative flex-1 lg:w-56 lg:flex-none">
                <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Rechercher…"
                  className="h-9 rounded-full pl-9 pr-8 text-sm"
                  aria-label="Rechercher dans la boutique"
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
                  className="h-9 w-[150px] rounded-full bg-background sm:w-[180px]"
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
                {activeCategory && (
                  <>
                    {" "}
                    dans{" "}
                    <span className="font-medium text-foreground">
                      {categories.find((c) => c.slug === activeCategory)?.name}
                    </span>
                  </>
                )}
                {searchQuery && (
                  <>
                    {" "}
                    pour «&nbsp;<span className="text-foreground">{searchQuery}</span>&nbsp;»
                  </>
                )}
              </>
            )}
          </span>
        </div>

        {/* Grid */}
        {products.length === 0 && !loading ? (
          <div className="mt-12 flex flex-col items-center justify-center gap-3 rounded-2xl border border-dashed border-border/70 bg-card/50 p-12 text-center">
            <PackageSearch className="size-10 text-muted-foreground/60" />
            <p className="font-display text-lg text-ink">Aucun produit trouvé</p>
            <p className="max-w-sm text-sm text-muted-foreground">
              Essayez de modifier votre recherche ou de réinitialiser les
              filtres pour voir toute la boutique.
            </p>
            <Button
              variant="outline"
              size="sm"
              className="mt-2 rounded-full"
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
          <div className="mt-6 grid grid-cols-2 gap-4 sm:gap-5 md:grid-cols-3 lg:grid-cols-4">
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
              className="h-12 gap-2 rounded-full border-primary/30 px-7 text-sm font-medium text-ink hover:bg-primary hover:text-primary-foreground"
            >
              {loading ? (
                <Loader2 className="size-4 animate-spin" />
              ) : (
                <Badge className="rounded-full bg-primary/10 text-primary">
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
