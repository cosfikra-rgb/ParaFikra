"use client";

import Image from "next/image";
import { motion } from "framer-motion";
import { Star, Plus, ShoppingBag } from "lucide-react";
import { toast } from "sonner";
import type { Product } from "@/lib/types";
import { formatDA } from "@/lib/format";
import { useCart } from "@/lib/store/cart";
import { useUI } from "@/lib/store/ui";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

interface ProductCardProps {
  product: Product;
  index?: number;
}

export function ProductCard({ product, index = 0 }: ProductCardProps) {
  const add = useCart((s) => s.add);
  const openProduct = useUI((s) => s.openProduct);

  const primaryImage = product.images?.[0]?.url ?? "/products/cream-1.jpg";
  const secondaryImage = product.images?.[1]?.url;
  const stock = product.inventory?.quantity ?? 0;
  const outOfStock = stock === 0;
  const discountPct =
    product.compareAtPrice && product.compareAtPrice > product.price
      ? Math.round(
          ((product.compareAtPrice - product.price) / product.compareAtPrice) *
            100,
        )
      : 0;
  const defaultColor = product.colors?.[0];

  const quickAdd = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (outOfStock) {
      toast.error("Produit en rupture de stock");
      return;
    }
    add({
      productId: product.id,
      name: product.name,
      slug: product.slug,
      image: primaryImage,
      price: product.price,
      colorName: defaultColor?.name,
      colorHex: defaultColor?.hex,
      maxStock: stock,
    });
    toast.success("Ajouté au panier", {
      description: product.name,
    });
  };

  const open = () => openProduct(product.id);

  return (
    <motion.article
      initial={{ opacity: 0, y: 24 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "-60px" }}
      transition={{ duration: 0.5, delay: Math.min(index * 0.05, 0.3), ease: [0.22, 1, 0.36, 1] }}
      whileHover={{ y: -6 }}
      onClick={open}
      className="group relative flex cursor-pointer flex-col overflow-hidden rounded-2xl border border-white/10 bg-card/50 shadow-sm transition-all duration-300 hover:border-primary/40 hover:bg-card hover:shadow-pharma"
    >
      {/* Image */}
      <div className="relative aspect-square overflow-hidden bg-muted/40">
        <Image
          src={primaryImage}
          alt={product.images?.[0]?.alt ?? product.name}
          fill
          sizes="(max-width: 768px) 50vw, (max-width: 1280px) 33vw, 25vw"
          className="object-cover transition-transform duration-700 ease-out group-hover:scale-110"
        />
        {secondaryImage && (
          <Image
            src={secondaryImage}
            alt=""
            fill
            sizes="(max-width: 768px) 50vw, (max-width: 1280px) 33vw, 25vw"
            className="object-cover opacity-0 transition-opacity duration-500 group-hover:opacity-100"
            aria-hidden
          />
        )}

        {/* Top-left: discount */}
        {discountPct > 0 && (
          <Badge className="absolute left-3 top-3 rounded-full bg-dz-red px-2 py-1 text-[11px] font-semibold text-white shadow-sm">
            −{discountPct}%
          </Badge>
        )}

        {/* Top-right: bestseller / new */}
        <div className="absolute right-3 top-3 flex flex-col items-end gap-1.5">
          {product.isBestseller && (
            <Badge className="rounded-full bg-foreground px-2 py-1 text-[10px] font-semibold uppercase tracking-wide text-background shadow-sm">
              Best-seller
            </Badge>
          )}
          {product.isNew && (
            <Badge className="rounded-full bg-primary px-2 py-1 text-[10px] font-semibold uppercase tracking-wide text-primary-foreground shadow-sm">
              Nouveau
            </Badge>
          )}
        </div>

        {/* Out of stock overlay */}
        {outOfStock && (
          <div className="absolute inset-0 flex items-center justify-center bg-background/70 backdrop-blur-[2px]">
            <span className="rounded-full border border-dz-red/30 bg-background/80 px-4 py-1.5 text-xs font-semibold uppercase tracking-widest text-dz-red">
              Rupture
            </span>
          </div>
        )}

        {/* Quick add (desktop hover) */}
        <div className="pointer-events-none absolute inset-x-0 bottom-0 flex translate-y-3 justify-center p-2 opacity-0 transition-all duration-300 group-hover:translate-y-0 group-hover:opacity-100">
          <Button
            onClick={quickAdd}
            disabled={outOfStock}
            size="sm"
            className="pointer-events-auto h-9 gap-1.5 rounded-full gradient-pharma px-4 text-xs font-medium text-white shadow-pharma hover:opacity-90"
          >
            <ShoppingBag className="size-3.5" />
            Ajout rapide
          </Button>
        </div>
      </div>

      {/* Body */}
      <div className="flex flex-1 flex-col gap-2 p-4">
        {product.brand && (
          <span className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
            {product.brand}
          </span>
        )}
        <h3 className="line-clamp-2 font-display text-[15px] font-medium leading-snug text-foreground">
          {product.name}
        </h3>

        {/* Rating */}
        <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
          <div className="flex items-center">
            <Star className="size-3.5 fill-amber-400 text-amber-400" />
            <span className="ml-1 font-medium text-foreground">
              {product.rating.toFixed(1)}
            </span>
          </div>
          <span aria-hidden>·</span>
          <span>{product.reviewCount} avis</span>
        </div>

        {/* Price */}
        <div className="mt-1 flex items-end justify-between gap-2 pt-1">
          <div className="flex flex-col gap-0.5">
            <span className="font-display text-base font-semibold text-foreground sm:text-lg">
              {formatDA(product.price)}
            </span>
            {product.compareAtPrice &&
              product.compareAtPrice > product.price && (
                <span className="text-[11px] text-muted-foreground line-through">
                  {formatDA(product.compareAtPrice)}
                </span>
              )}
          </div>
          <Button
            onClick={quickAdd}
            disabled={outOfStock}
            size="icon"
            variant="ghost"
            className={cn(
              "size-9 shrink-0 rounded-full text-primary hover:bg-primary hover:text-primary-foreground",
              outOfStock && "pointer-events-none opacity-30",
            )}
            aria-label="Ajouter au panier"
          >
            <Plus className="size-4" />
          </Button>
        </div>
      </div>
    </motion.article>
  );
}
