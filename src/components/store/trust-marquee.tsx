"use client";

import { Plus, Truck, ShieldCheck, Banknote, RefreshCcw, MapPin, BadgeCheck } from "lucide-react";
import { Marquee } from "@/components/pharma/marquee";

const ITEMS = [
  { icon: Truck, label: "Livraison disponible" },
  { icon: MapPin, label: "58 wilayas" },
  { icon: Banknote, label: "Paiement à la livraison" },
  { icon: BadgeCheck, label: "Produits authentiques" },
  { icon: RefreshCcw, label: "Retours sous 7 jours" },
  { icon: ShieldCheck, label: "Paiement sécurisé" },
];

export function TrustMarquee() {
  return (
    <section
      aria-label="Garanties Pharma DZ"
      className="border-y border-white/10 bg-card/40 backdrop-blur"
    >
      <Marquee speed={36} className="py-3">
        {ITEMS.map((item, i) => (
          <div
            key={i}
            className="flex items-center gap-2.5 whitespace-nowrap text-[13px] font-medium tracking-wide text-muted-foreground"
          >
            <item.icon className="size-4 text-primary" strokeWidth={2} />
            <span>{item.label}</span>
            <Plus className="ml-6 size-3 rotate-45 text-white/15" strokeWidth={3} />
          </div>
        ))}
      </Marquee>
    </section>
  );
}
