import { NextResponse } from "next/server";
import { getEffectiveMetaCredentials } from "@/lib/meta/ads";

export const dynamic = "force-dynamic";

export async function GET() {
  const credentials = await getEffectiveMetaCredentials();
  const pixelId = credentials?.pixelId?.trim() || null;
  return NextResponse.json(
    { pixelId },
    { headers: { "Cache-Control": "no-store, max-age=0" } },
  );
}
