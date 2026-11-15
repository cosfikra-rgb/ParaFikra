import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { requireStaff } from "@/lib/auth/roles";

export const DEFAULTS = {
  phone: "044354435",
  whatsappNumber: null,
  instagramUrl: null,
  facebookUrl: null,
  affiliateEmail: null,
  newProductsEnabled: true,
  newProductsCount: 5,
  newProductsTitle: "Nouveautés",
  newProductsSubtitle: "Découvrez nos derniers arrivages et soins d'exception",
  bestSellersEnabled: true,
  bestSellersCount: 8,
  bestSellersTitle: "Meilleures Ventes",
  bestSellersSubtitle: "Les soins et produits les plus plébiscités par nos clients",
  brandsCarouselEnabled: true,
  brandsCarouselTitle: "Nos Marques Partenaires",
  brandsCarouselSubtitle: "Les plus grands laboratoires dermatologiques et de parapharmacie",
};

export async function GET() {
  const settings = await db.storefrontSetting.findUnique({ where: { id: "main" } }).catch(() => null);
  return NextResponse.json(
    { settings: { ...DEFAULTS, ...(settings ?? {}) } },
    { headers: { "Cache-Control": "no-store, max-age=0" } },
  );
}

export async function PUT(req: NextRequest) {
  const { error, status } = await requireStaff(["admin"]);
  if (error) return NextResponse.json({ error }, { status });
  const body = await req.json();
  const clean = (value: unknown) => {
    if (value === undefined || value === null) return undefined;
    const str = String(value).trim();
    return str.length > 0 ? str : null;
  };

  const data: Record<string, any> = {};

  if (body.phone !== undefined) data.phone = clean(body.phone) ?? DEFAULTS.phone;
  if (body.whatsappNumber !== undefined) data.whatsappNumber = clean(body.whatsappNumber)?.replace(/[^\d+]/g, "") ?? null;
  if (body.instagramUrl !== undefined) {
    const val = clean(body.instagramUrl);
    if (val && !/^https:\/\//i.test(val)) {
      return NextResponse.json({ error: "instagramUrl doit commencer par https://" }, { status: 400 });
    }
    data.instagramUrl = val;
  }
  if (body.facebookUrl !== undefined) {
    const val = clean(body.facebookUrl);
    if (val && !/^https:\/\//i.test(val)) {
      return NextResponse.json({ error: "facebookUrl doit commencer par https://" }, { status: 400 });
    }
    data.facebookUrl = val;
  }
  if (body.affiliateEmail !== undefined) data.affiliateEmail = clean(body.affiliateEmail)?.toLowerCase() ?? null;

  // Carousels configuration
  if (body.newProductsEnabled !== undefined) data.newProductsEnabled = Boolean(body.newProductsEnabled);
  if (body.newProductsCount !== undefined) {
    const parsed = parseInt(String(body.newProductsCount), 10);
    data.newProductsCount = Number.isFinite(parsed) ? Math.max(0, Math.min(50, parsed)) : DEFAULTS.newProductsCount;
  }
  if (body.newProductsTitle !== undefined) data.newProductsTitle = clean(body.newProductsTitle) ?? DEFAULTS.newProductsTitle;
  if (body.newProductsSubtitle !== undefined) data.newProductsSubtitle = clean(body.newProductsSubtitle);

  if (body.bestSellersEnabled !== undefined) data.bestSellersEnabled = Boolean(body.bestSellersEnabled);
  if (body.bestSellersCount !== undefined) {
    const parsed = parseInt(String(body.bestSellersCount), 10);
    data.bestSellersCount = Number.isFinite(parsed) ? Math.max(0, Math.min(50, parsed)) : DEFAULTS.bestSellersCount;
  }
  if (body.bestSellersTitle !== undefined) data.bestSellersTitle = clean(body.bestSellersTitle) ?? DEFAULTS.bestSellersTitle;
  if (body.bestSellersSubtitle !== undefined) data.bestSellersSubtitle = clean(body.bestSellersSubtitle);

  if (body.brandsCarouselEnabled !== undefined) data.brandsCarouselEnabled = Boolean(body.brandsCarouselEnabled);
  if (body.brandsCarouselTitle !== undefined) data.brandsCarouselTitle = clean(body.brandsCarouselTitle) ?? DEFAULTS.brandsCarouselTitle;
  if (body.brandsCarouselSubtitle !== undefined) data.brandsCarouselSubtitle = clean(body.brandsCarouselSubtitle);

  const settings = await db.storefrontSetting.upsert({
    where: { id: "main" },
    update: data,
    create: { id: "main", ...DEFAULTS, ...data },
  });
  return NextResponse.json({ settings });
}
