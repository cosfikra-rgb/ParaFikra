"use client";

import { useRef } from "react";
import Image from "next/image";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import { ArrowRight, Star, Truck, ShieldCheck, Sparkles } from "lucide-react";
import { MagneticButton } from "@/components/pharma/magnetic-button";
import { AnimatedCounter } from "@/components/pharma/animated-counter";
import { Button } from "@/components/ui/button";
import { formatNumber } from "@/lib/format";

const STATS = [
  { value: 58, suffix: "", label: "wilayas livrées" },
  { value: 12000, suffix: "+", label: "clients satisfaits", format: formatNumber },
  { value: 24, suffix: "–48h", label: "livraison express" },
  { value: 500, suffix: "+", label: "produits parapharmaceutiques" },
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

        // Parallax on hero image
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
        gsap.to("[data-hero-bg]", {
          yPercent: -8,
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
      className="relative isolate flex min-h-[88vh] items-center overflow-hidden bg-cream pb-16 pt-28 sm:pt-32 lg:pb-20"
    >
      {/* Background layers */}
      <div
        data-hero-bg
        aria-hidden
        className="absolute inset-0 -z-10"
      >
        {/* soft cream + mint gradient wash */}
        <div className="absolute inset-0 bg-gradient-to-br from-cream via-cream to-[oklch(0.94_0.06_150)]" />
        {/* Algerian-inspired geometric pattern */}
        <div className="absolute inset-0 pattern-dz opacity-80" />
        {/* radial cross motif */}
        <div className="pharma-cross-bg absolute inset-0" />
        {/* warm accent glow (top-right) reminiscent of Algerian sun */}
        <div className="absolute -right-20 -top-20 h-96 w-96 rounded-full bg-[oklch(0.85_0.12_70)] blur-3xl opacity-30" />
        {/* deep green glow (bottom-left) */}
        <div className="absolute -bottom-24 -left-24 h-96 w-96 rounded-full bg-[oklch(0.55_0.13_158)] blur-3xl opacity-20" />
      </div>

      {/* Right-side hero image with parallax */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-y-0 right-0 -z-10 hidden w-[46%] lg:block"
      >
        <div data-hero-img className="relative h-full w-full">
          <div className="absolute inset-0 bg-gradient-to-l from-transparent via-transparent to-cream" />
          <Image
            src="/hero.jpg"
            alt=""
            fill
            priority
            sizes="50vw"
            className="object-cover object-center opacity-90 mix-blend-multiply"
          />
        </div>
      </div>

      <div className="mx-auto grid w-full max-w-7xl gap-10 px-4 sm:px-6 lg:grid-cols-[1.05fr_0.95fr] lg:items-center lg:gap-8">
        {/* Left: copy */}
        <div className="flex flex-col items-start">
          <span
            data-hero-eyebrow
            className="mb-5 inline-flex items-center gap-2 rounded-full border border-primary/20 bg-primary/5 px-3.5 py-1.5 text-xs font-medium uppercase tracking-[0.18em] text-primary"
          >
            <Sparkles className="size-3.5" />
            Parapharmacie algérienne premium
          </span>

          <h1
            data-hero-title
            className="font-display text-[clamp(2.4rem,5.6vw,4.6rem)] font-semibold leading-[1.02] tracking-tight text-ink text-balance"
          >
            <span className="block">La parapharmacie</span>
            <span className="block">
              <span className="gradient-pharma-text">algérienne</span>,
            </span>
            <span className="block">livrée chez vous.</span>
          </h1>

          <p
            data-hero-sub
            className="mt-6 max-w-xl text-pretty text-base leading-relaxed text-muted-foreground sm:text-lg"
          >
            Soins dermocosmétiques, compléments alimentaires et essentiels du
            bien-être. Des marques authentiques, sélectionnées par nos
            pharmaciens, livrés partout en Algérie via{" "}
            <span className="font-medium text-ink">ZR Express</span> et{" "}
            <span className="font-medium text-ink">Yalidine</span>.
          </p>

          <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:items-center">
            <MagneticButton data-hero-cta>
              <Button
                size="lg"
                onClick={() => scrollTo("#boutique")}
                className="h-12 gap-2 rounded-full bg-ink px-7 text-sm font-medium text-white shadow-pharma hover:bg-ink/90"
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
                className="h-12 gap-2 rounded-full border-primary/30 bg-background/60 px-7 text-sm font-medium text-ink backdrop-blur hover:bg-primary hover:text-primary-foreground"
              >
                <Star className="size-4" />
                Voir les best-sellers
              </Button>
            </MagneticButton>
          </div>

          {/* Inline trust row */}
          <div className="mt-9 flex flex-wrap items-center gap-x-6 gap-y-2 text-xs text-muted-foreground">
            <span className="inline-flex items-center gap-1.5">
              <Truck className="size-3.5 text-primary" />
              Paiement à la livraison
            </span>
            <span className="inline-flex items-center gap-1.5">
              <ShieldCheck className="size-3.5 text-primary" />
              Produits authentiques
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Star className="size-3.5 text-primary" />
              Conseils pharmacien
            </span>
          </div>
        </div>

        {/* Right (mobile/tablet) image card */}
        <div className="lg:hidden">
          <div className="relative aspect-[4/3] overflow-hidden rounded-3xl border border-border/60 shadow-pharma">
            <Image
              src="/hero.jpg"
              alt="Produits parapharmaceutiques Pharma DZ"
              fill
              priority
              sizes="100vw"
              className="object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-ink/40 via-transparent to-transparent" />
          </div>
        </div>
      </div>

      {/* Animated stats bar */}
      <div className="mx-auto mt-14 w-full max-w-7xl px-4 sm:mt-16 sm:px-6">
        <div className="grid grid-cols-2 gap-px overflow-hidden rounded-2xl border border-border/60 bg-border/60 shadow-sm md:grid-cols-4">
          {STATS.map((s, i) => (
            <div
              key={i}
              data-hero-stat
              className="flex flex-col gap-1 bg-background/80 p-4 backdrop-blur sm:p-5"
            >
              <span className="font-display text-2xl font-semibold text-ink sm:text-3xl">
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
