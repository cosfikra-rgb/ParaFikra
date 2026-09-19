import { NextResponse } from "next/server";
import { carrierStatusLive } from "@/lib/delivery/carriers";
import { db } from "@/lib/db";

export async function GET() {
  const [carriers, settings] = await Promise.all([
    carrierStatusLive(),
    db.carrierSetting.findMany().catch(() => [] as any[]),
  ]);
  const activeOf = (code: string) =>
    (settings as any[]).find((s) => s.carrier === code)?.active ?? true;
  return NextResponse.json({
    carriers: carriers.map((c) => ({ ...c, enabled: activeOf(c.code) })),
  });
}
