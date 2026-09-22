"use client";

import { motion } from "framer-motion";
import { ArrowUpRight } from "lucide-react";
import type { Category } from "@/lib/types";
import { ScrollReveal } from "@/components/pharma/scroll-reveal";
import { useUI } from "@/lib/store/ui";
import { useRouter } from "next/navigation";
import { useLanguage } from "@/components/store/language-provider";

interface CategoriesSectionProps {
  categories: Category[];
}

export function CategoriesSection({ categories }: CategoriesSectionProps) {
  const { activeCategory, setActiveCategory } = useUI();
  const router = useRouter();
  const { t } = useLanguage();

  const selectCategory = (slug: string) => {
    setActiveCategory(activeCategory === slug ? null : slug);
    router.push(`/categories/${slug}`);
  };

  return (
    <section id="categories" className="relative scroll-mt-24 py-20 sm:py-28">
      <div className="mx-auto max-w-7xl px-4 sm:px-6">
        <div className="flex flex-col items-start justify-between gap-6 sm:flex-row sm:items-end">
          <ScrollReveal y={28} className="max-w-2xl">
            <span className="mb-3 inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.2em] text-primary">
              <span className="h-px w-8 bg-primary" />
              {t("categories.eyebrow")}
            </span>
            <h2 className="font-display text-[clamp(2rem,4.5vw,3.4rem)] font-semibold leading-[1.05] tracking-tight text-foreground">
              {t("categories.title")}
            </h2>
            <p className="mt-4 text-pretty text-base text-muted-foreground">
              {t("categories.body")}
            </p>
          </ScrollReveal>

          <ScrollReveal y={20} delay={0.1} className="hidden sm:block">
            <span className="text-sm text-muted-foreground">
              {categories.length} {categories.length === 1 ? t("categories.singular") : t("categories.plural")}
            </span>
          </ScrollReveal>
        </div>

        {/* Collection cards — typographic, index-driven, no dynamic icons */}
        <div className="mt-12 grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 lg:grid-cols-4">
          {categories.map((cat, i) => {
            const isActive = activeCategory === cat.slug;
            const accent = cat.color ?? "#0B5C3B";
            const count = cat._count?.products ?? 0;
            const index = String(i + 1).padStart(2, "0");

            return (
              <ScrollReveal key={cat.id} y={32} delay={Math.min(i * 0.05, 0.4)}>
                <motion.button
                  onClick={() => selectCategory(cat.slug)}
                  whileHover={{ y: -6 }}
                  transition={{ type: "spring", stiffness: 320, damping: 24 }}
                  className="group relative block aspect-[3/4] w-full overflow-hidden rounded-2xl border border-white/10 text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                  aria-pressed={isActive}
                >
                  {/* Gradient base */}
                  <span
                    className="absolute inset-0 transition-transform duration-700 ease-out group-hover:scale-110"
                    style={{
                      background: `linear-gradient(155deg, ${accent} 0%, ${accent}aa 50%, ${accent}55 100%)`,
                    }}
                  />
                  {/* Dark veil for legibility */}
                  <span className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/20 to-black/5" />
                  {/* Active ring */}
                  {isActive && (
                    <span className="absolute inset-0 rounded-2xl ring-2 ring-inset ring-white/80" />
                  )}

                  {/* Big display index number (the visual anchor — never meaningless) */}
                  <span
                    aria-hidden
                    className="pointer-events-none absolute -top-4 left-3 font-display text-[7rem] font-semibold leading-none text-white/15 transition-all duration-500 group-hover:text-white/30 sm:text-[8rem]"
                  >
                    {index}
                  </span>

                  {/* Top row: count + arrow */}
                  <div className="absolute inset-x-0 top-0 flex items-center justify-between p-3.5">
                    <span className="rounded-full bg-black/30 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-white/90 backdrop-blur-sm">
                      {count} {count > 1 ? t("catalog.products") : t("catalog.product")}
                    </span>
                    <span className="grid size-8 place-items-center rounded-full bg-white/15 text-white backdrop-blur-sm transition-all duration-300 group-hover:bg-white group-hover:text-[oklch(0.16_0.015_160)]">
                      <ArrowUpRight className="size-4" />
                    </span>
                  </div>

                  {/* Bottom: name + description */}
                  <div className="absolute inset-x-0 bottom-0 p-4">
                    <h3 className="font-display text-lg font-semibold leading-tight text-white sm:text-xl">
                      {cat.name}
                    </h3>
                    {cat.description && (
                      <p className="mt-1 line-clamp-2 text-[11px] leading-relaxed text-white/70">
                        {cat.description}
                      </p>
                    )}
                  </div>
                </motion.button>
              </ScrollReveal>
            );
          })}
        </div>
      </div>
    </section>
  );
}
