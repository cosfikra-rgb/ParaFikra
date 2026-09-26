"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { useAdminUI } from "@/lib/store/admin-ui";
import type { Category } from "@/lib/types";

const flagLabels: Record<string, string> = {
  expiry_missing: "Péremption non renseignée", expired: "Date dépassée", expiry_placeholder: "Date lointaine à vérifier",
  lot_number_missing_or_placeholder: "Numéro de lot à vérifier", zero_price: "Prix nul", blocked_in_source: "Bloqué dans la source",
  source_stock_conflict: "Rupture signalée malgré le stock", source_restriction_to_verify: "Classification source à vérifier",
  merged_rows_confirm_stock: "Quantités regroupées : confirmer le total", category_conflict: "Catégorie à confirmer",
  no_image: "Aucune photo fournie", image_file_missing: "Photo introuvable", image_too_large: "Photo trop volumineuse",
};
type Lot = { id: string; label: string; lotNumber: string | null; barcode: string | null; expiresAt: string | null; quantity: number; price: number; costPrice: number; isEnabled: boolean; updatedAt: string; reviewFlags: string[]; sourceData: { rows: { quantity: number; source: { file: string; sheet: string; row: number } }[] } };
type Candidate = { id: string; name: string; description: string; publicationStatus: string; categoryId: string; reviewFlags: string[]; images: { url: string }[]; lots: Lot[] };

export function LotProductFormDialog() {
  const { selectedLotProductId, closeLotProductEdit, refresh } = useAdminUI();
  const [categories, setCategories] = useState<Category[]>([]);
  const [selected, setSelected] = useState<Candidate | null>(null);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  useEffect(() => {
    if (!selectedLotProductId) return;
    const controller = new AbortController();
    async function load() {
      try {
        const [response, categoryResponse] = await Promise.all([
          fetch(`/api/admin/products/${selectedLotProductId}`, { signal: controller.signal }),
          fetch('/api/categories', { signal: controller.signal }),
        ]);
        const data = await response.json();
        if (!response.ok) throw new Error(data.error);
        if (!controller.signal.aborted) {
          setSelected(data.product);
          setCategories((await categoryResponse.json()).categories ?? []);
        }
      } catch (error: any) { if (error.name !== "AbortError") toast.error(error.message); }
    }
    void load();
    return () => controller.abort();
  }, [selectedLotProductId]);
  const close = () => { if (!saving && !uploading) { closeLotProductEdit(); setSelected(null); } };
  const updateLot = (id: string, patch: Partial<Lot>) => setSelected(current => current ? { ...current, lots: current.lots.map(lot => lot.id === id ? { ...lot, ...patch } : lot) } : current);
  async function uploadPhotos(files: FileList | null) {
    if (!files?.length || !selected) return;
    const productId = selected.id;
    if (selected.images.length + files.length > 8) { toast.error("Maximum 8 photos par produit"); return; }
    setUploading(true);
    try {
      const form = new FormData(); Array.from(files).forEach(file => form.append("files", file));
      const response = await fetch("/api/upload", { method: "POST", body: form });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error);
      setSelected(current => current?.id === productId ? { ...current, images: [...current.images, ...data.urls.map((url: string) => ({ url }))] } : current);
    } catch (error: any) { toast.error(error.message); }
    finally { setUploading(false); }
  }
  async function save(publicationStatus: string) {
    if (!selected) return;
    setSaving(true);
    try {
      const response = await fetch(`/api/admin/catalog/${selected.id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...selected, publicationStatus, lots: selected.lots.map(lot => ({ ...lot, expiresAt: lot.expiresAt?.slice(0, 10) || null })) }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error);
      toast.success("Produit enregistré.");
      setSelected(null); closeLotProductEdit(); refresh();
    } catch (error: any) { toast.error(error.message); }
    finally { setSaving(false); }
  }
  return <Dialog open={!!selectedLotProductId} onOpenChange={open => { if (!open) close(); }}>
    <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-5xl">
      <DialogHeader><DialogTitle>Modifier le produit</DialogTitle><DialogDescription>Modifiez le produit, les prix et le stock de ses lots.</DialogDescription></DialogHeader>
      {!selected || selected.id !== selectedLotProductId ? <p>Chargement…</p> : <section className="space-y-4">
      <label className="block text-sm">Nom du produit<Input value={selected.name} onChange={e => setSelected({ ...selected, name: e.target.value })} /></label>
      <label className="block text-sm">Catégorie<select className="mt-1 block w-full rounded-md border bg-background p-2" value={selected.categoryId} onChange={e => setSelected({ ...selected, categoryId: e.target.value })}>{categories.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
      <label className="block text-sm">Visibilité<select className="mt-1 block w-full rounded-md border bg-background p-2" value={selected.publicationStatus} onChange={e => setSelected({ ...selected, publicationStatus: e.target.value })}><option value="published">Publié</option><option value="draft">Brouillon</option><option value="archived">Archivé</option></select></label>
      <label className="block text-sm">Description (facultative)<textarea className="mt-1 min-h-20 w-full rounded-md border p-2" value={selected.description} onChange={e => setSelected({ ...selected, description: e.target.value })} /></label>
      {selected.images.length ? <div className="flex flex-wrap gap-2">{selected.images.map(image => <div key={image.url}><img src={image.url} alt={selected.name} className="size-24 rounded-lg border object-contain" /><button className="mt-1 text-xs underline" onClick={() => setSelected({ ...selected, images: selected.images.filter(i => i.url !== image.url) })}>Retirer</button></div>)}</div> : <p className="text-sm text-muted-foreground">Aucune photo. La boutique affichera un visuel neutre.</p>}
      <label className="block text-sm">Ajouter des photos (facultatif)<input type="file" accept="image/*" multiple disabled={uploading || saving} onChange={e => uploadPhotos(e.target.files)} className="mt-1 block w-full" /></label>
      {selected.lots.map(lot => <fieldset key={lot.id} className="space-y-3 rounded-xl border p-4">
        <legend className="px-2 font-semibold">{lot.label}</legend>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <label className="text-sm">Libellé visible<Input value={lot.label} onChange={e => updateLot(lot.id, { label: e.target.value })} /></label>
          <label className="text-sm">Prix de vente (DA)<Input type="number" min="0" step="0.01" value={lot.price} onChange={e => updateLot(lot.id, { price: Number(e.target.value) })} /></label>
          <label className="text-sm">Quantité<Input type="number" min="0" step="1" value={lot.quantity} onChange={e => updateLot(lot.id, { quantity: Number(e.target.value) })} /></label>
          <label className="text-sm">Péremption<Input type="date" value={lot.expiresAt?.slice(0,10) ?? ""} onChange={e => updateLot(lot.id, { expiresAt: e.target.value || null })} /></label>
        </div>
        <p className="text-xs text-muted-foreground">Achat : {lot.costPrice} DA · Code lot : {lot.barcode ?? "Non renseigné"}</p>
        <p className="text-sm text-amber-700">{(lot.reviewFlags ?? []).map(flag => flagLabels[flag] ?? flag).join(" · ")}</p>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={lot.isEnabled} onChange={e => updateLot(lot.id, { isEnabled: e.target.checked })} />Disponible à la vente</label>
        <details className="text-xs"><summary className="cursor-pointer">Voir les {lot.sourceData.rows.length} lignes sources (données d’origine)</summary><ul className="mt-2 space-y-1">{lot.sourceData.rows.map((row, index) => <li key={index}>{row.source.file} · {row.source.sheet} · ligne {row.source.row} · quantité {row.quantity}</li>)}</ul></details>
      </fieldset>)}
      <div className="flex flex-wrap gap-3"><Button disabled={saving || uploading} onClick={() => save(selected.publicationStatus)}>Enregistrer</Button><Button disabled={saving || uploading} variant="outline" onClick={close}>Annuler</Button></div>
    </section>}
    </DialogContent>
  </Dialog>;
}
