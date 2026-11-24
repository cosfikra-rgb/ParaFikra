import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { requireStaff } from "@/lib/auth/roles";

export const dynamic = "force-dynamic";

export async function GET() {
  const { error, status } = await requireStaff(["admin"]);
  if (error) return NextResponse.json({ error }, { status });
  const rawDbUrl = process.env.DATABASE_URL || "";
  const rawDirectUrl = process.env.DIRECT_URL || "";

  // Mask passwords
  const maskedDbUrl = rawDbUrl.replace(/:([^:@]+)@/, ":***@");
  const maskedDirectUrl = rawDirectUrl.replace(/:([^:@]+)@/, ":***@");

  let dbError: any = null;
  let categoryCount = 0;
  let productCount = 0;

  try {
    categoryCount = await db.category.count();
    productCount = await db.product.count();
  } catch (err: any) {
    dbError = {
      message: err.message,
      code: err.code,
      meta: err.meta,
      clientVersion: err.clientVersion,
    };
  }

  return NextResponse.json({
    env: {
      hasDatabaseUrl: Boolean(rawDbUrl),
      databaseUrlMasked: maskedDbUrl,
      hasDirectUrl: Boolean(rawDirectUrl),
      directUrlMasked: maskedDirectUrl,
      nodeEnv: process.env.NODE_ENV,
      vercelEnv: process.env.VERCEL_ENV,
      vercelRegion: process.env.VERCEL_REGION,
    },
    counts: {
      categoryCount,
      productCount,
    },
    dbError,
  });
}
