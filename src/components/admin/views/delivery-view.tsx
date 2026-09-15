"use client";

import * as React from "react";
import {
  Truck,
  CheckCircle2,
  AlertCircle,
  MapPin,
  Search,
  Loader2,
  ChevronRight,
  PackageCheck,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
} from "@/components/ui/sheet";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { toast } from "sonner";
import { CarrierInfo, Order, TrackingResult } from "@/lib/types";
import { api, carrierMeta, deliveryStateMeta } from "@/components/admin/lib";
import { useAdminUI } from "@/lib/store/admin-ui";
import { formatDA, formatDate, relativeTime } from "@/lib/format";

export function DeliveryView() {
  const { refreshTick, openOrder } = useAdminUI();
  const [carriers, setCarriers] = React.useState<CarrierInfo[]>([]);
  const [orders, setOrders] = React.useState<Order[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [search, setSearch] = React.useState("");
  const [carrierFilter, setCarrierFilter] = React.useState("all");

  React.useEffect(() => {
    let alive = true;
    setLoading(true);
    Promise.all([
      api<{ carriers: CarrierInfo[] }>("/api/delivery/carriers"),
      api<{ orders: Order[] }>("/api/orders?status=all"),
    ])
      .then(([c, o]) => {
        if (!alive) return;
        setCarriers(c.carriers);
        setOrders(
          o.orders.filter((o) => o.carrier && o.trackingNumber),
        );
      })
      .catch((e) =>
        toast.error("Erreur chargement livraison", { description: e.message }),
      )
      .finally(() => alive && setLoading(false));
    return () => {
      alive = false;
    };
  }, [refreshTick]);

  const filtered = React.useMemo(() => {
    let list = orders;
    if (carrierFilter !== "all") {
      list = list.filter((o) => o.carrier === carrierFilter);
    }
    if (search.trim()) {
      const q = search.toLowerCase();
      list = list.filter(
        (o) =>
          o.orderNumber.toLowerCase().includes(q) ||
          (o.trackingNumber ?? "").toLowerCase().includes(q) ||
          o.customerName.toLowerCase().includes(q) ||
          o.wilaya.toLowerCase().includes(q),
      );
    }
    return list;
  }, [orders, search, carrierFilter]);

  // Carrier summary: wilayas served
  const wilayas = React.useMemo(() => {
    const map: Record<string, number> = {};
    for (const o of orders) {
      map[o.wilaya] = (map[o.wilaya] ?? 0) + 1;
    }
    return Object.entries(map)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 12);
  }, [orders]);

  return (
    <div className="space-y-5">
      {/* Carrier status cards */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {loading ? (
          <>
            <Skeleton className="h-32 rounded-xl" />
            <Skeleton className="h-32 rounded-xl" />
          </>
        ) : (
          carriers.map((c) => (
            <CarrierStatusCard key={c.code} carrier={c} count={orders.filter((o) => o.carrier === c.code).length} />
          ))
        )}
      </div>

      {/* Wilayas served */}
      <Card className="glass gap-0 border-border/60 p-0">
        <CardHeader className="border-b border-border/60 p-5">
          <CardTitle className="font-display text-base">
            Wilayas livrées
          </CardTitle>
          <CardDescription className="text-xs">
            Top 12 par volume de colis (30j)
          </CardDescription>
        </CardHeader>
        <CardContent className="p-5">
          {wilayas.length === 0 ? (
            <p className="text-center text-sm text-muted-foreground">
              Aucune livraison enregistrée
            </p>
          ) : (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
              {wilayas.map(([name, count]) => {
                const max = wilayas[0][1];
                const pct = (count / max) * 100;
                return (
                  <div
                    key={name}
                    className="rounded-lg border border-border/60 bg-card/30 p-3"
                  >
                    <div className="flex items-center gap-2">
                      <MapPin className="size-3 text-primary" />
                      <span className="truncate text-xs font-medium text-foreground">
                        {name}
                      </span>
                    </div>
                    <p className="mt-1 font-mono text-sm font-semibold tabular-nums text-primary">
                      {count}
                    </p>
                    <div className="mt-2 h-1 overflow-hidden rounded-full bg-muted">
                      <div
                        className="h-full rounded-full bg-primary"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Filters + tracking table */}
      <Card className="glass gap-0 border-border/60 p-3">
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative min-w-[200px] flex-1">
            <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              placeholder="N° commande, suivi, client, wilaya…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="h-9 border-border/60 bg-background/60 pl-9"
            />
          </div>
          <Select value={carrierFilter} onValueChange={setCarrierFilter}>
            <SelectTrigger className="h-9 w-[170px] border-border/60 bg-background/60">
              <SelectValue placeholder="Transporteur" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Tous transporteurs</SelectItem>
              <SelectItem value="yalidine">Yalidine</SelectItem>
              <SelectItem value="zrexpress">ZR Express</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </Card>

      <Card className="glass gap-0 border-border/60 p-0">
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow className="border-border/60 hover:bg-transparent">
                <TableHead className="px-4 text-xs uppercase tracking-wider text-muted-foreground">
                  Commande
                </TableHead>
                <TableHead className="px-4 text-xs uppercase tracking-wider text-muted-foreground">
                  Client
                </TableHead>
                <TableHead className="px-4 text-xs uppercase tracking-wider text-muted-foreground">
                  Wilaya
                </TableHead>
                <TableHead className="px-4 text-xs uppercase tracking-wider text-muted-foreground">
                  Transporteur
                </TableHead>
                <TableHead className="px-4 text-xs uppercase tracking-wider text-muted-foreground">
                  Suivi
                </TableHead>
                <TableHead className="px-4 text-xs uppercase tracking-wider text-muted-foreground">
                  État
                </TableHead>
                <TableHead className="px-4 text-xs uppercase tracking-wider text-muted-foreground">
                  Date
                </TableHead>
                <TableHead className="px-4 text-right text-xs uppercase tracking-wider text-muted-foreground">
                  Actions
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading ? (
                Array.from({ length: 6 }).map((_, i) => (
                  <TableRow key={i} className="border-border/40">
                    <TableCell colSpan={8} className="p-3">
                      <Skeleton className="h-10 w-full" />
                    </TableCell>
                  </TableRow>
                ))
              ) : filtered.length === 0 ? (
                <TableRow className="border-border/40">
                  <TableCell colSpan={8} className="p-10 text-center text-sm text-muted-foreground">
                    Aucun colis à suivre.
                  </TableCell>
                </TableRow>
              ) : (
                filtered.map((o) => {
                  const c = carrierMeta(o.carrier);
                  return (
                    <TableRow
                      key={o.id}
                      className="border-border/40 transition-colors hover:bg-accent/30"
                    >
                      <TableCell className="px-4 py-3">
                        <span className="font-mono text-xs font-semibold text-foreground">
                          {o.orderNumber}
                        </span>
                      </TableCell>
                      <TableCell className="px-4 py-3">
                        <span className="text-sm text-foreground">
                          {o.customerName}
                        </span>
                      </TableCell>
                      <TableCell className="px-4 py-3">
                        <span className="text-xs text-muted-foreground">
                          {o.wilaya}
                        </span>
                      </TableCell>
                      <TableCell className="px-4 py-3">
                        <Badge variant="outline" className={`text-[10px] ${c.className}`}>
                          {c.label}
                        </Badge>
                      </TableCell>
                      <TableCell className="px-4 py-3">
                        <span className="font-mono text-xs text-foreground">
                          {o.trackingNumber}
                        </span>
                      </TableCell>
                      <TableCell className="px-4 py-3">
                        <Badge variant="outline" className={`text-[10px] ${deliveryStateMeta(o.deliveryStatus).className}`}>
                          {deliveryStateMeta(o.deliveryStatus).label}
                        </Badge>
                      </TableCell>
                      <TableCell className="px-4 py-3">
                        <span className="text-xs text-muted-foreground">
                          {formatDate(o.createdAt)}
                        </span>
                      </TableCell>
                      <TableCell className="px-4 py-3 text-right">
                        <TrackButton order={o} />
                      </TableCell>
                    </TableRow>
                  );
                })
              )}
            </TableBody>
          </Table>
        </div>
      </Card>
    </div>
  );
}

function CarrierStatusCard({
  carrier,
  count,
}: {
  carrier: CarrierInfo;
  count: number;
}) {
  const isYalidine = carrier.code === "yalidine";
  const color = isYalidine ? "var(--pharma)" : "var(--dz-red)";
  return (
    <Card
      className="glass relative gap-0 overflow-hidden border-border/60 p-5"
      style={{ borderColor: `${color}40` }}
    >
      <div
        className="pointer-events-none absolute -right-8 -top-8 h-32 w-32 rounded-full opacity-30 blur-3xl"
        style={{ background: color }}
      />
      <div className="relative flex items-start justify-between">
        <div>
          <div className="flex items-center gap-2">
            <div
              className="flex size-10 items-center justify-center rounded-xl border"
              style={{ background: `${color}20`, borderColor: `${color}40` }}
            >
              <Truck className="size-5" style={{ color }} />
            </div>
            <div>
              <h3 className="font-display text-base font-semibold text-foreground">
                {carrier.name}
              </h3>
              <p className="text-xs text-muted-foreground">
                {count} colis en cours
              </p>
            </div>
          </div>
        </div>
        <Badge
          variant="outline"
          className={`gap-1 text-[10px] ${
            carrier.connected
              ? "border-primary/30 bg-primary/10 text-primary"
              : "border-amber-500/30 bg-amber-500/10 text-amber-300"
          }`}
        >
          {carrier.connected ? (
            <>
              <CheckCircle2 className="size-3" />
              Connecté
            </>
          ) : (
            <>
              <AlertCircle className="size-3" />
              Mode démo
            </>
          )}
        </Badge>
      </div>
      <p className="mt-4 text-xs text-muted-foreground">
        {carrier.connected
          ? "API live connectée. Création & suivi de colis réels."
          : "Mode démo actif. Ajoutez les clés API dans Paramètres pour activer."}
      </p>
    </Card>
  );
}

function TrackButton({ order }: { order: Order }) {
  const [open, setOpen] = React.useState(false);
  const [tracking, setTracking] = React.useState<TrackingResult | null>(null);
  const [loading, setLoading] = React.useState(false);
  const { openOrder } = useAdminUI();

  const track = React.useCallback(async () => {
    setOpen(true);
    setLoading(true);
    setTracking(null);
    try {
      const r = await api<TrackingResult>(`/api/orders/${order.id}/track`);
      setTracking(r);
    } catch (e: any) {
      toast.error("Échec suivi", { description: e.message });
    } finally {
      setLoading(false);
    }
  }, [order.id]);

  return (
    <>
      <Button
        variant="ghost"
        size="sm"
        className="h-7 gap-1 text-xs text-muted-foreground hover:text-foreground"
        onClick={track}
      >
        Suivre <ChevronRight className="size-3" />
      </Button>
      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent
          side="right"
          className="w-full gap-0 overflow-y-auto border-border/60 bg-background p-0 sm:max-w-md"
        >
          <SheetHeader className="border-b border-border/60 p-5">
            <SheetTitle className="font-display text-base">
              Suivi du colis
            </SheetTitle>
            <SheetDescription className="flex items-center gap-2 text-xs">
              <span className="font-mono text-foreground">
                {order.trackingNumber}
              </span>
              <span>·</span>
              <Badge variant="outline" className={carrierMeta(order.carrier).className}>
                {carrierMeta(order.carrier).label}
              </Badge>
            </SheetDescription>
          </SheetHeader>
          <div className="flex-1 overflow-y-auto p-5">
            {loading ? (
              <div className="flex flex-col items-center justify-center gap-3 py-16">
                <Loader2 className="size-6 animate-spin text-primary" />
                <p className="text-sm text-muted-foreground">
                  Récupération du suivi…
                </p>
              </div>
            ) : tracking ? (
              <>
                <div className="mb-4 flex items-center justify-between rounded-lg border border-border/60 bg-card/40 p-3">
                  <div className="flex items-center gap-2">
                    <PackageCheck className="size-4 text-primary" />
                    <span className="text-sm text-foreground">État actuel</span>
                  </div>
                  <Badge
                    variant="outline"
                    className={deliveryStateMeta(tracking.state).className}
                  >
                    {deliveryStateMeta(tracking.state).label}
                  </Badge>
                </div>
                {tracking.history?.length ? (
                  <ol className="relative space-y-3 border-l border-border/60 pl-4">
                    {tracking.history.map((ev, i) => (
                      <li key={i} className="relative">
                        <span className="absolute -left-[21px] top-1.5 size-3 rounded-full border-2 border-background bg-primary" />
                        <div className="rounded-lg border border-border/60 bg-card/40 p-3">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-sm font-medium text-foreground">
                              {ev.label}
                            </span>
                            {ev.date && (
                              <span className="text-[10px] text-muted-foreground">
                                {new Date(ev.date).toLocaleString("fr-DZ", {
                                  day: "2-digit",
                                  month: "short",
                                  hour: "2-digit",
                                  minute: "2-digit",
                                })}
                              </span>
                            )}
                          </div>
                          {ev.location && (
                            <p className="mt-1 text-xs text-muted-foreground">
                              📍 {ev.location}
                            </p>
                          )}
                        </div>
                      </li>
                    ))}
                  </ol>
                ) : (
                  <div className="rounded-lg border border-dashed border-border/80 bg-card/30 p-6 text-center text-sm text-muted-foreground">
                    Aucun événement de suivi pour ce colis.
                  </div>
                )}
              </>
            ) : (
              <div className="py-16 text-center text-sm text-muted-foreground">
                Aucune donnée de suivi.
              </div>
            )}
          </div>
          <div className="border-t border-border/60 p-4">
            <Button
              variant="outline"
              className="w-full bg-background/60"
              onClick={() => {
                setOpen(false);
                openOrder(order.id);
              }}
            >
              Voir la commande complète
            </Button>
          </div>
        </SheetContent>
      </Sheet>
    </>
  );
}
