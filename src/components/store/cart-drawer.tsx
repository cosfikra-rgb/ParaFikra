"use client";

import * as React from "react";
import Image from "next/image";
import {
  ShoppingBag,
  Trash2,
  Minus,
  Plus,
  ArrowRight,
  Truck,
  ShieldCheck,
} from "lucide-react";
import { useCart } from "@/lib/store/cart";
import { useUI } from "@/lib/store/ui";
import { useHydrated } from "@/lib/hooks/use-hydrated";
import { formatDA } from "@/lib/format";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
} from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { ScrollArea } from "@/components/ui/scroll-area";
import { useLanguage } from "@/components/store/language-provider";

export function CartDrawer() {
  const { t } = useLanguage();
  const items = useCart((s) => s.items);
  const isOpen = useCart((s) => s.isOpen);
  const close = useCart((s) => s.close);
  const setQty = useCart((s) => s.setQty);
  const remove = useCart((s) => s.remove);
  const subtotal = useCart((s) => s.subtotal());

  const setCheckoutOpen = useUI((s) => s.setCheckoutOpen);

  const mounted = useHydrated();

  const goCheckout = () => {
    if (items.length === 0) return;
    close();
    setCheckoutOpen(true);
  };

  // Live free-shipping offers (parameterized in admin → Promos).
  // Best milestone = lowest active threshold.
  const [offer, setOffer] = React.useState<{ minSubtotal: number; wilaya: string } | null>(null);
  React.useEffect(() => {
    let alive = true;
    fetch("/api/shipping-offers")
      .then((r) => r.json())
      .then((d) => {
        if (!alive) return;
        const list = (d.offers ?? []) as { minSubtotal: number; wilaya: string }[];
        setOffer(list.length ? list.reduce((a, b) => (a.minSubtotal <= b.minSubtotal ? a : b)) : null);
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);

  const threshold = offer?.minSubtotal ?? 0;
  const remaining = Math.max(0, threshold - subtotal);
  const progress = threshold > 0 ? Math.min(100, (subtotal / threshold) * 100) : 0;
  const scopeLabel = !offer || offer.wilaya === "ALL" ? "" : ` à ${offer.wilaya}`;

  return (
    <Sheet open={isOpen} onOpenChange={(o) => !o && close()}>
      <SheetContent
        side="right"
        className="flex w-full flex-col gap-0 border-l-border bg-background p-0 sm:max-w-md"
      >
        <SheetHeader className="border-b border-border/60 p-5">
          <SheetTitle className="flex items-center gap-2 font-display text-lg">
            <ShoppingBag className="size-5 text-primary" />
            {t("cart.title")}
            {mounted && items.length > 0 && (
              <span className="rounded-full bg-primary/10 px-2 py-0.5 text-xs font-semibold text-primary">
                {items.reduce((n, i) => n + i.quantity, 0)}
              </span>
            )}
          </SheetTitle>
          <SheetDescription className="sr-only">
            {t("cart.description")}
          </SheetDescription>
        </SheetHeader>

        {/* Free shipping progress (only when an offer is active) */}
        {mounted && items.length > 0 && offer && (
          <div className="border-b border-border/60 bg-muted/30 px-5 py-3">
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium text-foreground">
                {remaining > 0 ? (
                  <>
                    Plus que{" "}
                    <span className="text-primary">
                      {formatDA(remaining)}
                    </span>{" "}
                    pour la livraison offerte{scopeLabel}
                  </>
                ) : (
                  <span className="text-primary">
                    {t("cart.freeUnlocked")} 🎉
                  </span>
                )}
              </span>
              <span className="text-muted-foreground">
                {formatDA(threshold)}
              </span>
            </div>
            <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-border/70">
              <div
                className="h-full rounded-full gradient-pharma transition-all duration-500"
                style={{ width: `${progress}%` }}
              />
            </div>
          </div>
        )}

        {/* Items */}
        {mounted && items.length === 0 ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-4 p-8 text-center">
            <div className="grid size-20 place-items-center rounded-full bg-muted">
              <ShoppingBag className="size-9 text-muted-foreground" />
            </div>
            <div>
              <p className="font-display text-lg text-foreground">
                {t("cart.empty")}
              </p>
              <p className="mt-1 max-w-xs text-sm text-muted-foreground">
                {t("cart.emptyBody")}
              </p>
            </div>
            <Button
              onClick={() => {
                close();
                const el = document.querySelector("#boutique");
                if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
              }}
              className="mt-2 h-11 gap-2 rounded-full gradient-pharma px-6 text-white hover:opacity-90"
            >
              {t("cart.discover")}
              <ArrowRight className="size-4" />
            </Button>
          </div>
        ) : (
          <ScrollArea className="flex-1">
            <ul className="divide-y divide-border/60">
              {items.map((item) => (
                <li
                  key={`${item.productId}-${item.lotId ?? ""}-${item.brandName ?? ""}-${item.colorName ?? ""}-${item.sizeName ?? ""}-${JSON.stringify(item.customVariants ?? {})}`}
                  className="flex gap-3 p-4"
                >
                  <div className="relative size-20 shrink-0 overflow-hidden rounded-xl bg-muted">
                    <Image
                      src={item.image}
                      alt={item.name}
                      fill
                      sizes="80px"
                      className="object-cover"
                    />
                  </div>
                  <div className="flex flex-1 flex-col gap-1">
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="line-clamp-2 text-sm font-medium leading-tight text-foreground">
                        {item.name}
                      </h3>
                      <button
                        onClick={() => remove(item.productId, item.brandName, item.colorName, item.sizeName, item.customVariants, item.lotId)}
                        className="shrink-0 rounded-md p-1 text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                        aria-label="Retirer du panier"
                      >
                        <Trash2 className="size-4" />
                      </button>
                    </div>
                    {item.brandName && <span className="text-xs text-muted-foreground">{t("product.brand")} : {item.brandName}</span>}
                    {item.colorName && (
                      <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                        <span
                          className="size-3 rounded-full border border-black/10"
                          style={{ backgroundColor: item.colorHex }}
                        />
                        {item.colorName}
                      </div>
                    )}
                    {item.sizeName && <span className="text-xs text-muted-foreground">{t("product.size")} : {item.sizeName}</span>}
                    {item.lotLabel && <span className="text-xs text-muted-foreground">{item.lotLabel} · {item.lotExpiresAt?.slice(0, 10) ?? "Date non renseignée"}</span>}
                    {item.customVariants && Object.entries(item.customVariants).map(([group, option]) => <span key={group} className="text-xs text-muted-foreground">{group} : {option}</span>)}
                    <div className="mt-auto flex items-center justify-between pt-1">
                      <div className="flex items-center gap-0.5 rounded-full border border-border/70 p-0.5">
                        <button
                          onClick={() =>
                            setQty(item.productId, item.brandName, item.colorName, item.sizeName, item.customVariants, item.quantity - 1, item.lotId)
                          }
                          className="grid size-7 place-items-center rounded-full text-muted-foreground hover:bg-accent hover:text-foreground disabled:opacity-40"
                          disabled={item.quantity <= 1}
                          aria-label="Diminuer"
                        >
                          <Minus className="size-3.5" />
                        </button>
                        <span className="w-8 text-center text-sm font-semibold tabular-nums">
                          {item.quantity}
                        </span>
                        <button
                          onClick={() =>
                            setQty(item.productId, item.brandName, item.colorName, item.sizeName, item.customVariants, item.quantity + 1, item.lotId)
                          }
                          className="grid size-7 place-items-center rounded-full text-muted-foreground hover:bg-accent hover:text-foreground disabled:opacity-40"
                          disabled={item.quantity >= item.maxStock}
                          aria-label="Augmenter"
                        >
                          <Plus className="size-3.5" />
                        </button>
                      </div>
                      <span className="text-sm font-semibold text-foreground">
                        {formatDA(item.price * item.quantity)}
                      </span>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          </ScrollArea>
        )}

        {/* Footer */}
        {mounted && items.length > 0 && (
          <div className="border-t border-border/60 p-5">
            <div className="flex items-center justify-between text-sm">
              <span className="text-muted-foreground">{t("cart.subtotal")}</span>
              <span className="font-display text-xl font-semibold text-foreground">
                {formatDA(subtotal)}
              </span>
            </div>
            <p className="mt-1 text-xs text-muted-foreground">
              {t("cart.shippingLater")}
            </p>

            <Button
              onClick={goCheckout}
              size="lg"
              className="mt-4 h-12 w-full gap-2 rounded-full gradient-pharma text-white shadow-pharma hover:opacity-90"
            >
              {t("cart.checkout")}
              <ArrowRight className="size-4" />
            </Button>

            <div className="mt-3 flex items-center justify-center gap-4 text-[11px] text-muted-foreground">
              <span className="inline-flex items-center gap-1">
                <Truck className="size-3 text-primary" /> 58 wilayas
              </span>
              <span className="inline-flex items-center gap-1">
                <ShieldCheck className="size-3 text-primary" /> {t("product.cod")}
              </span>
            </div>
          </div>
        )}
      </SheetContent>
    </Sheet>
  );
}
