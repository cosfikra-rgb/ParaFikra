import { publishedProductWhere, publicProduct } from "@/lib/catalog/public";
import type { Product, Category } from "@/lib/types";
import { Header } from "@/components/store/header";
import { Hero } from "@/components/store/hero";
import { ProductGrid } from "@/components/store/product-grid";
import { Footer } from "@/components/store/footer";
import { CartDrawer } from "@/components/store/cart-drawer";
import { CheckoutDialog } from "@/components/store/checkout-dialog";
import { ProductDetailDialog } from "@/components/store/product-detail-dialog";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";

export default async function Home() {
  // Query the database directly (no HTTP hop) so the storefront works
  // on any host without extra env configuration.
  const [categories, products] = await Promise.all([
    db.category
      .findMany({
        orderBy: { order: "asc" },
        include: { _count: { select: { products: { where: publishedProductWhere() } } } },
      })
      .catch(() => []),
    db.product
      .findMany({
        where: publishedProductWhere(),
        orderBy: { salesCount: "desc" },
        take: 12,
        include: {
          images: { orderBy: { position: "asc" } },
          brands: { orderBy: { position: "asc" } },
          colors: true,
          sizes: { orderBy: { position: "asc" } },
          variantGroups: { orderBy: { position: "asc" }, include: { options: { orderBy: { position: "asc" } } } },
          category: true,
          lots: true, inventory: true,
        },
      })
      .catch(() => []),
  ]);

  // Serialize (Dates → strings) to match the shared API types.
  const safeCategories = JSON.parse(JSON.stringify(categories)) as Category[];
  const safeProducts = JSON.parse(JSON.stringify(products.map((product) => publicProduct(product)))) as Product[];

  const productMap: Record<string, Product> = {};
  safeProducts.forEach((p) => {
    if (p && p.id) productMap[p.id] = p;
  });

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <Header />

      <main className="flex-1">
        <Hero />
        <ProductGrid initialProducts={safeProducts} categories={safeCategories} />
      </main>

      <Footer />

      {/* Global overlays (client) */}
      <CartDrawer />
      <CheckoutDialog />
      <ProductDetailDialog productMap={productMap} />
    </div>
  );
}
