import { NextRequest, NextResponse } from "next/server";
import { fetchInsights, getEffectiveMetaCredentials } from "@/lib/meta/ads";
import { db } from "@/lib/db";
import { requireStaff } from "@/lib/auth/roles";

export async function GET(req: NextRequest) {
  const { error, status } = await requireStaff(["admin", "confirmateur"]);
  if (error) { const { NextResponse: NR } = await import("next/server"); return NR.json({ error }, { status }); }
  const { searchParams } = new URL(req.url);
  const days = parseInt(searchParams.get("days") ?? "14");

  // Persist latest insights to DB so charts have stable history
  const insights = await fetchInsights(days);
  for (const ins of insights as (typeof insights[number] & { adId?: string })[]) {
    try {
      await db.metaAdMetric.upsert({
        where: {
          date_campaignId_adId: {
            date: new Date(ins.date),
            campaignId: ins.campaignId,
            adId: (ins as any).adId ?? "default",
          },
        },
        update: {
          impressions: ins.impressions,
          clicks: ins.clicks,
          spend: ins.spend,
          reach: ins.reach,
          conversions: ins.conversions,
          revenue: ins.roas * ins.spend,
          cpc: ins.cpc,
          cpm: ins.cpm,
          ctr: ins.ctr,
          roas: ins.roas,
          campaignName: ins.campaignName,
        },
        create: {
          date: new Date(ins.date),
          campaignId: ins.campaignId,
          campaignName: ins.campaignName,
          adId: (ins as any).adId ?? "default",
          impressions: ins.impressions,
          clicks: ins.clicks,
          spend: ins.spend,
          reach: ins.reach,
          conversions: ins.conversions,
          revenue: ins.roas * ins.spend,
          cpc: ins.cpc,
          cpm: ins.cpm,
          ctr: ins.ctr,
          roas: ins.roas,
        },
      });
    } catch {}
  }

  const connected = !!(await getEffectiveMetaCredentials());
  return NextResponse.json({ insights, connected });
}
