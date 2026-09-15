"use client";

import * as React from "react";
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  XAxis,
  YAxis,
} from "recharts";
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/components/ui/chart";
import { CampaignInsight } from "@/lib/types";
import { formatDate } from "@/lib/format";

interface Props {
  insights: CampaignInsight[];
}

const config: ChartConfig = {
  roas: { label: "ROAS", color: "var(--pharma)" },
  conversions: { label: "Conversions", color: "var(--dz-red)" },
};

export function RoasLineChart({ insights }: Props) {
  const byDate = React.useMemo(() => {
    const map: Record<
      string,
      { roasSum: number; spend: number; conversions: number }
    > = {};
    for (const i of insights) {
      const v = map[i.date] ?? { roasSum: 0, spend: 0, conversions: 0 };
      v.roasSum += i.roas * i.spend;
      v.spend += i.spend;
      v.conversions += i.conversions;
      map[i.date] = v;
    }
    return Object.entries(map)
      .map(([date, v]) => ({
        date,
        roas: v.spend > 0 ? v.roasSum / v.spend : 0,
        conversions: v.conversions,
      }))
      .sort((a, b) => (a.date < b.date ? -1 : 1));
  }, [insights]);

  const fmtDate = React.useCallback(
    (v: string) => formatDate(v).replace(/ \d{4}$/, ""),
    [],
  );

  return (
    <ChartContainer config={config} className="aspect-auto h-[280px] w-full">
      <LineChart data={byDate} margin={{ left: 8, right: 12, top: 12, bottom: 0 }}>
        <CartesianGrid
          vertical={false}
          stroke="var(--border)"
          strokeDasharray="3 3"
        />
        <XAxis
          dataKey="date"
          tickFormatter={fmtDate}
          tickLine={false}
          axisLine={false}
          minTickGap={24}
          tick={{ fill: "var(--muted-foreground)", fontSize: 11 }}
        />
        <YAxis
          yAxisId="roas"
          orientation="left"
          tickLine={false}
          axisLine={false}
          width={42}
          tick={{ fill: "var(--pharma)", fontSize: 11 }}
          tickFormatter={(v) => `${Number(v).toFixed(1)}x`}
        />
        <YAxis
          yAxisId="conv"
          orientation="right"
          tickLine={false}
          axisLine={false}
          width={28}
          allowDecimals={false}
          tick={{ fill: "var(--dz-red)", fontSize: 11 }}
        />
        <ChartTooltip
          cursor={{ stroke: "var(--border)", strokeDasharray: "4 4" }}
          content={
            <ChartTooltipContent
              indicator="line"
              labelFormatter={(_, payload) => {
                const d = payload?.[0]?.payload?.date;
                return d ? formatDate(d) : "";
              }}
              formatter={(value, name) => (
                <div className="flex w-full items-center justify-between gap-3">
                  <span className="text-muted-foreground">
                    {name === "roas" ? "ROAS" : "Conversions"}
                  </span>
                  <span className="font-mono font-medium tabular-nums">
                    {name === "roas"
                      ? `${Number(value).toFixed(2)}x`
                      : Number(value).toLocaleString("fr-DZ")}
                  </span>
                </div>
              )}
            />
          }
        />
        <Legend
          content={({ payload }) => (
            <div className="flex items-center justify-center gap-4 pt-3 text-xs">
              {payload?.map((p, i) => (
                <div key={i} className="flex items-center gap-1.5">
                  <span
                    className="inline-block size-2 rounded-sm"
                    style={{ background: p.color }}
                  />
                  <span className="text-muted-foreground">
                    {p.value === "roas" ? "ROAS" : "Conversions"}
                  </span>
                </div>
              ))}
            </div>
          )}
        />
        <Line
          yAxisId="roas"
          dataKey="roas"
          type="monotone"
          stroke="var(--pharma)"
          strokeWidth={2}
          dot={false}
          activeDot={{ r: 4 }}
        />
        <Line
          yAxisId="conv"
          dataKey="conversions"
          type="monotone"
          stroke="var(--dz-red)"
          strokeWidth={2}
          dot={false}
          activeDot={{ r: 4 }}
        />
      </LineChart>
    </ChartContainer>
  );
}
