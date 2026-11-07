"use client";

import * as React from "react";
import Image from "next/image";
import Link from "next/link";
import {
  PhoneCall,
  CheckCircle2,
  XCircle,
  PhoneMissed,
  Search,
  Loader2,
  Clock,
  LogOut,
  Phone,
  MapPin,
  Package,
  RefreshCw,
  History,
  TrendingUp,
  Home,
  Building2,
  ExternalLink,
  Map,
} from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { toast } from "sonner";
import { useAuth } from "@/components/auth/auth-provider";
import { api } from "@/components/admin/lib";
import { formatDA, formatDate, relativeTime } from "@/lib/format";
import type { Order } from "@/lib/types";
import "../admin/admin.css";

export function ConfirmationShell() {
  const { profile, signOut } = useAuth();
  const [orders, setOrders] = React.useState<Order[]>([]);
  const [history, setHistory] = React.useState<Order[]>([]);
  const [stats, setStats] = React.useState({ pending: 0, confirmedToday: 0, cancelledToday: 0, confirmedTotal: 0 });
  const [loading, setLoading] = React.useState(true);
  const [search, setSearch] = React.useState("");
  const [selected, setSelected] = React.useState<Order | null>(null);
  const [note, setNote] = React.useState("");
  const [acting, setActing] = React.useState(false);

  const load = React.useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (search.trim()) params.set("q", search.trim());
      const r = await api<{ orders: Order[]; history: Order[]; stats: typeof stats }>(
        `/api/confirmation/queue?${params.toString()}`,
      );
      setOrders(r.orders);
      setHistory(r.history);
      setStats(r.stats);
    } catch (e: any) {
      toast.error("Erreur chargement file", { description: e.message });
    } finally {
      setLoading(false);
    }
  }, [search]);

  React.useEffect(() => {
    const t = setTimeout(load, search ? 400 : 0);
    return () => clearTimeout(t);
  }, [load]);

  const act = async (action: "confirm" | "cancel" | "retry") => {
    if (!selected) return;
    setActing(true);
    try {
      await api(`/api/orders/${selected.id}/confirm`, {
        method: "POST",
        body: JSON.stringify({ action, note }),
      });
      toast.success(
        action === "confirm"
          ? "Commande confirmée — prête pour expédition"
          : action === "cancel"
            ? "Commande annulée"
            : "Rappel programmé — reste en attente",
      );
      setSelected(null);
      setNote("");
      load();
    } catch (e: any) {
      toast.error("Échec", { description: e.message });
    } finally {
      setActing(false);
    }
  };

  return (
    <div className="pf-admin flex min-h-screen w-full bg-background text-foreground">
      <aside className="pf-admin-sidebar">
        <Link className="pf-admin-brand" href="/confirmation">
          <Image src="/logo.svg" alt="ParaFikra" width={160} height={56} priority />
          <span>CONFIRMATION COMMANDES</span>
        </Link>
        <div className="px-5">
          <div className="rounded-xl border border-white/20 bg-white/10 p-4 text-sm">
            <p className="flex items-center gap-2 font-medium"><PhoneCall size={15} /> File d&apos;appel</p>
            <p className="mt-1 font-mono text-3xl font-semibold tabular-nums">{stats.pending}</p>
            <p className="mt-1 text-xs text-[#c5d5e9]">commandes qui vous sont attribuées</p>
          </div>
          <div className="mt-3 grid grid-cols-2 gap-2 text-center">
            <div className="rounded-lg border border-white/20 bg-white/5 p-2.5">
              <p className="font-mono text-lg font-semibold text-white">{stats.confirmedToday}</p>
              <p className="text-[10px] text-[#a4bedf]">CONFIRMÉES</p>
            </div>
            <div className="rounded-lg border border-white/20 bg-white/5 p-2.5">
              <p className="font-mono text-lg font-semibold text-white">{stats.cancelledToday}</p>
              <p className="text-[10px] text-[#a4bedf]">ANNULÉES</p>
            </div>
          </div>
        </div>
        <div className="pf-admin-sidebar-footer">
          {profile?.role === "admin" && (
            <Link href="/admin" className="pf-admin-shop-link">Espace admin →</Link>
          )}
          <div className="pf-admin-profile">
            <span>{(profile?.name ?? "CF").slice(0, 2).toUpperCase()}</span>
            <div><strong>{profile?.name ?? "Confirmateur"}</strong><small>Confirmateur de commandes</small></div>
          </div>
          <button onClick={signOut} className="mt-3 flex w-full items-center gap-2 rounded-md px-1 py-2 text-[13px] text-[#c5d5e9] hover:text-white">
            <LogOut size={15} /> Déconnexion
          </button>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="pf-admin-topbar">
          <span>ESPACE ÉQUIPE <span>/</span> Confirmation commandes</span>
          <div className="flex items-center gap-2">
            <Button variant="ghost" size="sm" onClick={load} disabled={loading}>
              <RefreshCw size={15} className={loading ? "animate-spin" : ""} /> Actualiser
            </Button>
            <Link href="/" className="text-[13px]">Voir la boutique</Link>
          </div>
        </header>
        <div className="pf-admin-page-heading">
          <div>
            <span className="pf-admin-kicker">PARAFIKRA · CONFIRMATION</span>
            <h1>Confirmer les commandes</h1>
            <p>Appelez le client — s&apos;il veut vraiment être livré, confirmez pour expédition.</p>
          </div>
        </div>

        <main className="flex-1 p-4 sm:p-6">
          <div className="mx-auto w-full max-w-[1100px] space-y-4">
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <Metric icon={PhoneCall} label="À appeler" value={stats.pending} />
              <Metric icon={CheckCircle2} label="Confirmées aujourd'hui" value={stats.confirmedToday} tone="success" />
              <Metric icon={XCircle} label="Annulées aujourd'hui" value={stats.cancelledToday} tone="danger" />
              <Metric icon={TrendingUp} label="Total confirmé" value={stats.confirmedTotal} tone="success" />
            </div>
            <Card className="glass gap-0 border-border/60 p-3">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                <Input placeholder="Rechercher N° commande, nom, téléphone…" value={search} onChange={(e) => setSearch(e.target.value)} className="h-10 border-border/60 bg-background/60 pl-9" />
              </div>
            </Card>

            {loading && orders.length === 0 ? (
              <div className="space-y-3">{Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} className="h-28 rounded-xl" />)}</div>
            ) : orders.length === 0 ? (
              <Card className="gap-0 border-border/60 p-12 text-center">
                <CheckCircle2 className="mx-auto size-10 text-primary" />
                <h3 className="mt-3 font-display text-lg">File vide — beau travail !</h3>
                <p className="mt-1 text-sm text-muted-foreground">Aucune commande en attente de confirmation.</p>
              </Card>
            ) : (
              <div className="space-y-3">
                {orders.map((o) => (
                  <Card key={o.id} className="gap-0 border-border/60 p-4 transition-shadow hover:shadow-md">
                    <div className="flex flex-wrap items-start gap-4">
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono text-xs font-semibold">{o.orderNumber}</span>
                          <Badge variant="outline" className="border-amber-500/30 bg-amber-500/10 text-[10px] text-amber-700">
                            <Clock size={10} /> {relativeTime(o.createdAt)}
                          </Badge>
                          <Badge
                            variant="outline"
                            className={`gap-1 text-[10px] font-medium ${
                              o.deliveryMode === "stopdesk"
                                ? "border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-300"
                                : "border-blue-500/30 bg-blue-500/10 text-blue-700 dark:text-blue-300"
                            }`}
                          >
                            {o.deliveryMode === "stopdesk" ? (
                              <>
                                <Building2 size={11} /> Stop desk (Bureau)
                              </>
                            ) : (
                              <>
                                <Home size={11} /> À domicile
                              </>
                            )}
                          </Badge>
                          {(o as any).callAttempts > 0 && (
                            <Badge variant="outline" className="text-[10px]">{(o as any).callAttempts} appel(s)</Badge>
                          )}
                        </div>
                        <h3 className="mt-1.5 text-base font-semibold">{o.customerName}</h3>
                        <div className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-[13px] text-muted-foreground">
                          <span className="flex items-center gap-1.5"><Phone size={13} /> <a className="font-medium text-foreground" href={`tel:${o.customerPhone}`}>{o.customerPhone}</a></span>
                          <span className="flex items-center gap-1.5"><MapPin size={13} /> {o.wilaya}, {o.commune}</span>
                          <span className="flex items-center gap-1.5"><Package size={13} /> {o.items?.reduce((s, i) => s + i.quantity, 0) ?? "—"} article(s)</span>
                        </div>
                        <div className="mt-3 space-y-1.5">
                          {o.items?.map((item) => (
                            <ConfirmationItemRow key={item.id} item={item} />
                          ))}
                        </div>
                      </div>
                      <div className="text-right">
                        <p className="font-mono text-lg font-semibold tabular-nums text-primary">{formatDA(o.total)}</p>
                        <p className="text-[11px] text-muted-foreground">{formatDate(o.createdAt)}</p>
                      </div>
                    </div>
                    <div className="mt-3 flex flex-wrap gap-2 border-t border-border/60 pt-3">
                      <Button size="sm" className="bg-[#073570] text-white hover:bg-[#144981]" onClick={() => { setSelected(o); setNote(""); }}>
                        <PhoneCall size={14} /> Appeler & décider
                      </Button>
                      <Button size="sm" variant="outline" onClick={() => window.open(`tel:${o.customerPhone}`)}>
                        <Phone size={14} /> {o.customerPhone}
                      </Button>
                    </div>
                  </Card>
                ))}
              </div>
            )}

            <div className="pt-3">
              <div className="mb-3 flex items-center justify-between">
                <div>
                  <h2 className="flex items-center gap-2 font-display text-lg font-semibold"><History className="size-5 text-primary" /> Mon historique</h2>
                  <p className="text-sm text-muted-foreground">Vos dernières commandes traitées et leurs notes.</p>
                </div>
                <Badge variant="outline">{history.length} traitée(s)</Badge>
              </div>
              {history.length === 0 ? (
                <Card className="gap-0 border-dashed p-8 text-center text-sm text-muted-foreground">Aucune commande traitée pour le moment.</Card>
              ) : (
                <div className="grid gap-3 md:grid-cols-2">
                  {history.map((order) => (
                    <Card key={order.id} className="gap-0 border-border/60 p-4">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-mono text-xs font-semibold">{order.orderNumber}</span>
                            <Badge variant="outline" className={order.status === "confirmed" ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-700" : "border-red-500/30 bg-red-500/10 text-red-700"}>
                              {order.status === "confirmed" ? "Confirmée" : "Annulée"}
                            </Badge>
                            <Badge
                              variant="outline"
                              className={`gap-1 text-[10px] font-medium ${
                                order.deliveryMode === "stopdesk"
                                  ? "border-amber-500/30 bg-amber-500/10 text-amber-700"
                                  : "border-blue-500/30 bg-blue-500/10 text-blue-700"
                              }`}
                            >
                              {order.deliveryMode === "stopdesk" ? (
                                <>
                                  <Building2 size={10} /> Stop desk
                                </>
                              ) : (
                                <>
                                  <Home size={10} /> Domicile
                                </>
                              )}
                            </Badge>
                          </div>
                          <p className="mt-2 font-medium">{order.customerName}</p>
                          <p className="text-xs text-muted-foreground">{order.customerPhone} · {order.wilaya}, {order.commune}</p>
                        </div>
                        <div className="text-right">
                          <p className="font-mono font-semibold text-primary">{formatDA(order.total)}</p>
                          <p className="text-[11px] text-muted-foreground">{formatDate(order.confirmedAt ?? order.createdAt)}</p>
                        </div>
                      </div>
                      {order.confirmNote && <p className="mt-3 rounded-md bg-muted/50 p-2 text-xs italic text-muted-foreground">« {order.confirmNote} »</p>}
                      <div className="mt-2 space-y-1">
                        {order.items?.map((item) => (
                          <ConfirmationItemRow key={item.id} item={item} />
                        ))}
                      </div>
                    </Card>
                  ))}
                </div>
              )}
            </div>
          </div>
        </main>
      </div>

      <Dialog open={!!selected} onOpenChange={(o) => !o && setSelected(null)}>
        <DialogContent className="sm:max-w-xl">
          <DialogHeader>
            <DialogTitle>Confirmation — {selected?.orderNumber}</DialogTitle>
            <DialogDescription>
              {selected?.customerName} · {selected?.customerPhone} · {selected && formatDA(selected.total)}
            </DialogDescription>
          </DialogHeader>
          {selected && (
            <div className="space-y-3">
              <div className="space-y-2 rounded-lg border border-border/60 bg-card/40 p-3 text-sm">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <Badge
                    variant="outline"
                    className={`gap-1.5 px-2.5 py-1 text-xs font-medium ${
                      selected.deliveryMode === "stopdesk"
                        ? "border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-300"
                        : "border-blue-500/30 bg-blue-500/10 text-blue-700 dark:text-blue-300"
                    }`}
                  >
                    {selected.deliveryMode === "stopdesk" ? (
                      <>
                        <Building2 className="size-3.5" /> Stop desk (Récupération bureau)
                      </>
                    ) : (
                      <>
                        <Home className="size-3.5" /> Livraison à domicile
                      </>
                    )}
                  </Badge>
                  <span className="text-xs font-medium text-muted-foreground">
                    {selected.wilaya}, {selected.commune}
                  </span>
                </div>
                {selected.address && (
                  <div className="flex items-start gap-1.5 text-xs text-foreground/90">
                    <Map className="mt-0.5 size-3.5 shrink-0 text-muted-foreground" />
                    <span>{selected.address}</span>
                  </div>
                )}
                {selected.notes && (
                  <p className="rounded bg-muted/40 p-2 text-xs italic text-muted-foreground">
                    Note client : « {selected.notes} »
                  </p>
                )}
              </div>

              <div>
                <p className="mb-2 text-[10px] font-medium uppercase tracking-wider text-muted-foreground">
                  Articles commandés ({selected.items?.length ?? 0})
                </p>
                <div className="max-h-60 space-y-2 overflow-y-auto pr-1">
                  {selected.items?.map((item) => (
                    <ConfirmationItemRow key={item.id} item={item} />
                  ))}
                </div>
              </div>

              <Textarea value={note} onChange={(e) => setNote(e.target.value)} placeholder="Note d'appel (ex. client joignable, veut livraison à domicile, rappeler demain…)" rows={3} />
              <DialogFooter className="flex-col gap-2 sm:flex-row">
                <Button variant="outline" disabled={acting} onClick={() => act("retry")} className="flex-1">
                  {acting ? <Loader2 className="size-4 animate-spin" /> : <PhoneMissed className="size-4" />} Pas de réponse
                </Button>
                <Button variant="outline" disabled={acting} onClick={() => act("cancel")} className="flex-1 border-dz-red/40 text-dz-red hover:bg-dz-red/10">
                  <XCircle className="size-4" /> Annuler
                </Button>
                <Button disabled={acting} onClick={() => act("confirm")} className="flex-1 bg-[#073570] text-white hover:bg-[#144981]">
                  <CheckCircle2 className="size-4" /> Confirmer → expédition
                </Button>
              </DialogFooter>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}

function ConfirmationItemRow({
  item,
}: {
  item: NonNullable<Order["items"]>[number];
}) {
  const productSlug = item.product?.slug || item.productId;
  const productUrl = `/products/${productSlug}`;
  const imgUrl = item.productImage || item.product?.images?.[0]?.url;

  return (
    <div className="group relative flex items-center gap-3 rounded-lg border border-border/60 bg-card/60 p-2 transition-colors hover:bg-accent/40">
      <div className="relative size-12 shrink-0 overflow-hidden rounded-md border border-border/60 bg-muted">
        {imgUrl ? (
          <Image
            src={imgUrl}
            alt={item.productName}
            fill
            sizes="48px"
            className="object-cover"
          />
        ) : (
          <div className="flex size-full items-center justify-center text-xs text-muted-foreground">
            <Package className="size-5 text-muted-foreground" />
          </div>
        )}
      </div>
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-medium text-foreground">
          {item.productName}
        </p>
        <p className="text-xs text-muted-foreground">
          {item.brandName ? `${item.brandName} · ` : ""}
          {item.colorName ? `${item.colorName} · ` : ""}
          {item.sizeName ? `Taille ${item.sizeName} · ` : ""}
          {item.lotLabel
            ? `${item.lotLabel} (${
                item.lotExpiresAt?.slice(0, 10) ?? "date non renseignée"
              }) · `
            : ""}
          {item.customVariants
            ? `${Object.entries(item.customVariants)
                .map(([name, value]) => `${name}: ${value}`)
                .join(" · ")} · `
            : ""}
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
            title="Voir le produit"
          >
            <ExternalLink className="size-3" />
            <span className="hidden sm:inline">Voir</span>
          </a>
        </Button>
      </div>
    </div>
  );
}

function describeVariants(item: NonNullable<Order["items"]>[number]) {
  const values: Array<string | null> = [item.brandName, item.colorName, item.sizeName ? `Taille ${item.sizeName}` : null];
  if (item.lotLabel) values.push(`${item.lotLabel} (${item.lotExpiresAt?.slice(0, 10) ?? "date non renseignée"})`);
  if (item.customVariants) values.push(...Object.entries(item.customVariants).map(([name, value]) => `${name}: ${value}`));
  const text = values.filter(Boolean).join(" / ");
  return text ? `${item.productName}: ${text}` : "";
}

function Metric({ icon: Icon, label, value, tone = "default" }: { icon: React.ComponentType<{ className?: string }>; label: string; value: number; tone?: "default" | "success" | "danger" }) {
  const color = tone === "success" ? "text-emerald-600" : tone === "danger" ? "text-red-600" : "text-primary";
  return (
    <Card className="gap-0 border-border/60 p-4">
      <div className="flex items-center gap-3">
        <div className="grid size-9 place-items-center rounded-lg bg-muted"><Icon className={`size-4 ${color}`} /></div>
        <div><p className="text-[10px] uppercase tracking-wider text-muted-foreground">{label}</p><p className={`font-mono text-xl font-semibold ${color}`}>{value}</p></div>
      </div>
    </Card>
  );
}
