import { NextRequest, NextResponse } from "next/server";
import { getDeliveryFee, findWilaya } from "@/lib/data/wilayas";
import { carriers } from "@/lib/delivery/carriers";
import { db } from "@/lib/db";

/** POST /api/delivery/fees — body { wilaya: string }
 *  Returns home/stopdesk fees per ACTIVE carrier only.
 *  Price = carrier's custom per-wilaya matrix when enabled, else shared base table.
 *  Inactive carriers are hidden (never shown at checkout). */
export async function POST(req: NextRequest) {
  const { wilaya } = await req.json();
  if (!wilaya)
    return NextResponse.json({ error: "Wilaya requise" }, { status: 400 });

  const w = findWilaya(wilaya);
  const code = w?.code ?? 16;
  const base = getDeliveryFee(code);

  const [settings, matrix] = await Promise.all([
    db.carrierSetting.findMany().catch(() => []),
    db.carrierFee.findMany({ where: { wilayaCode: code } }).catch(() => []),
  ]);
  const settingOf = (c: string) =>
    (settings as any[]).find((s) => s.carrier === c) ?? { active: true, useCustom: false };

  const list = Object.values(carriers).filter((c) => settingOf(c.code).active !== false);
  const perCarrier = list.map((c) => {
    const s = settingOf(c.code);
    const custom =
      s.useCustom && (matrix as any[]).find((f) => f.carrier === c.code);
    const home = custom ? custom.home : base.home;
    const stopdesk = custom ? custom.stopdesk : base.stopdesk;
    return { carrier: c.code, name: c.name, home, stopdesk, custom: !!custom };
  });

  return NextResponse.json({ wilaya, code, fees: base, carriers: perCarrier });
}
