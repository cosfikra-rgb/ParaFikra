"use client";

import type { Product } from "@/lib/types";
import { ClassicBanner } from "@/components/store/classic-banner";
import { useLanguage } from "@/components/store/language-provider";

// DB-stored titles are French only: show the Arabic copy when the store is in Arabic
// and the text is still the default (untouched by the admin).
const isDefaultFr = (value: string | null | undefined, ...defaults: string[]) =>
  !value || defaults.some((d) => d.toLowerCase() === value.trim().toLowerCase());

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
  const { t, language } = useLanguage();
  const ar = language === "ar";
  if (!products || products.length === 0) return null;
  const eyebrowText = ar && isDefaultFr(eyebrow, "Les plus populaires") ? t("sections.best.eyebrow") : eyebrow;
  const titleText = ar && isDefaultFr(title, "Meilleures ventes") ? t("sections.best.title") : title;
  const subtitleText = ar && isDefaultFr(subtitle, "Les soins et produits les plus plébiscités par nos clients") ? t("sections.best.subtitle") : subtitle;

  return (
    <section id={id} className="scroll-mt-24 bg-[#f8f9fb]">
      <div className="mx-auto max-w-[1440px] px-[5%] py-16 sm:py-20">
        <header className="mb-8 flex flex-wrap items-end justify-between gap-6">
          <div>
            <div className="pf-eyebrow"><span />{eyebrowText}</div>
            <h2 className="mt-4 text-3xl font-normal tracking-[-1.4px] text-[#132a47] sm:text-4xl">
              {titleText}
            </h2>
          </div>
          {subtitleText && (
            <p className="max-w-xs text-[11px] leading-[1.8] text-[#71839a]">{subtitleText}</p>
          )}
        </header>

        <ClassicBanner products={products} badgeLabel={t("sections.best.badge")} autoSlideDelay={autoSlideDelay} />
      </div>
    </section>
  );
}
