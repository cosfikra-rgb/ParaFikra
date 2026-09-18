import { NextRequest, NextResponse } from "next/server";
import { after } from "next/server";
import { fetchInsights, getEffectiveMetaCredentials } from "@/lib/meta/ads";
import { db } from "@/lib/db";
import { requireStaff } from "@/lib/auth/roles";

export async function GET(req: NextRequest) {
  const { error, status } = await requireStaff(["admin", "confirmateur"]);
  if (error) { const { NextResponse: NR } = await import("next/server"); return NR.json({ error }, { status }); }
  const { searchParams } = new URL(req.url);
  const days = parseInt(searchParams.get("days") ?? "14");

  const insights = await fetchInsights(days);
  const connected = !!(await getEffectiveMetaCredentials());

  // Persist real insights AFTER responding — never block the dashboard
  // on ~70 sequential upserts. Mock data is never persisted.
  if (connected && insights.length) {
    after(async () => {
      const chunks: (typeof insights)[] = [];
      for (let i = 0; i < insights.length; i += 10) chunks.push(insights.slice(i, i + 10));
      for (const chunk of chunks) {
        await Promise.all(
          chunk.map((ins: any) =>
            db.metaAdMetric
              .upsert({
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
              })
              .catch(() => {}),
          ),
        );
      }
    });
  }

  return NextResponse.json({ insights, connected });
}
