"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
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

export function CatalogReviewView() {
  const { refreshTick, refresh } = useAdminUI();
  const [products, setProducts] = useState<Candidate[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("draft");
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [selected, setSelected] = useState<Candidate | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [acknowledge, setAcknowledge] = useState(false);
  useEffect(() => {
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setLoading(true);
      try {
        const [response, categoryResponse] = await Promise.all([
          fetch(`/api/admin/catalog?${new URLSearchParams({ q: query, status, page: String(page) })}`, { signal: controller.signal }),
          fetch('/api/categories', { signal: controller.signal }),
        ]);
        const data = await response.json();
        if (!response.ok) throw new Error(data.error);
        setProducts(data.products); setTotal(data.total);
        setCategories((await categoryResponse.json()).categories ?? []);
      } catch (error: any) { if (error.name !== "AbortError") toast.error(error.message); }
      finally { if (!controller.signal.aborted) setLoading(false); }
    }, 200);
    return () => { clearTimeout(timer); controller.abort(); };
  }, [query, page, status, refreshTick]);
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
      const response = await fetch(`/api/admin/catalog/${selected.id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...selected, publicationStatus, acknowledgeReview: acknowledge, lots: selected.lots.map(lot => ({ ...lot, expiresAt: lot.expiresAt?.slice(0, 10) || null })) }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error);
      toast.success(publicationStatus === "published" ? "Produit publié : les lots activés sont proposés aux clients." : "Révision enregistrée.");
      setSelected(null); refresh();
    } catch (error: any) { toast.error(error.message); }
    finally { setSaving(false); }
  }
  return <div className="space-y-5">
    <p className="rounded-xl border bg-muted/30 p-4 text-sm">Les imports arrivent en brouillon. Activez les lots vérifiés, puis publiez le produit. Les clients choisissent un lot selon sa date et son prix. Les coûts d’achat et les lignes sources restent privés.</p>
    <div className="flex flex-wrap gap-3">
      <Input aria-label="Rechercher un produit importé" placeholder="Rechercher un produit importé…" value={query} onChange={e => { setQuery(e.target.value); setPage(1); }} className="max-w-md" />
      <select aria-label="Statut de publication" value={status} onChange={e => { setStatus(e.target.value); setPage(1); }} className="rounded-md border bg-background px-3"><option value="draft">Brouillons</option><option value="published">Publiés</option><option value="archived">Archivés</option><option value="all">Tous</option></select>
      <span className="self-center text-sm">{total} produits</span>
    </div>
    {loading ? <p>Chargement…</p> : !products.length ? <p>Aucun produit importé dans cette vue.</p> : <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">{products.map(product => <button key={product.id} onClick={() => { setSelected(structuredClone(product)); setAcknowledge(false); }} className="rounded-xl border bg-card p-4 text-left hover:border-primary">
      <span className="block font-semibold">{product.name}</span><span className="mt-2 block text-sm text-muted-foreground">{product.lots.length} lots · {product.lots.reduce((n, l) => n + l.quantity, 0)} unités · {product.publicationStatus === "published" ? "Publié" : product.publicationStatus === "archived" ? "Archivé" : "Brouillon"}</span>
      <span className="mt-1 block text-xs text-muted-foreground">{(product.reviewFlags ?? []).map(flag => flagLabels[flag] ?? flag).join(" · ")}</span>
    </button>)}</div>}
    <div className="flex gap-3"><Button variant="outline" disabled={page === 1} onClick={() => setPage(p => p-1)}>Précédent</Button><span className="self-center text-sm">Page {page} / {Math.max(1, Math.ceil(total / 25))}</span><Button variant="outline" disabled={page*25 >= total} onClick={() => setPage(p => p+1)}>Suivant</Button></div>
    {selected && <section aria-label="Révision du produit" className="space-y-4 rounded-2xl border bg-card p-4 sm:p-6">
      <div className="flex items-center justify-between gap-3"><h2 className="text-xl font-semibold">Réviser les lots</h2><Button variant="ghost" onClick={() => setSelected(null)} disabled={saving || uploading}>Fermer</Button></div>
      <label className="block text-sm">Nom du produit<Input value={selected.name} onChange={e => setSelected({ ...selected, name: e.target.value })} /></label>
      <label className="block text-sm">Catégorie<select className="mt-1 block w-full rounded-md border bg-background p-2" value={selected.categoryId} onChange={e => setSelected({ ...selected, categoryId: e.target.value })}>{categories.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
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
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={lot.isEnabled} onChange={e => updateLot(lot.id, { isEnabled: e.target.checked })} />Proposer ce lot à la vente après publication</label>
        <details className="text-xs"><summary className="cursor-pointer">Voir les {lot.sourceData.rows.length} lignes sources (données d’origine)</summary><ul className="mt-2 space-y-1">{lot.sourceData.rows.map((row, index) => <li key={index}>{row.source.file} · {row.source.sheet} · ligne {row.source.row} · quantité {row.quantity}</li>)}</ul></details>
      </fieldset>)}
      <label className="flex items-start gap-2 text-sm"><input type="checkbox" checked={acknowledge} onChange={e => setAcknowledge(e.target.checked)} className="mt-1" />J’ai vérifié les quantités regroupées, les prix, les dates et les signalements des lots activés.</label>
      <div className="flex flex-wrap gap-3"><Button disabled={saving || uploading} variant="outline" onClick={() => save("draft")}>Enregistrer en brouillon</Button><Button disabled={saving || uploading || !acknowledge} onClick={() => save("published")}>Publier les lots activés</Button><Button disabled={saving || uploading} variant="outline" onClick={() => save("archived")}>Archiver</Button></div>
    </section>}
  </div>;
}
