"use client";

import type { Product } from "@/lib/types";
import { ClassicBanner } from "@/components/store/classic-banner";

interface BestSellersBannerProps {
  id?: string;
  eyebrow?: string;
  title?: string;
  subtitle?: string | null;
  products: Product[];
  autoSlideDelay?: number;
}

export function BestSellersGrid({
  id = "meilleures-ventes",
  eyebrow = "Les plus populaires",
  title = "Meilleures ventes",
  subtitle,
  products,
  autoSlideDelay,
}: BestSellersBannerProps) {
  if (!products || products.length === 0) return null;

  return (
    <section id={id} className="scroll-mt-24 bg-[#f8f9fb]">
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

        <ClassicBanner products={products} badgeLabel="Best Seller" autoSlideDelay={autoSlideDelay} />
      </div>
    </section>
  );
}
