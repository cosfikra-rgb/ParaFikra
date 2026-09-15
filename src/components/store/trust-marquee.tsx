"use client";

import { Plus, Truck, ShieldCheck, Banknote, PhoneCall, RotateCcw, BadgeCheck } from "lucide-react";
import { Marquee } from "@/components/pharma/marquee";

const ITEMS = [
  { icon: Truck, label: "Livraison 58 wilayas" },
  { icon: Banknote, label: "Paiement à la livraison" },
  { icon: BadgeCheck, label: "Produits authentiques" },
  { icon: PhoneCall, label: "Conseils pharmacien" },
  { icon: Plus, label: "ZR Express & Yalidine" },
  { icon: RotateCcw, label: "Retours sous 7 jours" },
  { icon: ShieldCheck, label: "Paiement sécurisé" },
];

export function TrustMarquee() {
  return (
    <section
      aria-label="Garanties Pharma DZ"
      className="border-y border-border/60 bg-ink text-white"
    >
      <Marquee speed={36} className="py-3">
        {ITEMS.map((item, i) => (
          <div
            key={i}
            className="flex items-center gap-2.5 whitespace-nowrap text-[13px] font-medium tracking-wide text-white/85"
          >
            <item.icon className="size-4 text-pharma-mint" strokeWidth={2} />
            <span>{item.label}</span>
            <Plus className="ml-6 size-3 rotate-45 text-white/30" strokeWidth={3} />
          </div>
        ))}
      </Marquee>
    </section>
  );
}
