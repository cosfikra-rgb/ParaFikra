"use client";

import * as React from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowUpRight, Plus, ShoppingBag } from "lucide-react";
import { toast } from "sonner";
import type { Product } from "@/lib/types";
import { formatDA } from "@/lib/format";
import { useCart } from "@/lib/store/cart";
import { useLanguage } from "@/components/store/language-provider";
import { cn } from "@/lib/utils";

interface NewArrivalsProps {
  id?: string;
  eyebrow?: string;
  title?: string;
  subtitle?: string | null;
  products: Product[];
}

export function NewArrivals({
  id = "nouveautes",
  eyebrow = "Nouveautés",
  title = "Derniers arrivages",
  subtitle,
  products,
}: NewArrivalsProps) {
  const router = useRouter();
  const { t } = useLanguage();
  const add = useCart((s) => s.add);
  const [active, setActive] = React.useState(0);

  if (!products || products.length === 0) return null;

  const current = products[Math.min(active, products.length - 1)];
  const image = current.images?.[0]?.url ?? "/product-placeholder.svg";
  const stock = current.inventory?.quantity ?? 0;
  const isOutOfStock = stock <= 0;
  const brandName = current.brand || current.brands?.[0]?.name;
  const discountPct =
    current.compareAtPrice && current.compareAtPrice > current.price
      ? Math.round(((current.compareAtPrice - current.price) / current.compareAtPrice) * 100)
      : 0;

  const quickAdd = (product: Product) => {
    const hasVariants = Boolean(
      product.lotManaged ||
        product.brands?.length ||
        product.colors?.length ||
        product.sizes?.length ||
        product.variantGroups?.length
    );

    if (hasVariants) {
      router.push(`/products/${product.slug}`);
      return;
    }

    const itemStock = product.inventory?.quantity ?? 0;
    if (itemStock <= 0) {
      toast.error(t("product.out") || "Produit en rupture de stock");
      return;
    }

    add({
      productId: product.id,
      name: product.name,
      slug: product.slug,
      image: product.images?.[0]?.url ?? "/product-placeholder.svg",
      price: product.price,
      categoryName: product.category?.name,
      brandName: product.brands?.[0]?.name || product.brand || undefined,
      maxStock: itemStock,
    });
    toast.success(t("product.added") || "Produit ajouté au panier !");
  };

  return (
    <section id={id} className="scroll-mt-24 border-b border-[#0735701c] bg-white">
      <div className="mx-auto max-w-[1440px] px-[5%] py-16 sm:py-20">
        <header className="mb-10 flex flex-wrap items-end justify-between gap-6">
          <div>
            <div className="pf-eyebrow"><span />{eyebrow}</div>
            <h2 className="mt-4 text-3xl font-normal tracking-[-1.4px] text-[#132a47] sm:text-4xl">
              {title}
            </h2>
          </div>
          {subtitle && (
            <p className="max-w-xs text-[11px] leading-[1.8] text-[#71839a]">{subtitle}</p>
          )}
        </header>

        <div className="grid items-start gap-10 lg:grid-cols-12">
          {/* Index — numbered list doubles as navigation */}
          <div className="order-2 lg:order-1 lg:col-span-5">
            <div className="border-t border-[#e4eaf1]">
              {products.map((product, i) => {
                const rowImage = product.images?.[0]?.url ?? "/product-placeholder.svg";
                const rowStock = product.inventory?.quantity ?? 0;
                const isActive = i === active;
                return (
                  <div
                    key={product.id}
                    className={cn(
                      "flex items-stretch border-b border-[#e4eaf1] transition-colors",
                      isActive ? "bg-[#f1f4f8]" : "hover:bg-[#f8f9fb]"
                    )}
                  >
                    <button
                      type="button"
                      onClick={() => setActive(i)}
                      aria-current={isActive}
                      className="flex min-w-0 flex-1 cursor-pointer items-center gap-4 px-3 py-4 text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-[#073570]/30"
                    >
                      <span
                        className={cn(
                          "text-[10px] tabular-nums tracking-[1.5px]",
                          isActive ? "text-[#073570]" : "text-[#9db0c5]"
                        )}
                      >
                        {String(i + 1).padStart(2, "0")}
                      </span>
                      <span className="relative h-12 w-12 shrink-0 overflow-hidden rounded border border-[#e4eaf1] bg-[#f1f4f8]">
                        <Image
                          src={rowImage}
                          alt=""
                          fill
                          sizes="48px"
                          className="object-contain p-1 mix-blend-multiply"
                        />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[13px] font-medium text-[#132a47]">
                          {product.name}
                        </span>
                        {(product.brand || product.brands?.[0]?.name) && (
                          <span className="mt-1 block text-[9px] uppercase tracking-[1.2px] text-[#8496ad]">
                            {product.brand || product.brands?.[0]?.name}
                          </span>
                        )}
                      </span>
                      <span className="shrink-0 text-[12px] font-semibold tabular-nums text-[#073570]">
                        {formatDA(product.price)}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => quickAdd(product)}
                      disabled={rowStock <= 0}
                      aria-label={`${t("product.add")} — ${product.name}`}
                      className="grid w-11 shrink-0 cursor-pointer place-items-center border-l border-[#e4eaf1] text-[#697c94] transition-colors hover:bg-[#073570] hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-[#073570]/30 disabled:pointer-events-none disabled:opacity-30"
                    >
                      <Plus className="size-4" />
                    </button>
                  </div>
                );
              })}
            </div>
            <Link
              href="#boutique"
              className="pf-text-link mt-7"
            >
              Voir toute la boutique <ArrowUpRight size={15} />
            </Link>
          </div>

          {/* Spotlight — large static stage of the selected product */}
          <div className="order-1 lg:order-2 lg:col-span-7">
            <div className="overflow-hidden rounded-lg border border-[#e4eaf1] bg-[#f1f4f8]">
              <div className="relative">
                <div className="absolute left-4 top-4 z-10 flex flex-col items-start gap-2 sm:left-6 sm:top-6">
                  <span className="rounded-full bg-[#073570] px-3 py-1 text-[9px] font-semibold uppercase tracking-[1.5px] text-white">
                    Nouveau
                  </span>
                  {discountPct > 0 && (
                    <span className="rounded-full bg-[#d64545] px-3 py-1 text-[9px] font-bold uppercase tracking-[1.5px] text-white">
                      −{discountPct}%
                    </span>
                  )}
                </div>
                <span
                  className={cn(
                    "absolute right-4 top-4 z-10 inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[10px] font-medium sm:right-6 sm:top-6",
                    isOutOfStock
                      ? "border-[#d64545]/30 bg-white text-[#d64545]"
                      : "border-[#073570]/15 bg-white text-[#073570]"
                  )}
                >
                  <span
                    className={cn(
                      "size-1.5 rounded-full",
                      isOutOfStock ? "bg-[#d64545]" : "animate-pulse bg-[#073570]"
                    )}
                  />
                  {isOutOfStock ? "Rupture" : "En stock"}
                </span>

                <div key={current.id} className="pf-fade-in relative aspect-[4/3] sm:aspect-[16/11]">
                  <Image
                    src={image}
                    alt={current.name}
                    fill
                    priority
                    sizes="(max-width: 1024px) 92vw, 640px"
                    className="object-contain p-8 mix-blend-multiply sm:p-12"
                  />
                </div>
              </div>

              <div className="border-t border-[#e4eaf1] bg-white p-5 sm:p-7">
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[9px] uppercase tracking-[1.2px] text-[#8496ad]">
                  {current.category?.name && <span>{current.category.name}</span>}
                  {current.category?.name && brandName && <span aria-hidden>—</span>}
                  {brandName && (
                    <span className="font-semibold text-[#073570]">{brandName}</span>
                  )}
                </div>

                <Link
                  href={`/products/${current.slug}`}
                  className="mt-2 block text-xl font-normal leading-tight tracking-[-0.8px] text-[#132a47] transition-colors hover:text-[#073570] sm:text-2xl"
                >
                  {current.name}
                </Link>

                {(current.description || current.longDescription) && (
                  <p className="mt-2 line-clamp-2 text-[12px] leading-[1.8] text-[#697c94]">
                    {current.description || current.longDescription}
                  </p>
                )}

                <div className="mt-4 flex flex-wrap items-end justify-between gap-4">
                  <div className="flex items-baseline gap-2.5">
                    <span className="font-display text-2xl italic text-[#073570]">
                      {formatDA(current.price)}
                    </span>
                    {current.compareAtPrice && current.compareAtPrice > current.price && (
                      <span className="text-[13px] text-[#a5b4c6] line-through">
                        {formatDA(current.compareAtPrice)}
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-4">
                    <button
                      type="button"
                      onClick={() => quickAdd(current)}
                      disabled={isOutOfStock}
                      className="inline-flex cursor-pointer items-center gap-3 bg-[#073570] px-6 py-3.5 text-[11px] text-white transition-all hover:-translate-y-0.5 hover:bg-[#174c8d] disabled:pointer-events-none disabled:opacity-40"
                    >
                      <ShoppingBag size={15} />
                      <span>{isOutOfStock ? "Rupture de stock" : "Commander"}</span>
                    </button>
                    <Link href={`/products/${current.slug}`} className="pf-text-link">
                      Voir la fiche <ArrowUpRight size={15} />
                    </Link>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
