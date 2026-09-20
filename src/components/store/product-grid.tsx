"use client";

import { useEffect, useState, useCallback } from "react";
import { SlidersHorizontal, Loader2, PackageSearch } from "lucide-react";
import type { Category, Product } from "@/lib/types";
import { ProductCard } from "@/components/store/product-card";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useUI } from "@/lib/store/ui";
import { cn } from "@/lib/utils";
import Link from "next/link";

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
  initialCategory?: string;
}

const PAGE_SIZE = 12;

export function ProductGrid({ initialProducts, categories, initialCategory }: ProductGridProps) {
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
        if (initialCategory || activeCategory) params.set("category", initialCategory ?? activeCategory!);
        if (searchQuery.trim()) params.set("q", searchQuery.trim());
        params.set("sort", sort);
        params.set("limit", String(limit));
        const res = await fetch(`/api/products?${params.toString()}`, {
          signal,
        });
        const data = await res.json();
        if (!signal?.aborted) setProducts((data.products ?? []) as Product[]);
      } catch {
        // ignore abort errors
      } finally {
        if (!signal?.aborted) setLoading(false);
      }
    },
    [activeCategory, initialCategory, searchQuery, sort, limit],
  );

  useEffect(() => {
    const ctrl = new AbortController();
    const timer = window.setTimeout(() => fetchProducts(ctrl.signal), 150);
    return () => { window.clearTimeout(timer); ctrl.abort(); };
  }, [activeCategory, searchQuery, sort, limit, fetchProducts]);

  return (
    <section id="boutique" className="scroll-mt-20 py-12 sm:py-16">
      <div className="mx-auto max-w-7xl px-4 sm:px-6">
        <div className="pf-catalog-heading"><div><span className="pf-eyebrow">LA SÉLECTION PARAFIKRA</span><h2>À chaque jour, <em>son essentiel.</em></h2></div><p>Vos soins préférés.<br/>Votre nouvelle routine.</p></div>
        {/* Filter row: category chips + sort */}
        <div className="flex items-center gap-3">
          <div className="flex flex-1 items-center gap-2 overflow-x-auto pb-1 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            <Link
              href="/#boutique"
              className={cn(
                "shrink-0 rounded-full px-3.5 py-1.5 text-xs font-medium transition-colors",
                !(initialCategory ?? activeCategory)
                  ? "gradient-pharma text-white"
                  : "bg-white/5 text-muted-foreground hover:bg-white/10 hover:text-foreground",
              )}
            >
              Tout
            </Link>
            {categories.map((cat) => {
              const active = (initialCategory ?? activeCategory) === cat.slug;
              return (
                <Link
                  key={cat.id}
                  href={`/categories/${cat.slug}`}
                  className={cn(
                    "shrink-0 rounded-full px-3.5 py-1.5 text-xs font-medium transition-colors",
                    active
                      ? "text-white"
                      : "bg-white/5 text-muted-foreground hover:bg-white/10 hover:text-foreground",
                  )}
                  style={
                    active
                      ? { backgroundColor: "#073570" }
                      : undefined
                  }
                >
                  {cat.name}
                </Link>
              );
            })}
          </div>

          <Select value={sort} onValueChange={(v) => setSort(v as SortKey)}>
            <SelectTrigger
              size="sm"
              className="h-9 w-[140px] shrink-0 rounded-full border-white/10 bg-white/5 text-foreground sm:w-[170px]"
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

        {/* Active search chip */}
        {searchQuery && (
          <div className="mt-3">
            <button
              onClick={() => setSearchQuery("")}
              className="inline-flex items-center gap-1.5 rounded-full border-primary/30 bg-primary/10 px-3 py-1 text-xs font-medium text-primary hover:bg-primary/20"
            >
              «&nbsp;{searchQuery}&nbsp;» — effacer
            </button>
          </div>
        )}

        {/* Grid */}
        {products.length === 0 && !loading ? (
          <div className="mt-12 flex flex-col items-center justify-center gap-3 p-12 text-center">
            <PackageSearch className="size-10 text-muted-foreground/60" />
            <p className="font-display text-lg text-foreground">
              Aucun produit trouvé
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
              Réinitialiser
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
              className="h-11 rounded-full border-white/15 bg-white/5 px-6 text-sm font-medium text-foreground hover:bg-white/10"
            >
              {loading && <Loader2 className="size-4 animate-spin" />}
              Voir plus
            </Button>
          </div>
        )}
      </div>
    </section>
  );
}
