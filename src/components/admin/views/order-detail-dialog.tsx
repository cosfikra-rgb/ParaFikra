"use client";

import * as React from "react";
import {
  Truck,
  Package,
  MapPin,
  User,
  Phone,
  Hash,
  Loader2,
  Map,
  CheckCircle2,
  Circle,
  XCircle,
  PackageCheck,
  ExternalLink,
  Home,
  Building2,
  FileText,
  PackagePlus,
} from "lucide-react";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
} from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { toast } from "sonner";
import Image from "next/image";
import { Order, OrderItem, TrackingResult } from "@/lib/types";
import { api, carrierMeta, orderStatusMeta, deliveryStateMeta } from "@/components/admin/lib";
import { useAdminUI } from "@/lib/store/admin-ui";
import { formatDA, formatDate, relativeTime } from "@/lib/format";

const ORDER_STATUSES = [
  { value: "pending", label: "En attente" },
  { value: "confirmed", label: "Confirmée" },
  { value: "preparing", label: "En préparation" },
  { value: "shipped", label: "Expédiée" },
  { value: "delivered", label: "Livrée" },
  { value: "cancelled", label: "Annulée" },
  { value: "returned", label: "Retournée" },
];

const STATUS_TIMELINE: { value: string; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { value: "pending", label: "En attente", icon: Circle },
  { value: "confirmed", label: "Confirmée", icon: CheckCircle2 },
  { value: "preparing", label: "En préparation", icon: Package },
  { value: "shipped", label: "Expédiée", icon: Truck },
  { value: "delivered", label: "Livrée", icon: PackageCheck },
];

export function OrderDetailDialog() {
  const { selectedOrderId, closeOrder, refresh } = useAdminUI();
  const [order, setOrder] = React.useState<Order | null>(null);
  const [loading, setLoading] = React.useState(false);
  const [updating, setUpdating] = React.useState(false);
  const [tracking, setTracking] = React.useState<TrackingResult | null>(null);
  const [trackingLoading, setTrackingLoading] = React.useState(false);
  const [bordereauChecking, setBordereauChecking] = React.useState(false);
  const [bordereauBlocked, setBordereauBlocked] = React.useState(false);
  const [shippingCarrier, setShippingCarrier] = React.useState<"yalidine" | "zrexpress">("yalidine");
  const [enabledCarriers, setEnabledCarriers] = React.useState<{ code: string; name: string }[]>([
    { code: "yalidine", name: "Yalidine" },
    { code: "zrexpress", name: "ZR Express" },
  ]);
  const [shipping, setShipping] = React.useState(false);
  const [recreating, setRecreating] = React.useState(false);

  // Only carriers enabled in boutique (Delivery → Tarifs) can ship
  React.useEffect(() => {
    if (!selectedOrderId) return;
    api<{ carriers: { code: string; name: string; enabled?: boolean }[] }>("/api/delivery/carriers")
      .then((r) => {
        const list = r.carriers.filter((c) => (c as any).enabled !== false);
        if (list.length) {
          setEnabledCarriers(list.map((c) => ({ code: c.code, name: c.name })));
          setShippingCarrier((prev) =>
            list.some((c) => c.code === prev) ? prev : (list[0].code as "yalidine" | "zrexpress"),
          );
        }
      })
      .catch(() => {});
  }, [selectedOrderId]);

  // Panneau « colis supprimé » : présélectionner le transporteur actuel de
  // la commande (l'admin peut en choisir un autre pour la réexpédition).
  React.useEffect(() => {
    if (bordereauBlocked && order?.carrier) {
      setShippingCarrier((prev) =>
        enabledCarriers.some((c) => c.code === order.carrier)
          ? (order.carrier as "yalidine" | "zrexpress")
          : prev,
      );
    }
  }, [bordereauBlocked, order?.carrier, enabledCarriers]);

  React.useEffect(() => {
    if (!selectedOrderId) {
      setOrder(null);
      setTracking(null);
      setBordereauBlocked(false);
      return;
    }
    let alive = true;
    setLoading(true);
    setTracking(null);
    setBordereauBlocked(false);
    api<{ order: Order }>(`/api/orders/${selectedOrderId}`)
      .then((r) => alive && setOrder(r.order))
      .catch((e) =>
        toast.error("Erreur chargement commande", { description: e.message }),
      )
      .finally(() => alive && setLoading(false));
    return () => {
      alive = false;
    };
  }, [selectedOrderId]);

  const updateStatus = async (status: string) => {
    if (!order) return;
    setUpdating(true);
    try {
      const r = await api<{ order: Order }>(`/api/orders/${order.id}`, {
        method: "PATCH",
        body: JSON.stringify({ status }),
      });
      setOrder(r.order);
      toast.success("Statut mis à jour", {
        description: `${order.orderNumber} → ${orderStatusMeta(status).label}`,
      });
      refresh();
    } catch (e: any) {
      toast.error("Échec MAJ statut", { description: e.message });
    } finally {
      setUpdating(false);
    }
  };

  const shipOrder = async () => {
    if (!order) return;
    setShipping(true);
    try {
      const r = await api<{ order: Order; parcel: any }>(
        `/api/orders/${order.id}/ship`,
        {
          method: "POST",
          body: JSON.stringify({ carrier: shippingCarrier }),
        },
      );
      setOrder(r.order);
      toast.success("Colis expédié", {
        description: `Tracking: ${r.order.trackingNumber} (${carrierMeta(r.order.carrier).label})`,
      });
      refresh();
    } catch (e: any) {
      toast.error("Échec expédition", { description: e.message });
    } finally {
      setShipping(false);
    }
  };

  /**
   * Réexpédition : le colis a été supprimé chez le transporteur (bordereau
   * bloqué) → on crée un NOUVEAU colis, chez le même transporteur ou un
   * autre, et le numéro de suivi de la commande est remplacé. Le serveur
   * revérifie l'ancien colis avant de créer le nouveau (anti double envoi).
   */
  const recreateParcel = async () => {
    if (!order) return;
    setRecreating(true);
    try {
      const r = await api<{ order: Order; previousTracking?: string | null }>(
        `/api/orders/${order.id}/ship`,
        {
          method: "POST",
          body: JSON.stringify({ carrier: shippingCarrier, recreate: true }),
        },
      );
      setOrder(r.order);
      setBordereauBlocked(false);
      setTracking(null);
      toast.success("Nouveau colis créé", {
        description: `Nouveau suivi : ${r.order.trackingNumber} (${carrierMeta(r.order.carrier).label}) — l'ancien numéro ${r.previousTracking ?? ""} est remplacé.`,
      });
      refresh();
    } catch (e: any) {
      toast.error("Échec de la recréation du colis", { description: e.message });
    } finally {
      setRecreating(false);
    }
  };

  const trackOrder = async () => {
    if (!order) return;
    setTrackingLoading(true);
    setTracking(null);
    try {
      const r = await api<TrackingResult>(`/api/orders/${order.id}/track`);
      setTracking(r);
      if (!r.history?.length) {
        toast.info("Aucun historique disponible", {
          description: "Le colis n'a pas encore d'événements de suivi.",
        });
      }
    } catch (e: any) {
      toast.error("Échec suivi colis", { description: e.message });
    } finally {
      setTrackingLoading(false);
    }
  };

  /**
   * Bordereau : on vérifie D'ABORD que le colis existe toujours chez
   * Yalidine. S'il a été supprimé chez le transporteur, le bordereau est
   * bloqué (le lien direct ouvrait une page « colis qui n'existe pas »).
   */
  const openBordereau = async () => {
    if (!order?.trackingNumber) return;
    const url = `https://yalidine.app/app/bordereau.php?tracking=${order.trackingNumber}`;
    setBordereauChecking(true);
    try {
      const r = await api<{ existence: "exists" | "not_found" | "unknown" }>(
        `/api/orders/${order.id}/verify-parcel`,
      );
      if (r.existence === "not_found") {
        setBordereauBlocked(true);
        toast.error("Colis introuvable chez Yalidine", {
          description:
            "Ce colis a été supprimé chez le transporteur. Le bordereau est bloqué : recréez le colis avant de réessayer.",
        });
        return;
      }
      if (r.existence === "unknown") {
        toast.warning("Vérification impossible", {
          description: "Existence du colis non confirmée (transporteur injoignable ou mode test). Ouverture du bordereau quand même.",
        });
      }
      setBordereauBlocked(false);
      window.open(url, "_blank", "noopener,noreferrer");
    } catch (e: any) {
      toast.error("Échec de la vérification du colis", { description: e.message });
    } finally {
      setBordereauChecking(false);
    }
  };

  const open = !!selectedOrderId;
  const statusIndex = order ? STATUS_TIMELINE.findIndex((s) => s.value === order.status) : -1;

  return (
    <Sheet open={open} onOpenChange={(o) => !o && closeOrder()}>
      <SheetContent
        side="right"
        className="w-full gap-0 overflow-y-auto border-border/60 bg-background p-0 sm:max-w-xl"
      >
        <SheetHeader className="border-b border-border/60 p-5">
          <SheetTitle className="flex items-center gap-2 font-display text-base">
            {loading ? (
              <Skeleton className="h-5 w-32" />
            ) : (
              <>
                Commande{" "}
                <span className="font-mono text-foreground">
                  {order?.orderNumber}
                </span>
              </>
            )}
          </SheetTitle>
          <SheetDescription>
            {order && (
              <span className="flex items-center gap-2 text-xs">
                <span className="text-muted-foreground">
                  {formatDate(order.createdAt)}
                </span>
                <span>·</span>
                <span>{relativeTime(order.createdAt)}</span>
              </span>
            )}
          </SheetDescription>
        </SheetHeader>

        {loading ? (
          <div className="space-y-4 p-5">
            {Array.from({ length: 4 }).map((_, i) => (
              <Skeleton key={i} className="h-16 w-full" />
            ))}
          </div>
        ) : !order ? (
          <div className="p-10 text-center text-sm text-muted-foreground">
            Commande introuvable.
          </div>
        ) : (
          <div className="space-y-5 p-5">
            {/* Status timeline */}
            <div>
              <p className="mb-3 text-[10px] font-medium uppercase tracking-wider text-muted-foreground">
                Progression
              </p>
              <div className="flex items-center justify-between gap-1">
                {STATUS_TIMELINE.map((s, i) => {
                  const active = i <= statusIndex;
                  const cancelled = order.status === "cancelled" || order.status === "returned";
                  const Icon = s.icon;
                  return (
                    <React.Fragment key={s.value}>
                      <div className="flex flex-col items-center gap-1.5 text-center">
                        <div
                          className={`flex size-8 items-center justify-center rounded-full border-2 transition-colors ${
                            active
                              ? cancelled
                                ? "border-dz-red bg-dz-red/10 text-dz-red"
                                : "border-primary bg-primary text-primary-foreground"
                              : "border-border bg-background text-muted-foreground"
                          }`}
                        >
                          <Icon className="size-3.5" />
                        </div>
                        <span
                          className={`text-[9px] leading-tight ${
                            active
                              ? cancelled
                                ? "text-dz-red"
                                : "text-primary"
                              : "text-muted-foreground"
                          }`}
                        >
                          {s.label}
                        </span>
                      </div>
                      {i < STATUS_TIMELINE.length - 1 && (
                        <div
                          className={`h-0.5 flex-1 rounded-full ${
                            i < statusIndex ? "bg-primary" : "bg-border"
                          }`}
                        />
                      )}
                    </React.Fragment>
                  );
                })}
              </div>
            </div>

            {/* Status update */}
            <div className="rounded-lg border border-border/60 bg-card/40 p-3">
              <div className="flex items-center gap-2">
                <p className="flex-1 text-[10px] font-medium uppercase tracking-wider text-muted-foreground">
                  Modifier le statut
                </p>
                {updating && (
                  <Loader2 className="size-3 animate-spin text-muted-foreground" />
                )}
              </div>
              <Select
                value={order.status}
                onValueChange={(v) => !updating && updateStatus(v)}
              >
                <SelectTrigger className="mt-2 h-8 bg-background/60 text-xs">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {ORDER_STATUSES.map((s) => (
                    <SelectItem key={s.value} value={s.value}>
                      {s.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* Items */}
            <div>
              <p className="mb-2 text-[10px] font-medium uppercase tracking-wider text-muted-foreground">
                Articles ({order.items?.length ?? 0})
              </p>
              <ul className="space-y-2">
                {order.items?.map((it) => (
                  <OrderItemRow key={it.id} item={it} />
                ))}
              </ul>
            </div>

            {/* Totals */}
            <div className="rounded-lg border border-border/60 bg-card/40 p-4 text-sm">
              <div className="flex items-center justify-between py-0.5 text-muted-foreground">
                <span>Sous-total</span>
                <span className="font-mono tabular-nums">
                  {formatDA(order.subtotal)}
                </span>
              </div>
              <div className="flex items-center justify-between py-0.5 text-muted-foreground">
                <span>Livraison</span>
                <span className="font-mono tabular-nums">
                  {formatDA(order.shippingCost)}
                </span>
              </div>
              {order.discount > 0 && (
                <div className="flex items-center justify-between py-0.5 text-primary">
                  <span>Remise</span>
                  <span className="font-mono tabular-nums">
                    −{formatDA(order.discount)}
                  </span>
                </div>
              )}
              <Separator className="my-2 bg-border/60" />
              <div className="flex items-center justify-between font-semibold text-foreground">
                <span>Total</span>
                <span className="font-mono text-base tabular-nums text-primary">
                  {formatDA(order.total)}
                </span>
              </div>
            </div>

            {/* Customer & shipping */}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <InfoBlock label="Client">
                <InfoLine icon={User} text={order.customerName} />
                <InfoLine icon={Phone} text={order.customerPhone} />
              </InfoBlock>
              <InfoBlock label="Livraison">
                <div className="mb-2">
                  <Badge
                    variant="outline"
                    className={`gap-1 text-[11px] font-medium ${
                      order.deliveryMode === "stopdesk"
                        ? "border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-300"
                        : "border-blue-500/30 bg-blue-500/10 text-blue-700 dark:text-blue-300"
                    }`}
                  >
                    {order.deliveryMode === "stopdesk" ? (
                      <>
                        <Building2 className="size-3" /> Stop desk (Bureau)
                      </>
                    ) : (
                      <>
                        <Home className="size-3" /> À domicile
                      </>
                    )}
                  </Badge>
                </div>
                <InfoLine icon={MapPin} text={`${order.wilaya}, ${order.commune}`} />
                {order.address && <InfoLine icon={Map} text={order.address} />}
                {order.notes && (
                  <p className="mt-1 text-xs italic text-muted-foreground">
                    « {order.notes} »
                  </p>
                )}
              </InfoBlock>
            </div>

            {/* Carrier & tracking */}
            <Separator className="bg-border/60" />
            <div>
              <p className="mb-2 text-[10px] font-medium uppercase tracking-wider text-muted-foreground">
                Transporteur & suivi
              </p>
              {order.carrier && order.trackingNumber ? (
                <div className="space-y-3">
                  <div className="flex items-center gap-2 rounded-lg border border-border/60 bg-card/40 p-3">
                    <Badge variant="outline" className={carrierMeta(order.carrier).className}>
                      {carrierMeta(order.carrier).label}
                    </Badge>
                    <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                      <Hash className="size-3" />
                      <span className="font-mono text-foreground">
                        {order.trackingNumber}
                      </span>
                    </div>
                    <Badge variant="outline" className="ml-auto text-[10px]">
                      {deliveryStateMeta(order.deliveryStatus).label}
                    </Badge>
                  </div>
                  <div className="flex gap-2">
                    <Button
                      variant="outline"
                      className="flex-1 bg-background/60"
                      onClick={trackOrder}
                      disabled={trackingLoading}
                    >
                      {trackingLoading ? (
                        <Loader2 className="size-4 animate-spin" />
                      ) : (
                        <Truck className="size-4" />
                      )}
                      Suivre le colis
                    </Button>
                    {order.carrier === "yalidine" && (
                      <Button
                        variant="outline"
                        className="gap-1.5 bg-background/60"
                        onClick={openBordereau}
                        disabled={bordereauChecking}
                        title="Vérifie d'abord que le colis existe chez Yalidine"
                      >
                        {bordereauChecking ? (
                          <Loader2 className="size-4 animate-spin" />
                        ) : (
                          <FileText className="size-4" />
                        )}
                        {bordereauBlocked ? "Bordereau bloqué" : "Bordereau"}
                      </Button>
                    )}
                  </div>
                  {bordereauBlocked && (
                    <div className="space-y-3 rounded-lg border border-red-500/40 bg-red-500/10 p-3">
                      <p className="text-xs text-red-600">
                        Colis supprimé chez le transporteur : le numéro de suivi de cette
                        commande ne correspond plus à aucun colis. Recréez le colis pour
                        débloquer le bordereau — chez le même transporteur ou un autre :
                      </p>
                      <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                        <Select
                          value={shippingCarrier}
                          onValueChange={(v) =>
                            setShippingCarrier(v as "yalidine" | "zrexpress")
                          }
                        >
                          <SelectTrigger className="h-9 bg-background/60 sm:flex-1">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            {enabledCarriers.map((c) => (
                              <SelectItem key={c.code} value={c.code}>{c.name}</SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                        <Button
                          onClick={recreateParcel}
                          disabled={recreating}
                          className="bg-primary text-primary-foreground hover:bg-primary/90 sm:flex-1"
                        >
                          {recreating ? (
                            <Loader2 className="size-4 animate-spin" />
                          ) : (
                            <PackagePlus className="size-4" />
                          )}
                          Recréer le colis
                        </Button>
                      </div>
                    </div>
                  )}
                  {tracking && tracking.history?.length > 0 && (
                    <TrackingTimeline tracking={tracking} />
                  )}
                </div>
              ) : (
                <div className="space-y-3 rounded-lg border border-dashed border-border/80 bg-card/30 p-4">
                  <div className="flex items-center gap-2 text-xs text-muted-foreground">
                    <Truck className="size-4 text-amber-400" />
                    Aucun transporteur assigné. Préparez l'expédition :
                  </div>
                  <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                    <Select
                      value={shippingCarrier}
                      onValueChange={(v) =>
                        setShippingCarrier(v as "yalidine" | "zrexpress")
                      }
                    >
                      <SelectTrigger className="h-9 bg-background/60 sm:flex-1">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {enabledCarriers.map((c) => (
                          <SelectItem key={c.code} value={c.code}>{c.name}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <Button
                      onClick={shipOrder}
                      disabled={shipping}
                      className="bg-primary text-primary-foreground hover:bg-primary/90 sm:flex-1"
                    >
                      {shipping ? (
                        <Loader2 className="size-4 animate-spin" />
                      ) : (
                        <Truck className="size-4" />
                      )}
                      Expédier
                    </Button>
                  </div>
                </div>
              )}
            </div>

            {/* UTM (if present) */}
            {order.utmSource && (
              <div className="rounded-lg border border-border/60 bg-card/30 p-3 text-xs">
                <p className="text-muted-foreground">Source acquisition</p>
                <div className="mt-1 flex flex-wrap gap-1.5">
                  {order.utmSource && (
                    <Badge variant="outline" className="text-[10px]">
                      {order.utmSource}
                    </Badge>
                  )}
                  {order.utmCampaign && (
                    <Badge variant="outline" className="text-[10px]">
                      {order.utmCampaign}
                    </Badge>
                  )}
                </div>
              </div>
            )}
          </div>
        )}
      </SheetContent>
    </Sheet>
  );
}

function OrderItemRow({ item }: { item: OrderItem }) {
  const productSlug = item.product?.slug || item.productId;
  const productUrl = `/products/${productSlug}`;

  return (
    <li className="group relative flex items-center gap-3 rounded-lg border border-border/60 bg-card/30 p-2 transition-colors hover:bg-accent/40">
      <div className="relative size-12 shrink-0 overflow-hidden rounded-md border border-border/60 bg-muted">
        {item.productImage && (
          <Image
            src={item.productImage}
            alt={item.productName}
            fill
            sizes="48px"
            className="object-cover"
          />
        )}
      </div>
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-medium text-foreground">
          {item.productName}
        </p>
        <p className="text-xs text-muted-foreground">
          {item.brandName ? `${item.brandName} · ` : ""}{item.colorName ? `${item.colorName} · ` : ""}{item.sizeName ? `Taille ${item.sizeName} · ` : ""}
          {item.lotLabel ? `${item.lotLabel} · ${item.lotExpiresAt?.slice(0, 10) ?? "Péremption non renseignée"} · ` : ""}
          {item.customVariants ? `${Object.entries(item.customVariants).map(([name, value]) => `${name}: ${value}`).join(" · ")} · ` : ""}
          {formatDA(item.unitPrice)} × {item.quantity}
        </p>
      </div>
      <div className="flex items-center gap-2">
        <span className="font-mono text-sm font-semibold tabular-nums text-foreground">
          {formatDA(item.unitPrice * item.quantity)}
        </span>
        <Button
          variant="outline"
          size="sm"
          asChild
          className="h-7 gap-1 px-2 text-xs opacity-0 shadow-sm transition-opacity group-hover:opacity-100"
        >
          <a
            href={productUrl}
            target="_blank"
            rel="noopener noreferrer"
            title="Voir le produit sur la boutique"
          >
            <ExternalLink className="size-3" />
            <span className="hidden sm:inline">Voir</span>
          </a>
        </Button>
      </div>
    </li>
  );
}

function InfoBlock({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className="rounded-lg border border-border/60 bg-card/30 p-3">
      <p className="mb-1.5 text-[10px] font-medium uppercase tracking-wider text-muted-foreground">
        {label}
      </p>
      <div className="space-y-1">{children}</div>
    </div>
  );
}

function InfoLine({
  icon: Icon,
  text,
}: {
  icon: React.ComponentType<{ className?: string }>;
  text: string;
}) {
  return (
    <div className="flex items-start gap-2 text-xs">
      <Icon className="mt-0.5 size-3.5 shrink-0 text-muted-foreground" />
      <span className="text-foreground/90">{text}</span>
    </div>
  );
}

function TrackingTimeline({ tracking }: { tracking: TrackingResult }) {
  return (
    <div className="rounded-lg border border-border/60 bg-card/40 p-4">
      <p className="mb-3 text-[10px] font-medium uppercase tracking-wider text-muted-foreground">
        Historique de suivi · {carrierMeta(tracking.carrier).label}
      </p>
      <ol className="relative space-y-3 border-l border-border/60 pl-4">
        {tracking.history.map((ev, i) => (
          <li key={i} className="relative">
            <span className="absolute -left-[21px] top-1.5 size-3 rounded-full border-2 border-background bg-primary" />
            <div className="flex flex-col gap-0.5">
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
                <span className="text-xs text-muted-foreground">
                  📍 {ev.location}
                </span>
              )}
            </div>
          </li>
        ))}
      </ol>
    </div>
  );
}
