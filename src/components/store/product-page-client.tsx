"use client";

import { cldOptimize } from "@/lib/cloudinary-url";
import { LotSelector } from "./lot-selector";
import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { Check, ChevronLeft, Minus, Plus, ShoppingCart, ShieldCheck, Truck, ZoomIn } from "lucide-react";
import { toast } from "sonner";
import type { Product } from "@/lib/types";
import { formatDA } from "@/lib/format";
import { useCart } from "@/lib/store/cart";
import { useUI } from "@/lib/store/ui";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { useLanguage } from "@/components/store/language-provider";
import { getDefaultLotId } from "@/lib/lots";

export function ProductPageClient({ product }: { product: Product }) {
  const { t, language } = useLanguage();
  const [imageIndex, setImageIndex] = useState(0);
  const [brandIndex, setBrandIndex] = useState(() => Math.max(0, product.brands?.findIndex((variant) => variant.stock > 0) ?? 0));
  const [colorIndex, setColorIndex] = useState(() => Math.max(0, product.colors?.findIndex((variant) => variant.stock > 0) ?? 0));
  const [sizeIndex, setSizeIndex] = useState(() => Math.max(0, product.sizes?.findIndex((variant) => variant.stock > 0) ?? 0));
  const [customIndexes, setCustomIndexes] = useState<Record<string, number>>(() => Object.fromEntries((product.variantGroups ?? []).map((group) => [group.id, Math.max(0, group.options.findIndex((option) => option.stock > 0))])));
  const [quantity, setQuantity] = useState(1);
  const [lotId, setLotId] = useState(() => getDefaultLotId(product.lots));
  const [isZoomed, setIsZoomed] = useState(false);
  const [zoomPos, setZoomPos] = useState({ x: 50, y: 50 });

  // Sync state if product prop changes (client navigation)
  const [prevProductId, setPrevProductId] = useState(product.id);
  if (product.id !== prevProductId) {
    setPrevProductId(product.id);
    setImageIndex(0);
    setBrandIndex(Math.max(0, product.brands?.findIndex((variant) => variant.stock > 0) ?? 0));
    setColorIndex(Math.max(0, product.colors?.findIndex((variant) => variant.stock > 0) ?? 0));
    setSizeIndex(Math.max(0, product.sizes?.findIndex((variant) => variant.stock > 0) ?? 0));
    setCustomIndexes(Object.fromEntries((product.variantGroups ?? []).map((group) => [group.id, Math.max(0, group.options.findIndex((option) => option.stock > 0))])));
    setQuantity(1);
    setLotId(getDefaultLotId(product.lots));
  }

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = Math.max(0, Math.min(100, ((e.clientX - rect.left) / rect.width) * 100));
    const y = Math.max(0, Math.min(100, ((e.clientY - rect.top) / rect.height) * 100));
    setZoomPos({ x, y });
  };
  const selectedLot = product.lots?.find(lot => lot.id === lotId);
  const price = selectedLot?.price ?? product.price;
  const add = useCart((s) => s.add);
  const closeCart = useCart((s) => s.close);
  const setCheckoutOpen = useUI((s) => s.setCheckoutOpen);
  const images = product.images ?? [];
  const brands = product.brands ?? [];
  const colors = product.colors ?? [];
  const sizes = product.sizes ?? [];
  const selectedBrand = brands[brandIndex];
  const selectedColor = colors[colorIndex];
  const selectedSize = sizes[sizeIndex];
  const selectedCustomOptions = (product.variantGroups ?? []).map((group) => ({ group, option: group.options[customIndexes[group.id] ?? 0] }));
  const customSelections = Object.fromEntries(selectedCustomOptions.filter(({ option }) => option).map(({ group, option }) => [group.name, option.name]));
  const stock = Math.min(
    product.lotManaged ? selectedLot?.quantity ?? 0 : product.inventory?.quantity ?? 0,
    selectedBrand?.stock ?? Number.POSITIVE_INFINITY,
    selectedColor?.stock ?? Number.POSITIVE_INFINITY,
    selectedSize?.stock ?? Number.POSITIVE_INFINITY,
    ...selectedCustomOptions.map(({ option }) => option?.stock ?? 0),
  );

  const chooseVariant = (setIndex: (index: number) => void, index: number, variantStock: number) => {
    setIndex(index);
    setQuantity((current) => Math.max(1, Math.min(current, variantStock)));
  };

  const addToCart = (buyNow = false) => {
    if (!stock) return toast.error(t("product.out"));
    add({
      productId: product.id,
      name: product.name,
      slug: product.slug,
      image: images[0]?.url ?? "/product-placeholder.svg",
      price,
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
    }, quantity);
    if (buyNow) {
      closeCart();
      setCheckoutOpen(true);
    } else {
      toast.success(t("product.added"));
    }
  };

  return (
    <main className="flex-1">
      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 sm:py-12">
        <Link href={`/categories/${product.category?.slug ?? ""}`} className="mb-6 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-primary">
          <ChevronLeft className="size-4 rtl:rotate-180" /> {product.category?.name ?? t("product.back")}
        </Link>
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-2 lg:gap-14">
          <div className="min-w-0">
            <div
              className="group relative aspect-square cursor-zoom-in overflow-hidden rounded-3xl bg-muted/40 select-none"
              onMouseEnter={() => setIsZoomed(true)}
              onMouseLeave={() => setIsZoomed(false)}
              onMouseMove={handleMouseMove}
              onClick={() => setIsZoomed((prev) => !prev)}
            >
              <div
                className="relative size-full transition-transform duration-100 ease-out will-change-transform"
                style={{
                  transformOrigin: `${zoomPos.x}% ${zoomPos.y}%`,
                  transform: isZoomed ? "scale(2.2)" : "scale(1)",
                }}
              >
                <Image
                  src={images[imageIndex]?.url ?? "/product-placeholder.svg"}
                  alt={product.name}
                  fill
                  priority
                  sizes="(max-width: 1024px) 100vw, 50vw"
                  className="pointer-events-none object-cover"
                />
              </div>

              {/* Loupe hint badge */}
              <div
                className={cn(
                  "pointer-events-none absolute bottom-3 right-3 flex items-center gap-1.5 rounded-full border border-border/60 bg-background/80 px-3 py-1.5 text-xs font-medium text-foreground backdrop-blur-md transition-opacity duration-200",
                  isZoomed ? "opacity-0" : "opacity-90 group-hover:opacity-100"
                )}
              >
                <ZoomIn className="size-3.5 text-primary" />
                <span>{language === "ar" ? "تكبير الصورة" : "Survoler pour zoomer"}</span>
              </div>
            </div>
            {images.length > 1 && <div className="mt-3 flex gap-2 overflow-x-auto">{images.map((image, index) => <button key={image.id} onClick={() => { setImageIndex(index); setIsZoomed(false); }} className={cn("relative size-20 shrink-0 overflow-hidden rounded-xl border-2", imageIndex === index ? "border-primary" : "border-transparent")}><Image src={image.url} alt="" fill sizes="80px" className="object-cover" /></button>)}</div>}
          </div>

          <div className="flex min-w-0 flex-col justify-center [overflow-wrap:anywhere]">
            <p className="text-xs font-semibold uppercase tracking-[.2em] text-primary">{product.brand ?? product.category?.name}</p>
            <h1 className="mt-2 font-display text-4xl font-semibold leading-tight sm:text-5xl">{product.name}</h1>
            {(product.longDescription || product.description) && <p className="mt-5 text-base leading-relaxed text-muted-foreground">{product.longDescription || product.description}</p>}
            <div className="mt-6 flex flex-wrap items-baseline gap-3"><span className="font-display text-3xl font-semibold">{product.lotManaged && !selectedLot && <span className="me-2 text-sm">{language === "ar" ? "ابتداءً من" : "À partir de"}</span>}{formatDA(price)}</span>{!product.lotManaged && product.compareAtPrice && product.compareAtPrice > product.price && <span className="text-muted-foreground line-through">{formatDA(product.compareAtPrice)}</span>}</div>

            {!stock && <p className="mt-4 w-fit rounded-full border border-dz-red/30 px-4 py-1.5 text-xs font-semibold uppercase tracking-wider text-dz-red">{t("product.outShort")}</p>}

            {product.lotManaged && !!product.lots?.length && <LotSelector lots={product.lots ?? []} selectedId={lotId} onChange={id => { setLotId(id); setQuantity(1); }} />}

            {brands.length > 0 && <VariantBlock label={t("product.brand")} value={selectedBrand?.name}><div className="flex flex-wrap gap-2">{brands.map((brand, index) => <button key={brand.id} onClick={() => chooseVariant(setBrandIndex, index, brand.stock)} disabled={!brand.stock} className={cn("rounded-xl border px-3 py-2 text-sm font-semibold disabled:opacity-40", brandIndex === index ? "border-primary bg-primary/10 text-primary" : "border-border")}>{brand.name}</button>)}</div></VariantBlock>}

            {colors.length > 0 && <VariantBlock label={t("product.color")} value={selectedColor?.name}><div className="flex flex-wrap gap-2">{colors.map((color, index) => <button key={color.id} onClick={() => chooseVariant(setColorIndex, index, color.stock)} disabled={!color.stock} className={cn("flex items-center gap-2 rounded-full border px-3 py-2 text-sm disabled:opacity-40", colorIndex === index ? "border-primary bg-primary/10" : "border-border")}><span className="size-4 rounded-full border" style={{ backgroundColor: color.hex }} />{color.name}{colorIndex === index && <Check className="size-3.5 text-primary" />}</button>)}</div></VariantBlock>}

            {sizes.length > 0 && <VariantBlock label={t("product.size")} value={selectedSize?.name}><div className="flex flex-wrap gap-2">{sizes.map((size, index) => <button key={size.id} onClick={() => chooseVariant(setSizeIndex, index, size.stock)} disabled={!size.stock} className={cn("min-w-12 rounded-xl border px-3 py-2 text-sm font-semibold disabled:opacity-40", sizeIndex === index ? "border-primary bg-primary/10 text-primary" : "border-border")}>{size.name}</button>)}</div></VariantBlock>}

            {(product.variantGroups ?? []).map((group) => {
              const selectedIndex = customIndexes[group.id] ?? 0;
              const selectedOption = group.options[selectedIndex];
              return <VariantBlock key={group.id} label={group.name} value={selectedOption?.name}><div className="flex flex-wrap gap-2">{group.options.map((option, index) => <button key={option.id} onClick={() => { setCustomIndexes((current) => ({ ...current, [group.id]: index })); setQuantity((current) => Math.max(1, Math.min(current, option.stock))); }} disabled={!option.stock} className={cn("rounded-xl border px-3 py-2 text-sm font-semibold disabled:opacity-40", selectedIndex === index ? "border-primary bg-primary/10 text-primary" : "border-border")}>{option.name}</button>)}</div></VariantBlock>;
            })}

            {product.lotManaged && !!product.lots?.length && !selectedLot && <p className="mt-4 text-sm text-muted-foreground">{language === "ar" ? "اختر دفعة للمتابعة" : "Sélectionnez un lot pour commander."}</p>}
            <div className="mt-7 grid grid-cols-1 gap-3 sm:flex sm:flex-wrap">
              <div className="flex shrink-0 items-center justify-self-start rounded-full border p-1"><button onClick={() => setQuantity((q) => Math.max(1, q - 1))} className="grid size-10 place-items-center"><Minus className="size-4" /></button><span className="w-9 text-center font-semibold">{quantity}</span><button onClick={() => setQuantity((q) => Math.min(stock || 1, q + 1))} className="grid size-10 place-items-center"><Plus className="size-4" /></button></div>
              <Button onClick={() => addToCart(false)} disabled={!stock} size="lg" className="h-12 flex-1 rounded-full" variant="outline"><ShoppingCart className="size-4" /> {stock ? t("product.add") : t("product.outShort")}</Button>
              {!!stock && <Button onClick={() => addToCart(true)} size="lg" className="h-12 flex-1 rounded-full gradient-pharma text-white">{t("product.buy")}</Button>}
            </div>
            <div className="mt-6 grid grid-cols-2 gap-3 rounded-2xl border bg-muted/20 p-4 text-sm text-muted-foreground"><span className="flex items-center gap-2"><Truck className="size-4 text-primary" /> {t("product.delivery")}</span><span className="flex items-center gap-2"><ShieldCheck className="size-4 text-primary" /> {t("product.cod")}</span></div>
            {(product.ingredients || product.usage) && <div className="mt-8 space-y-5 border-t pt-6">{product.ingredients && <section><h2 className="font-semibold">{language === "ar" ? "المكونات" : "Ingrédients"}</h2><p className="mt-1 text-sm leading-relaxed text-muted-foreground">{product.ingredients}</p></section>}{product.usage && <section><h2 className="font-semibold">{language === "ar" ? "طريقة الاستخدام" : "Mode d’emploi"}</h2><p className="mt-1 text-sm leading-relaxed text-muted-foreground">{product.usage}</p></section>}</div>}
          </div>
        </div>
      </div>

      {product.landingPageImage && <section className="mx-auto max-w-5xl px-0 pb-12 sm:px-6"><img src={cldOptimize(product.landingPageImage, 1400)} loading="lazy" alt={`Présentation détaillée de ${product.name}`} className="h-auto w-full sm:rounded-3xl" /></section>}
    </main>
  );
}

function VariantBlock({ label, value, children }: { label: string; value?: string; children: React.ReactNode }) {
  return <div className="mt-7"><div className="mb-2 flex justify-between text-xs font-semibold uppercase tracking-wider"><span>{label}</span><span className="text-muted-foreground">{value}</span></div>{children}</div>;
}
