"use client";

import * as React from "react";
import { Bar, BarChart, CartesianGrid, XAxis, YAxis } from "recharts";
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/components/ui/chart";
import { SalesPoint } from "@/lib/types";
import { formatDate } from "@/lib/format";

interface Props {
  data: SalesPoint[];
}

const config: ChartConfig = {
  orders: { label: "Commandes", color: "var(--pharma)" },
};

export function OrdersBarChart({ data }: Props) {
  const fmtDate = React.useCallback(
    (v: string) => formatDate(v).replace(/ \d{4}$/, ""),
    [],
  );
  return (
    <ChartContainer config={config} className="aspect-auto h-[260px] w-full">
      <BarChart data={data} margin={{ left: 8, right: 12, top: 12, bottom: 0 }}>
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
          allowDecimals={false}
          tickLine={false}
          axisLine={false}
          width={32}
          tick={{ fill: "var(--muted-foreground)", fontSize: 12 }}
        />
        <ChartTooltip
          cursor={{ fill: "var(--muted)", opacity: 0.4 }}
          content={
            <ChartTooltipContent
              indicator="dot"
              labelFormatter={(_, payload) => {
                const d = payload?.[0]?.payload?.date;
                return d ? formatDate(d) : "";
              }}
            />
          }
        />
        <Bar
          dataKey="orders"
          fill="var(--pharma)"
          radius={[4, 4, 0, 0]}
          maxBarSize={28}
        />
      </BarChart>
    </ChartContainer>
  );
}
