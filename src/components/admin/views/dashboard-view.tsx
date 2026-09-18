"use client";

import * as React from "react";
import {
  TrendingUp,
  ShoppingBag,
  Wallet,
  Boxes,
  AlertTriangle,
  RefreshCw,
  ArrowRight,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { StatCard } from "@/components/admin/stat-card";
import { RevenueAreaChart } from "@/components/admin/charts/revenue-area-chart";
import { OrdersBarChart } from "@/components/admin/charts/orders-bar-chart";
import { CarrierPieChart } from "@/components/admin/charts/carrier-pie-chart";
import { StatusDonutChart } from "@/components/admin/charts/status-donut-chart";
import { api } from "@/components/admin/lib";
import { useAdminUI } from "@/lib/store/admin-ui";
import { AdminStats, SalesPoint, TopProduct, LowStockProduct } from "@/lib/types";
import { formatDA } from "@/lib/format";
import { toast } from "sonner";
import Image from "next/image";

type StatsResponse = AdminStats;

const STATUS_COLORS: Record<string, string> = {
  pending: "#f59e0b",
  confirmed: "var(--pharma)",
  preparing: "#38bdf8",
  shipped: "#a78bfa",
  delivered: "var(--pharma)",
  cancelled: "var(--dz-red)",
  returned: "var(--dz-red)",
};

const STATUS_LABELS: Record<string, string> = {
  pending: "En attente",
  confirmed: "Confirmée",
  preparing: "En préparation",
  shipped: "Expédiée",
  delivered: "Livrée",
  cancelled: "Annulée",
  returned: "Retournée",
};

export function DashboardView() {
  const { refreshTick, setView, refresh } = useAdminUI();
  const [stats, setStats] = React.useState<StatsResponse | null>(null);
  const [sales, setSales] = React.useState<SalesPoint[]>([]);
  const [top, setTop] = React.useState<TopProduct[]>([]);
  const [low, setLow] = React.useState<LowStockProduct[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  React.useEffect(() => {
    let alive = true;
    Promise.resolve().then(() => { if (alive) { setLoading(true); setError(null); } });
    Promise.all([
      api<StatsResponse>("/api/admin/stats"),
      api<{ series: SalesPoint[] }>("/api/admin/sales-chart?days=14"),
      api<{ products: TopProduct[] }>("/api/admin/top-products"),
      api<{ products: LowStockProduct[] }>("/api/admin/low-stock"),
    ])
      .then(([s, sa, t, l]) => {
        if (!alive) return;
        setStats(s);
        setSales(sa.series);
        setTop(t.products);
        setLow(l.products);
      })
      .catch((e) => { if (alive) { setError("Les données ne sont pas disponibles pour le moment."); toast.error("Erreur chargement stats", { description: e.message }); } })
      .finally(() => alive && setLoading(false));
    return () => {
      alive = false;
    };
  }, [refreshTick]);

  const carrierData = React.useMemo(() => {
    if (!stats) return [];
    const split = stats.carrierSplit;
    return [
      { name: "Yalidine", value: split.yalidine ?? 0, color: "var(--pharma)" },
      { name: "ZR Express", value: split.zrexpress ?? 0, color: "#7c9fc8" },
      { name: "Aucun", value: split.none ?? 0, color: "#71717a" },
    ].filter((d) => d.value > 0);
  }, [stats]);

  const statusData = React.useMemo(() => {
    if (!stats) return [];
    const split = stats.statusSplit;
    return Object.entries(split).map(([name, value]) => ({
      name,
      value,
      color: STATUS_COLORS[name] ?? "#71717a",
      label: STATUS_LABELS[name] ?? name,
    }));
  }, [stats]);

  if (loading && !stats) {
    return <DashboardSkeleton />;
  }

  if (error) return <Card className="p-8"><h2 className="text-lg font-semibold">Chargement interrompu</h2><p className="text-muted-foreground">{error}</p><Button className="w-fit" onClick={refresh}><RefreshCw size={16}/>Réessayer</Button></Card>;

  return (
    <div className="space-y-6">
      {/* KPI ROW */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-5">
        <StatCard
          icon={TrendingUp}
          label="Revenu (30j)"
          value={stats?.revenue ?? 0}
          format={formatDA}
          sub={
            <span>
              Livrées:{" "}
              <span className="text-foreground/80 font-medium">
                {formatDA(stats?.deliveredRevenue ?? 0)}
              </span>
            </span>
          }
        />
        <StatCard
          icon={ShoppingBag}
          label="Commandes (30j)"
          value={stats?.ordersCount30d ?? 0}
          sub={
            <span>
              <span className="text-amber-400 font-medium">{stats?.pendingOrders ?? 0}</span>{" "}
              en attente
            </span>
          }
        />
        <StatCard
          icon={Wallet}
          label="Panier moyen"
          value={stats?.avgOrder ?? 0}
          format={formatDA}
          accent="neutral"
        />
        <StatCard
          icon={Boxes}
          label="Valeur stock"
          value={stats?.inventoryValue ?? 0}
          format={formatDA}
          accent="neutral"
          sub={
            <span>
              <span className="text-foreground/80 font-medium">
                {stats?.stockUnits?.toLocaleString("fr-DZ")} unités
              </span>
            </span>
          }
        />
        <StatCard
          icon={AlertTriangle}
          label="Alertes stock"
          value={stats?.lowStockCount ?? 0}
          accent="danger"
          sub={
            <span>
              <span className="text-foreground/80 font-medium">
                {stats?.totalProducts} produits
              </span>
            </span>
          }
        />
      </div>

      {((stats?.pendingOrders ?? 0) > 0 || (stats?.lowStockCount ?? 0) > 0) && <div className="pf-admin-attention"><div><AlertTriangle size={19}/><span><strong>À suivre aujourd’hui</strong> · {stats?.pendingOrders ?? 0} commandes en attente · {stats?.lowStockCount ?? 0} alertes de stock</span></div><button onClick={() => setView((stats?.pendingOrders ?? 0) > 0 ? "orders" : "inventory")}>{(stats?.pendingOrders ?? 0) > 0 ? "Gérer les commandes" : "Consulter les stocks"}<ArrowRight size={16}/></button></div>}

      {/* CHARTS GRID */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        {/* Revenue */}
        <Card className="glass col-span-1 gap-0 border-border/60 p-0 lg:col-span-2">
          <CardHeader className="border-b border-border/60 p-5">
            <div className="flex items-center justify-between">
              <div>
                <CardTitle className="font-display text-base">
                  Évolution du revenu
                </CardTitle>
                <CardDescription className="text-xs">
                  14 derniers jours · total et commandes livrées
                </CardDescription>
              </div>
              <div className="pf-admin-chart-note"><span/>Revenu</div>
            </div>
          </CardHeader>
          <CardContent className="p-4">
            <RevenueAreaChart data={sales} />
          </CardContent>
        </Card>

        {/* Carrier pie */}
        <Card className="glass border-border/60 p-0">
          <CardHeader className="border-b border-border/60 p-5">
            <CardTitle className="font-display text-base">
              Répartition par transporteur
            </CardTitle>
            <CardDescription className="text-xs">
              Commandes sur les 30 derniers jours
            </CardDescription>
          </CardHeader>
          <CardContent className="p-4">
            {carrierData.length ? (
              <CarrierPieChart data={carrierData} />
            ) : (
              <EmptyChart />
            )}
          </CardContent>
        </Card>
      </div>

      {/* Second row */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        {/* Orders bar */}
        <Card className="glass col-span-1 gap-0 border-border/60 p-0 lg:col-span-2">
          <CardHeader className="border-b border-border/60 p-5">
            <CardTitle className="font-display text-base">
              Commandes par jour
            </CardTitle>
            <CardDescription className="text-xs">
              14 derniers jours
            </CardDescription>
          </CardHeader>
          <CardContent className="p-4">
            <OrdersBarChart data={sales} />
          </CardContent>
        </Card>

        {/* Status donut */}
        <Card className="glass border-border/60 p-0">
          <CardHeader className="border-b border-border/60 p-5">
            <CardTitle className="font-display text-base">
              Statut des commandes
            </CardTitle>
            <CardDescription className="text-xs">
              Répartition (30j)
            </CardDescription>
          </CardHeader>
          <CardContent className="p-4">
            {statusData.length ? (
              <StatusDonutChart data={statusData} />
            ) : (
              <EmptyChart />
            )}
          </CardContent>
        </Card>
      </div>

      {/* Top products + low stock */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card className="glass gap-0 border-border/60 p-0">
          <CardHeader className="flex-row items-center justify-between border-b border-border/60 p-5">
            <div>
              <CardTitle className="font-display text-base">
                Meilleures ventes
              </CardTitle>
              <CardDescription className="text-xs">
                Top 6 produits par volume
              </CardDescription>
            </div>
            <Button
              variant="ghost"
              size="sm"
              className="h-7 text-xs text-muted-foreground"
              onClick={() => setView("products")}
            >
              Voir tout <ArrowRight className="size-3" />
            </Button>
          </CardHeader>
          <CardContent className="p-0">
            <ul className="divide-y divide-border/50">
              {top.length === 0 && (
                <li className="p-6 text-center text-sm text-muted-foreground">
                  Aucune vente
                </li>
              )}
              {top.map((p, i) => (
                <li
                  key={p.id}
                  className="flex items-center gap-3 px-5 py-3 transition-colors hover:bg-accent/40"
                >
                  <span className="w-5 text-right font-mono text-xs text-muted-foreground">
                    {i + 1}
                  </span>
                  <div className="relative size-10 shrink-0 overflow-hidden rounded-lg border border-border/60 bg-muted">
                    {p.image ? (
                      <Image
                        src={p.image}
                        alt={p.name}
                        fill
                        sizes="40px"
                        className="object-cover"
                      />
                    ) : null}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-foreground">
                      {p.name}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {p.sales} ventes · {formatDA(p.price)}
                    </p>
                  </div>
                  <span className="font-mono text-sm font-semibold tabular-nums text-primary">
                    {formatDA(p.revenue)}
                  </span>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>

        <Card className="glass gap-0 border-border/60 p-0">
          <CardHeader className="flex-row items-center justify-between border-b border-border/60 p-5">
            <div>
              <CardTitle className="font-display text-base">
                Alertes de stock
              </CardTitle>
              <CardDescription className="text-xs">
                Produits sous le seuil
              </CardDescription>
            </div>
            <Button
              variant="ghost"
              size="sm"
              className="h-7 text-xs text-muted-foreground"
              onClick={() => setView("inventory")}
            >
              Inventaire <ArrowRight className="size-3" />
            </Button>
          </CardHeader>
          <CardContent className="p-0">
            <ul className="divide-y divide-border/50">
              {low.length === 0 && (
                <li className="p-6 text-center text-sm text-muted-foreground">
                  Aucune alerte ✓
                </li>
              )}
              {low.map((p) => {
                const statusBadge =
                  p.status === "rupture"
                    ? "border-dz-red/40 bg-dz-red/15 text-dz-red"
                    : p.status === "critique"
                      ? "border-amber-500/30 bg-amber-500/15 text-amber-300"
                      : "border-yellow-500/30 bg-yellow-500/15 text-yellow-300";
                const statusLabel =
                  p.status === "rupture"
                    ? "Rupture"
                    : p.status === "critique"
                      ? "Critique"
                      : "Bas";
                return (
                  <li
                    key={p.id}
                    className="flex cursor-pointer items-center gap-3 px-5 py-3 transition-colors hover:bg-accent/40"
                    onClick={() => setView("inventory")}
                  >
                    <div className="relative size-10 shrink-0 overflow-hidden rounded-lg border border-border/60 bg-muted">
                      {p.image ? (
                        <Image
                          src={p.image}
                          alt={p.name}
                          fill
                          sizes="40px"
                          className="object-cover"
                        />
                      ) : null}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium text-foreground">
                        {p.name}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {p.sku} · seuil {p.threshold}
                      </p>
                    </div>
                    <div className="flex flex-col items-end gap-1">
                      <span className="font-mono text-sm font-semibold tabular-nums text-foreground">
                        {p.quantity}
                      </span>
                      <Badge variant="outline" className={`text-[10px] ${statusBadge}`}>
                        {statusLabel}
                      </Badge>
                    </div>
                  </li>
                );
              })}
            </ul>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

function EmptyChart() {
  return (
    <div className="flex h-[200px] items-center justify-center text-xs text-muted-foreground">
      Pas encore de données
    </div>
  );
}

function DashboardSkeleton() {
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-5">
        {Array.from({ length: 5 }).map((_, i) => (
          <Skeleton key={i} className="h-[110px] rounded-xl" />
        ))}
      </div>
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <Skeleton className="h-[360px] rounded-xl lg:col-span-2" />
        <Skeleton className="h-[360px] rounded-xl" />
      </div>
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <Skeleton className="h-[340px] rounded-xl lg:col-span-2" />
        <Skeleton className="h-[340px] rounded-xl" />
      </div>
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Skeleton className="h-[360px] rounded-xl" />
        <Skeleton className="h-[360px] rounded-xl" />
      </div>
    </div>
  );
}
