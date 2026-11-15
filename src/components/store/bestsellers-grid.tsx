"use client";

import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import type { Product } from "@/lib/types";
import { ProductCard } from "@/components/store/product-card";
import { useLanguage } from "@/components/store/language-provider";

interface BestSellersGridProps {
  id?: string;
  eyebrow?: string;
  title?: string;
  subtitle?: string | null;
  products: Product[];
}

export function BestSellersGrid({
  id = "meilleures-ventes",
  eyebrow = "Les plus populaires",
  title = "Meilleures ventes",
  subtitle,
  products,
}: BestSellersGridProps) {
  const { t } = useLanguage();

  if (!products || products.length === 0) return null;

  return (
    <section id={id} className="scroll-mt-24 bg-[#f8f9fb]">
      <div className="mx-auto max-w-[1440px] px-[5%] py-16 sm:py-20">
        <header className="mb-10 flex flex-wrap items-end justify-between gap-6">
          <div>
            <div className="pf-eyebrow"><span />{eyebrow}</div>
            <h2 className="mt-4 text-3xl font-normal tracking-[-1.4px] text-[#132a47] sm:text-4xl">
              {title}
            </h2>
          </div>
          <div className="flex flex-col items-end gap-3">
            {subtitle && (
              <p className="max-w-xs text-right text-[11px] leading-[1.8] text-[#71839a]">
                {subtitle}
              </p>
            )}
            <Link href="#boutique" className="pf-text-link">
              Voir tout <ArrowUpRight size={15} />
            </Link>
          </div>
        </header>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4">
          {products.map((product, i) => (
            <div key={product.id} className="relative">
              <span
                aria-hidden="true"
                className="pointer-events-none absolute -top-4 left-2 z-20 select-none font-display text-[44px] italic leading-none text-[#0735701f] sm:-top-5 sm:left-3 sm:text-[56px]"
              >
                {String(i + 1).padStart(2, "0")}
              </span>
              <ProductCard product={product} index={i} />
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
