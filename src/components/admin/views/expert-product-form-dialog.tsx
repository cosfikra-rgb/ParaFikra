"use client";

import * as React from "react";
import {
  Plus,
  Trash2,
  Upload,
  Loader2,
  X,
  Boxes,
} from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { toast } from "sonner";
import Image from "next/image";
import { Category } from "@/lib/types";
import { api } from "@/components/admin/lib";
import { uploadImages } from "@/components/admin/upload-image";
import { useAdminUI } from "@/lib/store/admin-ui";
import { formatDA } from "@/lib/format";

/**
 * « Ajouter un produit expert » — formulaire SÉPARÉ du formulaire classique,
 * dédié aux produits gérés par lots : le code produit (clé de la
 * synchronisation avec le logiciel de la pharmacie) et les lots initiaux
 * sont au centre, dès la création. Le produit créé est géré par lots comme
 * un produit importé : stock = somme des lots, prix affiché = prix du lot
 * vendable le moins cher, et ses lots portent le code dans leur sourceData,
 * donc les prochaines synchronisations le retrouveront directement.
 */

interface LotDraft {
  lotNumber: string;
  barcode: string;
  quantity: string;
  price: string;
  costPrice: string;
  expiresAt: string;
}

const emptyLot = (): LotDraft => ({
  lotNumber: "",
  barcode: "",
  quantity: "",
  price: "",
  costPrice: "",
  expiresAt: "",
});

interface ImageItem {
  url: string;
  uid: string;
}

const EMPTY_FORM = {
  codeProduit: "",
  name: "",
  brand: "",
  description: "",
  price: "",
  costPrice: "",
  categoryId: "",
  lowStockThreshold: "15",
  isFeatured: false,
  isBestseller: false,
  isNew: false,
};

export function ExpertProductFormDialog() {
  const { expertProductFormOpen, setExpertProductFormOpen, refresh } =
    useAdminUI();
  const [categories, setCategories] = React.useState<Category[]>([]);
  const [form, setForm] = React.useState({ ...EMPTY_FORM });
  const [images, setImages] = React.useState<ImageItem[]>([]);
  const [lots, setLots] = React.useState<LotDraft[]>([emptyLot()]);
  const [saving, setSaving] = React.useState(false);
  const [uploading, setUploading] = React.useState(false);
  const fileInputRef = React.useRef<HTMLInputElement>(null);

  React.useEffect(() => {
    api<{ categories: Category[] }>("/api/categories")
      .then((c) => setCategories(c.categories))
      .catch(() => {});
  }, []);

  React.useEffect(() => {
    if (!expertProductFormOpen) return;
    setForm({ ...EMPTY_FORM });
    setImages([]);
    setLots([emptyLot()]);
  }, [expertProductFormOpen]);

  const set = (key: keyof typeof EMPTY_FORM, value: string | boolean) =>
    setForm((prev) => ({ ...prev, [key]: value }));

  const updateLot = (idx: number, patch: Partial<LotDraft>) =>
    setLots((prev) => prev.map((l, i) => (i === idx ? { ...l, ...patch } : l)));

  const filledLots = lots.filter(
    (l) =>
      l.quantity !== "" ||
      l.price !== "" ||
      l.lotNumber.trim() ||
      l.barcode.trim() ||
      l.expiresAt,
  );
  const totalUnits = filledLots.reduce((s, l) => s + (Number(l.quantity) || 0), 0);
  const stockValue = filledLots.reduce(
    (s, l) => s + (Number(l.quantity) || 0) * (Number(l.costPrice) || Number(form.costPrice) || 0),
    0,
  );
  const lotPrices = filledLots
    .map((l) => Number(l.price) || 0)
    .filter((p) => p > 0);
  const displayPrice = lotPrices.length
    ? Math.min(...lotPrices)
    : Number(form.price) || 0;

  const onUpload = async (files: FileList | null) => {
    if (!files || !files.length) return;
    setUploading(true);
    try {
      // Compression navigateur + erreurs lisibles : voir upload-image.ts
      // (les photos par code produit pèsent plusieurs Mo en PNG brut).
      const urls = await uploadImages(files);
      setImages((prev) => [
        ...prev,
        ...urls.map((url) => ({ url, uid: `${Date.now()}-${Math.random()}` })),
      ]);
      toast.success(`${urls.length} image(s) ajoutée(s)`);
    } catch (e: any) {
      toast.error("Échec upload", { description: e.message });
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  const submit = async () => {
    if (!form.codeProduit.trim()) {
      toast.error("Code produit requis", {
        description:
          "En mode expert, le code produit est obligatoire : c'est la clé de synchronisation avec le logiciel (et le nom de l'image, ex. 42371.png).",
      });
      return;
    }
    if (!form.name.trim() || !form.categoryId || !(Number(form.price) > 0)) {
      toast.error("Champs requis manquants", {
        description: "Nom, catégorie et prix de vente sont obligatoires.",
      });
      return;
    }
    setSaving(true);
    try {
      const r = await api<{ product: { name: string } }>("/api/products", {
        method: "POST",
        body: JSON.stringify({
          name: form.name.trim(),
          codeProduit: form.codeProduit.trim(),
          brand: form.brand.trim() || undefined,
          description: form.description,
          price: Number(form.price),
          costPrice: Number(form.costPrice) || 0,
          categoryId: form.categoryId,
          images: images.map((i) => i.url),
          isFeatured: form.isFeatured,
          isBestseller: form.isBestseller,
          isNew: form.isNew,
          lowStockThreshold: Number(form.lowStockThreshold) || 15,
          lots: filledLots.map((lot) => ({
            lotNumber: lot.lotNumber.trim() || null,
            barcode: lot.barcode.trim() || null,
            quantity: Number(lot.quantity) || 0,
            price: Number(lot.price) || 0,
            costPrice: Number(lot.costPrice) || 0,
            expiresAt: lot.expiresAt || null,
          })),
        }),
      });
      toast.success("Produit expert créé", {
        description: totalUnits === 0
          ? `${r.product.name} — stock à 0, affiché en rupture de stock sur le site.`
          : `${r.product.name} — ${totalUnits} unités en ${filledLots.length} lot(s), synchronisable via le code ${form.codeProduit.trim()}.`,
      });
      setExpertProductFormOpen(false);
      refresh();
    } catch (e: any) {
      toast.error("Échec de la création", { description: e.message });
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={expertProductFormOpen} onOpenChange={setExpertProductFormOpen}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-3xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Boxes className="size-5" />
            Ajouter un produit expert
          </DialogTitle>
          <DialogDescription>
            Création d&apos;un produit <strong>géré par lots</strong> dès le départ :
            code produit, prix et lots initiaux en une seule fois — séparé du
            formulaire classique.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-5">
          {/* Produit */}
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Code produit (logiciel)" required>
              <Input
                value={form.codeProduit}
                onChange={(e) => set("codeProduit", e.target.value)}
                placeholder="Ex. 42371"
              />
              <p className="text-[11px] text-muted-foreground">
                Clé de la synchronisation des lots — c&apos;est aussi le nom de
                l&apos;image du produit (ex. 42371.png).
              </p>
            </Field>
            <Field label="Nom du produit" required>
              <Input
                value={form.name}
                onChange={(e) => set("name", e.target.value)}
                placeholder="Nom affiché en boutique"
              />
            </Field>
            <Field label="Catégorie" required>
              <Select
                value={form.categoryId}
                onValueChange={(v) => set("categoryId", v)}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Choisir une catégorie" />
                </SelectTrigger>
                <SelectContent>
                  {categories.map((c) => (
                    <SelectItem key={c.id} value={c.id}>
                      {c.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
            <Field label="Marque">
              <Input
                value={form.brand}
                onChange={(e) => set("brand", e.target.value)}
                placeholder="Marque principale"
              />
            </Field>
            <Field label="Prix de vente par défaut (DA)" required>
              <Input
                type="number"
                min="0"
                value={form.price}
                onChange={(e) => set("price", e.target.value)}
                placeholder="Prix si un lot n'a pas le sien"
              />
            </Field>
            <Field label="Prix d'achat par défaut (DA)">
              <Input
                type="number"
                min="0"
                value={form.costPrice}
                onChange={(e) => set("costPrice", e.target.value)}
              />
            </Field>
            <Field label="Seuil d'alerte stock">
              <Input
                type="number"
                min="0"
                value={form.lowStockThreshold}
                onChange={(e) => set("lowStockThreshold", e.target.value)}
              />
            </Field>
            <div className="flex items-end gap-4 pb-1">
              <Toggle
                label="Vedette"
                checked={form.isFeatured}
                onChange={(v) => set("isFeatured", v)}
              />
              <Toggle
                label="Meilleure vente"
                checked={form.isBestseller}
                onChange={(v) => set("isBestseller", v)}
              />
              <Toggle
                label="Nouveau"
                checked={form.isNew}
                onChange={(v) => set("isNew", v)}
              />
            </div>
          </div>

          <Field label="Description courte">
            <Textarea
              value={form.description}
              onChange={(e) => set("description", e.target.value)}
              rows={2}
            />
          </Field>

          {/* Images */}
          <div className="space-y-2">
            <Label className="text-xs text-muted-foreground">Images</Label>
            <div className="flex flex-wrap items-center gap-2">
              {images.map((img) => (
                <div key={img.uid} className="relative size-16 overflow-hidden rounded-md border border-border/60">
                  <Image src={img.url} alt="" fill className="object-cover" />
                  <button
                    type="button"
                    onClick={() => setImages((prev) => prev.filter((i) => i.uid !== img.uid))}
                    className="absolute right-0.5 top-0.5 rounded-full bg-black/60 p-0.5 text-white"
                    aria-label="Retirer l'image"
                  >
                    <X className="size-3" />
                  </button>
                </div>
              ))}
              <Button
                type="button"
                variant="outline"
                onClick={() => fileInputRef.current?.click()}
                disabled={uploading}
              >
                {uploading ? (
                  <Loader2 className="size-4 animate-spin" />
                ) : (
                  <Upload className="size-4" />
                )}
                Ajouter des images
              </Button>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                multiple
                className="hidden"
                onChange={(e) => onUpload(e.target.files)}
              />
            </div>
            <p className="text-[11px] text-muted-foreground">
              Astuce : nommez l&apos;image avec le code produit (ex. 42371.png),
              elle sera retrouvée automatiquement lors des imports.
            </p>
          </div>

          {/* Lots */}
          <div className="space-y-3 rounded-lg border border-primary/30 bg-primary/5 p-4">
            <div className="flex items-center justify-between">
              <p className="text-sm font-medium">Lots initiaux</p>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setLots((prev) => [...prev, emptyLot()])}
              >
                <Plus className="size-4" /> Ajouter un lot
              </Button>
            </div>
            <p className="text-[11px] text-muted-foreground">
              Le stock du produit sera la somme des quantités des lots, et le
              prix affiché le prix du lot vendable le moins cher.
            </p>
            {lots.map((lot, idx) => (
              <div
                key={idx}
                className="grid items-end gap-2 rounded-md border border-border/60 bg-background/60 p-3 sm:grid-cols-[1fr_1fr_0.6fr_0.7fr_0.7fr_0.9fr_auto]"
              >
                <Field label="N° lot">
                  <Input
                    value={lot.lotNumber}
                    placeholder="15125"
                    onChange={(e) => updateLot(idx, { lotNumber: e.target.value })}
                  />
                </Field>
                <Field label="Code-barres lot">
                  <Input
                    value={lot.barcode}
                    onChange={(e) => updateLot(idx, { barcode: e.target.value })}
                  />
                </Field>
                <Field label="Quantité">
                  <Input
                    type="number"
                    min="0"
                    value={lot.quantity}
                    onChange={(e) => updateLot(idx, { quantity: e.target.value })}
                  />
                </Field>
                <Field label="Prix du lot (DA)">
                  <Input
                    type="number"
                    min="0"
                    value={lot.price}
                    placeholder="Défaut"
                    onChange={(e) => updateLot(idx, { price: e.target.value })}
                  />
                </Field>
                <Field label="Coût (DA)">
                  <Input
                    type="number"
                    min="0"
                    value={lot.costPrice}
                    onChange={(e) => updateLot(idx, { costPrice: e.target.value })}
                  />
                </Field>
                <Field label="Péremption">
                  <Input
                    type="date"
                    value={lot.expiresAt}
                    onChange={(e) => updateLot(idx, { expiresAt: e.target.value })}
                  />
                </Field>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  disabled={lots.length <= 1}
                  onClick={() => setLots((prev) => prev.filter((_, i) => i !== idx))}
                  title="Retirer ce lot"
                >
                  <Trash2 className="size-4" />
                </Button>
              </div>
            ))}
            <p className="text-xs text-muted-foreground">
              {filledLots.length} lot(s) · <strong>{totalUnits} unités</strong> ·
              valeur d&apos;achat {formatDA(stockValue)} · prix affiché{" "}
              {displayPrice > 0 ? formatDA(displayPrice) : "—"}
            </p>
            {totalUnits === 0 && (
              <p className="text-xs text-amber-600">
                Stock à 0 : le produit sera visible sur le site en rupture de stock, sans pouvoir être commandé.
              </p>
            )}
          </div>
        </div>

        <DialogFooter>
          <Button
            variant="outline"
            onClick={() => setExpertProductFormOpen(false)}
            disabled={saving}
          >
            Annuler
          </Button>
          <Button onClick={submit} disabled={saving}>
            {saving ? (
              <Loader2 className="size-4 animate-spin" />
            ) : (
              <Boxes className="size-4" />
            )}
            Créer le produit expert
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function Field({
  label,
  required,
  children,
}: {
  label: string;
  required?: boolean;
  children: React.ReactNode;
}) {
  return (
    <div className="space-y-1.5">
      <Label className="text-xs text-muted-foreground">
        {label} {required && <span className="text-dz-red">*</span>}
      </Label>
      {children}
    </div>
  );
}

function Toggle({
  label,
  checked,
  onChange,
}: {
  label: string;
  checked: boolean;
  onChange: (v: boolean) => void;
}) {
  return (
    <label className="flex items-center gap-2 text-xs">
      <Switch checked={checked} onCheckedChange={onChange} />
      {label}
    </label>
  );
}
