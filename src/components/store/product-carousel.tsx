"use client";

import * as React from "react";
import { ArrowRight, Sparkles, TrendingUp, type LucideIcon } from "lucide-react";
import Autoplay from "embla-carousel-autoplay";
import type { Product } from "@/lib/types";
import { ProductCard } from "@/components/store/product-card";
import {
  Carousel,
  CarouselContent,
  CarouselItem,
  CarouselNext,
  CarouselPrevious,
} from "@/components/ui/carousel";
import { Button } from "@/components/ui/button";

interface ProductCarouselProps {
  id: string;
  eyebrow: string;
  title: string;
  subtitle?: string | null;
  products: Product[];
  iconType?: "sparkles" | "trending";
  badgeText?: string;
  viewAllHref?: string;
  viewAllLabel?: string;
}

export function ProductCarousel({
  id,
  eyebrow,
  title,
  subtitle,
  products,
  iconType,
  badgeText,
  viewAllHref = "#boutique",
  viewAllLabel = "Voir tout",
}: ProductCarouselProps) {
  const Icon = iconType === "trending" || id === "meilleures-ventes" ? TrendingUp : Sparkles;

  const autoplay = React.useRef(
    Autoplay({
      delay: 3500,
      stopOnInteraction: false,
      stopOnMouseEnter: true,
    })
  );

  // Requirement: if empty don't show an empty carousel
  if (!products || products.length === 0) {
    return null;
  }

  const scrollToBoutique = (e: React.MouseEvent) => {
    if (viewAllHref.startsWith("#")) {
      e.preventDefault();
      const el = document.querySelector(viewAllHref);
      if (el) {
        el.scrollIntoView({ behavior: "smooth", block: "start" });
      }
    }
  };

  return (
    <section id={id} className="relative scroll-mt-24 py-10 sm:py-14 border-b border-border/40 bg-gradient-to-b from-transparent via-card/20 to-transparent">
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
          <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div className="max-w-2xl">
              <div className="mb-2 inline-flex items-center gap-2 rounded-full border border-primary/20 bg-primary/5 px-3 py-1 text-xs font-semibold uppercase tracking-wider text-primary">
                <Icon className="size-3.5" />
                <span>{eyebrow}</span>
                {badgeText && (
                  <span className="ml-1 rounded-full bg-primary/10 px-1.5 py-0.2 text-[10px] font-bold text-primary">
                    {badgeText}
                  </span>
                )}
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

            {/* Navigation & View All controls */}
            <div className="flex items-center gap-2 self-end sm:self-auto">
              <Button
                variant="ghost"
                size="sm"
                onClick={scrollToBoutique}
                className="group hidden gap-1 text-xs font-medium text-muted-foreground hover:text-foreground sm:inline-flex"
              >
                <span>{viewAllLabel}</span>
                <ArrowRight className="size-3.5 transition-transform group-hover:translate-x-0.5" />
              </Button>
              <div className="flex items-center gap-1.5">
                <CarouselPrevious className="static translate-y-0 size-9 rounded-full border border-border/80 bg-card/80 text-foreground hover:bg-muted hover:border-primary/40 shadow-xs transition-colors" />
                <CarouselNext className="static translate-y-0 size-9 rounded-full border border-border/80 bg-card/80 text-foreground hover:bg-muted hover:border-primary/40 shadow-xs transition-colors" />
              </div>
            </div>
          </div>

          {/* Slides */}
          <CarouselContent className="-ml-3 sm:-ml-4">
            {products.map((product, idx) => (
              <CarouselItem
                key={product.id}
                className="pl-3 sm:pl-4 basis-[68%] sm:basis-1/2 md:basis-1/3 lg:basis-1/4 xl:basis-1/5"
              >
                <ProductCard product={product} index={idx} />
              </CarouselItem>
            ))}
          </CarouselContent>
        </Carousel>
      </div>
    </section>
  );
}
