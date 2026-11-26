"use client";

import * as React from "react";
import { MessageCircle, PhoneOff, ShoppingCart, CheckCircle2, Wallet, Percent, Check } from "lucide-react";
import { toast } from "sonner";
import { api } from "@/components/admin/lib";
import { useAdminUI } from "@/lib/store/admin-ui";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { StatCard } from "@/components/admin/stat-card";
import { formatDA, formatPercent } from "@/lib/format";

interface CartItem { productId: string; name: string; image?: string | null; price: number; quantity: number }
interface Cart {
  id: string;
  items: CartItem[];
  itemCount: number;
  total: number;
  customerName: string | null;
  customerPhone: string | null;
  wilaya: string | null;
  utmSource: string | null;
  utmCampaign: string | null;
  contactedAt: string | null;
  lastActivityAt: string;
  state: "abandoned" | "converted" | "active";
}

type Filter = "abandoned" | "phone" | "converted" | "all";

/** 0555… / +213555… / 213555… → 213555… for wa.me */
function waNumber(phone: string) {
  const d = phone.replace(/\D/g, "");
  if (d.startsWith("213")) return d;
  if (d.startsWith("0")) return `213${d.slice(1)}`;
  return `213${d}`;
}

function waLink(c: Cart) {
  const names = c.items.slice(0, 3).map((i) => `${i.quantity}× ${i.name}`).join(", ");
  const more = c.items.length > 3 ? " …" : "";
  const text =
    `Bonjour${c.customerName ? " " + c.customerName : ""}, ici ParaFikra 👋 ` +
    `Vous avez laissé des articles dans votre panier (${names}${more}). ` +
    `Souhaitez-vous finaliser votre commande ? Livraison disponible partout en Algérie, paiement à la livraison.`;
  return `https://wa.me/${waNumber(c.customerPhone!)}?text=${encodeURIComponent(text)}`;
}

function ago(iso: string) {
  const mins = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 60000));
  if (mins < 60) return `il y a ${mins} min`;
  if (mins < 1440) return `il y a ${Math.round(mins / 60)} h`;
  return `il y a ${Math.round(mins / 1440)} j`;
}

export function AbandonedCartsView() {
  const { refreshTick } = useAdminUI();
  const [carts, setCarts] = React.useState<Cart[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [filter, setFilter] = React.useState<Filter>("abandoned");
  const [tick, setTick] = React.useState(0);

  React.useEffect(() => {
    let alive = true;
    setLoading(true);
    api<{ carts: Cart[] }>("/api/admin/abandoned-carts?days=30")
      .then((r) => alive && setCarts(r.carts))
      .catch((e) => toast.error("Erreur chargement des paniers", { description: e.message }))
      .finally(() => alive && setLoading(false));
    return () => {
      alive = false;
    };
  }, [refreshTick, tick]);

  const stats = React.useMemo(() => {
    const abandoned = carts.filter((c) => c.state === "abandoned");
    const converted = carts.filter((c) => c.state === "converted");
    return {
      abandoned: abandoned.length,
      value: abandoned.reduce((s, c) => s + c.total, 0),
      withPhone: abandoned.filter((c) => c.customerPhone).length,
      rate: abandoned.length + converted.length > 0 ? (converted.length / (abandoned.length + converted.length)) * 100 : 0,
    };
  }, [carts]);

  const rows = carts.filter((c) =>
    filter === "all" ? true : filter === "abandoned" ? c.state === "abandoned" : filter === "phone" ? c.state === "abandoned" && !!c.customerPhone : c.state === "converted",
  );

  const markContacted = async (c: Cart, contacted = true) => {
    try {
      await api("/api/admin/abandoned-carts", { method: "PATCH", body: JSON.stringify({ id: c.id, contacted }) });
      setTick((t) => t + 1);
    } catch (e: any) {
      toast.error("Échec", { description: e.message });
    }
  };

  const FILTERS: { id: Filter; label: string }[] = [
    { id: "abandoned", label: "Abandonnés" },
    { id: "phone", label: "Avec téléphone" },
    { id: "converted", label: "Récupérés / commandés" },
    { id: "all", label: "Tous" },
  ];

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard icon={ShoppingCart} label="Paniers abandonnés (30j)" value={stats.abandoned} accent="danger" />
        <StatCard icon={Wallet} label="Valeur non encaissée" value={stats.value} format={formatDA} accent="danger" />
        <StatCard icon={MessageCircle} label="Contactables (téléphone)" value={stats.withPhone} accent="primary" />
        <StatCard icon={Percent} label="Taux de conversion des paniers" value={Math.round(stats.rate * 10) / 10} format={(n) => formatPercent(n, 1)} accent="neutral" />
      </div>

      <Card className="glass gap-0 border-border/60 p-0">
        <CardHeader className="border-b border-border/60 p-5">
          <CardTitle className="font-display text-base">Paniers abandonnés</CardTitle>
          <CardDescription className="text-xs">
            Un panier est abandonné après 30 min sans activité. Le téléphone n’est connu que si le client l’a saisi dans la commande.
          </CardDescription>
          <div className="mt-3 flex flex-wrap gap-2">
            {FILTERS.map((f) => (
              <Button key={f.id} size="sm" variant={filter === f.id ? "default" : "outline"} onClick={() => setFilter(f.id)}>
                {f.label}
              </Button>
            ))}
          </div>
        </CardHeader>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow className="border-border/60 hover:bg-transparent">
                  {["Dernière activité", "Client", "Produits", "Total", "Source", "Action"].map((h, i) => (
                    <TableHead key={h} className={`px-4 text-xs uppercase tracking-wider text-muted-foreground ${i >= 3 && i < 5 ? "text-right" : ""}`}>
                      {h}
                    </TableHead>
                  ))}
                </TableRow>
              </TableHeader>
              <TableBody>
                {loading ? (
                  Array.from({ length: 4 }).map((_, i) => (
                    <TableRow key={i}><TableCell colSpan={6} className="p-3"><Skeleton className="h-10 w-full" /></TableCell></TableRow>
                  ))
                ) : rows.length === 0 ? (
                  <TableRow><TableCell colSpan={6} className="p-10 text-center text-sm text-muted-foreground">Aucun panier dans cette catégorie.</TableCell></TableRow>
                ) : (
                  rows.map((c) => (
                    <TableRow key={c.id} className="border-border/40 hover:bg-accent/30">
                      <TableCell className="px-4 py-3 text-xs text-muted-foreground">{ago(c.lastActivityAt)}</TableCell>
                      <TableCell className="px-4 py-3">
                        <div className="text-sm font-medium text-foreground">{c.customerName || "Visiteur anonyme"}</div>
                        <div className="text-xs text-muted-foreground">
                          {c.customerPhone ? `${c.customerPhone}${c.wilaya ? ` · ${c.wilaya}` : ""}` : "Pas de téléphone"}
                        </div>
                      </TableCell>
                      <TableCell className="px-4 py-3">
                        <div className="max-w-[320px] space-y-0.5 text-xs text-foreground">
                          {c.items.slice(0, 3).map((i) => (
                            <div key={i.productId + i.name} className="truncate">{i.quantity}× {i.name}</div>
                          ))}
                          {c.items.length > 3 && <div className="text-muted-foreground">+ {c.items.length - 3} autre(s)</div>}
                        </div>
                      </TableCell>
                      <TableCell className="px-4 py-3 text-right font-mono text-xs font-medium tabular-nums">{formatDA(c.total)}</TableCell>
                      <TableCell className="px-4 py-3 text-right text-xs text-muted-foreground">{c.utmSource ?? "direct"}</TableCell>
                      <TableCell className="px-4 py-3">
                        {c.state === "converted" ? (
                          <Badge variant="outline" className="border-primary/30 bg-primary/10 text-primary"><CheckCircle2 className="mr-1 size-3" />Commandé</Badge>
                        ) : c.state === "active" ? (
                          <Badge variant="outline" className="text-muted-foreground">En cours</Badge>
                        ) : c.customerPhone ? (
                          <div className="flex items-center gap-2">
                            <Button asChild size="sm" variant="outline" className="gap-1.5" onClick={() => !c.contactedAt && markContacted(c)}>
                              <a href={waLink(c)} target="_blank" rel="noreferrer"><MessageCircle className="size-3.5" />WhatsApp</a>
                            </Button>
                            {c.contactedAt ? (
                              <button className="flex items-center gap-1 text-[11px] text-primary" onClick={() => markContacted(c, false)} title="Annuler">
                                <Check className="size-3" />Contacté
                              </button>
                            ) : null}
                          </div>
                        ) : (
                          <span className="flex items-center gap-1 text-xs text-muted-foreground"><PhoneOff className="size-3.5" />Non joignable</span>
                        )}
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
