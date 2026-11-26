/** Shared API response types for Pharma DZ. */

export interface Category {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  icon: string | null;
  color: string | null;
  order: number;
  image?: string | null;
  _count?: { products: number };
}

export interface ColorVariant {
  id: string;
  name: string;
  hex: string;
  stock: number;
}

export interface BrandVariant {
  id: string;
  name: string;
  stock: number;
  position: number;
}

export interface SizeVariant {
  id: string;
  name: string;
  stock: number;
  position: number;
}

export interface ProductVariantOption {
  id: string;
  name: string;
  stock: number;
  position: number;
}

export interface ProductVariantGroup {
  id: string;
  name: string;
  position: number;
  options: ProductVariantOption[];
}

export interface ProductImage {
  id: string;
  url: string;
  alt: string | null;
  position: number;
}

export interface Inventory {
  id: string;
  quantity: number;
  reserved: number;
  lowStockThreshold: number;
  location: string | null;
}

export interface ProductLot {
  id: string;
  label: string;
  lotNumber: string | null;
  expiresAt: string | null;
  price: number;
  quantity: number;
}

export interface Product {
  lotManaged?: boolean;
  lots?: ProductLot[];
  codeProduit?: string | null;
  importKey?: string | null;
  publicationStatus?: string;
  id: string;
  name: string;
  slug: string;
  description: string;
  longDescription: string | null;
  brand: string | null;
  ingredients: string | null;
  usage: string | null;
  price: number;
  compareAtPrice: number | null;
  costPrice?: number; // Admin responses only.
  sku: string;
  rating: number;
  reviewCount: number;
  salesCount: number;
  isFeatured: boolean;
  isBestseller: boolean;
  isNew: boolean;
  prescriptionRequired: boolean;
  tags: string;
  landingPageImage: string | null;
  categoryId: string;
  category?: Category;
  images: ProductImage[];
  brands: BrandVariant[];
  colors: ColorVariant[];
  sizes: SizeVariant[];
  variantGroups: ProductVariantGroup[];
  inventory: Inventory | null;
}

export interface OrderItem {
  lotId?: string | null;
  lotLabel?: string | null;
  lotExpiresAt?: string | null;
  id: string;
  orderId: string;
  productId: string;
  productName: string;
  productImage: string | null;
  brandName: string | null;
  colorName: string | null;
  sizeName: string | null;
  customVariants: Record<string, string> | null;
  unitPrice: number;
  quantity: number;
  product?: {
    id: string;
    name: string;
    slug: string;
    images?: Array<{ id: string; url: string; alt?: string | null }>;
  } | null;
}

export interface Order {
  id: string;
  orderNumber: string;
  status: string;
  customerName: string;
  customerPhone: string;
  wilaya: string;
  commune: string;
  address: string | null;
  notes: string | null;
  subtotal: number;
  shippingCost: number;
  discount: number;
  total: number;
  paymentMethod: string;
  deliveryMode?: string | null;
  carrier: string | null;
  trackingNumber: string | null;
  deliveryStatus: string;
  utmSource: string | null;
  utmCampaign: string | null;
  utmAd?: string | null;
  landingPath?: string | null;
  confirmNote?: string | null;
  confirmedBy?: string | null;
  confirmedById?: string | null;
  assignedToId?: string | null;
  assignedAt?: string | null;
  assignedTo?: { id: string; name: string; email: string } | null;
  confirmedAt?: string | null;
  callAttempts?: number;
  lastCallAt?: string | null;
  items?: OrderItem[];
  createdAt: string;
}

export interface AdminStats {
  totalProducts: number;
  totalOrders: number;
  revenue: number;
  deliveredRevenue: number;
  avgOrder: number;
  lowStockCount: number;
  pendingOrders: number;
  stockUnits: number;
  inventoryValue: number;
  carrierSplit: Record<string, number>;
  statusSplit: Record<string, number>;
  ordersCount30d: number;
}

export interface SalesPoint {
  date: string;
  revenue: number;
  orders: number;
  delivered: number;
}

export interface TopProduct {
  id: string;
  name: string;
  image: string | null;
  sales: number;
  revenue: number;
  price: number;
}

export interface LowStockProduct {
  id: string;
  name: string;
  sku: string;
  image: string | null;
  quantity: number;
  threshold: number;
  status: "rupture" | "critique" | "bas";
}

export interface CampaignInsight {
  campaignId: string;
  campaignName: string;
  date: string;
  impressions: number;
  reach: number;
  clicks: number;
  spend: number;
  conversions: number;
  cpc: number;
  cpm: number;
  ctr: number;
  roas: number;
  /** Funnel events reported by the Meta Pixel / CAPI (optional for older rows). */
  landingPageViews?: number;
  viewContent?: number;
  addToCart?: number;
  initiateCheckout?: number;
  purchases?: number;
  revenue?: number;
}

export interface Wilaya {
  code: number;
  name: string;
  nameAr: string;
  communes: string[];
}

export interface CarrierInfo {
  code: "yalidine" | "zrexpress";
  name: string;
  color: string;
  connected: boolean;
}

export interface TrackingEvent {
  status: string;
  label: string;
  location?: string;
  date?: string;
}

export interface TrackingResult {
  success: boolean;
  tracking: string;
  state: string;
  history: TrackingEvent[];
  carrier: string;
}

export interface BrandItem {
  id: string;
  name: string;
  slug: string;
  logo: string | null;
  website: string | null;
  order: number;
  isActive: boolean;
  createdAt?: string;
  updatedAt?: string;
  _count?: { products: number };
}

export interface StorefrontCarouselSettings {
  newProductsEnabled: boolean;
  newProductsCount: number;
  newProductsTitle: string;
  newProductsSubtitle: string | null;

  bestSellersEnabled: boolean;
  bestSellersCount: number;
  bestSellersTitle: string;
  bestSellersSubtitle: string | null;

  brandsCarouselEnabled: boolean;
  brandsCarouselTitle: string;
  brandsCarouselSubtitle: string | null;
}
