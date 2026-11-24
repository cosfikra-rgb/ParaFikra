import { NextRequest, NextResponse } from "next/server";
import { computeCarrierFees } from "@/lib/delivery/fees";

/** POST /api/delivery/fees — body { wilaya: string }
 *  Returns home/stopdesk fees per ACTIVE carrier only (see lib/delivery/fees). */
export async function POST(req: NextRequest) {
  const { wilaya } = await req.json().catch(() => ({}));
  if (!wilaya)
    return NextResponse.json({ error: "Wilaya requise" }, { status: 400 });
  const r = await computeCarrierFees(String(wilaya));
  return NextResponse.json({ wilaya, ...r });
}
