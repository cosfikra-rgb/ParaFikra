"use client";

import Image from "next/image";
import { ArrowRight, Truck, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";

export function Hero() {
  const scrollTo = (href: string) => {
    const el = document.querySelector(href);
    if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  return (
    <section className="relative overflow-hidden border-b border-white/5">
      {/* Background image */}
      <div aria-hidden className="absolute inset-0">
        <Image
          src="/hero.jpg"
          alt=""
          fill
          priority
          sizes="100vw"
          className="object-cover opacity-30"
        />
        <div className="absolute inset-0 bg-gradient-to-b from-background/70 via-background/85 to-background" />
      </div>

      <div className="relative mx-auto flex max-w-7xl flex-col gap-6 px-4 py-24 sm:px-6 sm:py-32 lg:py-40">
        <h1 className="max-w-3xl font-display text-[clamp(2.5rem,7vw,5rem)] font-semibold leading-[1.02] tracking-tight text-foreground text-balance">
          Soins & bien-être,{" "}
          <span className="gradient-pharma-text">livrés</span> chez vous.
        </h1>

        <p className="max-w-xl text-pretty text-base leading-relaxed text-muted-foreground sm:text-lg">
          Dermocosmétique, compléments alimentaires et essentiels du quotidien.
          Livrés partout en Algérie.
        </p>

        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <Button
            size="lg"
            onClick={() => scrollTo("#boutique")}
            className="h-12 gap-2 rounded-full gradient-pharma px-7 text-sm font-medium text-white shadow-pharma hover:opacity-90"
          >
            Découvrir la boutique
            <ArrowRight className="size-4" />
          </Button>

          <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-muted-foreground sm:ml-2">
            <span className="inline-flex items-center gap-1.5">
              <Truck className="size-3.5 text-primary" />
              Livraison disponible
            </span>
            <span className="inline-flex items-center gap-1.5">
              <ShieldCheck className="size-3.5 text-primary" />
              Paiement à la livraison
            </span>
          </div>
        </div>
      </div>
    </section>
  );
}
