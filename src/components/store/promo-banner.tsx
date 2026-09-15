"use client";

import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { Tag, ArrowRight, Sparkles } from "lucide-react";
import { ScrollReveal } from "@/components/pharma/scroll-reveal";
import { MagneticButton } from "@/components/pharma/magnetic-button";
import { Button } from "@/components/ui/button";

export function PromoBanner() {
  const [now, setNow] = useState<Date | null>(null);

  // Lightweight countdown to end of day (Algeria)
  useEffect(() => {
    const tick = () => {
      const d = new Date();
      const end = new Date(d);
      end.setHours(23, 59, 59, 999);
      setNow(new Date(end.getTime() - d.getTime()));
    };
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, []);

  const fmt = (ms: number) => {
    const s = Math.max(0, Math.floor(ms / 1000));
    const h = String(Math.floor(s / 3600)).padStart(2, "0");
    const m = String(Math.floor((s % 3600) / 60)).padStart(2, "0");
    const ss = String(s % 60).padStart(2, "0");
    return `${h}:${m}:${ss}`;
  };

  const scrollToBoutique = () => {
    const el = document.querySelector("#boutique");
    if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  return (
    <section id="bestsellers" className="relative scroll-mt-24 py-16 sm:py-20">
      <div className="mx-auto max-w-7xl px-4 sm:px-6">
        <ScrollReveal y={30}>
          <div className="relative isolate overflow-hidden rounded-3xl border border-white/10 bg-[oklch(0.13_0.02_160)] p-8 text-white shadow-pharma sm:p-12">
            {/* Decorative bg */}
            <div
              aria-hidden
              className="absolute inset-0 -z-10 opacity-50"
              style={{
                backgroundImage:
                  "radial-gradient(60% 80% at 80% 20%, oklch(0.48 0.13 158 / 0.45), transparent 60%), radial-gradient(50% 70% at 0% 100%, oklch(0.56 0.22 27 / 0.35), transparent 60%)",
              }}
            />
            <div aria-hidden className="absolute inset-0 -z-10 pattern-dz opacity-30" />

            <div className="grid items-center gap-8 lg:grid-cols-[1.4fr_1fr]">
              <div>
                <span className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-3 py-1 text-xs font-medium uppercase tracking-[0.18em] text-pharma-mint">
                  <Sparkles className="size-3.5" />
                  Première commande
                </span>
                <h2 className="mt-5 font-display text-[clamp(1.9rem,4vw,3rem)] font-semibold leading-[1.05] tracking-tight text-balance">
                  −10% sur votre première commande avec le code{" "}
                  <span className="rounded-lg bg-dz-red px-2 py-0.5 font-display text-white">
                    DZ10
                  </span>
                </h2>
                <p className="mt-4 max-w-xl text-sm text-white/70 sm:text-base">
                  Valable pour toute nouvelle commande, sans minimum d&apos;achat.
                  Cumulez avec la livraison offerte à Alger dès 6 000 DA.
                </p>

                <div className="mt-7 flex flex-col gap-3 sm:flex-row sm:items-center">
                  <MagneticButton>
                    <Button
                      size="lg"
                      onClick={scrollToBoutique}
                      className="h-12 gap-2 rounded-full bg-white px-7 text-sm font-semibold text-[oklch(0.16_0.015_160)] hover:bg-white/90"
                    >
                      J&apos;en profite
                      <ArrowRight className="size-4" />
                    </Button>
                  </MagneticButton>

                  <span className="inline-flex items-center gap-2 text-xs text-white/60">
                    <Tag className="size-3.5" />
                    Code à saisir au paiement
                  </span>
                </div>
              </div>

              {/* Countdown card */}
              <motion.div
                initial={{ opacity: 0, scale: 0.95 }}
                whileInView={{ opacity: 1, scale: 1 }}
                viewport={{ once: true }}
                transition={{ duration: 0.5 }}
                className="rounded-2xl border border-white/10 bg-white/5 p-6 backdrop-blur"
              >
                <p className="text-xs uppercase tracking-[0.2em] text-white/50">
                  Offre valable encore
                </p>
                <p className="mt-2 font-display text-4xl font-semibold tabular-nums text-white sm:text-5xl">
                  {now ? fmt(now.getTime()) : "--:--:--"}
                </p>
                <div className="mt-4 flex items-center gap-1.5 text-[11px] uppercase tracking-wider text-pharma-mint">
                  <span className="size-1.5 animate-pulse rounded-full bg-pharma-mint" />
                  En direct · Stock limité
                </div>
              </motion.div>
            </div>
          </div>
        </ScrollReveal>
      </div>
    </section>
  );
}
