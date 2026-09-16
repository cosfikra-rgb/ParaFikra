"use client";

import * as React from "react";
import { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import { AnimatedCounter } from "@/components/pharma/animated-counter";
import { Card } from "@/components/ui/card";

interface StatCardProps {
  icon: LucideIcon;
  label: string;
  value: number;
  /** formatter applied to the animated counter value */
  format?: (n: number) => string;
  /** sub-label rendered under the value (e.g. "Livrées: 93 005 DA") */
  sub?: React.ReactNode;
  /** accent: green = positive, red = alert, neutral = default */
  accent?: "primary" | "danger" | "neutral";
  className?: string;
}

export function StatCard({
  icon: Icon,
  label,
  value,
  format,
  sub,
  accent = "primary",
  className,
}: StatCardProps) {
  const accentColor =
    accent === "danger"
      ? "text-dz-red"
      : accent === "neutral"
        ? "text-foreground"
        : "text-primary";
  const ring =
    accent === "danger"
      ? "from-dz-red/20 via-dz-red/5 to-transparent"
      : accent === "neutral"
        ? "from-foreground/10 via-foreground/0 to-transparent"
        : "from-primary/25 via-primary/5 to-transparent";

  return (
    <Card
      className={cn(
        "pf-admin-stat relative overflow-hidden gap-0 p-5 shadow-sm",
        "border-border/60",
        className,
      )}
    >
      {/* radial accent */}
      <div
        className={cn(
          "pointer-events-none absolute -right-10 -top-10 h-32 w-32 rounded-full bg-gradient-radial opacity-60 blur-2xl",
          accent === "danger"
            ? "bg-dz-red/15"
            : accent === "neutral"
              ? "bg-muted/10"
              : "bg-primary/15",
        )}
      />
      <div className="relative flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
            {label}
          </p>
          <div
            className={cn(
              "pf-admin-stat-value mt-3 text-2xl font-semibold tracking-tight tabular-nums",
              accentColor,
            )}
          >
            <AnimatedCounter value={value} format={format} />
          </div>
          {sub && (
            <p className="mt-1.5 text-xs text-muted-foreground">{sub}</p>
          )}
        </div>
        <div
          className={cn(
            "flex size-10 shrink-0 items-center justify-center rounded-xl border",
            accent === "danger"
              ? "border-dz-red/30 bg-dz-red/10"
              : accent === "neutral"
                ? "border-border bg-muted/40"
                : "border-primary/30 bg-primary/10",
          )}
        >
          <Icon className={cn("size-5", accentColor)} />
        </div>
      </div>
      <div
        className={cn(
          "pointer-events-none absolute inset-x-0 bottom-0 h-px bg-gradient-to-r",
          ring,
        )}
      />
    </Card>
  );
}
