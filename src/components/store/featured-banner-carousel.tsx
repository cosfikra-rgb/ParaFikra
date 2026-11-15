"use client";

import * as React from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Sparkles,
  ShoppingBag,
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Truck,
  ShieldCheck,
  Check,
} from "lucide-react";
import Autoplay from "embla-carousel-autoplay";
import type { Product } from "@/lib/types";
import { formatDA } from "@/lib/format";
import { useCart } from "@/lib/store/cart";
import { useLanguage } from "@/components/store/language-provider";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Carousel,
  CarouselContent,
  CarouselItem,
  type CarouselApi,
} from "@/components/ui/carousel";

interface FeaturedBannerCarouselProps {
  id?: string;
  eyebrow?: string;
  title?: string;
  subtitle?: string | null;
  products: Product[];
  autoSlideDelay?: number;
}

export function FeaturedBannerCarousel({
  id = "nouveautes",
  eyebrow = "NOUVEAUTÉS",
  title = "Derniers Arrivages",
  subtitle = "Découvrez nos nouvelles pépites et soins d'exception",
  products,
  autoSlideDelay = 4500,
}: FeaturedBannerCarouselProps) {
  const router = useRouter();
  const { t } = useLanguage();
  const add = useCart((s) => s.add);

  const [api, setApi] = React.useState<CarouselApi>();
  const [current, setCurrent] = React.useState(0);
  const [count, setCount] = React.useState(0);

  // Autoplay plugin instance with pause on hover
  const autoplay = React.useRef(
    Autoplay({
      delay: autoSlideDelay,
      stopOnInteraction: false,
      stopOnMouseEnter: true,
    })
  );

  React.useEffect(() => {
    if (!api) return;
    setCount(api.scrollSnapList().length);
    setCurrent(api.selectedScrollSnap());

    const onSelect = () => {
      setCurrent(api.selectedScrollSnap());
    };

    api.on("select", onSelect);
    api.on("reInit", onSelect);

    return () => {
      api.off("select", onSelect);
    };
  }, [api]);

  // Requirement: if empty don't show an empty carousel
  if (!products || products.length === 0) {
    return null;
  }

  const handleQuickAdd = (product: Product, e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();

    const hasVariants = Boolean(
      product.lotManaged ||
        product.brands?.length ||
        product.colors?.length ||
        product.sizes?.length ||
        product.variantGroups?.length
    );

    if (hasVariants) {
      router.push(`/products/${product.slug}`);
      return;
    }

    const stock = product.inventory?.quantity ?? 0;
    if (stock <= 0) {
      toast.error(t("product.out") || "Produit en rupture de stock");
      return;
    }

    const image = product.images?.[0]?.url ?? "/product-placeholder.svg";
    add({
      productId: product.id,
      name: product.name,
      slug: product.slug,
      image,
      price: product.price,
      categoryName: product.category?.name,
      brandName: product.brands?.[0]?.name || product.brand || undefined,
      maxStock: stock,
    });
    toast.success(t("product.added") || "Produit ajouté au panier !");
  };

  return (
    <section
      id={id}
      className="relative scroll-mt-24 py-8 sm:py-12 border-b border-border/40 bg-gradient-to-b from-card/30 via-background to-card/20 overflow-hidden"
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6">
        {/* Section Header */}
        <div className="mb-6 flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <div className="mb-2 inline-flex items-center gap-2 rounded-full border border-primary/20 bg-primary/5 px-3 py-1 text-xs font-semibold uppercase tracking-wider text-primary">
              <Sparkles className="size-3.5" />
              <span>{eyebrow}</span>
            </div>
            <h2 className="font-display text-2xl font-bold tracking-tight text-foreground sm:text-3xl lg:text-4xl">
              {title}
            </h2>
            {subtitle && (
              <p className="mt-1 text-sm text-muted-foreground sm:text-base">
                {subtitle}
              </p>
            )}
          </div>

          {/* Navigation Controls (Arrows + Slide Counter) */}
          <div className="hidden sm:flex items-center gap-2 self-end">
            <span className="text-xs font-mono font-medium text-muted-foreground mr-1">
              {String(current + 1).padStart(2, "0")} / {String(count || products.length).padStart(2, "0")}
            </span>
            <Button
              variant="outline"
              size="icon"
              onClick={() => api?.scrollPrev()}
              aria-label="Diapositive précédente"
              className="size-9 rounded-full border-border/80 bg-card/80 text-foreground hover:bg-muted hover:border-primary/40 shadow-xs"
            >
              <ChevronLeft className="size-4" />
            </Button>
            <Button
              variant="outline"
              size="icon"
              onClick={() => api?.scrollNext()}
              aria-label="Diapositive suivante"
              className="size-9 rounded-full border-border/80 bg-card/80 text-foreground hover:bg-muted hover:border-primary/40 shadow-xs"
            >
              <ChevronRight className="size-4" />
            </Button>
          </div>
        </div>

        {/* Big Images Auto-Sliding Carousel */}
        <Carousel
          setApi={setApi}
          plugins={[autoplay.current]}
          opts={{
            loop: true,
            align: "center",
          }}
          className="w-full"
        >
          <CarouselContent className="-ml-0">
            {products.map((product) => {
              const image = product.images?.[0]?.url ?? "/product-placeholder.svg";
              const stock = product.inventory?.quantity ?? 0;
              const isOutOfStock = stock <= 0;
              const discountPct =
                product.compareAtPrice && product.compareAtPrice > product.price
                  ? Math.round(
                      ((product.compareAtPrice - product.price) / product.compareAtPrice) * 100
                    )
                  : 0;

              return (
                <CarouselItem key={product.id} className="pl-0 basis-full">
                  <div className="group relative overflow-hidden rounded-3xl border border-border/70 bg-gradient-to-br from-card/90 via-card to-background p-6 sm:p-8 lg:p-12 shadow-xl transition-all duration-300">
                    {/* Background accent aura */}
                    <div className="pointer-events-none absolute -right-20 -top-20 size-80 rounded-full bg-primary/10 blur-3xl" />
                    <div className="pointer-events-none absolute -left-20 -bottom-20 size-80 rounded-full bg-primary/5 blur-3xl" />

                    <div className="relative z-10 grid grid-cols-1 items-center gap-8 lg:grid-cols-12 lg:gap-12">
                      {/* Left: BIG Product Image Showcase */}
                      <div className="lg:col-span-5 flex justify-center">
                        <Link
                          href={`/products/${product.slug}`}
                          className="relative flex w-full max-w-[360px] sm:max-w-[420px] aspect-square items-center justify-center rounded-2xl border border-border/50 bg-gradient-to-b from-background/80 to-muted/30 p-6 sm:p-8 shadow-inner transition-transform duration-500 hover:scale-[1.02]"
                        >
                          {/* Floating Badges */}
                          <div className="absolute top-4 left-4 z-10 flex flex-col gap-1.5">
                            <Badge className="bg-primary text-primary-foreground shadow-xs text-xs font-semibold uppercase tracking-wider">
                              Nouveau
                            </Badge>
                            {discountPct > 0 && (
                              <Badge className="bg-destructive text-destructive-foreground shadow-xs text-xs font-bold">
                                -{discountPct}%
                              </Badge>
                            )}
                          </div>

                          <div className="absolute top-4 right-4 z-10">
                            <span
                              className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-medium ${
                                isOutOfStock
                                  ? "bg-destructive/10 text-destructive"
                                  : "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
                              }`}
                            >
                              <span
                                className={`size-1.5 rounded-full ${
                                  isOutOfStock ? "bg-destructive" : "bg-emerald-500 animate-pulse"
                                }`}
                              />
                              {isOutOfStock ? "Rupture" : "En stock"}
                            </span>
                          </div>

                          {/* The Big Image */}
                          <div className="relative size-full">
                            <Image
                              src={image}
                              alt={product.name}
                              fill
                              sizes="(max-width: 640px) 90vw, (max-width: 1024px) 50vw, 420px"
                              className="object-contain drop-shadow-xl transition-transform duration-500 group-hover:scale-105"
                              priority
                            />
                          </div>
                        </Link>
                      </div>

                      {/* Right: Product Details & Large CTAs */}
                      <div className="lg:col-span-7 flex flex-col justify-center text-left">
                        {/* Category & Brand pill */}
                        <div className="mb-3 flex flex-wrap items-center gap-2 text-xs font-medium text-muted-foreground">
                          {product.category?.name && (
                            <span className="rounded-md bg-muted px-2.5 py-1 text-foreground/80">
                              {product.category.name}
                            </span>
                          )}
                          {(product.brand || product.brands?.[0]?.name) && (
                            <span className="text-primary font-semibold tracking-wide">
                              {product.brand || product.brands?.[0]?.name}
                            </span>
                          )}
                        </div>

                        {/* Product Title */}
                        <Link href={`/products/${product.slug}`} className="group-hover:text-primary transition-colors">
                          <h3 className="font-display text-2xl font-bold tracking-tight text-foreground sm:text-3xl lg:text-4xl leading-tight">
                            {product.name}
                          </h3>
                        </Link>

                        {/* Description / Subtext */}
                        {(product.description || product.longDescription) && (
                          <p className="mt-3 text-sm text-muted-foreground sm:text-base line-clamp-2 sm:line-clamp-3 leading-relaxed">
                            {product.description || product.longDescription}
                          </p>
                        )}

                        {/* Price Display */}
                        <div className="mt-5 flex items-baseline gap-3">
                          <span className="font-display text-2xl sm:text-4xl font-extrabold text-primary">
                            {formatDA(product.price)}
                          </span>
                          {product.compareAtPrice && product.compareAtPrice > product.price && (
                            <span className="text-base sm:text-lg text-muted-foreground line-through">
                              {formatDA(product.compareAtPrice)}
                            </span>
                          )}
                        </div>

                        {/* Pharmacy perks list */}
                        <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs text-muted-foreground">
                          <div className="flex items-center gap-2">
                            <Truck className="size-4 text-primary shrink-0" />
                            <span>Livraison rapide 58 Wilayas</span>
                          </div>
                          <div className="flex items-center gap-2">
                            <ShieldCheck className="size-4 text-primary shrink-0" />
                            <span>Paiement sécurisé à la livraison</span>
                          </div>
                        </div>

                        {/* Large Call-To-Action Buttons */}
                        <div className="mt-6 flex flex-wrap items-center gap-3">
                          <Button
                            size="lg"
                            onClick={(e) => handleQuickAdd(product, e)}
                            disabled={isOutOfStock}
                            className="h-12 px-6 gap-2 bg-primary text-primary-foreground font-semibold hover:bg-primary/90 shadow-md text-sm sm:text-base"
                          >
                            <ShoppingBag className="size-5" />
                            <span>{isOutOfStock ? "Rupture de stock" : "Commander maintenant"}</span>
                          </Button>

                          <Button
                            asChild
                            variant="outline"
                            size="lg"
                            className="h-12 px-5 gap-2 border-border/80 text-foreground hover:bg-muted font-medium text-sm sm:text-base"
                          >
                            <Link href={`/products/${product.slug}`}>
                              <span>Découvrir le soin</span>
                              <ArrowRight className="size-4" />
                            </Link>
                          </Button>
                        </div>
                      </div>
                    </div>
                  </div>
                </CarouselItem>
              );
            })}
          </CarouselContent>
        </Carousel>

        {/* Bottom Interactive Slide Dots & Mobile Nav */}
        <div className="mt-5 flex items-center justify-between sm:justify-center gap-4">
          <div className="flex sm:hidden items-center gap-1.5">
            <Button
              variant="outline"
              size="icon"
              onClick={() => api?.scrollPrev()}
              aria-label="Précédent"
              className="size-8 rounded-full border-border/80"
            >
              <ChevronLeft className="size-3.5" />
            </Button>
            <Button
              variant="outline"
              size="icon"
              onClick={() => api?.scrollNext()}
              aria-label="Suivant"
              className="size-8 rounded-full border-border/80"
            >
              <ChevronRight className="size-3.5" />
            </Button>
          </div>

          {/* Dots */}
          <div className="flex items-center justify-center gap-2">
            {products.map((_, index) => (
              <button
                key={index}
                type="button"
                onClick={() => api?.scrollTo(index)}
                aria-label={`Aller à la diapositive ${index + 1}`}
                className={`h-2.5 rounded-full transition-all duration-300 focus:outline-none ${
                  current === index
                    ? "w-8 bg-primary"
                    : "w-2.5 bg-muted-foreground/30 hover:bg-muted-foreground/50"
                }`}
              />
            ))}
          </div>

          <span className="sm:hidden text-xs font-mono text-muted-foreground">
            {String(current + 1).padStart(2, "0")} / {String(products.length).padStart(2, "0")}
          </span>
        </div>
      </div>
    </section>
  );
}
