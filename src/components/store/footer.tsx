"use client";

import Link from "next/link";
import { Plus, Mail, Phone, MapPin } from "lucide-react";

export function Footer() {
  const scrollTo = (href: string) => {
    const el = document.querySelector(href);
    if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  return (
    <footer
      id="contact"
      className="mt-auto border-t border-white/10 bg-[oklch(0.1_0.015_160)] text-white/80"
    >
      <div className="mx-auto grid max-w-7xl gap-10 px-4 py-12 sm:px-6 md:grid-cols-[1.5fr_1fr_1fr]">
        {/* Brand */}
        <div className="flex flex-col gap-4">
          <Link
            href="#accueil"
            onClick={(e) => {
              e.preventDefault();
              window.scrollTo({ top: 0, behavior: "smooth" });
            }}
            className="flex items-center gap-2"
          >
            <span className="grid size-8 place-items-center rounded-lg gradient-pharma text-white">
              <Plus className="size-4 rotate-45" strokeWidth={3} />
            </span>
            <span className="font-display text-base font-semibold tracking-tight text-white">
              Pharma DZ
            </span>
          </Link>
          <p className="max-w-xs text-sm leading-relaxed text-white/60">
            Soins, cosmétiques et bien-être. Livrés partout en Algérie.
          </p>
        </div>

        {/* Navigation */}
        <div className="flex flex-col gap-2.5">
          <p className="text-xs font-semibold uppercase tracking-wider text-white/40">
            Navigation
          </p>
          {[
            { label: "Boutique", href: "#boutique" },
            { label: "Admin", href: "/admin" },
          ].map((l) =>
            l.href.startsWith("#") ? (
              <button
                key={l.label}
                onClick={() => scrollTo(l.href)}
                className="w-fit text-sm text-white/70 transition-colors hover:text-white"
              >
                {l.label}
              </button>
            ) : (
              <Link
                key={l.label}
                href={l.href}
                prefetch={false}
                className="w-fit text-sm text-white/70 transition-colors hover:text-white"
              >
                {l.label}
              </Link>
            ),
          )}
        </div>

        {/* Contact */}
        <div className="flex flex-col gap-2.5">
          <p className="text-xs font-semibold uppercase tracking-wider text-white/40">
            Contact
          </p>
          <a
            href="tel:+21321300000"
            className="flex items-center gap-2 text-sm text-white/70 transition-colors hover:text-white"
          >
            <Phone className="size-4 text-primary" />
            +213 21 30 00 00
          </a>
          <a
            href="mailto:contact@pharmadz.dz"
            className="flex items-center gap-2 text-sm text-white/70 transition-colors hover:text-white"
          >
            <Mail className="size-4 text-primary" />
            contact@pharmadz.dz
          </a>
          <p className="flex items-center gap-2 text-sm text-white/70">
            <MapPin className="size-4 text-primary" />
            Alger, Algérie
          </p>
        </div>
      </div>

      <div className="border-t border-white/10">
        <div className="mx-auto max-w-7xl px-4 py-5 text-center text-xs text-white/40 sm:px-6">
          © {new Date().getFullYear()} Pharma DZ · Parapharmacie Algérienne
        </div>
      </div>
    </footer>
  );
}
