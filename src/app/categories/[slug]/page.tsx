import { publishedProductWhere, publicProduct } from "@/lib/catalog/public";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import type { Category, Product } from "@/lib/types";
import { Header } from "@/components/store/header";
import { Footer } from "@/components/store/footer";
import { TranslatedText } from "@/components/store/language-provider";
import { ProductGrid } from "@/components/store/product-grid";
import { CartDrawer } from "@/components/store/cart-drawer";
import { CheckoutDialog } from "@/components/store/checkout-dialog";
import { MetaCategoryView } from "@/components/store/meta-events";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const category = await db.category.findUnique({ where: { slug } });
  if (!category) return {};
  const description = category.description ?? `Découvrez tous les produits ${category.name} chez ParaFikra.`;
  return { title: `${category.name} · ParaFikra`, description, alternates: { canonical: `/categories/${category.slug}` }, openGraph: { title: category.name, description, type: "website" } };
}

export default async function CategoryPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const [category, categories, products] = await Promise.all([
    db.category.findUnique({ where: { slug } }),
    db.category.findMany({ orderBy: { order: "asc" }, include: { _count: { select: { products: { where: publishedProductWhere() } } } } }),
    db.product.findMany({ where: { ...publishedProductWhere(), category: { slug } }, orderBy: { salesCount: "desc" }, take: 12, include: { category: true, images: { orderBy: { position: "asc" } }, brands: { orderBy: { position: "asc" } }, colors: true, sizes: { orderBy: { position: "asc" } }, variantGroups: { orderBy: { position: "asc" }, include: { options: { orderBy: { position: "asc" } } } }, lots: true, inventory: true } }),
  ]);
  if (!category) notFound();
  const safeCategories = JSON.parse(JSON.stringify(categories)) as Category[];
  const safeProducts = JSON.parse(JSON.stringify(products.map((product) => publicProduct(product)))) as Product[];
  return <div className="flex min-h-screen flex-col bg-background"><Header /><MetaCategoryView id={category.id} name={category.name} productIds={safeProducts.map((product) => product.id)} /><div className="mx-auto w-full max-w-7xl px-4 pt-12 sm:px-6"><p className="text-xs font-semibold uppercase tracking-[.2em] text-primary"><TranslatedText translationKey="category.label" /></p><h1 className="mt-2 font-display text-4xl font-semibold sm:text-5xl">{category.name}</h1>{category.description && <p className="mt-3 max-w-2xl text-muted-foreground">{category.description}</p>}</div><ProductGrid initialProducts={safeProducts} categories={safeCategories} initialCategory={slug} /><Footer /><CartDrawer /><CheckoutDialog /></div>;
}

export const dynamic = "force-dynamic";
