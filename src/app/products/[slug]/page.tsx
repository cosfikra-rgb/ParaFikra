import { publishedProductWhere, publicProduct } from "@/lib/catalog/public";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import type { Product } from "@/lib/types";
import { Header } from "@/components/store/header";
import { Footer } from "@/components/store/footer";
import { ProductPageClient } from "@/components/store/product-page-client";
import { CartDrawer } from "@/components/store/cart-drawer";
import { CheckoutDialog } from "@/components/store/checkout-dialog";
import { MetaProductView } from "@/components/store/meta-events";

async function getProduct(slug: string) {
  return db.product.findFirst({ where: { slug, ...publishedProductWhere() }, include: { category: true, images: { orderBy: { position: "asc" } }, brands: { orderBy: { position: "asc" } }, colors: true, sizes: { orderBy: { position: "asc" } }, variantGroups: { orderBy: { position: "asc" }, include: { options: { orderBy: { position: "asc" } } } }, lots: true, inventory: true } });
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const product = await getProduct(slug);
  if (!product) return {};
  return {
    title: `${product.name} · ParaFikra`,
    description: product.description,
    alternates: { canonical: `/products/${product.slug}` },
    openGraph: { title: product.name, description: product.description, type: "website" },
  };
}

export default async function ProductPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const product = await getProduct(slug);
  if (!product) notFound();
  const safeProduct = JSON.parse(JSON.stringify(publicProduct(product))) as Product;
  return <div className="flex min-h-screen flex-col bg-background"><Header /><MetaProductView id={safeProduct.id} name={safeProduct.name} category={safeProduct.category?.name} value={safeProduct.price} /><ProductPageClient product={safeProduct} /><Footer /><CartDrawer /><CheckoutDialog /></div>;
}

export const dynamic = "force-dynamic";
