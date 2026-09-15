import type { Product, Category } from "@/lib/types";
import { Header } from "@/components/store/header";
import { Hero } from "@/components/store/hero";
import { TrustMarquee } from "@/components/store/trust-marquee";
import { CategoriesSection } from "@/components/store/categories-section";
import { ProductRail } from "@/components/store/product-rail";
import { PromoBanner } from "@/components/store/promo-banner";
import { ProductGrid } from "@/components/store/product-grid";
import { Footer } from "@/components/store/footer";
import { CartDrawer } from "@/components/store/cart-drawer";
import { CheckoutDialog } from "@/components/store/checkout-dialog";
import { ProductDetailDialog } from "@/components/store/product-detail-dialog";

const API = process.env.NEXT_PUBLIC_API_BASE ?? "http://localhost:3000";

async function fetchJson<T>(path: string): Promise<T> {
  try {
    const res = await fetch(`${API}${path}`, {
      next: { revalidate: 60, tags: ["storefront"] },
    });
    if (!res.ok) return {} as T;
    return (await res.json()) as T;
  } catch {
    return {} as T;
  }
}

export default async function Home() {
  // Parallel fetch of all sections
  const [categoriesRes, featuredRes, bestsellersRes, newRes, gridRes] =
    await Promise.all([
      fetchJson<{ categories: Category[] }>("/api/categories"),
      fetchJson<{ products: Product[] }>("/api/products/featured"),
      fetchJson<{ products: Product[] }>(
        "/api/products?bestseller=true&limit=4&sort=popular",
      ),
      fetchJson<{ products: Product[] }>(
        "/api/products?new=true&limit=4&sort=newest",
      ),
      fetchJson<{ products: Product[] }>("/api/products?limit=8&sort=popular"),
    ]);

  const categories = categoriesRes.categories ?? [];
  const featured = featuredRes.products ?? [];
  const bestsellers = bestsellersRes.products ?? [];
  const nouveautes = newRes.products ?? [];
  const gridInitial = gridRes.products ?? [];

  // Build a lookup map for the product detail dialog (all known products)
  const productMap: Record<string, Product> = {};
  [...featured, ...bestsellers, ...nouveautes, ...gridInitial].forEach((p) => {
    if (p && p.id) productMap[p.id] = p;
  });

  return (
    <div className="flex min-h-screen flex-col bg-cream">
      <Header />

      <main className="flex-1">
        <Hero />

        <TrustMarquee />

        <CategoriesSection categories={categories} />

        <ProductRail
          id="coups-de-coeur"
          eyebrow="Sélection pharmacien"
          title="Coups de cœur"
          description="Nos pharmacien(ne)s ont sélectionné pour vous les indispensables du moment."
          products={featured}
          cta={{ label: "Voir la boutique", href: "#boutique" }}
        />

        <PromoBanner />

        <ProductRail
          id="bestsellers-rail"
          eyebrow="Les plus vendus"
          title="Best-sellers"
          description="Les produits préférés de nos clients, plébiscités pour leur efficacité."
          products={bestsellers}
          cta={{ label: "Tout voir", href: "#boutique" }}
        />

        <ProductRail
          id="nouveautes"
          eyebrow="Nouveautés"
          title="Dernières arrivées"
          description="Les nouveautés qui viennent d'arriver en parapharmacie."
          products={nouveautes}
          cta={{ label: "Tout voir", href: "#boutique" }}
        />

        <ProductGrid
          initialProducts={gridInitial}
          categories={categories}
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
