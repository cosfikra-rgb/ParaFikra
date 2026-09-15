import { NextRequest, NextResponse } from "next/server";
import { fetchInsights, getMetaCredentials } from "@/lib/meta/ads";
import { db } from "@/lib/db";

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const days = parseInt(searchParams.get("days") ?? "14");

  // Persist latest insights to DB so charts have stable history
  const insights = await fetchInsights(days);
  for (const ins of insights) {
    try {
      await db.metaAdMetric.upsert({
        where: {
          date_campaignId_adId: {
            date: new Date(ins.date),
            campaignId: ins.campaignId,
            adId: ins.adId ?? "default",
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
          adId: ins.adId ?? "default",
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

  const connected = !!getMetaCredentials();
  return NextResponse.json({ insights, connected });
}
