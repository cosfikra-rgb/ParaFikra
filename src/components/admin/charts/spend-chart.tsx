"use client";

import * as React from "react";
import { Area, AreaChart, CartesianGrid, XAxis, YAxis } from "recharts";
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/components/ui/chart";
import { CampaignInsight } from "@/lib/types";
import { formatDate, formatDA } from "@/lib/format";
import { formatDACompact } from "@/components/admin/lib";

interface Props {
  insights: CampaignInsight[];
}

const config: ChartConfig = {
  spend: { label: "Dépenses", color: "var(--dz-red)" },
};

export function SpendChart({ insights }: Props) {
  // Aggregate by date
  const byDate = React.useMemo(() => {
    const map: Record<string, number> = {};
    for (const i of insights) {
      map[i.date] = (map[i.date] ?? 0) + i.spend;
    }
    return Object.entries(map)
      .map(([date, spend]) => ({ date, spend }))
      .sort((a, b) => (a.date < b.date ? -1 : 1));
  }, [insights]);

  const fmtDate = React.useCallback(
    (v: string) => formatDate(v).replace(/ \d{4}$/, ""),
    [],
  );

  return (
    <ChartContainer config={config} className="aspect-auto h-[260px] w-full">
      <AreaChart data={byDate} margin={{ left: 8, right: 12, top: 12, bottom: 0 }}>
        <defs>
          <linearGradient id="spend-grad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="5%" stopColor="var(--dz-red)" stopOpacity={0.5} />
            <stop offset="95%" stopColor="var(--dz-red)" stopOpacity={0.04} />
          </linearGradient>
        </defs>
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
          tickFormatter={formatDACompact}
          tickLine={false}
          axisLine={false}
          width={64}
          tick={{ fill: "var(--muted-foreground)", fontSize: 11 }}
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
              formatter={(value) => (
                <div className="flex w-full items-center justify-between gap-3">
                  <span className="text-muted-foreground">Dépense</span>
                  <span className="font-mono font-medium tabular-nums">
                    {formatDA(Number(value))}
                  </span>
                </div>
              )}
            />
          }
        />
        <Area
          dataKey="spend"
          type="monotone"
          stroke="var(--dz-red)"
          strokeWidth={2}
          fill="url(#spend-grad)"
          dot={false}
          activeDot={{ r: 4, fill: "var(--dz-red)" }}
        />
      </AreaChart>
    </ChartContainer>
  );
}
