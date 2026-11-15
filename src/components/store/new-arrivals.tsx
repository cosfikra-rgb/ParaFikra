"use client";

import * as React from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import Autoplay from "embla-carousel-autoplay";
import { ChevronLeft, ChevronRight, ShoppingBag } from "lucide-react";
import { toast } from "sonner";
import type { Product } from "@/lib/types";
import { formatDA } from "@/lib/format";
import { useCart } from "@/lib/store/cart";
import { useLanguage } from "@/components/store/language-provider";
import { cn } from "@/lib/utils";
import {
  Carousel,
  CarouselContent,
  CarouselItem,
  type CarouselApi,
} from "@/components/ui/carousel";

interface NewArrivalsProps {
  id?: string;
  eyebrow?: string;
  title?: string;
  subtitle?: string | null;
  products: Product[];
  autoSlideDelay?: number;
}

export function NewArrivals({
  id = "nouveautes",
  eyebrow = "Nouveautés",
  title = "Derniers arrivages",
  subtitle,
  products,
  autoSlideDelay = 4500,
}: NewArrivalsProps) {
  const router = useRouter();
  const { t } = useLanguage();
  const add = useCart((s) => s.add);

  const [api, setApi] = React.useState<CarouselApi>();
  const [current, setCurrent] = React.useState(0);

  const autoplay = React.useRef(
    Autoplay({
      delay: autoSlideDelay,
      stopOnInteraction: false,
      stopOnMouseEnter: true,
    })
  );

  React.useEffect(() => {
    if (!api) return;
    setCurrent(api.selectedScrollSnap());
    const onSelect = () => setCurrent(api.selectedScrollSnap());
    api.on("select", onSelect);
    api.on("reInit", onSelect);
    return () => {
      api.off("select", onSelect);
    };
  }, [api]);

  if (!products || products.length === 0) return null;

  const quickAdd = (product: Product) => {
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

    add({
      productId: product.id,
      name: product.name,
      slug: product.slug,
      image: product.images?.[0]?.url ?? "/product-placeholder.svg",
      price: product.price,
      categoryName: product.category?.name,
      brandName: product.brands?.[0]?.name || product.brand || undefined,
      maxStock: stock,
    });
    toast.success(t("product.added") || "Produit ajouté au panier !");
  };

  return (
    <section id={id} className="scroll-mt-24 border-b border-[#0735701c] bg-white">
      <div className="mx-auto max-w-[1440px] px-[5%] py-16 sm:py-20">
        <header className="mb-8 flex flex-wrap items-end justify-between gap-6">
          <div>
            <div className="pf-eyebrow"><span />{eyebrow}</div>
            <h2 className="mt-4 text-3xl font-normal tracking-[-1.4px] text-[#132a47] sm:text-4xl">
              {title}
            </h2>
          </div>
          {subtitle && (
            <p className="max-w-xs text-[11px] leading-[1.8] text-[#71839a]">{subtitle}</p>
          )}
        </header>

        <div className="group/carousel relative">
          <Carousel
            setApi={setApi}
            plugins={[autoplay.current]}
            opts={{ loop: true }}
            className="w-full"
          >
            <CarouselContent className="-ml-0">
              {products.map((product) => {
                const image = product.images?.[0]?.url ?? "/product-placeholder.svg";
                const stock = product.inventory?.quantity ?? 0;
                const isOutOfStock = stock <= 0;
                const brandName = product.brand || product.brands?.[0]?.name;
                const discountPct =
                  product.compareAtPrice && product.compareAtPrice > product.price
                    ? Math.round(
                        ((product.compareAtPrice - product.price) / product.compareAtPrice) * 100
                      )
                    : 0;

                return (
                  <CarouselItem key={product.id} className="pl-0 basis-full">
                    <div className="relative h-[420px] overflow-hidden rounded-lg border border-[#e4eaf1] bg-[#f1f4f8] sm:h-[480px] lg:h-[560px]">
                      {/* Badges */}
                      <div className="absolute left-4 top-4 z-10 flex flex-col items-start gap-2 sm:left-6 sm:top-6">
                        <span className="rounded-full bg-[#073570] px-3 py-1 text-[9px] font-semibold uppercase tracking-[1.5px] text-white">
                          Nouveau
                        </span>
                        {discountPct > 0 && (
                          <span className="rounded-full bg-[#d64545] px-3 py-1 text-[9px] font-bold uppercase tracking-[1.5px] text-white">
                            −{discountPct}%
                          </span>
                        )}
                      </div>
                      <span
                        className={cn(
                          "absolute right-4 top-4 z-10 inline-flex items-center gap-1.5 rounded-full border bg-white px-2.5 py-1 text-[10px] font-medium sm:right-6 sm:top-6",
                          isOutOfStock
                            ? "border-[#d64545]/30 text-[#d64545]"
                            : "border-[#073570]/15 text-[#073570]"
                        )}
                      >
                        <span
                          className={cn(
                            "size-1.5 rounded-full",
                            isOutOfStock ? "bg-[#d64545]" : "animate-pulse bg-[#073570]"
                          )}
                        />
                        {isOutOfStock ? "Rupture" : "En stock"}
                      </span>

                      {/* Big picture */}
                      <div className="absolute inset-0 flex items-center justify-center p-10 sm:p-16">
                        <Link
                          href={`/products/${product.slug}`}
                          className="relative h-full w-full"
                          aria-label={product.name}
                        >
                          <Image
                            src={image}
                            alt={product.name}
                            fill
                            priority
                            sizes="(max-width: 1440px) 90vw, 1200px"
                            className="object-contain mix-blend-multiply transition-transform duration-500 group-hover/carousel:scale-[1.03]"
                          />
                        </Link>
                      </div>

                      {/* Caption overlay */}
                      <div className="absolute inset-x-0 bottom-0 z-10 bg-gradient-to-t from-[#0b2242]/85 via-[#0b2242]/40 to-transparent p-5 pt-16 sm:p-8 sm:pt-24">
                        <div className="flex flex-wrap items-end justify-between gap-4">
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[9px] uppercase tracking-[1.2px] text-[#b0c4de]">
                              {product.category?.name && <span>{product.category.name}</span>}
                              {brandName && (
                                <span className="font-semibold text-white/90">{brandName}</span>
                              )}
                            </div>
                            <Link
                              href={`/products/${product.slug}`}
                              className="mt-1.5 block truncate text-xl font-normal tracking-[-0.6px] text-white transition-colors hover:text-[#9fc1e8] sm:text-2xl"
                            >
                              {product.name}
                            </Link>
                            <div className="mt-1.5 flex items-baseline gap-2.5">
                              <span className="font-display text-xl italic text-white sm:text-2xl">
                                {formatDA(product.price)}
                              </span>
                              {product.compareAtPrice &&
                                product.compareAtPrice > product.price && (
                                  <span className="text-[13px] text-[#b0c4de] line-through">
                                    {formatDA(product.compareAtPrice)}
                                  </span>
                                )}
                            </div>
                          </div>

                          <div className="flex items-center gap-3">
                            <button
                              type="button"
                              onClick={() => quickAdd(product)}
                              disabled={isOutOfStock}
                              className="inline-flex cursor-pointer items-center gap-2.5 bg-[#073570] px-5 py-3 text-[11px] text-white transition-all hover:-translate-y-0.5 hover:bg-[#174c8d] disabled:pointer-events-none disabled:opacity-40"
                            >
                              <ShoppingBag size={14} />
                              <span>{isOutOfStock ? "Rupture de stock" : "Commander"}</span>
                            </button>
                            <Link
                              href={`/products/${product.slug}`}
                              className="inline-flex items-center gap-2 border-b border-white/40 pb-1 text-[11px] text-white transition-colors hover:border-white"
                            >
                              Voir la fiche
                            </Link>
                          </div>
                        </div>
                      </div>
                    </div>
                  </CarouselItem>
                );
              })}
            </CarouselContent>
          </Carousel>

          {/* Arrows */}
          <button
            type="button"
            onClick={() => api?.scrollPrev()}
            aria-label="Diapositive précédente"
            className="absolute left-4 top-1/2 z-20 grid size-11 -translate-y-1/2 cursor-pointer place-items-center rounded-full border border-[#e4eaf1] bg-white/90 text-[#073570] shadow-sm backdrop-blur transition-all hover:bg-white sm:left-6"
          >
            <ChevronLeft className="size-5" />
          </button>
          <button
            type="button"
            onClick={() => api?.scrollNext()}
            aria-label="Diapositive suivante"
            className="absolute right-4 top-1/2 z-20 grid size-11 -translate-y-1/2 cursor-pointer place-items-center rounded-full border border-[#e4eaf1] bg-white/90 text-[#073570] shadow-sm backdrop-blur transition-all hover:bg-white sm:right-6"
          >
            <ChevronRight className="size-5" />
          </button>

          {/* Dots */}
          <div className="absolute -bottom-9 left-1/2 z-20 flex -translate-x-1/2 items-center gap-2">
            {products.map((_, index) => (
              <button
                key={index}
                type="button"
                onClick={() => api?.scrollTo(index)}
                aria-label={`Aller à la diapositive ${index + 1}`}
                className={cn(
                  "h-2 cursor-pointer rounded-full transition-all duration-300",
                  current === index
                    ? "w-7 bg-[#073570]"
                    : "w-2 bg-[#c4d2e2] hover:bg-[#9db0c5]"
                )}
              />
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
