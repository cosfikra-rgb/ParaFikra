import { NextResponse } from "next/server";
import { getMetaCredentials } from "@/lib/meta/ads";
import { carrierStatus } from "@/lib/delivery/carriers";

export async function GET() {
  const meta = getMetaCredentials();
  return NextResponse.json({
    meta: {
      connected: !!meta,
      adAccountId: meta?.adAccountId ?? null,
      pixelId: meta?.pixelId ?? null,
    },
    carriers: carrierStatus(),
  });
}
