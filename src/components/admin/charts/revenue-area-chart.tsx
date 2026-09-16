"use client";

import * as React from "react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  XAxis,
  YAxis,
} from "recharts";
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/components/ui/chart";
import { SalesPoint } from "@/lib/types";
import { formatDA, formatDate } from "@/lib/format";
import { formatDACompact } from "@/components/admin/lib";

interface Props {
  data: SalesPoint[];
}

const config: ChartConfig = {
  revenue: { label: "Revenu", color: "var(--pharma)" },
  delivered: { label: "Livrées", color: "var(--pharma-mint)" },
};

export function RevenueAreaChart({ data }: Props) {
  const fmtDate = React.useCallback(
    (v: string) => formatDate(v).replace(/ \d{4}$/, ""),
    [],
  );
  return (
    <ChartContainer config={config} className="aspect-auto h-[280px] w-full">
      <AreaChart data={data} margin={{ left: 8, right: 12, top: 12, bottom: 0 }}>
        <defs>
          <linearGradient id="rev-grad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="5%" stopColor="var(--pharma)" stopOpacity={0.22} />
            <stop offset="95%" stopColor="var(--pharma)" stopOpacity={0.05} />
          </linearGradient>
          <linearGradient id="del-grad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="5%" stopColor="var(--pharma-mint)" stopOpacity={0.35} />
            <stop offset="95%" stopColor="var(--pharma-mint)" stopOpacity={0.02} />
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
          tick={{ fill: "var(--muted-foreground)", fontSize: 12 }}
        />
        <YAxis
          tickFormatter={formatDACompact}
          tickLine={false}
          axisLine={false}
          width={64}
          tick={{ fill: "var(--muted-foreground)", fontSize: 12 }}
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
                    {name === "revenue" ? "Revenu" : "Livrées"}
                  </span>
                  <span className="font-mono font-medium tabular-nums">
                    {formatDA(Number(value))}
                  </span>
                </div>
              )}
            />
          }
        />
        <Area
          dataKey="revenue"
          type="monotone"
          stroke="var(--pharma)"
          strokeWidth={2}
          fill="url(#rev-grad)"
          dot={false}
          activeDot={{ r: 4, fill: "var(--pharma)" }}
        />
        <Area
          dataKey="delivered"
          type="monotone"
          stroke="var(--pharma-mint)"
          strokeWidth={1.5}
          strokeDasharray="3 3"
          fill="url(#del-grad)"
          dot={false}
        />
      </AreaChart>
    </ChartContainer>
  );
}
