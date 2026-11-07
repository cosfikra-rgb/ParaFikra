"use client";

import { useEffect, useState, useCallback, type ReactNode } from "react";
import { SlidersHorizontal, Loader2, PackageSearch, Funnel, X, Search } from "lucide-react";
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
import { useLanguage } from "@/components/store/language-provider";

type SortKey = "popular" | "price-asc" | "price-desc" | "newest";

interface ProductGridProps {
  initialProducts: Product[];
  categories: Category[];
  initialCategory?: string;
}

const PAGE_SIZE = 12;

interface Facets {
  priceMin: number;
  priceMax: number;
}

const EMPTY_FACETS: Facets = { priceMin: 0, priceMax: 0 };

export function ProductGrid({ initialProducts, categories, initialCategory }: ProductGridProps) {
  const { t } = useLanguage();
  const sortOptions: { value: SortKey; label: string }[] = [
    { value: "popular", label: t("sort.popular") },
    { value: "price-asc", label: t("sort.priceAsc") },
    { value: "price-desc", label: t("sort.priceDesc") },
    { value: "newest", label: t("sort.newest") },
  ];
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
  const [total, setTotal] = useState(initialProducts.length);
  const [facets, setFacets] = useState<Facets>(EMPTY_FACETS);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [minPrice, setMinPrice] = useState("");
  const [maxPrice, setMaxPrice] = useState("");
  const [inStock, setInStock] = useState(false);
  const [onSale, setOnSale] = useState(false);

  const activeFilterCount = Number(!!minPrice) + Number(!!maxPrice) + Number(inStock) + Number(onSale);

  const clearFilters = () => {
    setMinPrice("");
    setMaxPrice("");
    setInStock(false);
    setOnSale(false);
    setLimit(PAGE_SIZE);
  };

  const fetchProducts = useCallback(
    async (signal?: AbortSignal) => {
      setLoading(true);
      try {
        const params = new URLSearchParams();
        if (initialCategory || activeCategory) params.set("category", initialCategory ?? activeCategory!);
        if (searchQuery.trim()) params.set("q", searchQuery.trim());
        params.set("sort", sort);
        params.set("limit", String(limit));
        if (minPrice) params.set("minPrice", minPrice);
        if (maxPrice) params.set("maxPrice", maxPrice);
        if (inStock) params.set("inStock", "true");
        if (onSale) params.set("onSale", "true");
        const res = await fetch(`/api/products?${params.toString()}`, {
          signal,
        });
        const data = await res.json();
        if (!signal?.aborted) {
          setProducts((data.products ?? []) as Product[]);
          setTotal(Number(data.total) || 0);
          setFacets((data.facets ?? EMPTY_FACETS) as Facets);
        }
      } catch {
        // ignore abort errors
      } finally {
        if (!signal?.aborted) setLoading(false);
      }
    },
    [activeCategory, initialCategory, searchQuery, sort, limit, minPrice, maxPrice, inStock, onSale],
  );

  useEffect(() => {
    const ctrl = new AbortController();
    const timer = window.setTimeout(() => fetchProducts(ctrl.signal), 150);
    return () => { window.clearTimeout(timer); ctrl.abort(); };
  }, [activeCategory, searchQuery, sort, limit, fetchProducts]);

  return (
    <section id="boutique" className="scroll-mt-20 py-12 sm:py-16">
      <div className="mx-auto max-w-7xl px-4 sm:px-6">
        <div className="pf-catalog-heading"><div><span className="pf-eyebrow">{t("catalog.eyebrow")}</span><h2>{t("catalog.title")}</h2></div><p>{t("catalog.subtitle")}</p></div>

        {/* Search bar for mobile / screens <= 1100px where top bar search is collapsed */}
        <div className="pf-catalog-mobile-search">
          <div className="relative flex items-center">
            <Search className="pointer-events-none absolute left-3.5 size-4 text-muted-foreground" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setLimit(PAGE_SIZE);
              }}
              placeholder={t("nav.searchProduct")}
              aria-label={t("nav.searchProduct")}
              className="h-10 w-full rounded-full border border-border/70 bg-card/60 pl-10 pr-9 text-sm text-foreground placeholder:text-muted-foreground focus:border-primary focus:bg-card focus:outline-none focus:ring-1 focus:ring-primary/30 shadow-xs transition-colors"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => {
                  setSearchQuery("");
                  setLimit(PAGE_SIZE);
                }}
                className="absolute right-3 grid size-5 place-items-center rounded-full text-muted-foreground hover:bg-muted hover:text-foreground"
                aria-label="Effacer la recherche"
              >
                <X className="size-3.5" />
              </button>
            )}
          </div>
        </div>

        {/* Filter row: category chips + sort */}
        <div className="flex items-center gap-3">
          <div className="hidden min-w-0 flex-1 items-center gap-2 overflow-x-auto pb-1 sm:flex [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            <Link
              href="/#boutique"
              onClick={() => {
                setOnSale(false);
                setActiveCategory(null);
                setLimit(PAGE_SIZE);
              }}
              className={cn(
                "shrink-0 rounded-full px-3.5 py-1.5 text-xs font-medium transition-colors",
                !(initialCategory ?? activeCategory) && !onSale
                  ? "gradient-pharma text-white"
                  : "bg-white/5 text-muted-foreground hover:bg-white/10 hover:text-foreground",
              )}
            >
              {t("catalog.all")}
            </Link>
            {/* Promotions pill — immediately after Tout */}
            <button
              onClick={() => { setOnSale(!onSale); setLimit(PAGE_SIZE); }}
              className={cn(
                "shrink-0 rounded-full px-3.5 py-1.5 text-xs font-medium transition-colors",
                onSale
                  ? "bg-dz-red text-white shadow-sm"
                  : "border border-rose-500/30 bg-rose-500/10 text-rose-600 hover:bg-rose-500/20 dark:text-rose-400",
              )}
            >
              🏷️ Promotions
            </button>
            {categories.map((cat) => {
              const active = !onSale && (initialCategory ?? activeCategory) === cat.slug;
              return (
                <Link
                  key={cat.id}
                  href={`/categories/${cat.slug}`}
                  onClick={() => {
                    setOnSale(false);
                    setLimit(PAGE_SIZE);
                  }}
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

          <Button variant="outline" size="sm" onClick={() => setFiltersOpen((open) => !open)} className={cn("h-9 shrink-0 rounded-full", activeFilterCount > 0 && "border-primary bg-primary/10 text-primary")}>
            <Funnel className="size-3.5" />
            {t("catalog.filters")}{activeFilterCount > 0 ? ` (${activeFilterCount})` : ""}
          </Button>

          <Select value={sort} onValueChange={(v) => { setSort(v as SortKey); setLimit(PAGE_SIZE); }}>
            <SelectTrigger
              size="sm"
              className="h-9 w-[140px] shrink-0 rounded-full border-white/10 bg-white/5 text-foreground sm:w-[170px]"
              aria-label="Trier les produits"
            >
              <SlidersHorizontal className="size-3.5 text-muted-foreground" />
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {sortOptions.map((o) => (
                <SelectItem key={o.value} value={o.value}>
                  {o.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {filtersOpen && (
          <div className="mt-4 rounded-2xl border border-border/60 bg-card/50 p-4 shadow-sm sm:p-5">
            <div className="flex items-center justify-between">
              <div><h3 className="font-semibold">{t("catalog.refine")}</h3><p className="text-xs text-muted-foreground">{t("catalog.refineHint")}</p></div>
              {activeFilterCount > 0 && <Button variant="ghost" size="sm" onClick={clearFilters}><X className="size-3.5" /> {t("catalog.clear")}</Button>}
            </div>
            {/* Mobile: categories + promotions pill */}
            <div className="mt-4 sm:hidden">
              <FilterGroup label="Catégories">
                <div className="flex flex-wrap gap-2">
                  <Link
                    href="/#boutique"
                    onClick={() => {
                      setOnSale(false);
                      setActiveCategory(null);
                      setLimit(PAGE_SIZE);
                    }}
                    className={cn(
                      "rounded-full px-3 py-1.5 text-xs font-medium transition-colors",
                      !(initialCategory ?? activeCategory) && !onSale
                        ? "gradient-pharma text-white"
                        : "bg-white/5 text-muted-foreground hover:bg-white/10 hover:text-foreground",
                    )}
                  >
                    {t("catalog.all")}
                  </Link>
                  {/* Promotions pill — immediately after Tout on mobile */}
                  <button
                    onClick={() => { setOnSale(!onSale); setLimit(PAGE_SIZE); }}
                    className={cn(
                      "rounded-full px-3 py-1.5 text-xs font-medium transition-colors",
                      onSale
                        ? "bg-dz-red text-white shadow-sm"
                        : "border border-rose-500/30 bg-rose-500/10 text-rose-600 hover:bg-rose-500/20 dark:text-rose-400",
                    )}
                  >
                    🏷️ Promotions
                  </button>
                  {categories.map((cat) => {
                    const active = !onSale && (initialCategory ?? activeCategory) === cat.slug;
                    return (
                      <Link
                        key={cat.id}
                        href={`/categories/${cat.slug}`}
                        onClick={() => {
                          setOnSale(false);
                          setLimit(PAGE_SIZE);
                        }}
                        className={cn(
                          "rounded-full px-3 py-1.5 text-xs font-medium transition-colors",
                          active
                            ? "text-white"
                            : "bg-white/5 text-muted-foreground hover:bg-white/10 hover:text-foreground",
                        )}
                        style={active ? { backgroundColor: "#073570" } : undefined}
                      >
                        {cat.name}
                      </Link>
                    );
                  })}
                </div>
              </FilterGroup>
            </div>
            <div className="mt-5 max-w-2xl">
              <FilterGroup label={t("catalog.price")}>
                <div className="flex items-center gap-2">
                  <input type="number" min={0} value={minPrice} onChange={(e) => { setMinPrice(e.target.value); setLimit(PAGE_SIZE); }} placeholder={facets.priceMin ? String(Math.floor(facets.priceMin)) : "Min"} className="h-9 min-w-0 flex-1 rounded-lg border border-border bg-background px-3 text-sm" />
                  <span className="text-muted-foreground">–</span>
                  <input type="number" min={0} value={maxPrice} onChange={(e) => { setMaxPrice(e.target.value); setLimit(PAGE_SIZE); }} placeholder={facets.priceMax ? String(Math.ceil(facets.priceMax)) : "Max"} className="h-9 min-w-0 flex-1 rounded-lg border border-border bg-background px-3 text-sm" />
                </div>
                <label className="mt-3 hidden cursor-pointer items-center gap-2 text-sm sm:flex"><input type="checkbox" checked={onSale} onChange={(e) => { setOnSale(e.target.checked); setLimit(PAGE_SIZE); }} className="size-4 accent-primary" /> {t("catalog.saleOnly")}</label>
                <label className="mt-2 flex cursor-pointer items-center gap-2 text-sm"><input type="checkbox" checked={inStock} onChange={(e) => { setInStock(e.target.checked); setLimit(PAGE_SIZE); }} className="size-4 accent-primary" /> {t("catalog.stockOnly")}</label>
              </FilterGroup>
            </div>
          </div>
        )}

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

        <div className="mt-5 flex items-center justify-between text-sm text-muted-foreground">
          <span>{total} {total === 1 ? t("catalog.product") : t("catalog.products")}</span>
          {loading && <span className="flex items-center gap-1.5"><Loader2 className="size-3.5 animate-spin" /> {t("catalog.updating")}</span>}
        </div>

        {/* Grid */}
        {products.length === 0 && !loading ? (
          <div className="mt-12 flex flex-col items-center justify-center gap-3 p-12 text-center">
            <PackageSearch className="size-10 text-muted-foreground/60" />
            <p className="font-display text-lg text-foreground">
              {t("catalog.empty")}
            </p>
            <Button
              variant="outline"
              size="sm"
              className="mt-2 rounded-full border-white/15 bg-white/5 text-foreground hover:bg-white/10"
              onClick={() => {
                setActiveCategory(null);
                setSearchQuery("");
                setSort("popular");
                clearFilters();
              }}
            >
              {t("catalog.reset")}
            </Button>
          </div>
        ) : (
          <div className="mt-3 grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 lg:grid-cols-4">
            {products.map((p, i) => (
              <ProductCard key={p.id} product={p} index={i} />
            ))}
          </div>
        )}

        {/* Load more */}
        {products.length > 0 && products.length < total && (
          <div className="mt-10 flex justify-center">
            <Button
              variant="outline"
              size="lg"
              onClick={() => setLimit((l) => l + PAGE_SIZE)}
              disabled={loading}
              className="h-11 rounded-full border-white/15 bg-white/5 px-6 text-sm font-medium text-foreground hover:bg-white/10"
            >
              {loading && <Loader2 className="size-4 animate-spin" />}
              {t("catalog.more")}
            </Button>
          </div>
        )}
      </div>
    </section>
  );
}

function FilterGroup({ label, children }: { label: string; children: ReactNode }) {
  return <div><h4 className="mb-3 text-xs font-semibold uppercase tracking-wider text-foreground">{label}</h4>{children}</div>;
}
