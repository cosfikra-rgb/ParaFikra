import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { requireStaff } from "@/lib/auth/roles";
import { WILAYAS, getDeliveryFee } from "@/lib/data/wilayas";

/** GET /api/delivery/settings — admin: carrier settings + custom matrices + base table. */
export async function GET() {
  const { error, status } = await requireStaff(["admin"]);
  if (error) return NextResponse.json({ error }, { status });
  const [settings, fees] = await Promise.all([
    db.carrierSetting.findMany(),
    db.carrierFee.findMany({ orderBy: [{ carrier: "asc" }, { wilayaCode: "asc" }] }),
  ]);
  const base = WILAYAS.map((w) => ({ code: w.code, name: w.name, ...getDeliveryFee(w.code) }));
  return NextResponse.json({ settings, fees, base, wilayas: WILAYAS.map((w) => ({ code: w.code, name: w.name })) });
}

/**
 * POST /api/delivery/settings — admin saves one carrier.
 * { carrier, active?, useCustom?, flatHome?, flatStopdesk?, fees?: [...] }
 * flatHome/flatStopdesk: general price for ALL wilayas (null/"" clears it).
 * When fees[] is provided it REPLACES the carrier's matrix.
 */
export async function POST(req: NextRequest) {
  const { error, status } = await requireStaff(["admin"]);
  if (error) return NextResponse.json({ error }, { status });
  const body = await req.json();
  const { carrier, active, useCustom, flatHome, flatStopdesk, fees } = body ?? {};
  if (!["yalidine", "zrexpress"].includes(carrier)) {
    return NextResponse.json({ error: "Transporteur invalide" }, { status: 400 });
  }
  const data: any = {};
  if (typeof active === "boolean") data.active = active;
  if (typeof useCustom === "boolean") data.useCustom = useCustom;
  if (flatHome !== undefined)
    data.flatHome = flatHome === "" || flatHome == null ? null : Math.max(0, Number(flatHome));
  if (flatStopdesk !== undefined)
    data.flatStopdesk = flatStopdesk === "" || flatStopdesk == null ? null : Math.max(0, Number(flatStopdesk));
  const setting = await db.carrierSetting.upsert({
    where: { carrier },
    update: data,
    create: { carrier, active: active ?? true, useCustom: useCustom ?? false },
  });
  if (Array.isArray(fees)) {
    await db.carrierFee.deleteMany({ where: { carrier } });
    const rows = fees
      .filter((f: any) => f.home != null && f.stopdesk != null)
      .map((f: any) => ({
        carrier,
        wilayaCode: Number(f.wilayaCode),
        home: Number(f.home),
        stopdesk: Number(f.stopdesk),
      }));
    if (rows.length) await db.carrierFee.createMany({ data: rows });
  }
  return NextResponse.json({ setting });
}
