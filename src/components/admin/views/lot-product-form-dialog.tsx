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
type VariantOption = { name: string; stock: number };
type Candidate = {
  id: string; name: string; codeProduit: string | null; brand: string | null;
  description: string; longDescription: string | null; ingredients: string | null; usage: string | null;
  compareAtPrice: number | null; costPrice: number; landingPageImage: string | null;
  isFeatured: boolean; isBestseller: boolean; isNew: boolean;
  publicationStatus: string; categoryId: string; reviewFlags: string[];
  images: { url: string }[];
  inventory: { lowStockThreshold: number } | null;
  brands: VariantOption[]; colors: { name: string; hex: string; stock: number }[];
  sizes: VariantOption[]; variantGroups: { name: string; options: VariantOption[] }[];
  lots: Lot[];
};

let newLotSeq = 0;

export function LotProductFormDialog() {
  const { selectedLotProductId, closeLotProductEdit, refresh } = useAdminUI();
  const [categories, setCategories] = useState<Category[]>([]);
  const [selected, setSelected] = useState<Candidate | null>(null);
  const [emptyLotIds, setEmptyLotIds] = useState<Set<string>>(new Set());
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
          const p = data.product;
          setEmptyLotIds(new Set((p.lots ?? []).filter((l: Lot) => l.quantity === 0).map((l: Lot) => l.id)));
          setSelected({
            ...p,
            brands: (p.brands ?? []).map((b: any) => ({ name: b.name, stock: b.stock ?? 0 })),
            colors: (p.colors ?? []).map((c: any) => ({ name: c.name, hex: c.hex, stock: c.stock ?? 0 })),
            sizes: (p.sizes ?? []).map((s: any) => ({ name: s.name, stock: s.stock ?? 0 })),
            variantGroups: (p.variantGroups ?? []).map((g: any) => ({ name: g.name, options: (g.options ?? []).map((o: any) => ({ name: o.name, stock: o.stock ?? 0 })) })),
          });
          setCategories((await categoryResponse.json()).categories ?? []);
        }
      } catch (error: any) { if (error.name !== "AbortError") toast.error(error.message); }
    }
    void load();
    return () => controller.abort();
  }, [selectedLotProductId]);
  const close = () => { if (!saving && !uploading) { closeLotProductEdit(); setSelected(null); } };
  const patch = (partial: Partial<Candidate>) => setSelected(current => current ? { ...current, ...partial } : current);
  // Réapprovisionnement : un lot à 0 (désactivé à la création ou par la synchronisation) devient
  // vendable dès qu'on saisit une quantité. La case reste modifiable avant l'enregistrement.
  const setLotQuantity = (lot: Lot, quantity: number) => {
    const wasEmpty = lot.id.startsWith("new-") || emptyLotIds.has(lot.id);
    const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Algiers", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
    const expired = !!lot.expiresAt && lot.expiresAt.slice(0, 10) < today;
    const blocked = (lot.reviewFlags ?? []).some(flag => flag === "blocked_in_source" || flag === "source_restriction_to_verify");
    updateLot(lot.id, { quantity, ...(wasEmpty && lot.quantity === 0 && quantity > 0 && !expired && !blocked ? { isEnabled: true } : {}) });
  };
  const updateLot = (id: string, partial: Partial<Lot>) => setSelected(current => current ? { ...current, lots: current.lots.map(lot => lot.id === id ? { ...lot, ...partial } : lot) } : current);
  const addLot = () => setSelected(current => current ? { ...current, lots: [...current.lots, {
    id: `new-${Date.now()}-${newLotSeq++}`, label: "Nouveau lot", lotNumber: "", barcode: "", expiresAt: null,
    quantity: 0, price: 0, costPrice: 0, isEnabled: false, updatedAt: "", reviewFlags: [], sourceData: { rows: [] },
  }] } : current);
  const removeLot = (id: string) => setSelected(current => current ? { ...current, lots: current.lots.filter(lot => lot.id !== id) } : current);
  const moveImage = (index: number, dir: -1 | 1) => setSelected(current => {
    if (!current) return current;
    const images = [...current.images];
    const target = index + dir;
    if (target < 0 || target >= images.length) return current;
    [images[index], images[target]] = [images[target], images[index]];
    return { ...current, images };
  });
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
      const payload = {
        ...selected,
        publicationStatus,
        lowStockThreshold: selected.inventory?.lowStockThreshold ?? 15,
        lots: selected.lots.map(lot => ({ ...lot, expiresAt: lot.expiresAt?.slice(0, 10) || null })),
      };
      const response = await fetch(`/api/admin/catalog/${selected.id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error);
      toast.success("Produit enregistré.");
      setSelected(null); closeLotProductEdit(); refresh();
    } catch (error: any) { toast.error(error.message); }
    finally { setSaving(false); }
  }
  const variantRow = (label: string, value: string, onChange: (v: string) => void, stock: number, onStock: (n: number) => void, onRemove: () => void, extra?: React.ReactNode) => (
    <div className="flex flex-wrap items-center gap-2">
      <Input className="w-48" placeholder={label} value={value} onChange={e => onChange(e.target.value)} />
      {extra}
      <Input className="w-24" type="number" min="0" placeholder="Stock" value={stock} onChange={e => onStock(Number(e.target.value))} />
      <button type="button" className="text-xs underline" onClick={onRemove}>Retirer</button>
    </div>
  );
  return <Dialog open={!!selectedLotProductId} onOpenChange={open => { if (!open) close(); }}>
    <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-5xl">
      <DialogHeader><DialogTitle>Modifier le produit</DialogTitle><DialogDescription>Modifiez le produit, les prix et le stock de ses lots.</DialogDescription></DialogHeader>
      {!selected || selected.id !== selectedLotProductId ? <p>Chargement…</p> : <section className="space-y-4">
      <label className="block text-sm">Nom du produit<Input value={selected.name} onChange={e => patch({ name: e.target.value })} /></label>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="block text-sm">Code produit (logiciel)<Input value={selected.codeProduit ?? ""} placeholder="Ex. 42371" onChange={e => patch({ codeProduit: e.target.value || null })} /></label>
        <label className="block text-sm">Marque principale<Input value={selected.brand ?? ""} onChange={e => patch({ brand: e.target.value || null })} /></label>
      </div>
      <label className="block text-sm">Catégorie<select className="mt-1 block w-full rounded-md border bg-background p-2" value={selected.categoryId} onChange={e => patch({ categoryId: e.target.value })}>{categories.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
      <label className="block text-sm">Visibilité<select className="mt-1 block w-full rounded-md border bg-background p-2" value={selected.publicationStatus} onChange={e => patch({ publicationStatus: e.target.value })}><option value="published">Publié</option><option value="draft">Brouillon</option><option value="archived">Archivé</option></select></label>
      <div className="flex flex-wrap gap-4 text-sm">
        <label className="flex items-center gap-2"><input type="checkbox" checked={selected.isFeatured} onChange={e => patch({ isFeatured: e.target.checked })} />Vedette</label>
        <label className="flex items-center gap-2"><input type="checkbox" checked={selected.isBestseller} onChange={e => patch({ isBestseller: e.target.checked })} />Meilleure vente</label>
        <label className="flex items-center gap-2"><input type="checkbox" checked={selected.isNew} onChange={e => patch({ isNew: e.target.checked })} />Nouveau</label>
      </div>
      <div className="grid gap-3 sm:grid-cols-3">
        <label className="block text-sm">Prix barré (DA)<Input type="number" min="0" value={selected.compareAtPrice ?? ""} onChange={e => patch({ compareAtPrice: e.target.value === "" ? null : Number(e.target.value) })} /></label>
        <label className="block text-sm">Coût produit (DA)<Input type="number" min="0" value={selected.costPrice ?? 0} onChange={e => patch({ costPrice: Number(e.target.value) })} /></label>
        <label className="block text-sm">Seuil stock bas<Input type="number" min="0" value={selected.inventory?.lowStockThreshold ?? 15} onChange={e => patch({ inventory: { lowStockThreshold: Number(e.target.value) } })} /></label>
      </div>
      <label className="block text-sm">Description (facultative)<textarea className="mt-1 min-h-20 w-full rounded-md border p-2" value={selected.description} onChange={e => patch({ description: e.target.value })} /></label>
      <label className="block text-sm">Description longue<textarea className="mt-1 min-h-20 w-full rounded-md border p-2" value={selected.longDescription ?? ""} onChange={e => patch({ longDescription: e.target.value || null })} /></label>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="block text-sm">Ingrédients<textarea className="mt-1 min-h-16 w-full rounded-md border p-2" value={selected.ingredients ?? ""} onChange={e => patch({ ingredients: e.target.value || null })} /></label>
        <label className="block text-sm">Mode d&apos;emploi<textarea className="mt-1 min-h-16 w-full rounded-md border p-2" value={selected.usage ?? ""} onChange={e => patch({ usage: e.target.value || null })} /></label>
      </div>
      <label className="block text-sm">Landing page Canva (URL WebP)<Input value={selected.landingPageImage ?? ""} placeholder="https://…" onChange={e => patch({ landingPageImage: e.target.value || null })} /></label>
      {selected.images.length ? <div className="flex flex-wrap gap-2">{selected.images.map((image, index) => <div key={image.url}><img src={image.url} alt={selected.name} className="size-24 rounded-lg border object-contain" /><div className="mt-1 flex gap-2 text-xs">{index === 0 && <span className="font-medium">Principale</span>}<button className="underline" disabled={index === 0} onClick={() => moveImage(index, -1)}>↑ Monter</button><button className="underline" disabled={index === selected.images.length - 1} onClick={() => moveImage(index, 1)}>↓ Descendre</button><button className="underline" onClick={() => patch({ images: selected.images.filter(i => i.url !== image.url) })}>Retirer</button></div></div>)}</div> : <p className="text-sm text-muted-foreground">Aucune photo. La boutique affichera un visuel neutre.</p>}
      <label className="block text-sm">Ajouter des photos (facultatif)<input type="file" accept="image/*" multiple disabled={uploading || saving} onChange={e => uploadPhotos(e.target.files)} className="mt-1 block w-full" /></label>

      <fieldset className="space-y-3 rounded-xl border p-4">
        <legend className="px-2 font-semibold">Variantes</legend>
        <p className="text-sm font-medium">Marques</p>
        {selected.brands.map((b, i) => <div key={i}>{variantRow("Marque", b.name, v => patch({ brands: selected.brands.map((x, j) => j === i ? { ...x, name: v } : x) }), b.stock, n => patch({ brands: selected.brands.map((x, j) => j === i ? { ...x, stock: n } : x) }), () => patch({ brands: selected.brands.filter((_, j) => j !== i) }))}</div>)}
        <button type="button" className="text-xs underline" onClick={() => patch({ brands: [...selected.brands, { name: "", stock: 0 }] })}>+ Ajouter une marque</button>
        <p className="text-sm font-medium">Couleurs</p>
        {selected.colors.map((c, i) => <div key={i}>{variantRow("Couleur", c.name, v => patch({ colors: selected.colors.map((x, j) => j === i ? { ...x, name: v } : x) }), c.stock, n => patch({ colors: selected.colors.map((x, j) => j === i ? { ...x, stock: n } : x) }), () => patch({ colors: selected.colors.filter((_, j) => j !== i) }), <Input className="w-24" type="color" value={c.hex} onChange={e => patch({ colors: selected.colors.map((x, j) => j === i ? { ...x, hex: e.target.value } : x) })} />)}</div>)}
        <button type="button" className="text-xs underline" onClick={() => patch({ colors: [...selected.colors, { name: "", hex: "#0B5C3B", stock: 0 }] })}>+ Ajouter une couleur</button>
        <p className="text-sm font-medium">Tailles</p>
        {selected.sizes.map((s, i) => <div key={i}>{variantRow("Taille", s.name, v => patch({ sizes: selected.sizes.map((x, j) => j === i ? { ...x, name: v } : x) }), s.stock, n => patch({ sizes: selected.sizes.map((x, j) => j === i ? { ...x, stock: n } : x) }), () => patch({ sizes: selected.sizes.filter((_, j) => j !== i) }))}</div>)}
        <button type="button" className="text-xs underline" onClick={() => patch({ sizes: [...selected.sizes, { name: "", stock: 0 }] })}>+ Ajouter une taille</button>
        <p className="text-sm font-medium">Groupes personnalisés</p>
        {selected.variantGroups.map((g, gi) => <div key={gi} className="space-y-2 rounded-lg border p-3">
          <div className="flex items-center gap-2"><Input className="w-56" placeholder="Nom du groupe" value={g.name} onChange={e => patch({ variantGroups: selected.variantGroups.map((x, j) => j === gi ? { ...x, name: e.target.value } : x) })} /><button type="button" className="text-xs underline" onClick={() => patch({ variantGroups: selected.variantGroups.filter((_, j) => j !== gi) })}>Retirer le groupe</button></div>
          {g.options.map((o, oi) => <div key={oi}>{variantRow("Option", o.name, v => patch({ variantGroups: selected.variantGroups.map((x, j) => j === gi ? { ...x, options: x.options.map((y, k) => k === oi ? { ...y, name: v } : y) } : x) }), o.stock, n => patch({ variantGroups: selected.variantGroups.map((x, j) => j === gi ? { ...x, options: x.options.map((y, k) => k === oi ? { ...y, stock: n } : y) } : x) }), () => patch({ variantGroups: selected.variantGroups.map((x, j) => j === gi ? { ...x, options: x.options.filter((_, k) => k !== oi) } : x) }))}</div>)}
          <button type="button" className="text-xs underline" onClick={() => patch({ variantGroups: selected.variantGroups.map((x, j) => j === gi ? { ...x, options: [...x.options, { name: "", stock: 0 }] } : x) })}>+ Ajouter une option</button>
        </div>)}
        <button type="button" className="text-xs underline" onClick={() => patch({ variantGroups: [...selected.variantGroups, { name: "", options: [{ name: "", stock: 0 }] }] })}>+ Ajouter un groupe</button>
      </fieldset>

      {selected.lots.map(lot => <fieldset key={lot.id} className="space-y-3 rounded-xl border p-4">
        <legend className="px-2 font-semibold">{lot.label}</legend>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <label className="text-sm">Libellé visible<Input value={lot.label} onChange={e => updateLot(lot.id, { label: e.target.value })} /></label>
          <label className="text-sm">Prix de vente (DA)<Input type="number" min="0" step="0.01" value={lot.price} onChange={e => updateLot(lot.id, { price: Number(e.target.value) })} /></label>
          <label className="text-sm">Quantité<Input type="number" min="0" step="1" value={lot.quantity} onChange={e => setLotQuantity(lot, Number(e.target.value))} /></label>
          <label className="text-sm">Péremption<Input type="date" value={lot.expiresAt?.slice(0,10) ?? ""} onChange={e => updateLot(lot.id, { expiresAt: e.target.value || null })} /></label>
          <label className="text-sm">N° de lot<Input value={lot.lotNumber ?? ""} onChange={e => updateLot(lot.id, { lotNumber: e.target.value || null })} /></label>
          <label className="text-sm">Code barre lot<Input value={lot.barcode ?? ""} onChange={e => updateLot(lot.id, { barcode: e.target.value || null })} /></label>
          <label className="text-sm">Coût d&apos;achat (DA)<Input type="number" min="0" step="0.01" value={lot.costPrice} onChange={e => updateLot(lot.id, { costPrice: Number(e.target.value) })} /></label>
        </div>
        <p className="text-sm text-amber-700">{(lot.reviewFlags ?? []).map(flag => flagLabels[flag] ?? flag).join(" · ")}</p>
        <div className="flex flex-wrap items-center gap-4">
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={lot.isEnabled} onChange={e => updateLot(lot.id, { isEnabled: e.target.checked })} />Disponible à la vente</label>
          <button type="button" className="text-xs text-red-600 underline" onClick={() => removeLot(lot.id)}>Retirer ce lot</button>
        </div>
        {lot.sourceData?.rows?.length > 0 && <details className="text-xs"><summary className="cursor-pointer">Voir les {lot.sourceData.rows.length} lignes sources (données d’origine)</summary><ul className="mt-2 space-y-1">{lot.sourceData.rows.map((row, index) => <li key={index}>{row.source.file} · {row.source.sheet} · ligne {row.source.row} · quantité {row.quantity}</li>)}</ul></details>}
      </fieldset>)}
      <Button type="button" variant="outline" disabled={saving || uploading} onClick={addLot}>+ Ajouter un lot</Button>
      <div className="flex flex-wrap gap-3"><Button disabled={saving || uploading} onClick={() => save(selected.publicationStatus)}>Enregistrer</Button><Button disabled={saving || uploading} variant="outline" onClick={close}>Annuler</Button></div>
    </section>}
    </DialogContent>
  </Dialog>;
}
