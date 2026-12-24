"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  Minus,
  Plus,
  ShoppingCart,
  Truck,
  ShieldCheck,
  RotateCcw,
  Check,
  Loader2,
} from "lucide-react";
import { toast } from "sonner";
import type { Product } from "@/lib/types";
import { formatDA } from "@/lib/format";
import { useCart } from "@/lib/store/cart";
import { useUI } from "@/lib/store/ui";
import {
  Dialog,
  DialogContent,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { ScrollArea } from "@/components/ui/scroll-area";
import { cn } from "@/lib/utils";
import { LotSelector } from "./lot-selector";
import { getDefaultLotId } from "@/lib/lots";
import { useLanguage } from "./language-provider";

export function ProductDetailDialog({
  productMap,
}: {
  productMap: Record<string, Product>;
}) {
  const { language } = useLanguage();
  const activeId = useUI((s) => s.activeProductId);
  const openProduct = useUI((s) => s.openProduct);
  const setCheckoutOpen = useUI((s) => s.setCheckoutOpen);

  const cachedProduct = activeId ? productMap[activeId] : undefined;
  const [fetchedProduct, setFetchedProduct] = useState<Product | null>(null);
  const [fetchedId, setFetchedId] = useState<string | null>(null);
  const [selectedBrandIdx, setSelectedBrandIdx] = useState(0);
  const [selectedColorIdx, setSelectedColorIdx] = useState(0);
  const [selectedSizeIdx, setSelectedSizeIdx] = useState(0);
  const [customIndexes, setCustomIndexes] = useState<Record<string, number>>({});
  const [qty, setQty] = useState(1);
  const [current, setCurrent] = useState(0);
  const [lotId, setLotId] = useState("");

  const add = useCart((s) => s.add);
  const closeCart = useCart((s) => s.close);

  // Fetch only when the active product is not in the cached map.
  // setState calls happen only inside async callbacks (allowed by the linter).
  useEffect(() => {
    if (!activeId || cachedProduct) return;
    let cancelled = false;
    fetch(`/api/products/${activeId}`)
      .then((r) => r.json())
      .then((data) => {
        if (cancelled) return;
        setFetchedProduct((data.product as Product) ?? null);
        setFetchedId(activeId);
      })
      .catch(() => {
        if (cancelled) return;
        setFetchedProduct(null);
        setFetchedId(activeId);
      });
    return () => {
      cancelled = true;
    };
  }, [activeId, cachedProduct]);

  // Loading is derived from activeId vs fetchedId (no setState in effect body).
  const loading = !!activeId && !cachedProduct && fetchedId !== activeId;
  const usableFetched = fetchedId === activeId ? fetchedProduct : null;

  const product = cachedProduct ?? usableFetched;

  // Reset gallery and variant/lot selection when the active product changes or loads
  // (React-recommended "adjust state during render" pattern — avoids setState in effect)
  const [prevActiveId, setPrevActiveId] = useState<string | null>(activeId);
  const [prevProductId, setPrevProductId] = useState<string | null>(null);

  const currentProductId = product?.id ?? null;
  if (activeId !== prevActiveId || currentProductId !== prevProductId) {
    if (activeId !== prevActiveId) {
      setPrevActiveId(activeId);
      setCurrent(0);
      setQty(1);
    }
    setPrevProductId(currentProductId);
    setSelectedBrandIdx(Math.max(0, product?.brands?.findIndex((variant) => variant.stock > 0) ?? 0));
    setSelectedColorIdx(Math.max(0, product?.colors?.findIndex((variant) => variant.stock > 0) ?? 0));
    setSelectedSizeIdx(Math.max(0, product?.sizes?.findIndex((variant) => variant.stock > 0) ?? 0));
    setCustomIndexes(Object.fromEntries((product?.variantGroups ?? []).map((group) => [group.id, Math.max(0, group.options.findIndex((option) => option.stock > 0))])));
    setLotId(getDefaultLotId(product?.lots));
  }

  const open = !!activeId;
  const images = product?.images ?? [];
  const brands = product?.brands ?? [];
  const selectedBrand = brands[selectedBrandIdx];
  const colors = product?.colors ?? [];
  const selectedColor = colors[selectedColorIdx];
  const sizes = product?.sizes ?? [];
  const selectedSize = sizes[selectedSizeIdx];
  const selectedCustomOptions = (product?.variantGroups ?? []).map((group) => ({ group, option: group.options[customIndexes[group.id] ?? 0] }));
  const customSelections = Object.fromEntries(selectedCustomOptions.filter(({ option }) => option).map(({ group, option }) => [group.name, option.name]));

  const selectedLot = product?.lots?.find((l) => l.id === lotId);
  const effectivePrice = (product?.lotManaged && selectedLot ? selectedLot.price : product?.price) ?? 0;

  const stock = Math.min(
    product?.lotManaged ? selectedLot?.quantity ?? 0 : product?.inventory?.quantity ?? 0,
    selectedBrand?.stock ?? Number.POSITIVE_INFINITY,
    selectedColor?.stock ?? Number.POSITIVE_INFINITY,
    selectedSize?.stock ?? Number.POSITIVE_INFINITY,
    ...selectedCustomOptions.map(({ option }) => option?.stock ?? 0),
  );
  const outOfStock = stock === 0;

  const handleAdd = (buyNow = false) => {
    if (!product) return;
    if (outOfStock) {
      toast.error("Produit en rupture de stock");
      return;
    }
    add(
      {
        productId: product.id,
        name: product.name,
        slug: product.slug,
        image: images[0]?.url ?? "/product-placeholder.svg",
        price: effectivePrice,
        lotId: selectedLot?.id,
        lotLabel: selectedLot?.label,
        lotExpiresAt: selectedLot?.expiresAt,
        categoryName: product.category?.name,
        brandName: selectedBrand?.name,
        colorName: selectedColor?.name,
        colorHex: selectedColor?.hex,
        sizeName: selectedSize?.name,
        customVariants: customSelections,
        maxStock: stock,
      },
      qty,
    );
    if (buyNow) {
      closeCart();
      setCheckoutOpen(true);
    } else {
      toast.success("Ajouté au panier", { description: `${qty} × ${product.name}` });
    }
    openProduct(null);
  };

  const handleClose = () => {
    openProduct(null);
    setFetchedProduct(null);
    setFetchedId(null);
    setLotId("");
  };

  return (
    <Dialog open={open} onOpenChange={(o) => !o && handleClose()}>
      <DialogContent
        showCloseButton
        className="max-w-5xl gap-0 overflow-hidden rounded-2xl border-border/60 bg-background p-0 sm:max-w-5xl"
      >
        <DialogTitle className="sr-only">
          {product?.name ?? "Détail produit"}
        </DialogTitle>
        <DialogDescription className="sr-only">
          Détails, variantes et ajout au panier
        </DialogDescription>

        {loading ? (
          <div className="grid h-[60vh] place-items-center">
            <Loader2 className="size-7 animate-spin text-primary" />
          </div>
        ) : product ? (
          <div className="grid max-h-[90vh] grid-cols-1 md:grid-cols-2">
            {/* Left: image gallery */}
            <div className="flex flex-col gap-3 border-b border-white/10 bg-muted/20 p-4 md:border-b-0 md:border-r">
              {/* Main image */}
              <div className="relative aspect-square w-full overflow-hidden rounded-2xl bg-background">
                {images[current]?.url ? (
                  <Image
                    src={images[current].url}
                    alt={images[current].alt ?? product.name}
                    fill
                    priority
                    sizes="(max-width: 768px) 100vw, 50vw"
                    className="object-cover transition-opacity duration-300"
                  />
                ) : (
                  <div className="grid h-full place-items-center text-muted-foreground">
                    <Loader2 className="size-6 animate-spin" />
                  </div>
                )}

                {/* Badges */}
                <div className="absolute left-3 top-3 flex flex-col gap-1.5">
                  {product.compareAtPrice &&
                    product.compareAtPrice > product.price && (
                      <Badge className="bg-dz-red text-white">
                        −
                        {Math.round(
                          ((product.compareAtPrice - product.price) /
                            product.compareAtPrice) *
                            100,
                        )}
                        %
                      </Badge>
                    )}
                  {product.isBestseller && (
                    <Badge className="bg-foreground text-background">
                      Best-seller
                    </Badge>
                  )}
                  {product.isNew && (
                    <Badge className="bg-primary text-primary-foreground">
                      Nouveau
                    </Badge>
                  )}
                </div>

                {/* Prev / next (desktop hover) */}
                {images.length > 1 && (
                  <>
                    <button
                      onClick={() =>
                        setCurrent((c) => (c - 1 + images.length) % images.length)
                      }
                      className="absolute left-2 top-1/2 grid size-9 -translate-y-1/2 place-items-center rounded-full bg-background/80 text-foreground shadow-md transition-colors hover:bg-background"
                      aria-label="Image précédente"
                    >
                      <svg
                        xmlns="http://www.w3.org/2000/svg"
                        width="16"
                        height="16"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2.5"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      >
                        <path d="m15 18-6-6 6-6" />
                      </svg>
                    </button>
                    <button
                      onClick={() =>
                        setCurrent((c) => (c + 1) % images.length)
                      }
                      className="absolute right-2 top-1/2 grid size-9 -translate-y-1/2 place-items-center rounded-full bg-background/80 text-foreground shadow-md transition-colors hover:bg-background"
                      aria-label="Image suivante"
                    >
                      <svg
                        xmlns="http://www.w3.org/2000/svg"
                        width="16"
                        height="16"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2.5"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      >
                        <path d="m9 18 6-6-6-6" />
                      </svg>
                    </button>
                  </>
                )}

                {/* Dots */}
                {images.length > 1 && (
                  <div className="absolute bottom-3 left-1/2 flex -translate-x-1/2 gap-1.5">
                    {images.map((_, i) => (
                      <button
                        key={i}
                        onClick={() => setCurrent(i)}
                        className={cn(
                          "h-1.5 rounded-full transition-all",
                          current === i
                            ? "w-5 bg-primary"
                            : "w-1.5 bg-foreground/30 hover:bg-foreground/50",
                        )}
                        aria-label={`Image ${i + 1}`}
                      />
                    ))}
                  </div>
                )}

                {outOfStock && (
                  <div className="absolute inset-0 grid place-items-center bg-background/70 backdrop-blur-[2px]">
                    <span className="rounded-full border border-dz-red/30 bg-background px-4 py-1.5 text-xs font-semibold uppercase tracking-widest text-dz-red">
                      Rupture de stock
                    </span>
                  </div>
                )}
              </div>

              {/* Thumbnails */}
              {images.length > 1 && (
                <div className="flex gap-2 overflow-x-auto pb-1 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                  {images.map((img, i) => (
                    <button
                      key={img.id ?? i}
                      onClick={() => setCurrent(i)}
                      className={cn(
                        "relative size-16 shrink-0 overflow-hidden rounded-lg border-2 transition-all sm:size-20",
                        current === i
                          ? "border-primary opacity-100"
                          : "border-transparent opacity-60 hover:opacity-100",
                      )}
                      aria-label={`Image ${i + 1}`}
                    >
                      <Image
                        src={img.url}
                        alt=""
                        fill
                        sizes="80px"
                        className="object-cover"
                      />
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Right: details */}
            <ScrollArea className="max-h-[90vh]">
              <div className="flex flex-col gap-5 p-5 sm:p-7">
                <div>
                  {product.brand && (
                    <span className="text-xs font-semibold uppercase tracking-[0.2em] text-primary">
                      {product.brand}
                    </span>
                  )}
                  <h2 className="mt-1 font-display text-2xl font-semibold leading-tight text-foreground sm:text-3xl">
                    {product.name}
                  </h2>

                  {product.salesCount > 0 && (
                    <p className="mt-2 text-sm text-muted-foreground">
                      {product.salesCount} vendu{product.salesCount > 1 ? "s" : ""}
                    </p>
                  )}
                </div>

                <div className="flex items-baseline gap-3">
                  <span className="font-display text-3xl font-semibold text-foreground">
                    {product.lotManaged && !selectedLot && (
                      <span className="me-2 text-sm text-muted-foreground">
                        {language === "ar" ? "ابتداءً من" : "À partir de"}
                      </span>
                    )}
                    {formatDA(effectivePrice)}
                  </span>
                  {!product.lotManaged &&
                    product.compareAtPrice &&
                    product.compareAtPrice > product.price && (
                      <span className="text-sm text-muted-foreground line-through">
                        {formatDA(product.compareAtPrice)}
                      </span>
                    )}
                </div>

                <p className="text-sm leading-relaxed text-muted-foreground">
                  {product.longDescription ?? product.description}
                </p>

                <Separator />

                {/* Lots */}
                {product.lotManaged && !!product.lots?.length && (
                  <LotSelector
                    lots={product.lots ?? []}
                    selectedId={lotId}
                    onChange={(id) => {
                      setLotId(id);
                      setQty(1);
                    }}
                  />
                )}
                {product.lotManaged && !!product.lots?.length && !selectedLot && (
                  <p className="mt-2 text-sm text-muted-foreground">
                    {language === "ar"
                      ? "اختر دفعة للمتابعة"
                      : "Sélectionnez un lot pour commander."}
                  </p>
                )}

                {brands.length > 0 && (
                  <div className="flex flex-col gap-2">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold uppercase tracking-wider text-foreground">Marque</span>
                      {selectedBrand && <span className="text-xs text-muted-foreground">{selectedBrand.name} · {selectedBrand.stock} en stock</span>}
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {brands.map((brand, i) => (
                        <button key={brand.id} onClick={() => { setSelectedBrandIdx(i); setQty((q) => Math.max(1, Math.min(q, brand.stock))); }} disabled={brand.stock === 0} className={cn("rounded-lg border px-3 py-2 text-xs font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-40", i === selectedBrandIdx ? "border-primary bg-primary/10 text-primary" : "border-border/70 hover:bg-accent")}>{brand.name}</button>
                      ))}
                    </div>
                  </div>
                )}

                {/* Colors */}
                {colors.length > 0 && (
                  <div className="flex flex-col gap-2">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold uppercase tracking-wider text-foreground">
                        Variante
                      </span>
                      {selectedColor && (
                        <span className="text-xs text-muted-foreground">
                          {selectedColor.name} · {selectedColor.stock} en stock
                        </span>
                      )}
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {colors.map((c, i) => (
                        <button
                          key={c.id}
                          onClick={() => { setSelectedColorIdx(i); setQty((q) => Math.max(1, Math.min(q, c.stock))); }}
                          disabled={c.stock === 0}
                          className={cn(
                            "relative flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-40",
                            i === selectedColorIdx
                              ? "border-primary bg-primary/5 text-foreground"
                              : "border-border/70 hover:bg-accent",
                          )}
                          title={c.name}
                        >
                          <span
                            className="size-3.5 rounded-full border border-black/10"
                            style={{ backgroundColor: c.hex }}
                          />
                          {c.name}
                          {i === selectedColorIdx && (
                            <Check className="size-3.5 text-primary" />
                          )}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {sizes.length > 0 && (
                  <div className="flex flex-col gap-2">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold uppercase tracking-wider text-foreground">Taille / pointure</span>
                      {selectedSize && <span className="text-xs text-muted-foreground">{selectedSize.name} · {selectedSize.stock} en stock</span>}
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {sizes.map((size, i) => (
                        <button key={size.id} onClick={() => { setSelectedSizeIdx(i); setQty((q) => Math.max(1, Math.min(q, size.stock))); }} disabled={size.stock === 0} className={cn("min-w-11 rounded-lg border px-3 py-2 text-xs font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-40", i === selectedSizeIdx ? "border-primary bg-primary/10 text-primary" : "border-border/70 hover:bg-accent")}>{size.name}</button>
                      ))}
                    </div>
                  </div>
                )}

                {(product.variantGroups ?? []).map((group) => {
                  const selectedIndex = customIndexes[group.id] ?? 0;
                  const selectedOption = group.options[selectedIndex];
                  return (
                    <div key={group.id} className="flex flex-col gap-2">
                      <div className="flex items-center justify-between"><span className="text-xs font-semibold uppercase tracking-wider">{group.name}</span>{selectedOption && <span className="text-xs text-muted-foreground">{selectedOption.name} · {selectedOption.stock} en stock</span>}</div>
                      <div className="flex flex-wrap gap-2">{group.options.map((option, index) => <button key={option.id} onClick={() => { setCustomIndexes((current) => ({ ...current, [group.id]: index })); setQty((current) => Math.max(1, Math.min(current, option.stock))); }} disabled={!option.stock} className={cn("rounded-lg border px-3 py-2 text-xs font-semibold disabled:opacity-40", selectedIndex === index ? "border-primary bg-primary/10 text-primary" : "border-border/70")}>{option.name}</button>)}</div>
                    </div>
                  );
                })}

                {/* Quantity + add to cart */}
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
                  <div className="flex items-center justify-between rounded-full border border-border/70 p-1 sm:justify-start">
                    <button
                      onClick={() => setQty((q) => Math.max(1, q - 1))}
                      className="grid size-9 place-items-center rounded-full text-muted-foreground hover:bg-accent hover:text-foreground disabled:opacity-40"
                      disabled={qty <= 1}
                      aria-label="Diminuer la quantité"
                    >
                      <Minus className="size-4" />
                    </button>
                    <span className="w-10 text-center text-sm font-semibold tabular-nums">
                      {qty}
                    </span>
                    <button
                      onClick={() =>
                        setQty((q) => Math.min(stock || 99, q + 1))
                      }
                      className="grid size-9 place-items-center rounded-full text-muted-foreground hover:bg-accent hover:text-foreground disabled:opacity-40"
                      disabled={qty >= (stock || 99)}
                      aria-label="Augmenter la quantité"
                    >
                      <Plus className="size-4" />
                    </button>
                  </div>

                  <Button
                    onClick={() => handleAdd(false)}
                    disabled={outOfStock}
                    size="lg"
                    className="h-11 flex-1 gap-2 rounded-full gradient-pharma text-white shadow-pharma hover:opacity-90"
                  >
                    <ShoppingCart className="size-4" />
                    {outOfStock ? "Rupture de stock" : "Ajouter au panier"}
                  </Button>
                  <Button onClick={() => handleAdd(true)} disabled={outOfStock} size="lg" className="h-11 flex-1 rounded-full gradient-pharma text-white">Acheter maintenant</Button>
                </div>

                {/* Trust row */}
                <div className="grid grid-cols-3 gap-2 rounded-xl border border-border/60 bg-muted/30 p-3 text-center">
                  <div className="flex flex-col items-center gap-1 text-[11px] text-muted-foreground">
                    <Truck className="size-4 text-primary" />
                    <span>Livraison 24-48h</span>
                  </div>
                  <div className="flex flex-col items-center gap-1 text-[11px] text-muted-foreground">
                    <ShieldCheck className="size-4 text-primary" />
                    <span>Authentique</span>
                  </div>
                  <div className="flex flex-col items-center gap-1 text-[11px] text-muted-foreground">
                    <RotateCcw className="size-4 text-primary" />
                    <span>Retours 7j</span>
                  </div>
                </div>

                {/* Details accordion */}
                {(product.ingredients ||
                  product.usage ||
                  product.longDescription) && (
                  <Accordion
                    type="multiple"
                    className="rounded-xl border border-border/60 px-4"
                  >
                    {product.longDescription && (
                      <AccordionItem value="desc">
                        <AccordionTrigger className="text-sm font-medium">
                          Description complète
                        </AccordionTrigger>
                        <AccordionContent className="text-sm leading-relaxed text-muted-foreground">
                          {product.longDescription}
                        </AccordionContent>
                      </AccordionItem>
                    )}
                    {product.ingredients && (
                      <AccordionItem value="ingredients">
                        <AccordionTrigger className="text-sm font-medium">
                          Ingrédients
                        </AccordionTrigger>
                        <AccordionContent className="text-sm leading-relaxed text-muted-foreground">
                          {product.ingredients}
                        </AccordionContent>
                      </AccordionItem>
                    )}
                    {product.usage && (
                      <AccordionItem value="usage">
                        <AccordionTrigger className="text-sm font-medium">
                          Mode d&apos;emploi
                        </AccordionTrigger>
                        <AccordionContent className="text-sm leading-relaxed text-muted-foreground">
                          {product.usage}
                        </AccordionContent>
                      </AccordionItem>
                    )}
                  </Accordion>
                )}
              </div>
            </ScrollArea>
          </div>
        ) : (
          <div className="grid h-[40vh] place-items-center">
            <Loader2 className="size-7 animate-spin text-primary" />
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
