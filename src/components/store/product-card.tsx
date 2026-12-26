"use client";

import Image from "next/image";
import Link from "next/link";
import { motion } from "framer-motion";
import { ShoppingCart } from "lucide-react";
import { toast } from "sonner";
import type { Product } from "@/lib/types";
import { formatDA } from "@/lib/format";
import { useCart } from "@/lib/store/cart";
import { useUI } from "@/lib/store/ui";
import { getQuickChoice } from "@/lib/store/quick-choice";
import { Button } from "@/components/ui/button";
import { useRouter } from "next/navigation";
import { useLanguage } from "@/components/store/language-provider";

interface ProductCardProps {
  product: Product;
  index?: number;
}

export function ProductCard({ product, index = 0 }: ProductCardProps) {
  const add = useCart((s) => s.add);
  const closeCart = useCart((s) => s.close);
  const setCheckoutOpen = useUI((s) => s.setCheckoutOpen);
  const router = useRouter();
  const { t } = useLanguage();

  const image = product.images?.[0]?.url ?? "/product-placeholder.svg";
  const stock = product.inventory?.quantity ?? 0;
  const outOfStock = stock === 0;
  const discountPct =
    product.compareAtPrice && product.compareAtPrice > product.price
      ? Math.round(
          ((product.compareAtPrice - product.price) / product.compareAtPrice) *
            100,
        )
      : 0;
  const choice = getQuickChoice(product);

  const quickAdd = (buyNow: boolean) => {
    if (outOfStock || choice.status === "out") {
      toast.error(t("product.out"));
      return;
    }
    // Plusieurs lots à prix différents ou plusieurs variantes : le client doit choisir sur la fiche.
    if (choice.status === "choose") {
      toast.info(t("product.choose"));
      router.push(`/products/${product.slug}`);
      return;
    }
    add({
      productId: product.id,
      name: product.name,
      slug: product.slug,
      image,
      categoryName: product.category?.name,
      ...choice.item,
    });
    if (buyNow) {
      closeCart();
      setCheckoutOpen(true);
    } else {
      toast.success(t("product.added"));
    }
  };

  const actions = (
    <>
      <Button type="button" size="sm" onClick={() => quickAdd(false)} className="h-9 w-full gap-1.5 rounded-full px-2 text-[11px] font-semibold sm:text-xs">
        <ShoppingCart className="size-3.5" /> {t("product.add")}
      </Button>
      <Button type="button" size="sm" variant="outline" onClick={() => quickAdd(true)} className="h-9 w-full rounded-full border-primary bg-background px-2 text-[11px] font-semibold text-primary hover:bg-primary hover:text-primary-foreground sm:text-xs">
        {t("product.buyDirect")}
      </Button>
    </>
  );

  return (
    <motion.article
      initial={{ opacity: 0, y: 16 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "-40px" }}
      transition={{ duration: 0.4, delay: Math.min(index * 0.04, 0.24) }}
      whileHover={{ y: -4 }}
      className="pf-product-card group relative flex flex-col overflow-hidden rounded-xl border border-white/10 bg-card/40 transition-colors hover:border-primary/40 hover:bg-card"
    >
      <Link href={`/products/${product.slug}`} className="absolute inset-0 z-10" aria-label={`${t("product.view")} ${product.name}`} />
      {/* Image */}
      <div className="relative aspect-square overflow-hidden bg-muted/30">
        <Image
          src={image}
          alt={product.name}
          fill
          sizes="(max-width: 768px) 50vw, (max-width: 1280px) 33vw, 25vw"
          className="object-cover transition-transform duration-500 group-hover:scale-105"
        />

        {discountPct > 0 && (
          <span className="absolute start-2 top-2 rounded-full bg-dz-red px-2 py-0.5 text-[11px] font-semibold text-white">
            −{discountPct}%
          </span>
        )}

        {outOfStock && (
          <div className="absolute inset-0 grid place-items-center bg-background/70">
            <span className="rounded-full border border-dz-red/30 bg-background px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-dz-red">
              {t("product.outShort")}
            </span>
          </div>
        )}

        {/* Souris : les deux boutons apparaissent sur l'image au survol (ou au focus clavier). */}
        {!outOfStock && (
          <div className="pointer-events-none absolute inset-x-0 bottom-0 z-20 hidden flex-col gap-2 p-3 opacity-0 transition-opacity duration-200 focus-within:pointer-events-auto focus-within:opacity-100 group-hover:pointer-events-auto group-hover:opacity-100 [@media(hover:hover)]:flex">
            {actions}
          </div>
        )}
      </div>

      {/* Body */}
      <div className="flex flex-1 flex-col gap-1.5 p-3">
        <h3 className="line-clamp-2 text-sm font-medium leading-snug text-foreground">
          {product.name}
        </h3>

        <div className="mt-auto flex items-end justify-between gap-2 pt-1.5">
          <div className="flex flex-col">
            <span className="font-semibold text-foreground">
              {product.lotManaged && <span className="me-1 text-xs font-normal">{t("product.from")}</span>}{formatDA(product.price)}
            </span>
            {product.compareAtPrice &&
              product.compareAtPrice > product.price && (
                <span className="text-[11px] text-muted-foreground line-through">
                  {formatDA(product.compareAtPrice)}
                </span>
              )}
          </div>
        </div>

        {/* Écran tactile : pas de survol, les boutons restent affichés sous le prix. */}
        {!outOfStock && (
          <div className="relative z-20 mt-2 flex flex-col gap-2 [@media(hover:hover)]:hidden">{actions}</div>
        )}
      </div>
    </motion.article>
  );
}
