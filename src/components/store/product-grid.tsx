"use client";

import { useEffect, useState, useCallback, type ReactNode } from "react";
import { SlidersHorizontal, Loader2, PackageSearch, Funnel, X } from "lucide-react";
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

interface Facets {
  brands: string[];
  colors: { name: string; hex: string }[];
  sizes: string[];
  priceMin: number;
  priceMax: number;
}

const EMPTY_FACETS: Facets = { brands: [], colors: [], sizes: [], priceMin: 0, priceMax: 0 };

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
  const [total, setTotal] = useState(initialProducts.length);
  const [facets, setFacets] = useState<Facets>(EMPTY_FACETS);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [brands, setBrands] = useState<string[]>([]);
  const [colors, setColors] = useState<string[]>([]);
  const [sizes, setSizes] = useState<string[]>([]);
  const [minPrice, setMinPrice] = useState("");
  const [maxPrice, setMaxPrice] = useState("");
  const [inStock, setInStock] = useState(false);
  const [onSale, setOnSale] = useState(false);

  const activeFilterCount = brands.length + colors.length + sizes.length + Number(!!minPrice) + Number(!!maxPrice) + Number(inStock) + Number(onSale);

  const toggle = (value: string, values: string[], setValues: (values: string[]) => void) => {
    setLimit(PAGE_SIZE);
    setValues(values.includes(value) ? values.filter((item) => item !== value) : [...values, value]);
  };

  const clearFilters = () => {
    setBrands([]);
    setColors([]);
    setSizes([]);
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
        brands.forEach((brand) => params.append("brand", brand));
        colors.forEach((color) => params.append("color", color));
        sizes.forEach((size) => params.append("size", size));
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
    [activeCategory, initialCategory, searchQuery, sort, limit, brands, colors, sizes, minPrice, maxPrice, inStock, onSale],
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
          <div className="flex min-w-0 flex-1 items-center gap-2 overflow-x-auto pb-1 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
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

          <Button variant="outline" size="sm" onClick={() => setFiltersOpen((open) => !open)} className={cn("h-9 shrink-0 rounded-full", activeFilterCount > 0 && "border-primary bg-primary/10 text-primary")}>
            <Funnel className="size-3.5" />
            Filtres{activeFilterCount > 0 ? ` (${activeFilterCount})` : ""}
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
              {SORT_OPTIONS.map((o) => (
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
              <div><h3 className="font-semibold">Affiner votre sélection</h3><p className="text-xs text-muted-foreground">Prix, marque, couleur, taille et disponibilité</p></div>
              {activeFilterCount > 0 && <Button variant="ghost" size="sm" onClick={clearFilters}><X className="size-3.5" /> Tout effacer</Button>}
            </div>
            <div className="mt-5 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
              <FilterGroup label="Prix (DA)">
                <div className="flex items-center gap-2">
                  <input type="number" min={0} value={minPrice} onChange={(e) => { setMinPrice(e.target.value); setLimit(PAGE_SIZE); }} placeholder={facets.priceMin ? String(Math.floor(facets.priceMin)) : "Min"} className="h-9 min-w-0 flex-1 rounded-lg border border-border bg-background px-3 text-sm" />
                  <span className="text-muted-foreground">–</span>
                  <input type="number" min={0} value={maxPrice} onChange={(e) => { setMaxPrice(e.target.value); setLimit(PAGE_SIZE); }} placeholder={facets.priceMax ? String(Math.ceil(facets.priceMax)) : "Max"} className="h-9 min-w-0 flex-1 rounded-lg border border-border bg-background px-3 text-sm" />
                </div>
                <label className="mt-3 flex cursor-pointer items-center gap-2 text-sm"><input type="checkbox" checked={onSale} onChange={(e) => { setOnSale(e.target.checked); setLimit(PAGE_SIZE); }} className="size-4 accent-primary" /> Promotions uniquement</label>
                <label className="mt-2 flex cursor-pointer items-center gap-2 text-sm"><input type="checkbox" checked={inStock} onChange={(e) => { setInStock(e.target.checked); setLimit(PAGE_SIZE); }} className="size-4 accent-primary" /> En stock uniquement</label>
              </FilterGroup>

              <FilterGroup label="Marques">
                <div className="max-h-36 space-y-2 overflow-y-auto pr-1">
                  {facets.brands.length ? facets.brands.map((brand) => <label key={brand} className="flex cursor-pointer items-center gap-2 text-sm"><input type="checkbox" checked={brands.includes(brand)} onChange={() => toggle(brand, brands, setBrands)} className="size-4 accent-primary" /><span className="truncate">{brand}</span></label>) : <EmptyFacet />}
                </div>
              </FilterGroup>

              <FilterGroup label="Couleurs">
                <div className="flex flex-wrap gap-2">
                  {facets.colors.length ? facets.colors.map((color) => <button key={color.name} onClick={() => toggle(color.name, colors, setColors)} title={color.name} className={cn("flex items-center gap-2 rounded-full border px-2.5 py-1.5 text-xs", colors.includes(color.name) ? "border-primary bg-primary/10 text-primary" : "border-border")}><span className="size-3.5 rounded-full border border-black/10" style={{ backgroundColor: color.hex }} />{color.name}</button>) : <EmptyFacet />}
                </div>
              </FilterGroup>

              <FilterGroup label="Tailles / pointures">
                <div className="flex flex-wrap gap-2">
                  {facets.sizes.length ? facets.sizes.map((size) => <button key={size} onClick={() => toggle(size, sizes, setSizes)} className={cn("min-w-10 rounded-lg border px-2.5 py-1.5 text-xs font-medium", sizes.includes(size) ? "border-primary bg-primary/10 text-primary" : "border-border")}>{size}</button>) : <EmptyFacet />}
                </div>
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
          <span>{total} {total === 1 ? "produit" : "produits"}</span>
          {loading && <span className="flex items-center gap-1.5"><Loader2 className="size-3.5 animate-spin" /> Mise à jour…</span>}
        </div>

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
                clearFilters();
              }}
            >
              Réinitialiser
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
              Voir plus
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

function EmptyFacet() {
  return <span className="text-xs text-muted-foreground">Aucune option</span>;
}
