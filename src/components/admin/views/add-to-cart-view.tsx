"use client";

import * as React from "react";
import { ShoppingBasket, Users, Boxes, Wallet, Trash2, MessageCircle, PhoneOff } from "lucide-react";
import { toast } from "sonner";
import { api } from "@/components/admin/lib";
import { useAdminUI } from "@/lib/store/admin-ui";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { StatCard } from "@/components/admin/stat-card";
import { formatDA } from "@/lib/format";

interface Ev { id: string; productName: string; brandName: string | null; quantity: number; value: number; utmSource: string | null; utmCampaign: string | null; createdAt: string }
interface Visitor {
  sessionId: string; adds: number; lastAt: string; customerName: string | null; customerPhone: string | null;
  wilaya: string | null; state: "converted" | "abandoned" | "active" | "emptied" | "unknown";
  products: { name: string; quantity: number }[];
}
interface Data {
  visitors: Visitor[];
  events: Ev[];
  totals: { events: number; quantity: number; value: number; visitors: number };
  products: { productId: string; name: string; events: number; quantity: number; value: number }[];
  sources: { source: string; events: number }[];
}

const PERIODS = [
  { days: 1, label: "24 h" },
  { days: 7, label: "7 j" },
  { days: 30, label: "30 j" },
  { days: 90, label: "90 j" },
];

const STATE_LABEL: Record<Visitor["state"], string> = {
  converted: "A commandé", abandoned: "Panier abandonné", active: "Panier en cours", emptied: "Panier vidé", unknown: "—",
};

function waNumber(phone: string) {
  const d = phone.replace(/\D/g, "");
  return d.startsWith("213") ? d : d.startsWith("0") ? `213${d.slice(1)}` : `213${d}`;
}

function when(iso: string) {
  return new Date(iso).toLocaleString("fr-DZ", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });
}

export function AddToCartView() {
  const { refreshTick } = useAdminUI();
  const [days, setDays] = React.useState(7);
  const [data, setData] = React.useState<Data | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [tick, setTick] = React.useState(0);

  React.useEffect(() => {
    let alive = true;
    setLoading(true);
    api<Data>(`/api/admin/cart-events?days=${days}`)
      .then((r) => alive && setData(r))
      .catch((e) => toast.error("Erreur chargement des ajouts panier", { description: e.message }))
      .finally(() => alive && setLoading(false));
    return () => { alive = false; };
  }, [days, refreshTick, tick]);

  const del = async (body: object) => {
    try {
      await api("/api/admin/cart-events", { method: "DELETE", body: JSON.stringify(body) });
      setTick((t) => t + 1);
    } catch (e: any) {
      toast.error("Échec de la suppression", { description: e.message });
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap gap-2">
        {PERIODS.map((p) => (
          <Button key={p.days} size="sm" variant={days === p.days ? "default" : "outline"} onClick={() => setDays(p.days)}>{p.label}</Button>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard icon={ShoppingBasket} label="Ajouts au panier" value={data?.totals.events ?? 0} />
        <StatCard icon={Boxes} label="Unités ajoutées" value={data?.totals.quantity ?? 0} accent="neutral" />
        <StatCard icon={Users} label="Visiteurs distincts" value={data?.totals.visitors ?? 0} accent="neutral" />
        <StatCard icon={Wallet} label="Valeur ajoutée" value={data?.totals.value ?? 0} format={formatDA} />
      </div>

      <Card className="glass gap-0 border-border/60 p-0">
        <CardHeader className="border-b border-border/60 p-5">
          <CardTitle className="font-display text-base">Qui a ajouté au panier ?</CardTitle>
          <CardDescription className="text-xs">
            Le nom et le téléphone ne sont connus que si le visiteur les a saisis dans le formulaire de commande. Sinon : visiteur anonyme.
          </CardDescription>
        </CardHeader>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow className="border-border/60 hover:bg-transparent">
                  {["Dernier ajout", "Client", "Produits ajoutés", "Ajouts", "Statut", "Contact"].map((h) => (
                    <TableHead key={h} className="px-4 text-xs uppercase tracking-wider text-muted-foreground">{h}</TableHead>
                  ))}
                </TableRow>
              </TableHeader>
              <TableBody>
                {loading ? (
                  <TableRow><TableCell colSpan={6} className="p-3"><Skeleton className="h-10 w-full" /></TableCell></TableRow>
                ) : !data?.visitors.length ? (
                  <TableRow><TableCell colSpan={6} className="p-10 text-center text-sm text-muted-foreground">Aucun visiteur sur cette période.</TableCell></TableRow>
                ) : (
                  data.visitors.map((v) => (
                    <TableRow key={v.sessionId} className="border-border/40 hover:bg-accent/30">
                      <TableCell className="px-4 py-3 text-xs text-muted-foreground">{when(v.lastAt)}</TableCell>
                      <TableCell className="px-4 py-3">
                        <div className="text-sm font-medium">{v.customerName || "Visiteur anonyme"}</div>
                        <div className="text-xs text-muted-foreground">
                          {v.customerPhone ? `${v.customerPhone}${v.wilaya ? ` · ${v.wilaya}` : ""}` : `#${v.sessionId.slice(0, 6)}`}
                        </div>
                      </TableCell>
                      <TableCell className="px-4 py-3">
                        <div className="max-w-[320px] space-y-0.5 text-xs">
                          {v.products.slice(0, 3).map((p) => <div key={p.name} className="truncate">{p.quantity}× {p.name}</div>)}
                          {v.products.length > 3 && <div className="text-muted-foreground">+ {v.products.length - 3} autre(s)</div>}
                        </div>
                      </TableCell>
                      <TableCell className="px-4 py-3 font-mono text-xs tabular-nums">{v.adds}</TableCell>
                      <TableCell className="px-4 py-3">
                        <Badge variant="outline" className={v.state === "converted" ? "border-primary/30 bg-primary/10 text-primary" : "text-muted-foreground"}>{STATE_LABEL[v.state]}</Badge>
                      </TableCell>
                      <TableCell className="px-4 py-3">
                        {v.customerPhone ? (
                          <Button asChild size="sm" variant="outline" className="gap-1.5">
                            <a href={`https://wa.me/${waNumber(v.customerPhone)}`} target="_blank" rel="noreferrer"><MessageCircle className="size-3.5" />WhatsApp</a>
                          </Button>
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

      <div className="grid gap-5 xl:grid-cols-3">
        <Card className="glass gap-0 border-border/60 p-0 xl:col-span-2">
          <CardHeader className="border-b border-border/60 p-5">
            <CardTitle className="font-display text-base">Par produit</CardTitle>
            <CardDescription className="text-xs">Produits les plus ajoutés au panier sur la période.</CardDescription>
          </CardHeader>
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow className="border-border/60 hover:bg-transparent">
                  <TableHead className="px-4 text-xs uppercase tracking-wider text-muted-foreground">Produit</TableHead>
                  <TableHead className="px-4 text-right text-xs uppercase tracking-wider text-muted-foreground">Ajouts</TableHead>
                  <TableHead className="px-4 text-right text-xs uppercase tracking-wider text-muted-foreground">Unités</TableHead>
                  <TableHead className="px-4 text-right text-xs uppercase tracking-wider text-muted-foreground">Valeur</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {loading ? (
                  <TableRow><TableCell colSpan={4} className="p-3"><Skeleton className="h-10 w-full" /></TableCell></TableRow>
                ) : !data?.products.length ? (
                  <TableRow><TableCell colSpan={4} className="p-10 text-center text-sm text-muted-foreground">Aucun ajout au panier sur cette période.</TableCell></TableRow>
                ) : (
                  data.products.map((p) => (
                    <TableRow key={p.productId} className="border-border/40 hover:bg-accent/30">
                      <TableCell className="max-w-[320px] truncate px-4 py-3 text-sm">{p.name}</TableCell>
                      <TableCell className="px-4 py-3 text-right font-mono text-xs tabular-nums">{p.events}</TableCell>
                      <TableCell className="px-4 py-3 text-right font-mono text-xs tabular-nums">{p.quantity}</TableCell>
                      <TableCell className="px-4 py-3 text-right font-mono text-xs tabular-nums">{formatDA(p.value)}</TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </CardContent>
        </Card>

        <Card className="glass gap-0 border-border/60 p-0">
          <CardHeader className="border-b border-border/60 p-5">
            <CardTitle className="font-display text-base">Par source</CardTitle>
            <CardDescription className="text-xs">utm_source de la visite (direct si aucune).</CardDescription>
          </CardHeader>
          <CardContent className="space-y-2 p-5">
            {(data?.sources ?? []).map((s) => (
              <div key={s.source} className="flex items-center justify-between text-sm">
                <span className="text-foreground">{s.source}</span>
                <span className="font-mono text-xs tabular-nums text-muted-foreground">{s.events}</span>
              </div>
            ))}
            {!loading && !data?.sources.length && <p className="text-sm text-muted-foreground">—</p>}
          </CardContent>
        </Card>
      </div>

      <Card className="glass gap-0 border-border/60 p-0">
        <CardHeader className="flex-row items-start justify-between gap-3 border-b border-border/60 p-5">
          <div>
            <CardTitle className="font-display text-base">Derniers ajouts</CardTitle>
            <CardDescription className="text-xs">200 derniers événements. Chaque ligne peut être supprimée.</CardDescription>
          </div>
          <AlertDialog>
            <AlertDialogTrigger asChild>
              <Button size="sm" variant="outline" className="gap-1.5" disabled={!data?.totals.events}><Trash2 className="size-3.5" />Tout effacer</Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>Effacer tout l’historique des ajouts panier ?</AlertDialogTitle>
                <AlertDialogDescription>Cette action est définitive. Les données Meta ne sont pas affectées.</AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Annuler</AlertDialogCancel>
                <AlertDialogAction onClick={() => del({ all: true })}>Effacer</AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </CardHeader>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow className="border-border/60 hover:bg-transparent">
                  {["Date", "Produit", "Qté", "Valeur", "Source", ""].map((h) => (
                    <TableHead key={h} className="px-4 text-xs uppercase tracking-wider text-muted-foreground">{h}</TableHead>
                  ))}
                </TableRow>
              </TableHeader>
              <TableBody>
                {(data?.events ?? []).map((e) => (
                  <TableRow key={e.id} className="border-border/40 hover:bg-accent/30">
                    <TableCell className="px-4 py-2.5 text-xs text-muted-foreground">{when(e.createdAt)}</TableCell>
                    <TableCell className="max-w-[320px] truncate px-4 py-2.5 text-sm">{e.productName}</TableCell>
                    <TableCell className="px-4 py-2.5 font-mono text-xs tabular-nums">{e.quantity}</TableCell>
                    <TableCell className="px-4 py-2.5 font-mono text-xs tabular-nums">{formatDA(e.value)}</TableCell>
                    <TableCell className="px-4 py-2.5 text-xs text-muted-foreground">{e.utmSource ?? "direct"}{e.utmCampaign ? ` · ${e.utmCampaign}` : ""}</TableCell>
                    <TableCell className="px-4 py-2.5 text-right">
                      <Button size="icon" variant="ghost" className="size-7" aria-label="Supprimer" onClick={() => del({ id: e.id })}><Trash2 className="size-3.5" /></Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
