"use client";

import * as React from "react";
import {
  Megaphone,
  TrendingUp,
  Target,
  MousePointerClick,
  Coins,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Zap,
  Eye,
  ShoppingCart,
  CreditCard,
  PackageCheck,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { toast } from "sonner";
import { CampaignInsight, CarrierInfo } from "@/lib/types";
import { api } from "@/components/admin/lib";
import { useAdminUI } from "@/lib/store/admin-ui";
import { formatDA, formatPercent, formatNumber } from "@/lib/format";
import { StatCard } from "@/components/admin/stat-card";
import { SpendChart } from "@/components/admin/charts/spend-chart";
import { RoasLineChart } from "@/components/admin/charts/roas-line-chart";

interface MetaStatus {
  meta: { connected: boolean; adAccountId: string | null; pixelId: string | null };
  carriers: CarrierInfo[];
}

export function MetaAdsView() {
  const { refreshTick } = useAdminUI();
  const [status, setStatus] = React.useState<MetaStatus | null>(null);
  const [insights, setInsights] = React.useState<CampaignInsight[]>([]);
  const [loading, setLoading] = React.useState(true);

  React.useEffect(() => {
    let alive = true;
    setLoading(true);
    Promise.all([
      api<MetaStatus>("/api/meta/status"),
      api<{ insights: CampaignInsight[]; connected: boolean }>(
        "/api/meta/insights?days=14",
      ),
    ])
      .then(([s, i]) => {
        if (!alive) return;
        setStatus(s);
        setInsights(i.insights);
      })
      .catch((e) =>
        toast.error("Erreur chargement Meta Ads", { description: e.message }),
      )
      .finally(() => alive && setLoading(false));
    return () => {
      alive = false;
    };
  }, [refreshTick]);

  const totals = React.useMemo(() => {
    let spend = 0;
    let conversions = 0;
    let clicks = 0;
    let impressions = 0;
    let weightedRoas = 0;
    let landingPageViews = 0;
    let addToCart = 0;
    let initiateCheckout = 0;
    let purchases = 0;
    for (const i of insights) {
      landingPageViews += i.landingPageViews ?? 0;
      addToCart += i.addToCart ?? 0;
      initiateCheckout += i.initiateCheckout ?? 0;
      purchases += i.purchases ?? i.conversions;
      spend += i.spend;
      conversions += i.conversions;
      clicks += i.clicks;
      impressions += i.impressions;
      weightedRoas += i.roas * i.spend;
    }
    return {
      spend,
      conversions,
      clicks,
      impressions,
      landingPageViews,
      addToCart,
      initiateCheckout,
      purchases,
      avgRoas: spend > 0 ? weightedRoas / spend : 0,
      avgCpc: clicks > 0 ? spend / clicks : 0,
      avgCtr: impressions > 0 ? (clicks / impressions) * 100 : 0,
    };
  }, [insights]);

  const byCampaign = React.useMemo(() => {
    const map: Record<string, CampaignInsight & { total: number; conv: number; clk: number; impr: number; roasSum: number; spendSum: number; lpv: number; atc: number; ic: number; purch: number }> = {} as any;
    for (const i of insights) {
      const k = i.campaignId;
      const v =
        map[k] ??
        ({
          campaignId: i.campaignId,
          campaignName: i.campaignName,
          date: "",
          impressions: 0,
          reach: 0,
          clicks: 0,
          spend: 0,
          conversions: 0,
          lpv: 0,
          atc: 0,
          ic: 0,
          purch: 0,
          cpc: 0,
          cpm: 0,
          ctr: 0,
          roas: 0,
          total: 0,
          conv: 0,
          clk: 0,
          impr: 0,
          roasSum: 0,
          spendSum: 0,
        } as any);
      v.impressions += i.impressions;
      v.clicks += i.clicks;
      v.spend += i.spend;
      v.conversions += i.conversions;
      v.lpv += i.landingPageViews ?? 0;
      v.atc += i.addToCart ?? 0;
      v.ic += i.initiateCheckout ?? 0;
      v.purch += i.purchases ?? i.conversions;
      v.impr += i.impressions;
      v.clk += i.clicks;
      v.total += i.spend;
      v.conv += i.conversions;
      v.roasSum += i.roas * i.spend;
      v.spendSum += i.spend;
      map[k] = v;
    }
    return Object.values(map).map((v: any) => ({
      ...v,
      avgRoas: v.spendSum > 0 ? v.roasSum / v.spendSum : 0,
      avgCtr: v.impr > 0 ? (v.clk / v.impr) * 100 : 0,
      avgCpc: v.clk > 0 ? v.spendSum / v.clk : 0,
    }));
  }, [insights]);

  const connected = status?.meta?.connected ?? false;

  return (
    <div className="space-y-5">
      {/* Connection banner */}
      {loading ? (
        <Skeleton className="h-20 rounded-xl" />
      ) : (
        <Card
          className={`glass gap-0 overflow-hidden border p-5 ${
            connected
              ? "border-primary/40"
              : "border-amber-500/40"
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div
                className={`flex size-10 items-center justify-center rounded-xl ${
                  connected
                    ? "bg-primary/10 text-primary"
                    : "bg-amber-500/10 text-amber-300"
                }`}
              >
                {connected ? (
                  <CheckCircle2 className="size-5" />
                ) : (
                  <AlertCircle className="size-5" />
                )}
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="font-display text-base font-semibold text-foreground">
                    Meta Marketing API
                  </h3>
                  <Badge
                    variant="outline"
                    className={`text-[10px] ${
                      connected
                        ? "border-primary/30 bg-primary/10 text-primary"
                        : "border-amber-500/30 bg-amber-500/10 text-amber-300"
                    }`}
                  >
                    {connected ? "Connecté" : "Mode démo"}
                  </Badge>
                </div>
                <p className="text-xs text-muted-foreground">
                  {connected
                    ? `Compte pub ${status?.meta?.adAccountId ?? "—"} · Pixel ${status?.meta?.pixelId ?? "—"}`
                    : "Données simulées. Connectez votre compte Meta dans Paramètres pour activer les vraies insights."}
                </p>
              </div>
            </div>
            {!connected && (
              <Button
                variant="outline"
                size="sm"
                className="bg-background/60"
                onClick={() => {
                  useAdminUI.getState().setView("settings");
                }}
              >
                Connecter Meta
              </Button>
            )}
          </div>
          <div className="mt-3 flex items-center gap-2 rounded-md border border-sky-500/20 bg-sky-500/5 p-2 text-xs text-muted-foreground">
            <Zap className="size-3.5 text-sky-300" />
            <span>
              Les événements d'achat sont envoyés automatiquement via la{" "}
              <strong className="text-foreground">Conversions API (CAPI)</strong>{" "}
              côté serveur à chaque commande.
            </span>
          </div>
        </Card>
      )}

      {/* KPIs */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          icon={Coins}
          label="Dépenses (14j)"
          value={totals.spend}
          format={formatDA}
          accent="danger"
        />
        <StatCard
          icon={Target}
          label="Conversions (14j)"
          value={totals.conversions}
          accent="primary"
        />
        <StatCard
          icon={TrendingUp}
          label="ROAS moyen"
          value={Math.round(totals.avgRoas * 100) / 100}
          format={(n) => `${n.toFixed(2)}x`}
          accent={totals.avgRoas >= 2 ? "primary" : "danger"}
        />
        <StatCard
          icon={MousePointerClick}
          label="CPC moyen"
          value={Math.round(totals.avgCpc)}
          format={formatDA}
          accent="neutral"
        />
      </div>

      {/* Funnel — same events as Meta Ads Manager (Pixel + CAPI) */}
      <Card className="glass gap-0 border-border/60 p-0">
        <CardHeader className="border-b border-border/60 p-5">
          <CardTitle className="font-display text-base">Tunnel de conversion (14j)</CardTitle>
          <CardDescription className="text-xs">
            Vues de page → Ajouts au panier → Paiements initiés → Achats, comme dans Meta Ads Manager
          </CardDescription>
        </CardHeader>
        <CardContent className="grid grid-cols-2 gap-3 p-4 lg:grid-cols-4">
          {[
            { icon: Eye, label: "Vues de page de destination", value: totals.landingPageViews, base: 0 },
            { icon: ShoppingCart, label: "Ajouts au panier", value: totals.addToCart, base: totals.landingPageViews },
            { icon: CreditCard, label: "Paiements initiés", value: totals.initiateCheckout, base: totals.addToCart },
            { icon: PackageCheck, label: "Achats", value: totals.purchases, base: totals.initiateCheckout },
          ].map((step) => (
            <div key={step.label} className="rounded-xl border border-border/60 bg-card/40 p-4">
              <div className="flex items-center gap-2 text-xs text-muted-foreground">
                <step.icon className="size-3.5" />
                {step.label}
              </div>
              <div className="mt-2 font-display text-2xl font-semibold tabular-nums text-foreground">
                {loading ? "…" : formatNumber(step.value)}
              </div>
              <div className="mt-1 text-[11px] text-muted-foreground">
                {step.base > 0 ? `${formatPercent((step.value / step.base) * 100, 1)} de l’étape précédente` : "Début du tunnel"}
              </div>
            </div>
          ))}
        </CardContent>
      </Card>

      {/* Charts */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card className="glass gap-0 border-border/60 p-0">
          <CardHeader className="border-b border-border/60 p-5">
            <CardTitle className="font-display text-base">
              Dépenses publicitaires (14j)
            </CardTitle>
            <CardDescription className="text-xs">
              Total quotidien en DA
            </CardDescription>
          </CardHeader>
          <CardContent className="p-4">
            {loading ? (
              <Skeleton className="h-[260px] w-full" />
            ) : (
              <SpendChart insights={insights} />
            )}
          </CardContent>
        </Card>

        <Card className="glass gap-0 border-border/60 p-0">
          <CardHeader className="border-b border-border/60 p-5">
            <CardTitle className="font-display text-base">
              ROAS & Conversions
            </CardTitle>
            <CardDescription className="text-xs">
              Évolution quotidienne sur 14 jours
            </CardDescription>
          </CardHeader>
          <CardContent className="p-4">
            {loading ? (
              <Skeleton className="h-[260px] w-full" />
            ) : (
              <RoasLineChart insights={insights} />
            )}
          </CardContent>
        </Card>
      </div>

      {/* Campaign table */}
      <Card className="glass gap-0 border-border/60 p-0">
        <CardHeader className="border-b border-border/60 p-5">
          <CardTitle className="font-display text-base">
            Performance par campagne
          </CardTitle>
          <CardDescription className="text-xs">
            Agrégé sur 14 jours · trié par dépenses
          </CardDescription>
        </CardHeader>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow className="border-border/60 hover:bg-transparent">
                  <TableHead className="px-4 text-xs uppercase tracking-wider text-muted-foreground">
                    Campagne
                  </TableHead>
                  <TableHead className="px-4 text-right text-xs uppercase tracking-wider text-muted-foreground">
                    Impressions
                  </TableHead>
                  <TableHead className="px-4 text-right text-xs uppercase tracking-wider text-muted-foreground">
                    Clics
                  </TableHead>
                  <TableHead className="px-4 text-right text-xs uppercase tracking-wider text-muted-foreground">
                    CTR
                  </TableHead>
                  <TableHead className="px-4 text-right text-xs uppercase tracking-wider text-muted-foreground">
                    CPC
                  </TableHead>
                  <TableHead className="px-4 text-right text-xs uppercase tracking-wider text-muted-foreground">
                    Vues page
                  </TableHead>
                  <TableHead className="px-4 text-right text-xs uppercase tracking-wider text-muted-foreground">
                    Paniers
                  </TableHead>
                  <TableHead className="px-4 text-right text-xs uppercase tracking-wider text-muted-foreground">
                    Paiements
                  </TableHead>
                  <TableHead className="px-4 text-right text-xs uppercase tracking-wider text-muted-foreground">
                    Achats
                  </TableHead>
                  <TableHead className="px-4 text-right text-xs uppercase tracking-wider text-muted-foreground">
                    Dépenses
                  </TableHead>
                  <TableHead className="px-4 text-right text-xs uppercase tracking-wider text-muted-foreground">
                    ROAS
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {loading ? (
                  Array.from({ length: 4 }).map((_, i) => (
                    <TableRow key={i} className="border-border/40">
                      <TableCell colSpan={11} className="p-3">
                        <Skeleton className="h-8 w-full" />
                      </TableCell>
                    </TableRow>
                  ))
                ) : byCampaign.length === 0 ? (
                  <TableRow className="border-border/40">
                    <TableCell colSpan={11} className="p-10 text-center text-sm text-muted-foreground">
                      Aucune insight. Vérifiez la connexion Meta.
                    </TableCell>
                  </TableRow>
                ) : (
                  byCampaign
                    .sort((a, b) => (b as any).spend - (a as any).spend)
                    .map((c: any) => (
                      <TableRow
                        key={c.campaignId}
                        className="border-border/40 transition-colors hover:bg-accent/30"
                      >
                        <TableCell className="px-4 py-3">
                          <div className="flex items-center gap-2">
                            <div className="flex size-8 items-center justify-center rounded-md border border-border/60 bg-card/40">
                              <Megaphone className="size-3.5 text-muted-foreground" />
                            </div>
                            <span className="text-sm font-medium text-foreground">
                              {c.campaignName}
                            </span>
                          </div>
                        </TableCell>
                        <TableCell className="px-4 py-3 text-right">
                          <span className="font-mono text-xs tabular-nums text-muted-foreground">
                            {formatNumber(c.impressions)}
                          </span>
                        </TableCell>
                        <TableCell className="px-4 py-3 text-right">
                          <span className="font-mono text-xs tabular-nums text-muted-foreground">
                            {formatNumber(c.clicks)}
                          </span>
                        </TableCell>
                        <TableCell className="px-4 py-3 text-right">
                          <span className="font-mono text-xs tabular-nums text-muted-foreground">
                            {formatPercent(c.avgCtr, 2)}
                          </span>
                        </TableCell>
                        <TableCell className="px-4 py-3 text-right">
                          <span className="font-mono text-xs tabular-nums text-muted-foreground">
                            {formatDA(c.avgCpc)}
                          </span>
                        </TableCell>
                        {[c.lpv, c.atc, c.ic, c.purch].map((n: number, idx: number) => (
                          <TableCell key={idx} className="px-4 py-3 text-right">
                            <span className="font-mono text-xs tabular-nums text-foreground">
                              {formatNumber(n)}
                            </span>
                          </TableCell>
                        ))}
                        <TableCell className="px-4 py-3 text-right">
                          <span className="font-mono text-xs font-medium tabular-nums text-dz-red">
                            {formatDA(c.spend)}
                          </span>
                        </TableCell>
                        <TableCell className="px-4 py-3 text-right">
                          <Badge
                            variant="outline"
                            className={`text-[10px] font-mono tabular-nums ${
                              c.avgRoas >= 2
                                ? "border-primary/30 bg-primary/10 text-primary"
                                : c.avgRoas >= 1
                                  ? "border-amber-500/30 bg-amber-500/10 text-amber-300"
                                  : "border-dz-red/30 bg-dz-red/10 text-dz-red"
                            }`}
                          >
                            {c.avgRoas.toFixed(2)}x
                          </Badge>
                        </TableCell>
                      </TableRow>
                    ))
                )}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
