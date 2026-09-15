"use client";

import { useState } from "react";
import Link from "next/link";
import {
  Plus,
  Mail,
  Phone,
  MapPin,
  Truck,
  ShieldCheck,
  Banknote,
  Facebook,
  Instagram,
  Send,
  Clock,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Separator } from "@/components/ui/separator";
import { toast } from "sonner";

const NAV = [
  { label: "Catégories", href: "#categories" },
  { label: "Best-sellers", href: "#bestsellers" },
  { label: "Nouveautés", href: "#nouveautes" },
  { label: "Boutique", href: "#boutique" },
  { label: "Espace admin", href: "/admin" },
];

export function Footer() {
  const [email, setEmail] = useState("");
  const [subscribed, setSubscribed] = useState(false);

  const subscribe = (e: React.FormEvent) => {
    e.preventDefault();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      toast.error("Adresse e-mail invalide");
      return;
    }
    setSubscribed(true);
    toast.success("Merci pour votre inscription !", {
      description: "Vous recevrez nos offres exclusives.",
    });
    setEmail("");
  };

  const scrollTo = (href: string) => {
    if (href.startsWith("#")) {
      const el = document.querySelector(href);
      if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  };

  return (
    <footer
      id="contact"
      className="mt-auto scroll-mt-24 border-t border-white/10 bg-[oklch(0.1_0.015_160)] text-white"
    >
      {/* Newsletter band */}
      <div className="border-b border-white/10 bg-gradient-to-r from-[oklch(0.1_0.015_160)] via-[oklch(0.12_0.02_160)] to-[oklch(0.14_0.04_160)]">
        <div className="mx-auto flex max-w-7xl flex-col items-start justify-between gap-6 px-4 py-10 sm:px-6 lg:flex-row lg:items-center">
          <div>
            <h3 className="font-display text-2xl font-semibold sm:text-3xl">
              Recevez nos offres exclusives
            </h3>
            <p className="mt-2 max-w-md text-sm text-white/70">
              Inscrivez-vous à notre newsletter : nouvelles gammes, codes promo
              et conseils pharmaciens. −10% sur votre première commande.
            </p>
          </div>
          <form
            onSubmit={subscribe}
            className="flex w-full max-w-md items-center gap-2"
          >
            <div className="relative flex-1">
              <Mail className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-white/50" />
              <Input
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="votre@email.com"
                type="email"
                disabled={subscribed}
                className="h-12 rounded-full border-white/15 bg-white/5 pl-9 text-white placeholder:text-white/40 focus-visible:border-pharma-mint"
              />
            </div>
            <Button
              type="submit"
              disabled={subscribed}
              className="h-12 gap-2 rounded-full bg-white px-5 text-sm font-semibold text-[oklch(0.16_0.015_160)] hover:bg-white/90"
            >
              {subscribed ? (
                <>
                  <Plus className="size-4 rotate-45" /> Inscrit
                </>
              ) : (
                <>
                  <Send className="size-4" /> S&apos;inscrire
                </>
              )}
            </Button>
          </form>
        </div>
      </div>

      {/* Main footer */}
      <div className="mx-auto grid max-w-7xl gap-10 px-4 py-12 sm:px-6 md:grid-cols-[1.5fr_1fr_1fr_1.2fr]">
        {/* Brand */}
        <div className="flex flex-col gap-4">
          <Link
            href="#accueil"
            onClick={(e) => {
              e.preventDefault();
              scrollTo("#accueil");
            }}
            className="flex items-center gap-2.5"
          >
            <span className="grid size-9 place-items-center rounded-xl gradient-pharma text-white shadow-pharma">
              <Plus className="size-5 rotate-45" strokeWidth={3} />
            </span>
            <span className="flex flex-col leading-none">
              <span className="font-display text-lg font-semibold tracking-tight">
                Pharma DZ
              </span>
              <span className="text-[10px] uppercase tracking-[0.2em] text-white/50">
                Parapharmacie · DZ
              </span>
            </span>
          </Link>
          <p className="max-w-xs text-sm leading-relaxed text-white/70">
            Soins, compléments alimentaires et essentiels du bien-être, livrés
            partout en Algérie.
          </p>
          <div className="flex items-center gap-2">
            <a
              href="https://facebook.com"
              target="_blank"
              rel="noreferrer"
              aria-label="Facebook"
              className="grid size-9 place-items-center rounded-full border border-white/15 text-white/70 transition-colors hover:border-pharma-mint hover:text-white"
            >
              <Facebook className="size-4" />
            </a>
            <a
              href="https://instagram.com"
              target="_blank"
              rel="noreferrer"
              aria-label="Instagram"
              className="grid size-9 place-items-center rounded-full border border-white/15 text-white/70 transition-colors hover:border-pharma-mint hover:text-white"
            >
              <Instagram className="size-4" />
            </a>
          </div>
        </div>

        {/* Navigation */}
        <div className="flex flex-col gap-3">
          <p className="text-xs font-semibold uppercase tracking-wider text-white/50">
            Navigation
          </p>
          {NAV.map((l) => (
            <button
              key={l.label}
              onClick={() => scrollTo(l.href)}
              className="w-fit text-sm text-white/70 transition-colors hover:text-white"
            >
              {l.label}
            </button>
          ))}
        </div>

        {/* Contact */}
        <div className="flex flex-col gap-3">
          <p className="text-xs font-semibold uppercase tracking-wider text-white/50">
            Contact
          </p>
          <a
            href="tel:+21321300000"
            className="flex items-start gap-2 text-sm text-white/70 transition-colors hover:text-white"
          >
            <Phone className="mt-0.5 size-4 text-pharma-mint" />
            <span>+213 21 30 00 00</span>
          </a>
          <a
            href="mailto:contact@pharmadz.dz"
            className="flex items-start gap-2 text-sm text-white/70 transition-colors hover:text-white"
          >
            <Mail className="mt-0.5 size-4 text-pharma-mint" />
            <span>contact@pharmadz.dz</span>
          </a>
          <p className="flex items-start gap-2 text-sm text-white/70">
            <MapPin className="mt-0.5 size-4 text-pharma-mint" />
            <span>12 Rue Didouche Mourad, Alger Centre, Algérie</span>
          </p>
          <p className="flex items-start gap-2 text-sm text-white/70">
            <Clock className="mt-0.5 size-4 text-pharma-mint" />
            <span>Sam-Ven · 9h – 18h</span>
          </p>
        </div>

        {/* Carriers & payment */}
        <div className="flex flex-col gap-4">
          <p className="text-xs font-semibold uppercase tracking-wider text-white/50">
            Livraison & paiement
          </p>
          <div className="flex flex-wrap gap-2">
            {[
              { label: "Livraison disponible", icon: Truck },
              { label: "58 wilayas", icon: MapPin },
              { label: "Paiement à la livraison", icon: Banknote },
              { label: "Authentique", icon: ShieldCheck },
            ].map((b) => (
              <span
                key={b.label}
                className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-white/5 px-2.5 py-1.5 text-xs font-medium text-white/80"
              >
                <b.icon className="size-3.5 text-primary" />
                {b.label}
              </span>
            ))}
          </div>
          <div className="rounded-xl border border-white/10 bg-white/5 p-3 text-xs text-white/60">
            <p className="font-medium text-white/80">Livraison partout en Algérie</p>
            <p className="mt-1">
              Paiement à la livraison disponible. Retours sous 7 jours.
            </p>
          </div>
        </div>
      </div>

      <Separator className="bg-white/10" />

      {/* Bottom bar */}
      <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-3 px-4 py-5 text-xs text-white/50 sm:flex-row sm:px-6">
        <p>
          © {new Date().getFullYear()} Pharma DZ · Tous droits réservés.
          Parapharmacie Algérienne.
        </p>
        <div className="flex items-center gap-4">
          <button className="transition-colors hover:text-white">
            Mentions légales
          </button>
          <button className="transition-colors hover:text-white">
            Confidentialité
          </button>
          <button className="transition-colors hover:text-white">
            CGV
          </button>
        </div>
      </div>
    </footer>
  );
}
