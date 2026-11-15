"use client";

import * as React from "react";
import Image from "next/image";
import { Award, ArrowRight, ShieldCheck, Sparkles } from "lucide-react";
import Autoplay from "embla-carousel-autoplay";
import type { BrandItem } from "@/lib/types";
import {
  Carousel,
  CarouselContent,
  CarouselItem,
  CarouselNext,
  CarouselPrevious,
} from "@/components/ui/carousel";
import { useUI } from "@/lib/store/ui";

interface BrandsCarouselProps {
  id?: string;
  eyebrow?: string;
  title: string;
  subtitle?: string | null;
  brands: BrandItem[];
}

export function BrandsCarousel({
  id = "marques",
  eyebrow = "LABORATOIRES ET MARQUES",
  title,
  subtitle,
  brands,
}: BrandsCarouselProps) {
  const { setSearchQuery } = useUI();

  const autoplay = React.useRef(
    Autoplay({
      delay: 3000,
      stopOnInteraction: false,
      stopOnMouseEnter: true,
    })
  );

  // Requirement: if empty or no logos, don't show an empty carousel
  const validBrands = React.useMemo(() => {
    return (brands || []).filter((b) => Boolean(b.logo && b.logo.trim().length > 0));
  }, [brands]);

  if (validBrands.length === 0) {
    return null;
  }

  const handleBrandClick = (brandName: string) => {
    setSearchQuery(brandName);
    const boutique = document.getElementById("boutique");
    if (boutique) {
      boutique.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  };

  return (
    <section id={id} className="relative scroll-mt-24 py-12 sm:py-16 border-t border-border/40 bg-card/30">
      <div className="mx-auto max-w-7xl px-4 sm:px-6">
        <Carousel
          plugins={[autoplay.current]}
          opts={{
            loop: true,
            align: "start",
            containScroll: "trimSnaps",
          }}
          className="w-full"
        >
          {/* Header */}
          <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div className="max-w-2xl">
              <div className="mb-2 inline-flex items-center gap-2 rounded-full border border-primary/20 bg-primary/5 px-3 py-1 text-xs font-semibold uppercase tracking-wider text-primary">
                <ShieldCheck className="size-3.5" />
                <span>{eyebrow}</span>
              </div>
              <h2 className="font-display text-2xl font-bold tracking-tight text-foreground sm:text-3xl lg:text-4xl">
                {title}
              </h2>
              {subtitle && (
                <p className="mt-2 text-sm text-muted-foreground sm:text-base">
                  {subtitle}
                </p>
              )}
            </div>

            {/* Carousel navigation arrows */}
            <div className="flex items-center gap-1.5 self-end sm:self-auto">
              <CarouselPrevious className="static translate-y-0 size-9 rounded-full border border-border/80 bg-card/80 text-foreground hover:bg-muted hover:border-primary/40 shadow-xs transition-colors" />
              <CarouselNext className="static translate-y-0 size-9 rounded-full border border-border/80 bg-card/80 text-foreground hover:bg-muted hover:border-primary/40 shadow-xs transition-colors" />
            </div>
          </div>

          {/* Brands list */}
          <CarouselContent className="-ml-3 sm:-ml-4">
            {validBrands.map((brand) => (
              <CarouselItem
                key={brand.id}
                className="pl-3 sm:pl-4 basis-[45%] sm:basis-1/3 md:basis-1/4 lg:basis-1/5 xl:basis-1/6"
              >
                <button
                  type="button"
                  onClick={() => handleBrandClick(brand.name)}
                  className="group relative flex w-full flex-col items-center justify-center rounded-xl border border-border/60 bg-card/60 p-4 transition-all duration-300 hover:border-primary/40 hover:bg-card hover:shadow-md focus:outline-none focus:ring-2 focus:ring-primary/20 text-center"
                >
                  <div className="relative flex h-20 w-full items-center justify-center overflow-hidden rounded-lg bg-background/50 p-2 transition-transform duration-300 group-hover:scale-105">
                    {brand.logo ? (
                      <Image
                        src={brand.logo}
                        alt={brand.name}
                        fill
                        sizes="(max-width: 640px) 45vw, (max-width: 1024px) 25vw, 16vw"
                        className="object-contain p-2"
                      />
                    ) : (
                      <div className="flex flex-col items-center justify-center gap-1">
                        <Award className="size-6 text-primary/70 transition-colors group-hover:text-primary" />
                        <span className="line-clamp-1 font-display text-xs font-bold text-foreground">
                          {brand.name}
                        </span>
                      </div>
                    )}
                  </div>
                  <span className="mt-2.5 line-clamp-1 text-xs font-semibold text-foreground/90 transition-colors group-hover:text-primary">
                    {brand.name}
                  </span>
                </button>
              </CarouselItem>
            ))}
          </CarouselContent>
        </Carousel>
      </div>
    </section>
  );
}
