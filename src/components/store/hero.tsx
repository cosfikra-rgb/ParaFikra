"use client";

import { useRef } from "react";
import Image from "next/image";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import { ArrowRight, Truck, ShieldCheck, RefreshCcw } from "lucide-react";
import { MagneticButton } from "@/components/pharma/magnetic-button";
import { AnimatedCounter } from "@/components/pharma/animated-counter";
import { Button } from "@/components/ui/button";
import { formatNumber } from "@/lib/format";

const STATS = [
  { value: 58, suffix: "", label: "wilayas livrées" },
  { value: 12000, suffix: "+", label: "clients satisfaits", format: formatNumber },
  { value: 24, suffix: "–48h", label: "livraison" },
  { value: 500, suffix: "+", label: "produits" },
];

export function Hero() {
  const root = useRef<HTMLElement>(null);

  useGSAP(
    () => {
      const ctx = gsap.context(() => {
        const tl = gsap.timeline({ defaults: { ease: "power3.out" } });
        tl.from("[data-hero-eyebrow]", { y: 18, opacity: 0, duration: 0.6 })
          .from("[data-hero-title] > span", {
            y: 36,
            opacity: 0,
            duration: 0.8,
            stagger: 0.08,
          }, "-=0.3")
          .from("[data-hero-sub]", { y: 20, opacity: 0, duration: 0.7 }, "-=0.4")
          .from("[data-hero-cta]", { y: 18, opacity: 0, duration: 0.6, stagger: 0.1 }, "-=0.4")
          .from("[data-hero-stat]", { y: 18, opacity: 0, duration: 0.6, stagger: 0.08 }, "-=0.3");

        gsap.to("[data-hero-img]", {
          yPercent: 12,
          ease: "none",
          scrollTrigger: {
            trigger: root.current,
            start: "top top",
            end: "bottom top",
            scrub: true,
          },
        });
      }, root);
      return () => ctx.revert();
    },
    { scope: root },
  );

  const scrollTo = (href: string) => {
    const el = document.querySelector(href);
    if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  return (
    <section
      ref={root}
      id="accueil"
      className="relative isolate overflow-hidden bg-background pb-20 pt-28 sm:pt-32 lg:pb-24"
    >
      {/* Background layers */}
      <div aria-hidden className="absolute inset-0 -z-10">
        {/* deep base gradient */}
        <div className="absolute inset-0 bg-gradient-to-b from-[oklch(0.18_0.015_165)] via-background to-[oklch(0.13_0.02_160)]" />
        {/* pattern */}
        <div className="absolute inset-0 pattern-dz opacity-40" />
        {/* green glow */}
        <div className="absolute -left-32 top-1/4 h-[28rem] w-[28rem] rounded-full bg-[oklch(0.55_0.13_158)] blur-[120px] opacity-25" />
        {/* red glow */}
        <div className="absolute -right-24 -top-24 h-[26rem] w-[26rem] rounded-full bg-[oklch(0.56_0.22_27)] blur-[120px] opacity-20" />
      </div>

      {/* Right-side hero image with parallax */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-y-0 right-0 -z-10 hidden w-[44%] lg:block"
      >
        <div data-hero-img className="relative h-full w-full">
          <Image
            src="/hero.jpg"
            alt=""
            fill
            priority
            sizes="50vw"
            className="object-cover opacity-50"
          />
          {/* fade into background */}
          <div className="absolute inset-0 bg-gradient-to-l from-transparent via-background/40 to-background" />
          <div className="absolute inset-0 bg-gradient-to-t from-background via-transparent to-background/30" />
        </div>
      </div>

      <div className="mx-auto w-full max-w-7xl px-4 sm:px-6">
        <div className="max-w-2xl">
          {/* Minimal eyebrow — no AI-slop */}
          <span
            data-hero-eyebrow
            className="mb-6 inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-3.5 py-1.5 text-[11px] font-medium uppercase tracking-[0.18em] text-primary backdrop-blur"
          >
            <span className="size-1.5 rounded-full bg-primary" />
            Soins · Cosmétique · Bien-être
          </span>

          <h1
            data-hero-title
            className="font-display text-[clamp(2.2rem,7vw,4.4rem)] font-semibold leading-[1.02] tracking-tight text-foreground text-balance"
          >
            <span className="block">Soins & bien-être,</span>
            <span className="block">
              <span className="gradient-pharma-text">livrés</span> chez vous.
            </span>
          </h1>

          <p
            data-hero-sub
            className="mt-6 max-w-xl text-pretty text-base leading-relaxed text-muted-foreground sm:text-lg"
          >
            Dermocosmétique, compléments alimentaires et essentiels du quotidien.
            Sélectionnés avec soin, livrés partout en Algérie.
          </p>

          <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:items-center">
            <MagneticButton data-hero-cta>
              <Button
                size="lg"
                onClick={() => scrollTo("#boutique")}
                className="h-12 gap-2 rounded-full gradient-pharma px-7 text-sm font-medium text-white shadow-pharma hover:opacity-90"
              >
                Découvrir la boutique
                <ArrowRight className="size-4" />
              </Button>
            </MagneticButton>

            <MagneticButton data-hero-cta strength={0.25}>
              <Button
                size="lg"
                variant="outline"
                onClick={() => scrollTo("#bestsellers")}
                className="h-12 gap-2 rounded-full border-white/15 bg-white/5 px-7 text-sm font-medium text-foreground backdrop-blur hover:bg-white/10"
              >
                Voir les best-sellers
              </Button>
            </MagneticButton>
          </div>

          {/* Inline trust row */}
          <div className="mt-9 flex flex-wrap items-center gap-x-6 gap-y-2 text-xs text-muted-foreground">
            <span className="inline-flex items-center gap-1.5">
              <Truck className="size-3.5 text-primary" />
              Livraison disponible
            </span>
            <span className="inline-flex items-center gap-1.5">
              <ShieldCheck className="size-3.5 text-primary" />
              Paiement à la livraison
            </span>
            <span className="inline-flex items-center gap-1.5">
              <RefreshCcw className="size-3.5 text-primary" />
              Retours sous 7 jours
            </span>
          </div>
        </div>
      </div>

      {/* Mobile image */}
      <div className="mt-12 px-4 sm:px-6 lg:hidden">
        <div className="relative aspect-[16/10] overflow-hidden rounded-3xl border border-white/10 shadow-pharma">
          <Image
            src="/hero.jpg"
            alt="Produits parapharmaceutiques Pharma DZ"
            fill
            priority
            sizes="100vw"
            className="object-cover opacity-80"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-background via-background/30 to-transparent" />
        </div>
      </div>

      {/* Animated stats bar */}
      <div className="mx-auto mt-14 w-full max-w-7xl px-4 sm:mt-16 sm:px-6">
        <div className="grid grid-cols-2 gap-px overflow-hidden rounded-2xl border border-white/10 bg-white/5 md:grid-cols-4">
          {STATS.map((s, i) => (
            <div
              key={i}
              data-hero-stat
              className="flex flex-col gap-1 bg-card/40 p-4 backdrop-blur sm:p-5"
            >
              <span className="font-display text-2xl font-semibold text-foreground sm:text-3xl">
                <AnimatedCounter
                  value={s.value}
                  suffix={s.suffix}
                  format={s.format}
                />
              </span>
              <span className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground sm:text-xs">
                {s.label}
              </span>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
