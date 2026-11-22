"use client";

import Image from "next/image";
import type { BrandItem } from "@/lib/types";
import { useUI } from "@/lib/store/ui";
import { useLanguage } from "@/components/store/language-provider";

// DB-stored titles are French only: show the Arabic copy when the store is in Arabic
// and the text is still the default (untouched by the admin).
const isDefaultFr = (value: string | null | undefined, ...defaults: string[]) =>
  !value || defaults.some((d) => d.toLowerCase() === value.trim().toLowerCase());

interface BrandWallProps {
  id?: string;
  eyebrow?: string;
  title: string;
  subtitle?: string | null;
  brands: BrandItem[];
}

export function BrandWall({
  id = "marques",
  eyebrow = "Laboratoires et marques",
  title,
  subtitle,
  brands,
}: BrandWallProps) {
  const { setSearchQuery } = useUI();
  const { t, language } = useLanguage();
  const ar = language === "ar";

  if (!brands || brands.length === 0) return null;
  const eyebrowText = ar && isDefaultFr(eyebrow, "Laboratoires et marques") ? t("sections.brands.eyebrow") : eyebrow;
  const titleText = ar && isDefaultFr(title, "Nos Marques Partenaires") ? t("sections.brands.title") : title;
  const subtitleText = ar && isDefaultFr(subtitle, "Les plus grands laboratoires dermatologiques et de parapharmacie") ? t("sections.brands.subtitle") : subtitle;

  const handleBrandClick = (brandName: string) => {
    setSearchQuery(brandName);
    const boutique = document.getElementById("boutique");
    if (boutique) {
      boutique.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  };

  return (
    <section id={id} className="scroll-mt-24 bg-white">
      <div className="mx-auto max-w-[1440px] px-[5%] py-16 sm:py-20">
        <header className="mb-10 flex flex-wrap items-end justify-between gap-6">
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

        <div className="grid grid-cols-2 gap-px overflow-hidden rounded-lg border border-[#e4eaf1] bg-[#e4eaf1] sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
          {brands.map((brand) => (
            <button
              key={brand.id}
              type="button"
              onClick={() => handleBrandClick(brand.name)}
              className="group grid h-24 cursor-pointer place-items-center bg-white p-6 transition-colors hover:bg-[#f8f9fb] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#073570]/30 focus-visible:z-10 sm:h-28"
            >
              {brand.logo && brand.logo.trim().length > 0 ? (
                <Image
                  src={brand.logo}
                  alt={brand.name}
                  width={120}
                  height={48}
                  className="max-h-12 w-auto object-contain opacity-70 grayscale transition-all duration-300 group-hover:opacity-100 group-hover:grayscale-0"
                />
              ) : (
                <span className="font-display text-lg italic text-[#132a47]/60 transition-colors group-hover:text-[#073570]">
                  {brand.name}
                </span>
              )}
            </button>
          ))}
        </div>
      </div>
    </section>
  );
}
