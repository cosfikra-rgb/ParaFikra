import { publishedProductWhere, publicProduct } from "@/lib/catalog/public";
import type { Product, Category, BrandItem } from "@/lib/types";
import { Header } from "@/components/store/header";
import { Hero } from "@/components/store/hero";
import { FeaturedBannerCarousel } from "@/components/store/featured-banner-carousel";
import { ProductCarousel } from "@/components/store/product-carousel";
import { ProductGrid } from "@/components/store/product-grid";
import { BrandsCarousel } from "@/components/store/brands-carousel";
import { Footer } from "@/components/store/footer";
import { CartDrawer } from "@/components/store/cart-drawer";
import { CheckoutDialog } from "@/components/store/checkout-dialog";
import { ProductDetailDialog } from "@/components/store/product-detail-dialog";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";

const productInclude = {
  images: { orderBy: { position: "asc" as const } },
  brands: { orderBy: { position: "asc" as const } },
  colors: true,
  sizes: { orderBy: { position: "asc" as const } },
  variantGroups: { orderBy: { position: "asc" as const }, include: { options: { orderBy: { position: "asc" as const } } } },
  category: true,
  lots: true,
  inventory: true,
};

export default async function Home() {
  // 1. Fetch storefront settings for carousels
  const settingsRecord = await db.storefrontSetting.findUnique({ where: { id: "main" } }).catch(() => null);

  const settings = {
    newProductsEnabled: settingsRecord?.newProductsEnabled ?? true,
    newProductsCount: settingsRecord?.newProductsCount ?? 5,
    newProductsTitle: settingsRecord?.newProductsTitle || "Nouveautés",
    newProductsSubtitle: settingsRecord?.newProductsSubtitle || "Découvrez nos derniers arrivages et soins d'exception",
    bestSellersEnabled: settingsRecord?.bestSellersEnabled ?? true,
    bestSellersCount: settingsRecord?.bestSellersCount ?? 8,
    bestSellersTitle: settingsRecord?.bestSellersTitle || "Meilleures Ventes",
    bestSellersSubtitle: settingsRecord?.bestSellersSubtitle || "Les soins et produits les plus plébiscités par nos clients",
    brandsCarouselEnabled: settingsRecord?.brandsCarouselEnabled ?? true,
    brandsCarouselTitle: settingsRecord?.brandsCarouselTitle || "Nos Marques Partenaires",
    brandsCarouselSubtitle: settingsRecord?.brandsCarouselSubtitle || "Les plus grands laboratoires dermatologiques et de parapharmacie",
  };

  // 2. Query data in parallel
  const [categories, catalogProducts, newProducts, bestSellers, brands] = await Promise.all([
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
        include: productInclude,
      })
      .catch(() => []),

    settings.newProductsEnabled && settings.newProductsCount > 0
      ? db.product
          .findMany({
            where: publishedProductWhere(),
            orderBy: [{ isNew: "desc" }, { createdAt: "desc" }],
            take: settings.newProductsCount,
            include: productInclude,
          })
          .catch(() => [])
      : Promise.resolve([]),

    settings.bestSellersEnabled && settings.bestSellersCount > 0
      ? db.product
          .findMany({
            where: publishedProductWhere(),
            orderBy: [{ salesCount: "desc" }, { isBestseller: "desc" }, { createdAt: "desc" }],
            take: settings.bestSellersCount,
            include: productInclude,
          })
          .catch(() => [])
      : Promise.resolve([]),

    settings.brandsCarouselEnabled
      ? db.brand
          .findMany({
            where: { isActive: true },
            orderBy: [{ order: "asc" }, { name: "asc" }],
          })
          .catch(() => [])
      : Promise.resolve([]),
  ]);

  // Serialize to match public API types
  const safeCategories = JSON.parse(JSON.stringify(categories)) as Category[];
  const safeProducts = JSON.parse(JSON.stringify(catalogProducts.map((p) => publicProduct(p)))) as Product[];
  const safeNewProducts = JSON.parse(JSON.stringify(newProducts.map((p) => publicProduct(p)))) as Product[];
  const safeBestSellers = JSON.parse(JSON.stringify(bestSellers.map((p) => publicProduct(p)))) as Product[];
  const safeBrands = JSON.parse(JSON.stringify(brands)) as BrandItem[];

  // Build productMap for detail modal from all sections
  const productMap: Record<string, Product> = {};
  [...safeProducts, ...safeNewProducts, ...safeBestSellers].forEach((p) => {
    if (p && p.id) productMap[p.id] = p;
  });

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <Header />

      <main className="flex-1">
        <Hero />

        {/* 1. Carousel before "À chaque jour, son essentiel" for les nouveautés: big images auto-sliding carousel */}
        {settings.newProductsEnabled && (
          <FeaturedBannerCarousel
            id="nouveautes"
            eyebrow="NOUVEAUTÉS"
            title={settings.newProductsTitle}
            subtitle={settings.newProductsSubtitle}
            products={safeNewProducts}
          />
        )}

        {/* 2. Main catalog grid with heading "À chaque jour, son essentiel" */}
        <ProductGrid initialProducts={safeProducts} categories={safeCategories} />

        {/* 3. Down the products: carousel of most selled */}
        <ProductCarousel
          id="meilleures-ventes"
          eyebrow="LES PLUS POPULAIRES"
          title={settings.bestSellersTitle}
          subtitle={settings.bestSellersSubtitle}
          products={safeBestSellers}
          iconType="trending"
          badgeText="Best Seller"
        />

        {/* 4. Down the products: carousel for marks and brands */}
        <BrandsCarousel
          id="marques"
          title={settings.brandsCarouselTitle}
          subtitle={settings.brandsCarouselSubtitle}
          brands={safeBrands}
        />
      </main>

      <Footer />

      {/* Global overlays (client) */}
      <CartDrawer />
      <CheckoutDialog />
      <ProductDetailDialog productMap={productMap} />
    </div>
  );
}
