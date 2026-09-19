import { NextRequest, NextResponse } from "next/server";
import { getDeliveryFee, findWilaya } from "@/lib/data/wilayas";
import { carriers } from "@/lib/delivery/carriers";
import { db } from "@/lib/db";

/** POST /api/delivery/fees — body { wilaya: string }
 *  Returns home/stopdesk fees per ACTIVE carrier only.
 *  Priority per carrier (independent per company):
 *    1. custom per-wilaya matrix (when enabled)
 *    2. general flat price for all wilayas (when set)
 *    3. shared base table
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
    const source: "custom" | "flat" | "base" = custom
      ? "custom"
      : s.flatHome != null || s.flatStopdesk != null
        ? "flat"
        : "base";
    const home = custom ? custom.home : (s.flatHome ?? base.home);
    const stopdesk = custom ? custom.stopdesk : (s.flatStopdesk ?? base.stopdesk);
    return { carrier: c.code, name: c.name, home, stopdesk, source };
  });

  return NextResponse.json({ wilaya, code, fees: base, carriers: perCarrier });
}
