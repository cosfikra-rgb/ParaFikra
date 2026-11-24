import { publicProduct } from "@/lib/catalog/public";
import { getProductMicrodata } from "@/lib/catalog/microdata";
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

async function getProduct(rawSlug: string) {
  if (!rawSlug) return null;
  const cleaned = decodeURIComponent(rawSlug).trim().replace(/^\/+|\/+$/g, "");
  const lower = cleaned.toLowerCase();

  return db.product.findFirst({
    where: {
      publicationStatus: "published",
      OR: [
        { slug: cleaned },
        { slug: lower },
        { slug: { equals: lower, mode: "insensitive" } },
        { id: cleaned },
        { sku: cleaned },
        { sku: { equals: cleaned, mode: "insensitive" } },
        { importKey: cleaned },
      ],
    },
    include: {
      category: true,
      images: { orderBy: { position: "asc" } },
      brands: { orderBy: { position: "asc" } },
      colors: true,
      sizes: { orderBy: { position: "asc" } },
      variantGroups: {
        orderBy: { position: "asc" },
        include: { options: { orderBy: { position: "asc" } } },
      },
      lots: true,
      inventory: true,
    },
  });
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const product = await getProduct(slug);
  if (!product) return {};
  const safeProduct = publicProduct(product) as Product;
  const microdata = getProductMicrodata(safeProduct);

  return {
    title: microdata.title,
    description: microdata.description,
    alternates: { canonical: `/products/${safeProduct.slug}` },
    openGraph: microdata.openGraph,
    other: microdata.other,
  };
}

export default async function ProductPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const product = await getProduct(slug);
  if (!product) notFound();
  const safeProduct = JSON.parse(JSON.stringify(publicProduct(product))) as Product;
  const microdata = getProductMicrodata(safeProduct);

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <head>
        <meta property="og:title" content={microdata.title} />
        <meta property="og:description" content={microdata.description} />
        <meta property="og:url" content={microdata.productUrl} />
        <meta property="og:image" content={microdata.primaryImage} />
        <meta property="product:retailer_item_id" content={microdata.retailerItemId} />
        <meta property="product:price:amount" content={String(microdata.price)} />
        <meta property="product:price:currency" content={microdata.currency} />
        <meta property="product:availability" content={microdata.availability} />
        <meta property="product:condition" content="new" />
        <meta property="product:brand" content={microdata.brandName} />
      </head>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(microdata.jsonLd).replace(/</g, "\\u003c") }}
      />
      <Header />
      <MetaProductView
        id={microdata.retailerItemId}
        name={safeProduct.name}
        category={safeProduct.category?.name}
        value={microdata.price}
      />
      <ProductPageClient product={safeProduct} />
      <Footer />
      <CartDrawer />
      <CheckoutDialog />
    </div>
  );
}

export const dynamic = "force-dynamic";
