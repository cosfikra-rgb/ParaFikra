"use client";

import * as React from "react";
import {
  Ticket,
  Truck,
  Plus,
  Pencil,
  Trash2,
  Loader2,
  Power,
  BadgePercent,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { toast } from "sonner";
import { api } from "@/components/admin/lib";
import { useAdminUI } from "@/lib/store/admin-ui";
import { formatDA } from "@/lib/format";

interface ShippingOffer {
  id: string;
  name: string;
  minSubtotal: number;
  wilaya: string;
  active: boolean;
}

interface Coupon {
  id: string;
  code: string;
  type: string;
  value: number;
  active: boolean;
  expiresAt: string | null;
  usageLimit: number | null;
  usedCount: number;
}

export function PromosView() {
  const { refreshTick, refresh } = useAdminUI();
  const [offers, setOffers] = React.useState<ShippingOffer[]>([]);
  const [coupons, setCoupons] = React.useState<Coupon[]>([]);
  const [loading, setLoading] = React.useState(true);

  const [offerDialog, setOfferDialog] = React.useState(false);
  const [editingOffer, setEditingOffer] = React.useState<ShippingOffer | null>(null);
  const [offerForm, setOfferForm] = React.useState({ name: "", minSubtotal: "6000", wilaya: "ALL", active: true });
  const [savingOffer, setSavingOffer] = React.useState(false);

  const [couponDialog, setCouponDialog] = React.useState(false);
  const [editingCoupon, setEditingCoupon] = React.useState<Coupon | null>(null);
  const [couponForm, setCouponForm] = React.useState({ code: "", type: "percent", value: "10", active: true, expiresAt: "", usageLimit: "" });
  const [savingCoupon, setSavingCoupon] = React.useState(false);

  const load = React.useCallback(async () => {
    setLoading(true);
    try {
      const [o, c] = await Promise.all([
        api<{ offers: ShippingOffer[] }>("/api/shipping-offers", undefined, { ttl: 10_000 }),
        api<{ coupons: Coupon[] }>("/api/coupons", undefined, { ttl: 10_000 }),
      ]);
      setOffers(o.offers);
      setCoupons(c.coupons);
    } catch (e: any) {
      toast.error("Erreur chargement promos", { description: e.message });
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    load();
  }, [load, refreshTick]);

  // ── Offers ──
  const openOffer = (o?: ShippingOffer) => {
    setEditingOffer(o ?? null);
    setOfferForm(
      o
        ? { name: o.name, minSubtotal: String(o.minSubtotal), wilaya: o.wilaya, active: o.active }
        : { name: "", minSubtotal: "6000", wilaya: "ALL", active: true },
    );
    setOfferDialog(true);
  };

  const saveOffer = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingOffer(true);
    try {
      const payload = {
        ...offerForm,
        minSubtotal: Number(offerForm.minSubtotal),
        wilaya: offerForm.wilaya.trim() || "ALL",
      };
      if (editingOffer) {
        await api("/api/shipping-offers", { method: "PATCH", body: JSON.stringify({ id: editingOffer.id, ...payload }) });
        toast.success("Offre mise à jour");
      } else {
        await api("/api/shipping-offers", { method: "POST", body: JSON.stringify(payload) });
        toast.success("Offre créée — active immédiatement en boutique");
      }
      setOfferDialog(false);
      load();
      refresh();
    } catch (err: any) {
      toast.error("Échec", { description: err.message });
    } finally {
      setSavingOffer(false);
    }
  };

  const toggleOffer = async (o: ShippingOffer) => {
    try {
      await api("/api/shipping-offers", { method: "PATCH", body: JSON.stringify({ id: o.id, active: !o.active }) });
      toast.success(o.active ? "Offre désactivée — plus de livraison offerte" : "Offre activée");
      load();
      refresh();
    } catch (e: any) {
      toast.error("Échec", { description: e.message });
    }
  };

  const deleteOffer = async (o: ShippingOffer) => {
    if (!confirm(`Supprimer « ${o.name} » ?`)) return;
    try {
      await api(`/api/shipping-offers?id=${o.id}`, { method: "DELETE" });
      toast.success("Offre supprimée");
      load();
      refresh();
    } catch (e: any) {
      toast.error("Échec", { description: e.message });
    }
  };

  // ── Coupons ──
  const openCoupon = (c?: Coupon) => {
    setEditingCoupon(c ?? null);
    setCouponForm(
      c
        ? { code: c.code, type: c.type, value: String(c.value), active: c.active, expiresAt: c.expiresAt?.slice(0, 10) ?? "", usageLimit: c.usageLimit != null ? String(c.usageLimit) : "" }
        : { code: "", type: "percent", value: "10", active: true, expiresAt: "", usageLimit: "" },
    );
    setCouponDialog(true);
  };

  const saveCoupon = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingCoupon(true);
    try {
      const payload = { ...couponForm, value: Number(couponForm.value) };
      if (editingCoupon) {
        await api("/api/coupons", { method: "PATCH", body: JSON.stringify({ id: editingCoupon.id, ...payload }) });
        toast.success("Code mis à jour");
      } else {
        await api("/api/coupons", { method: "POST", body: JSON.stringify(payload) });
        toast.success("Code créé");
      }
      setCouponDialog(false);
      load();
      refresh();
    } catch (err: any) {
      toast.error("Échec", { description: err.message });
    } finally {
      setSavingCoupon(false);
    }
  };

  const toggleCoupon = async (c: Coupon) => {
    try {
      await api("/api/coupons", { method: "PATCH", body: JSON.stringify({ id: c.id, active: !c.active }) });
      toast.success(c.active ? "Code désactivé" : "Code activé");
      load();
      refresh();
    } catch (e: any) {
      toast.error("Échec", { description: e.message });
    }
  };

  const deleteCoupon = async (c: Coupon) => {
    if (!confirm(`Supprimer le code ${c.code} ?`)) return;
    try {
      await api(`/api/coupons?id=${c.id}`, { method: "DELETE" });
      toast.success("Code supprimé");
      load();
      refresh();
    } catch (e: any) {
      toast.error("Échec", { description: e.message });
    }
  };

  return (
    <div className="space-y-5">
      {/* ── Free shipping offers ── */}
      <Card className="glass gap-0 border-border/60 p-0">
        <CardHeader className="flex-row items-center gap-3 border-b border-border/60 p-5">
          <div className="flex size-10 items-center justify-center rounded-xl bg-primary/10 text-primary">
            <Truck className="size-5" />
          </div>
          <div className="flex-1">
            <CardTitle className="font-display text-base">Livraison offerte</CardTitle>
            <CardDescription className="text-xs">
              Ces offres s&apos;appliquent automatiquement quand le panier atteint le seuil. Désactivez tout pour ne jamais offrir la livraison.
            </CardDescription>
          </div>
          <Button onClick={() => openOffer()} className="bg-[#073570] text-white hover:bg-[#144981]">
            <Plus className="size-4" /> Nouvelle offre
          </Button>
        </CardHeader>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow className="border-border/60 hover:bg-transparent">
                  <TableHead className="px-4">Offre</TableHead>
                  <TableHead className="px-4 text-right">Seuil panier</TableHead>
                  <TableHead className="px-4">Wilaya</TableHead>
                  <TableHead className="px-4">Statut</TableHead>
                  <TableHead className="px-4 text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {loading ? (
                  <TableRow><TableCell colSpan={5} className="p-3"><Skeleton className="h-10 w-full" /></TableCell></TableRow>
                ) : offers.length === 0 ? (
                  <TableRow><TableCell colSpan={5} className="p-10 text-center text-sm text-muted-foreground">
                    Aucune offre — la livraison est toujours payante. Créez une offre pour l&apos;activer ponctuellement.
                  </TableCell></TableRow>
                ) : (
                  offers.map((o) => (
                    <TableRow key={o.id} className="border-border/40">
                      <TableCell className="px-4 py-3 font-medium text-foreground">{o.name}</TableCell>
                      <TableCell className="px-4 py-3 text-right font-mono tabular-nums">{formatDA(o.minSubtotal)}</TableCell>
                      <TableCell className="px-4 py-3">
                        <Badge variant="outline" className="text-[10px]">{o.wilaya === "ALL" ? "Toutes wilayas" : o.wilaya}</Badge>
                      </TableCell>
                      <TableCell className="px-4 py-3">
                        <Badge variant="outline" className={o.active ? "border-primary/30 bg-primary/10 text-primary text-[10px]" : "text-[10px] text-muted-foreground"}>
                          {o.active ? "Active" : "Inactive"}
                        </Badge>
                      </TableCell>
                      <TableCell className="px-4 py-3">
                        <div className="flex justify-end gap-1">
                          <Button variant="ghost" size="sm" className="h-8 text-xs" onClick={() => toggleOffer(o)}>
                            <Power className="size-3.5" /> {o.active ? "Désactiver" : "Activer"}
                          </Button>
                          <Button variant="ghost" size="sm" className="h-8 text-xs" onClick={() => openOffer(o)}>
                            <Pencil className="size-3.5" />
                          </Button>
                          <Button variant="ghost" size="sm" className="h-8 text-xs text-dz-red" onClick={() => deleteOffer(o)}>
                            <Trash2 className="size-3.5" />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>

      {/* ── Coupons ── */}
      <Card className="glass gap-0 border-border/60 p-0">
        <CardHeader className="flex-row items-center gap-3 border-b border-border/60 p-5">
          <div className="flex size-10 items-center justify-center rounded-xl bg-amber-500/10 text-amber-600">
            <BadgePercent className="size-5" />
          </div>
          <div className="flex-1">
            <CardTitle className="font-display text-base">Codes promo</CardTitle>
            <CardDescription className="text-xs">
              Validés en boutique au moment du paiement, re-vérifiés côté serveur à la commande.
            </CardDescription>
          </div>
          <Button onClick={() => openCoupon()} className="bg-[#073570] text-white hover:bg-[#144981]">
            <Plus className="size-4" /> Nouveau code
          </Button>
        </CardHeader>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow className="border-border/60 hover:bg-transparent">
                  <TableHead className="px-4">Code</TableHead>
                  <TableHead className="px-4">Réduction</TableHead>
                  <TableHead className="px-4 text-right">Utilisations</TableHead>
                  <TableHead className="px-4">Expire</TableHead>
                  <TableHead className="px-4">Statut</TableHead>
                  <TableHead className="px-4 text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {loading ? (
                  <TableRow><TableCell colSpan={6} className="p-3"><Skeleton className="h-10 w-full" /></TableCell></TableRow>
                ) : coupons.length === 0 ? (
                  <TableRow><TableCell colSpan={6} className="p-10 text-center text-sm text-muted-foreground">Aucun code promo.</TableCell></TableRow>
                ) : (
                  coupons.map((c) => (
                    <TableRow key={c.id} className="border-border/40">
                      <TableCell className="px-4 py-3">
                        <span className="flex items-center gap-1.5 font-mono text-xs font-semibold"><Ticket className="size-3.5 text-muted-foreground" />{c.code}</span>
                      </TableCell>
                      <TableCell className="px-4 py-3 text-sm">{c.type === "percent" ? `−${c.value}%` : `−${formatDA(c.value)}`}</TableCell>
                      <TableCell className="px-4 py-3 text-right font-mono text-xs tabular-nums">
                        {c.usedCount}{c.usageLimit != null ? ` / ${c.usageLimit}` : ""}
                      </TableCell>
                      <TableCell className="px-4 py-3 text-xs text-muted-foreground">
                        {c.expiresAt ? new Date(c.expiresAt).toLocaleDateString("fr-DZ") : "—"}
                      </TableCell>
                      <TableCell className="px-4 py-3">
                        <Badge variant="outline" className={c.active ? "border-primary/30 bg-primary/10 text-primary text-[10px]" : "text-[10px] text-muted-foreground"}>
                          {c.active ? "Actif" : "Inactif"}
                        </Badge>
                      </TableCell>
                      <TableCell className="px-4 py-3">
                        <div className="flex justify-end gap-1">
                          <Button variant="ghost" size="sm" className="h-8 text-xs" onClick={() => toggleCoupon(c)}>
                            <Power className="size-3.5" /> {c.active ? "Désactiver" : "Activer"}
                          </Button>
                          <Button variant="ghost" size="sm" className="h-8 text-xs" onClick={() => openCoupon(c)}>
                            <Pencil className="size-3.5" />
                          </Button>
                          <Button variant="ghost" size="sm" className="h-8 text-xs text-dz-red" onClick={() => deleteCoupon(c)}>
                            <Trash2 className="size-3.5" />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>

      {/* Offer dialog */}
      <Dialog open={offerDialog} onOpenChange={setOfferDialog}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{editingOffer ? "Modifier l'offre" : "Nouvelle offre de livraison offerte"}</DialogTitle>
            <DialogDescription>Active immédiatement en boutique après enregistrement.</DialogDescription>
          </DialogHeader>
          <form onSubmit={saveOffer} className="space-y-3">
            <div className="space-y-1.5">
              <Label className="text-xs">Nom (visible en interne)</Label>
              <Input required value={offerForm.name} onChange={(e) => setOfferForm({ ...offerForm, name: e.target.value })} placeholder="Ex. Livraison offerte Alger dès 6 000 DA" />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label className="text-xs">Seuil panier (DA)</Label>
                <Input required type="number" min={0} value={offerForm.minSubtotal} onChange={(e) => setOfferForm({ ...offerForm, minSubtotal: e.target.value })} />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs">Wilaya (ALL = toutes)</Label>
                <Input value={offerForm.wilaya} onChange={(e) => setOfferForm({ ...offerForm, wilaya: e.target.value.toUpperCase() })} placeholder="ALL ou Alger" />
              </div>
            </div>
            <div className="flex items-center justify-between rounded-lg border border-border/60 p-3">
              <span className="text-sm">Offre active</span>
              <Switch checked={offerForm.active} onCheckedChange={(v) => setOfferForm({ ...offerForm, active: v })} />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setOfferDialog(false)}>Annuler</Button>
              <Button type="submit" disabled={savingOffer} className="bg-[#073570] text-white hover:bg-[#144981]">
                {savingOffer && <Loader2 className="size-4 animate-spin" />} Enregistrer
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Coupon dialog */}
      <Dialog open={couponDialog} onOpenChange={setCouponDialog}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{editingCoupon ? "Modifier le code" : "Nouveau code promo"}</DialogTitle>
            <DialogDescription>Le code est insensible à la casse en boutique.</DialogDescription>
          </DialogHeader>
          <form onSubmit={saveCoupon} className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label className="text-xs">Code</Label>
                <Input required value={couponForm.code} onChange={(e) => setCouponForm({ ...couponForm, code: e.target.value.toUpperCase() })} placeholder="RAMADAN15" className="font-mono" />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs">Type</Label>
                <Select value={couponForm.type} onValueChange={(v) => setCouponForm({ ...couponForm, type: v })}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="percent">Pourcentage (%)</SelectItem>
                    <SelectItem value="fixed">Montant fixe (DA)</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label className="text-xs">Valeur</Label>
                <Input required type="number" min={0} value={couponForm.value} onChange={(e) => setCouponForm({ ...couponForm, value: e.target.value })} />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs">Limite d&apos;utilisations</Label>
                <Input type="number" min={0} value={couponForm.usageLimit} onChange={(e) => setCouponForm({ ...couponForm, usageLimit: e.target.value })} placeholder="Illimité" />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">Expire le (optionnel)</Label>
              <Input type="date" value={couponForm.expiresAt} onChange={(e) => setCouponForm({ ...couponForm, expiresAt: e.target.value })} />
            </div>
            <div className="flex items-center justify-between rounded-lg border border-border/60 p-3">
              <span className="text-sm">Code actif</span>
              <Switch checked={couponForm.active} onCheckedChange={(v) => setCouponForm({ ...couponForm, active: v })} />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setCouponDialog(false)}>Annuler</Button>
              <Button type="submit" disabled={savingCoupon} className="bg-[#073570] text-white hover:bg-[#144981]">
                {savingCoupon && <Loader2 className="size-4 animate-spin" />} Enregistrer
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
