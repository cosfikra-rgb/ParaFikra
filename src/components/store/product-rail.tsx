"use client";

import { motion } from "framer-motion";
import { ArrowRight } from "lucide-react";
import type { Product } from "@/lib/types";
import { ScrollReveal } from "@/components/pharma/scroll-reveal";
import { ProductCard } from "@/components/store/product-card";
import { Button } from "@/components/ui/button";

interface ProductRailProps {
  id: string;
  eyebrow: string;
  title: string;
  description?: string;
  products: Product[];
  cta?: { label: string; href: string };
  /** number of columns override */
}

export function ProductRail({
  id,
  eyebrow,
  title,
  description,
  products,
  cta,
}: ProductRailProps) {
  if (products.length === 0) return null;

  const scrollTo = (href: string) => {
    const el = document.querySelector(href);
    if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  return (
    <section id={id} className="relative scroll-mt-24 py-16 sm:py-24">
      <div className="mx-auto max-w-7xl px-4 sm:px-6">
        <div className="flex flex-col items-start justify-between gap-6 sm:flex-row sm:items-end">
          <ScrollReveal y={28} className="max-w-2xl">
            <span className="mb-3 inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.2em] text-primary">
              <span className="h-px w-8 bg-primary" />
              {eyebrow}
            </span>
            <h2 className="font-display text-[clamp(1.9rem,4.4vw,3.2rem)] font-semibold leading-[1.05] tracking-tight text-foreground">
              {title}
            </h2>
            {description && (
              <p className="mt-4 text-base text-muted-foreground">{description}</p>
            )}
          </ScrollReveal>

          {cta && (
            <ScrollReveal y={20} delay={0.1}>
              <Button
                variant="ghost"
                onClick={() => scrollTo(cta.href)}
                className="group h-10 gap-1.5 rounded-full px-4 text-sm font-medium text-foreground hover:bg-white/10"
              >
                {cta.label}
                <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" />
              </Button>
            </ScrollReveal>
          )}
        </div>

        <div className="mt-10 grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 lg:grid-cols-4">
          {products.map((p, i) => (
            <ProductCard key={p.id} product={p} index={i} />
          ))}
        </div>

        {/* subtle fade at the end */}
        <motion.div
          aria-hidden
          initial={{ opacity: 0 }}
          whileInView={{ opacity: 1 }}
          viewport={{ once: true }}
          transition={{ duration: 0.8, delay: 0.2 }}
          className="mt-12 flex items-center justify-center"
        >
          <div className="h-px w-24 bg-gradient-to-r from-transparent via-primary/30 to-transparent" />
        </motion.div>
      </div>
    </section>
  );
}
