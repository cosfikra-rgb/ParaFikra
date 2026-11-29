import { cldOptimize } from "@/lib/cloudinary-url";

export const SITE_URL =
  process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/+$/, "") || "https://parafikra.com.dz";

const GENERIC_NAME_TOKENS = new Set([
  "CREME",
  "GEL",
  "SAVON",
  "LAIT",
  "SERUM",
  "SHAMP",
  "SHAMPOOING",
  "HUILE",
  "MASQUE",
  "LOTION",
  "BAUME",
  "EMULSION",
  "EAU",
  "STICK",
  "SPRAY",
  "SIROP",
  "COMPRIME",
  "COMPRIMES",
  "GOUTTES",
  "SOLUTION",
  "POUDRE",
  "POCHE",
  "BANDE",
  "SUPPORT",
  "GAZE",
  "PANSEMENT",
  "TEST",
  "ATTACHE",
  "TETINE",
  "BIBERON",
  "SUCETTE",
  "CUILLERE",
  "COUCHE",
  "COUCHES",
  "LIPID",
  "SOIN",
  "PACK",
  "LOT",
  "NETTOYANT",
  "DEMAQUILLANT",
  "PURIFIANT",
  "APAISANT",
  "REPARATEUR",
  "HYDRATANT",
  "PROTECTEUR",
]);

export function formatImageUrl(url?: string | null, siteUrl = SITE_URL): string {
  if (!url || !url.trim()) return `${siteUrl}/icon.png`;
  const trimmed = url.trim().replace(/\\/g, "/");
  if (trimmed.startsWith("http://") || trimmed.startsWith("https://")) {
    // Crawlers (Meta feed, WhatsApp, Google) must never pull multi-MB originals.
    return cldOptimize(trimmed, 1200, { format: "jpg" });
  }
  if (trimmed.startsWith("//")) {
    return `https:${trimmed}`;
  }
  const cleanPath = trimmed.startsWith("/") ? trimmed : `/${trimmed}`;
  return `${siteUrl}${cleanPath}`;
}

export function extractBrandName(name?: string | null, explicitBrand?: string | null): string {
  if (explicitBrand && explicitBrand.trim()) return explicitBrand.trim();
  if (!name || !name.trim()) return "ParaFikra";

  const words = name.trim().split(/\s+/);
  let brandCandidate = words[0];
  for (const word of words) {
    const clean = word.replace(/[^a-zA-Z0-9\u00C0-\u017F-]/g, "");
    if (!clean || clean.length < 2) continue;
    if (GENERIC_NAME_TOKENS.has(clean.toUpperCase())) continue;
    brandCandidate = clean;
    break;
  }

  const cleaned = brandCandidate.replace(/[^a-zA-Z0-9\u00C0-\u017F-]/g, "");
  if (!cleaned || cleaned.length < 2) return "ParaFikra";

  // Capitalize properly if all uppercase
  if (cleaned === cleaned.toUpperCase()) {
    return cleaned.charAt(0) + cleaned.slice(1).toLowerCase();
  }
  return cleaned;
}

export function getProductDescription(name: string, description?: string | null, longDescription?: string | null): string {
  const desc = description?.trim();
  if (desc && desc.length > 0) return desc;
  const longDesc = longDescription?.trim();
  if (longDesc && longDesc.length > 0) return longDesc;
  return `${name} disponible chez ParaFikra, votre parapharmacie en Algérie. Authenticité garantie et livraison express 58 wilayas.`;
}

export interface MicrodataProductInput {
  id: string;
  name: string;
  slug: string;
  description?: string | null;
  longDescription?: string | null;
  brand?: string | null;
  brands?: Array<{ name: string }>;
  price: number;
  sku?: string | null;
  images?: Array<{ url: string; alt?: string | null }>;
  category?: { name: string } | null;
  lotManaged?: boolean;
  lots?: Array<{ quantity: number; price: number }>;
  inventory?: { quantity: number } | null;
}

export function getProductMicrodata(product: MicrodataProductInput, customSiteUrl?: string) {
  const siteUrl = customSiteUrl?.replace(/\/+$/, "") || SITE_URL;
  const productUrl = `${siteUrl}/products/${encodeURIComponent(product.slug)}`;
  const title = `${product.name} · ParaFikra`;
  const description = getProductDescription(product.name, product.description, product.longDescription);
  const brandName = extractBrandName(
    product.name,
    product.brand || product.brands?.[0]?.name,
  );

  const inStock = product.lotManaged
    ? (product.lots ?? []).some((lot) => lot.quantity > 0 && lot.price > 0)
    : (product.inventory?.quantity ?? 0) > 0;

  const availability: "in stock" | "out of stock" = inStock ? "in stock" : "out of stock";
  const schemaAvailability = inStock
    ? "https://schema.org/InStock"
    : "https://schema.org/OutOfStock";

  const price = Number((product.price || 0).toFixed(2));
  const currency = "DZD";
  const retailerItemId = product.id;
  const sku = product.sku || product.id;

  const rawImages = (product.images ?? [])
    .map((img) => formatImageUrl(img.url, siteUrl))
    .filter(Boolean);
  const images = rawImages.length > 0 ? rawImages : [`${siteUrl}/icon.png`];
  const primaryImage = images[0];

  const openGraph = {
    title,
    description,
    url: productUrl,
    siteName: "ParaFikra",
    type: "website" as const,
    locale: "fr_DZ",
    images: images.map((url) => ({
      url,
      secureUrl: url,
      alt: product.name,
    })),
  };

  const other: Record<string, string> = {
    "product:retailer_item_id": retailerItemId,
    "product:price:amount": String(price),
    "product:price:currency": currency,
    "product:availability": availability,
    "product:condition": "new",
    "product:brand": brandName,
    ...(product.sku ? { "product:sku": product.sku } : {}),
    ...(product.category?.name ? { "product:category": product.category.name } : {}),
  };

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: product.name,
    image: images,
    description,
    sku,
    productID: retailerItemId,
    identifier: retailerItemId,
    brand: {
      "@type": "Brand",
      name: brandName,
    },
    ...(product.category?.name ? { category: product.category.name } : {}),
    offers: {
      "@type": "Offer",
      price,
      priceCurrency: currency,
      priceValidUntil: "2027-12-31",
      availability: schemaAvailability,
      url: productUrl,
      itemCondition: "https://schema.org/NewCondition",
      seller: {
        "@type": "Organization",
        name: "ParaFikra",
        url: siteUrl,
      },
    },
  };

  return {
    siteUrl,
    productUrl,
    title,
    description,
    brandName,
    inStock,
    availability,
    schemaAvailability,
    price,
    currency,
    retailerItemId,
    sku,
    images,
    primaryImage,
    openGraph,
    other,
    jsonLd,
  };
}
