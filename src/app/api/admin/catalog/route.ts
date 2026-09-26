import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { requireStaff } from "@/lib/auth/roles";

export async function GET(req: Request) {
  const { error, status } = await requireStaff(["admin"]);
  if (error) return NextResponse.json({ error }, { status });
  const params = new URL(req.url).searchParams;
  const requestedPage = Number(params.get("page"));
  const page = Number.isSafeInteger(requestedPage) && requestedPage > 0 ? requestedPage : 1;
  const state = params.get("status") ?? "draft";
  const query = params.get("q")?.trim();
  const where = { importKey: { not: null }, ...(state === "all" ? {} : { publicationStatus: state }), ...(query ? { name: { contains: query, mode: "insensitive" as const } } : {}) };
  const [products, total] = await Promise.all([
    db.product.findMany({ where, orderBy: [{ name: "asc" }, { id: "asc" }], skip: (Math.floor(page)-1)*25, take: 25,
      include: { category: true, images: true, lots: { orderBy: [{ expiresAt: "asc" }, { id: "asc" }] } } }),
    db.product.count({ where }),
  ]);
  return NextResponse.json({ products, total }, { headers: { "Cache-Control": "private, no-store" } });
}
