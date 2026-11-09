import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { requireStaff } from "@/lib/auth/roles";
import { catalogDay } from "@/lib/catalog/public";

/**
 * GET /api/admin/lots — page Lots de l'administration.
 * Produits gérés par lots (importés, ou rattachés à un code produit, ou
 * possédant au moins un lot), avec leurs lots et un résumé global.
 * Recherche par nom ou par code produit (?q=), pagination (?page=).
 */
export async function GET(req: Request) {
  const { error, status } = await requireStaff(["admin"]);
  if (error) return NextResponse.json({ error }, { status });
  const params = new URL(req.url).searchParams;
  const requestedPage = Number(params.get("page"));
  const page = Number.isSafeInteger(requestedPage) && requestedPage > 0 ? requestedPage : 1;
  const query = params.get("q")?.trim();

  const where: any = {
    OR: [{ importKey: { not: null } }, { codeProduit: { not: null } }, { lots: { some: {} } }],
    ...(query
      ? {
          AND: [
            {
              OR: [
                { name: { contains: query, mode: "insensitive" as const } },
                { codeProduit: { contains: query } },
              ],
            },
          ],
        }
      : {}),
  };

  const sixMonths = new Date(`${catalogDay()}T00:00:00.000Z`);
  sixMonths.setUTCMonth(sixMonths.getUTCMonth() + 6);

  const [products, total, allLots, productCount] = await Promise.all([
    db.product.findMany({
      where,
      orderBy: [{ name: "asc" }, { id: "asc" }],
      skip: (page - 1) * 25,
      take: 25,
      include: {
        category: true,
        lots: { orderBy: [{ expiresAt: "asc" }, { id: "asc" }] },
      },
    }),
    db.product.count({ where }),
    db.productLot.findMany({
      where: { product: where },
      select: { quantity: true, expiresAt: true, isEnabled: true },
    }),
    db.product.count({ where }),
  ]);

  const summary = {
    products: productCount,
    lots: allLots.length,
    units: allLots.reduce((n, lot) => n + lot.quantity, 0),
    expiringSoon: allLots.filter(
      (lot) => lot.expiresAt && lot.expiresAt >= new Date(`${catalogDay()}T00:00:00.000Z`) && lot.expiresAt < sixMonths,
    ).length,
    expired: allLots.filter(
      (lot) => lot.expiresAt && lot.expiresAt < new Date(`${catalogDay()}T00:00:00.000Z`),
    ).length,
  };

  return NextResponse.json(
    { products, total, summary },
    { headers: { "Cache-Control": "private, no-store" } },
  );
}
