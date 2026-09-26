"use client";

import Image from "next/image";
import Link from "next/link";
import { motion } from "framer-motion";
import { Plus } from "lucide-react";
import { toast } from "sonner";
import type { Product } from "@/lib/types";
import { formatDA } from "@/lib/format";
import { useCart } from "@/lib/store/cart";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { useRouter } from "next/navigation";
import { useLanguage } from "@/components/store/language-provider";

interface ProductCardProps {
  product: Product;
  index?: number;
}

export function ProductCard({ product, index = 0 }: ProductCardProps) {
  const add = useCart((s) => s.add);
  const router = useRouter();
  const { t, language } = useLanguage();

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
  const defaultColor = product.colors?.[0];
  const defaultSize = product.sizes?.[0];
  const defaultBrand = product.brands?.[0];
  const hasVariants = !!(product.lotManaged || product.brands?.length || product.colors?.length || product.sizes?.length || product.variantGroups?.length);

  const quickAdd = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (hasVariants) {
      router.push(`/products/${product.slug}`);
      return;
    }
    if (outOfStock) {
      toast.error(t("product.out"));
      return;
    }
    add({
      productId: product.id,
      name: product.name,
      slug: product.slug,
      image,
      price: product.price,
      categoryName: product.category?.name,
      brandName: defaultBrand?.name,
      colorName: defaultColor?.name,
      colorHex: defaultColor?.hex,
      sizeName: defaultSize?.name,
      maxStock: stock,
    });
    toast.success(t("product.added"));
  };

  return (
    <motion.article
      initial={{ opacity: 0, y: 16 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "-40px" }}
      transition={{ duration: 0.4, delay: Math.min(index * 0.04, 0.24) }}
      whileHover={{ y: -4 }}
      className="pf-product-card group relative flex flex-col overflow-hidden rounded-xl border border-white/10 bg-card/40 transition-colors hover:border-primary/40 hover:bg-card"
    >
      <Link href={`/products/${product.slug}`} className="absolute inset-0 z-10" aria-label={`Voir ${product.name}`} />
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
          <span className="absolute left-2 top-2 rounded-full bg-dz-red px-2 py-0.5 text-[11px] font-semibold text-white">
            −{discountPct}%
          </span>
        )}

        {outOfStock && (
          <div className="absolute inset-0 grid place-items-center bg-background/70">
            <span className="rounded-full border border-dz-red/30 bg-background px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-dz-red">
              {t("product.out")}
            </span>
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
              {product.lotManaged && <span className="me-1 text-xs font-normal">{language === "ar" ? "ابتداءً من" : "Dès"}</span>}{formatDA(product.price)}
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
              "relative z-20 size-8 shrink-0 rounded-full text-primary hover:bg-primary hover:text-primary-foreground",
              outOfStock && "pointer-events-none opacity-30",
            )}
            aria-label={t("product.add")}
          >
            <Plus className="size-4" />
          </Button>
        </div>
      </div>
    </motion.article>
  );
}
