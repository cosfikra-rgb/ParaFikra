import { NextRequest, NextResponse } from "next/server";
import { getDeliveryFee, findWilaya } from "@/lib/data/wilayas";
import { carriers } from "@/lib/delivery/carriers";

/** POST /api/delivery/fees — body { wilaya: string }
 *  Returns home/stopdesk fees per carrier. */
export async function POST(req: NextRequest) {
  const { wilaya } = await req.json();
  if (!wilaya)
    return NextResponse.json({ error: "Wilaya requise" }, { status: 400 });

  const w = findWilaya(wilaya);
  const code = w?.code ?? 16;
  const dz = getDeliveryFee(code);

  const perCarrier = await Promise.all(
    Object.values(carriers).map(async (c) => {
      const fee = await c.getFee(wilaya);
      return { carrier: c.code, name: c.name, home: fee.home, stopdesk: fee.stopdesk };
    }),
  );

  return NextResponse.json({ wilaya, code, fees: dz, carriers: perCarrier });
}
