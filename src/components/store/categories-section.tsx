"use client";

import { motion } from "framer-motion";
import { ArrowUpRight } from "lucide-react";
import type { Category } from "@/lib/types";
import { ScrollReveal } from "@/components/pharma/scroll-reveal";
import { resolveCategoryIcon } from "@/components/store/icon-map";
import { useUI } from "@/lib/store/ui";
import { cn } from "@/lib/utils";

interface CategoriesSectionProps {
  categories: Category[];
}

export function CategoriesSection({ categories }: CategoriesSectionProps) {
  const { activeCategory, setActiveCategory } = useUI();

  const selectCategory = (slug: string) => {
    setActiveCategory(activeCategory === slug ? null : slug);
    const el = document.querySelector("#boutique");
    if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  return (
    <section id="categories" className="relative scroll-mt-24 py-20 sm:py-28">
      <div className="mx-auto max-w-7xl px-4 sm:px-6">
        <div className="flex flex-col items-start justify-between gap-6 sm:flex-row sm:items-end">
          <ScrollReveal y={28} className="max-w-2xl">
            <span className="mb-3 inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.2em] text-primary">
              <span className="h-px w-8 bg-primary" />
              Catalogue
            </span>
            <h2 className="font-display text-[clamp(2rem,4.5vw,3.4rem)] font-semibold leading-[1.05] tracking-tight text-ink">
              Explorez par catégorie
            </h2>
            <p className="mt-4 text-pretty text-base text-muted-foreground">
              Du dermocosmétique aux compléments alimentaires : tout ce dont
              votre routine a besoin, sélectionné avec soin.
            </p>
          </ScrollReveal>

          <ScrollReveal y={20} delay={0.1} className="hidden sm:block">
            <span className="text-sm text-muted-foreground">
              {categories.length} catégories · 500+ produits
            </span>
          </ScrollReveal>
        </div>

        <div className="mt-12 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
          {categories.map((cat, i) => {
            const Icon = resolveCategoryIcon(cat.icon);
            const isActive = activeCategory === cat.slug;
            const accent = cat.color ?? "#0B5C3B";
            const count = cat._count?.products ?? 0;

            return (
              <ScrollReveal key={cat.id} y={32} delay={Math.min(i * 0.05, 0.4)}>
                <motion.button
                  whileHover={{ y: -4 }}
                  transition={{ type: "spring", stiffness: 320, damping: 22 }}
                  onClick={() => selectCategory(cat.slug)}
                  className={cn(
                    "group relative flex h-full w-full flex-col justify-between overflow-hidden rounded-2xl border bg-card p-5 text-left transition-colors",
                    isActive
                      ? "border-primary shadow-pharma"
                      : "border-border/70 hover:border-primary/40",
                  )}
                >
                  {/* Accent stripe */}
                  <span
                    className="absolute inset-x-0 top-0 h-1"
                    style={{ backgroundColor: accent }}
                  />

                  {/* Cross motif */}
                  <span
                    aria-hidden
                    className="pointer-events-none absolute -right-8 -top-8 size-28 rounded-full opacity-10 transition-opacity duration-300 group-hover:opacity-25"
                    style={{ backgroundColor: accent }}
                  />

                  <div className="flex items-start justify-between">
                    <span
                      className="grid size-12 place-items-center rounded-xl text-white shadow-sm"
                      style={{ backgroundColor: accent }}
                    >
                      <Icon className="size-5" strokeWidth={2} />
                    </span>
                    <span className="grid size-7 place-items-center rounded-full text-muted-foreground transition-colors group-hover:bg-ink group-hover:text-white">
                      <ArrowUpRight className="size-4" />
                    </span>
                  </div>

                  <div className="mt-6">
                    <h3 className="font-display text-base font-semibold leading-tight text-ink">
                      {cat.name}
                    </h3>
                    <p className="mt-1 line-clamp-2 text-xs text-muted-foreground">
                      {cat.description ?? "Découvrir la sélection"}
                    </p>
                    <p className="mt-3 text-[11px] font-medium uppercase tracking-wider text-muted-foreground/80">
                      {count} produit{count > 1 ? "s" : ""}
                    </p>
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
