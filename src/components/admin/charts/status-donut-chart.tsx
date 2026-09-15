"use client";

import { Cell, Pie, PieChart } from "recharts";
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  ChartLegend,
  ChartLegendContent,
  type ChartConfig,
} from "@/components/ui/chart";

interface Props {
  data: { name: string; value: number; color: string; label: string }[];
}

export function StatusDonutChart({ data }: Props) {
  const config: ChartConfig = Object.fromEntries(
    data.map((d) => [
      d.name,
      { label: d.label, color: d.color },
    ]),
  );
  const total = data.reduce((s, d) => s + d.value, 0);
  return (
    <ChartContainer
      config={config}
      className="aspect-square h-[240px] w-full"
    >
      <PieChart>
        <ChartTooltip
          cursor={false}
          content={
            <ChartTooltipContent
              hideLabel
              formatter={(value, name) => {
                const cfg = config[name as string];
                return (
                  <div className="flex w-full items-center justify-between gap-3">
                    <span className="text-muted-foreground">
                      {cfg?.label ?? name}
                    </span>
                    <span className="font-mono font-medium tabular-nums">
                      {value}{" "}
                      <span className="text-muted-foreground">
                        ({total ? Math.round((Number(value) / total) * 100) : 0}%)
                      </span>
                    </span>
                  </div>
                );
              }}
            />
          }
        />
        <Pie
          data={data}
          dataKey="value"
          nameKey="name"
          innerRadius={55}
          outerRadius={90}
          paddingAngle={2}
          strokeWidth={2}
          stroke="var(--card)"
        >
          {data.map((d, i) => (
            <Cell key={i} fill={d.color} />
          ))}
        </Pie>
        <ChartLegend
          content={<ChartLegendContent nameKey="name" />}
          verticalAlign="bottom"
        />
      </PieChart>
    </ChartContainer>
  );
}
