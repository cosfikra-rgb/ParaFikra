import type { Product, Category } from "@/lib/types";
import { Header } from "@/components/store/header";
import { Hero } from "@/components/store/hero";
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
  const [categoriesRes, gridRes] = await Promise.all([
    fetchJson<{ categories: Category[] }>("/api/categories"),
    fetchJson<{ products: Product[] }>("/api/products?limit=12&sort=popular"),
  ]);

  const categories = categoriesRes.categories ?? [];
  const products = gridRes.products ?? [];

  const productMap: Record<string, Product> = {};
  products.forEach((p) => {
    if (p && p.id) productMap[p.id] = p;
  });

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <Header />

      <main className="flex-1">
        <Hero />
        <ProductGrid initialProducts={products} categories={categories} />
      </main>

      <Footer />

      {/* Global overlays (client) */}
      <CartDrawer />
      <CheckoutDialog />
      <ProductDetailDialog productMap={productMap} />
    </div>
  );
}
