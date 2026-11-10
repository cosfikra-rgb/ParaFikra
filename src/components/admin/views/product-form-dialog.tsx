"use client";

import * as React from "react";
import {
  Plus,
  Trash2,
  Upload,
  Loader2,
  ImagePlus,
  GripVertical,
  X,
  Palette,
  Ruler,
  FileImage,
  Tags,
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
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { toast } from "sonner";
import Image from "next/image";
import { Product, Category } from "@/lib/types";
import { api } from "@/components/admin/lib";
import { uploadImages } from "@/components/admin/upload-image";
import { useAdminUI } from "@/lib/store/admin-ui";

interface ImageItem {
  url: string;
  /** transient id for dnd keys */
  uid: string;
}

interface ColorItem {
  name: string;
  hex: string;
  stock: number;
}

interface SizeItem {
  name: string;
  stock: number;
}

interface BrandItem {
  name: string;
  stock: number;
}

interface CustomVariantGroupItem {
  name: string;
  options: { name: string; stock: number }[];
}

interface LotDraft {
  lotNumber: string;
  barcode: string;
  quantity: string;
  price: string;
  costPrice: string;
  expiresAt: string;
}

const EMPTY_FORM = {
  name: "",
  codeProduit: "",
  brand: "",
  description: "",
  longDescription: "",
  ingredients: "",
  usage: "",
  price: "",
  compareAtPrice: "",
  costPrice: "",
  categoryId: "",
  stock: "",
  lowStockThreshold: "15",
  isFeatured: false,
  isBestseller: false,
  isNew: false,
};

export function ProductFormDialog() {
  const { productFormOpen, setProductFormOpen, selectedProductId, refresh } =
    useAdminUI();
  const [categories, setCategories] = React.useState<Category[]>([]);
  const [form, setForm] = React.useState({ ...EMPTY_FORM });
  const [images, setImages] = React.useState<ImageItem[]>([]);
  const [brands, setBrands] = React.useState<BrandItem[]>([]);
  const [colors, setColors] = React.useState<ColorItem[]>([]);
  const [sizes, setSizes] = React.useState<SizeItem[]>([]);
  const [customVariants, setCustomVariants] = React.useState<CustomVariantGroupItem[]>([]);
  const [initialLots, setInitialLots] = React.useState<LotDraft[]>([]);
  const [landingPageImage, setLandingPageImage] = React.useState("");
  const [saving, setSaving] = React.useState(false);
  const [uploading, setUploading] = React.useState(false);
  const [loadingProduct, setLoadingProduct] = React.useState(false);
  const fileInputRef = React.useRef<HTMLInputElement>(null);
  const landingInputRef = React.useRef<HTMLInputElement>(null);

  const isEdit = !!selectedProductId;

  // Load categories on mount
  React.useEffect(() => {
    api<{ categories: Category[] }>("/api/categories")
      .then((c) => setCategories(c.categories))
      .catch(() => {});
  }, []);

  // Load product if editing
  React.useEffect(() => {
    if (!productFormOpen) return;
    if (!selectedProductId) {
      // create mode
      queueMicrotask(() => {
        setForm({ ...EMPTY_FORM });
        setImages([]);
        setBrands([]);
        setColors([]);
        setSizes([]);
        setCustomVariants([]);
        setInitialLots([]);
        setLandingPageImage("");
      });
      return;
    }
    let alive = true;
    queueMicrotask(() => alive && setLoadingProduct(true));
    api<{ product: Product }>(`/api/admin/products/${selectedProductId}`)
      .then((r) => {
        if (!alive) return;
        const p = r.product;
        setForm({
          name: p.name ?? "",
          codeProduit: p.codeProduit ?? "",
          brand: p.brand ?? "",
          description: p.description ?? "",
          longDescription: p.longDescription ?? "",
          ingredients: p.ingredients ?? "",
          usage: p.usage ?? "",
          price: String(p.price ?? ""),
          compareAtPrice: p.compareAtPrice ? String(p.compareAtPrice) : "",
          costPrice: p.costPrice ? String(p.costPrice) : "",
          categoryId: p.categoryId ?? "",
          stock: p.inventory ? String(p.inventory.quantity) : "",
          lowStockThreshold: p.inventory
            ? String(p.inventory.lowStockThreshold)
            : "15",
          isFeatured: !!p.isFeatured,
          isBestseller: !!p.isBestseller,
          isNew: !!p.isNew,
        });
        setImages(
          (p.images ?? []).map((img) => ({
            url: img.url,
            uid: `${img.id}-${img.position}`,
          })),
        );
        setBrands((p.brands ?? []).map((variant) => ({ name: variant.name, stock: variant.stock ?? 0 })));
        setColors(
          (p.colors ?? []).map((c) => ({
            name: c.name,
            hex: c.hex,
            stock: c.stock ?? 0,
          })),
        );
        setSizes((p.sizes ?? []).map((s) => ({ name: s.name, stock: s.stock ?? 0 })));
        setCustomVariants((p.variantGroups ?? []).map((group) => ({
          name: group.name,
          options: group.options.map((option) => ({ name: option.name, stock: option.stock ?? 0 })),
        })));
        setLandingPageImage(p.landingPageImage ?? "");
      })
      .catch((e) =>
        toast.error("Erreur chargement produit", { description: e.message }),
      )
      .finally(() => alive && setLoadingProduct(false));
    return () => {
      alive = false;
    };
  }, [productFormOpen, selectedProductId]);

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

  const onLandingUpload = async (file?: File) => {
    if (!file) return;
    if (file.type !== "image/webp" && !file.name.toLowerCase().endsWith(".webp")) {
      toast.error("Le visuel Canva doit être exporté au format WebP");
      return;
    }
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append("files", file);
      const res = await fetch("/api/upload", { method: "POST", body: fd });
      const json = await res.json().catch(() => null);
      if (!res.ok)
        throw new Error(
          json?.error ??
            (res.status === 413
              ? "Image trop lourde pour le serveur. Réduisez sa taille puis réessayez."
              : `Échec de l'envoi (HTTP ${res.status})`),
        );
      setLandingPageImage(json.urls?.[0] ?? "");
      toast.success("Landing page WebP ajoutée");
    } catch (e: any) {
      toast.error("Échec upload", { description: e.message });
    } finally {
      setUploading(false);
      if (landingInputRef.current) landingInputRef.current.value = "";
    }
  };

  const removeImage = (uid: string) => {
    setImages((prev) => prev.filter((i) => i.uid !== uid));
  };

  const moveImage = (idx: number, dir: -1 | 1) => {
    setImages((prev) => {
      const arr = [...prev];
      const target = idx + dir;
      if (target < 0 || target >= arr.length) return prev;
      [arr[idx], arr[target]] = [arr[target], arr[idx]];
      return arr;
    });
  };

  const addColor = () => {
    setColors((prev) => [
      ...prev,
      { name: `Couleur ${prev.length + 1}`, hex: "#0B5C3B", stock: 0 },
    ]);
  };
  const removeColor = (idx: number) => {
    setColors((prev) => prev.filter((_, i) => i !== idx));
  };
  const addBrand = () => setBrands((prev) => [...prev, { name: "", stock: 0 }]);
  const removeBrand = (idx: number) => setBrands((prev) => prev.filter((_, i) => i !== idx));
  const addSize = () => setSizes((prev) => [...prev, { name: "", stock: 0 }]);
  const removeSize = (idx: number) => setSizes((prev) => prev.filter((_, i) => i !== idx));
  const addCustomVariant = () => setCustomVariants((prev) => [...prev, { name: "", options: [{ name: "", stock: 0 }] }]);
  const removeCustomVariant = (groupIndex: number) => setCustomVariants((prev) => prev.filter((_, index) => index !== groupIndex));
  const addCustomOption = (groupIndex: number) => setCustomVariants((prev) => prev.map((group, index) => index === groupIndex ? { ...group, options: [...group.options, { name: "", stock: 0 }] } : group));
  const removeCustomOption = (groupIndex: number, optionIndex: number) => setCustomVariants((prev) => prev.map((group, index) => index === groupIndex ? { ...group, options: group.options.filter((_, current) => current !== optionIndex) } : group));

  const onSubmit = async () => {
    if (!form.name.trim()) {
      toast.error("Le nom est obligatoire");
      return;
    }
    if (!form.categoryId) {
      toast.error("Sélectionnez une catégorie");
      return;
    }
    if (form.price === "" || Number(form.price) <= 0) {
      toast.error("Prix invalide");
      return;
    }
    setSaving(true);
    const payload = {
      name: form.name.trim(),
      brand: form.brand.trim() || null,
      description: form.description.trim(),
      longDescription: form.longDescription.trim() || null,
      ingredients: form.ingredients.trim() || null,
      usage: form.usage.trim() || null,
      price: Number(form.price),
      compareAtPrice: form.compareAtPrice
        ? Number(form.compareAtPrice)
        : null,
      costPrice: form.costPrice ? Number(form.costPrice) : 0,
      categoryId: form.categoryId,
      images: images.map((i) => i.url),
      brands: brands
        .filter((variant) => variant.name.trim())
        .map((variant) => ({ name: variant.name.trim(), stock: Number(variant.stock) || 0 })),
      colors: colors
        .filter((c) => c.name.trim())
        .map((c) => ({
          name: c.name.trim(),
          hex: c.hex,
          stock: Number(c.stock) || 0,
        })),
      sizes: sizes
        .filter((s) => s.name.trim())
        .map((s) => ({ name: s.name.trim(), stock: Number(s.stock) || 0 })),
      variantGroups: customVariants
        .filter((group) => group.name.trim())
        .map((group) => ({
          name: group.name.trim(),
          options: group.options
            .filter((option) => option.name.trim())
            .map((option) => ({ name: option.name.trim(), stock: Number(option.stock) || 0 })),
        }))
        .filter((group) => group.options.length > 0),
      landingPageImage: landingPageImage || null,
      codeProduit: form.codeProduit.trim() || null,
      lots: isEdit
        ? undefined
        : initialLots
            .filter((lot) => lot.quantity !== "" || lot.price !== "" || lot.lotNumber.trim())
            .map((lot) => ({
              lotNumber: lot.lotNumber.trim() || null,
              barcode: lot.barcode.trim() || null,
              quantity: Number(lot.quantity) || 0,
              price: Number(lot.price) || 0,
              costPrice: Number(lot.costPrice) || 0,
              expiresAt: lot.expiresAt || null,
            })),
      stock: Number(form.stock) || 0,
      lowStockThreshold: Number(form.lowStockThreshold) || 15,
      isFeatured: form.isFeatured,
      isBestseller: form.isBestseller,
      isNew: form.isNew,
    };
    try {
      if (isEdit && selectedProductId) {
        await api(`/api/products/${selectedProductId}`, {
          method: "PUT",
          body: JSON.stringify(payload),
        });
        toast.success("Produit mis à jour");
      } else {
        await api("/api/products", {
          method: "POST",
          body: JSON.stringify(payload),
        });
        toast.success("Produit créé");
      }
      setProductFormOpen(false);
      refresh();
    } catch (e: any) {
      toast.error("Échec enregistrement", { description: e.message });
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog
      open={productFormOpen}
      onOpenChange={(o) => !o && setProductFormOpen(o)}
    >
      <DialogContent className="max-h-[92vh] w-[95vw] max-w-3xl gap-0 overflow-hidden border-border/60 bg-popover p-0 sm:max-w-3xl">
        <DialogHeader className="border-b border-border/60 p-5">
          <DialogTitle className="font-display text-lg">
            {isEdit ? "Modifier le produit" : "Créer un produit"}
          </DialogTitle>
          <DialogDescription className="text-xs">
            {isEdit
              ? "Mettez à jour les informations, images et variantes du produit."
              : "Ajoutez un nouveau produit au catalogue ParaFikra."}
          </DialogDescription>
        </DialogHeader>

        {loadingProduct ? (
          <div className="flex h-64 items-center justify-center">
            <Loader2 className="size-5 animate-spin text-muted-foreground" />
          </div>
        ) : (
          <div className="max-h-[calc(92vh-160px)] overflow-y-auto px-5 py-4">
            <Tabs defaultValue="basic" className="gap-3">
              <TabsList className="bg-muted/60">
                <TabsTrigger value="basic" className="text-xs">
                  Informations
                </TabsTrigger>
                <TabsTrigger value="pricing" className="text-xs">
                  Prix & stock
                </TabsTrigger>
                <TabsTrigger value="media" className="text-xs">
                  Images
                </TabsTrigger>
                <TabsTrigger value="variants" className="text-xs">
                  Variantes
                </TabsTrigger>
              </TabsList>

              {/* Basic info */}
              <TabsContent value="basic" className="space-y-4">
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field label="Nom du produit" required>
                    <Input
                      value={form.name}
                      onChange={(e) =>
                        setForm((f) => ({ ...f, name: e.target.value }))
                      }
                      placeholder="Sérum Hydratant Vitamine C"
                      className="bg-background/60"
                    />
                  </Field>
                  <Field label="Marque principale (affichage)">
                    <Input
                      value={form.brand}
                      onChange={(e) =>
                        setForm((f) => ({ ...f, brand: e.target.value }))
                      }
                      placeholder="ParaFikra"
                      className="bg-background/60"
                    />
                  </Field>
                </div>
                <Field label="Catégorie" required>
                  <Select
                    value={form.categoryId}
                    onValueChange={(v) =>
                      setForm((f) => ({ ...f, categoryId: v }))
                    }
                  >
                    <SelectTrigger className="bg-background/60">
                      <SelectValue placeholder="Sélectionner une catégorie" />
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
                <Field label="Description courte (facultative)">
                  <Input
                    value={form.description}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, description: e.target.value }))
                    }
                    placeholder="Sérum concentré en vitamine C pour éclaircir le teint."
                    className="bg-background/60"
                  />
                </Field>
                <Field label="Description longue">
                  <Textarea
                    value={form.longDescription}
                    onChange={(e) =>
                      setForm((f) => ({
                        ...f,
                        longDescription: e.target.value,
                      }))
                    }
                    rows={4}
                    placeholder="Détails, bénéfices, mode d'action…"
                    className="bg-background/60 resize-y"
                  />
                </Field>
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field label="Ingrédients">
                    <Textarea
                      value={form.ingredients}
                      onChange={(e) =>
                        setForm((f) => ({ ...f, ingredients: e.target.value }))
                      }
                      rows={3}
                      placeholder="Aqua, Ascorbic Acid, Glycerin…"
                      className="bg-background/60 resize-y"
                    />
                  </Field>
                  <Field label="Mode d'emploi">
                    <Textarea
                      value={form.usage}
                      onChange={(e) =>
                        setForm((f) => ({ ...f, usage: e.target.value }))
                      }
                      rows={3}
                      placeholder="Appliquer matin et soir sur peau propre."
                      className="bg-background/60 resize-y"
                    />
                  </Field>
                </div>
                <div className="flex flex-wrap gap-4 rounded-lg border border-border/60 bg-card/40 p-4">
                  <FlagSwitch
                    label="Vedette"
                    checked={form.isFeatured}
                    onCheckedChange={(v) =>
                      setForm((f) => ({ ...f, isFeatured: v }))
                    }
                  />
                  <FlagSwitch
                    label="Meilleure vente"
                    checked={form.isBestseller}
                    onCheckedChange={(v) =>
                      setForm((f) => ({ ...f, isBestseller: v }))
                    }
                  />
                  <FlagSwitch
                    label="Nouveau"
                    checked={form.isNew}
                    onCheckedChange={(v) =>
                      setForm((f) => ({ ...f, isNew: v }))
                    }
                  />
                </div>
              </TabsContent>

              {/* Pricing */}
              <TabsContent value="pricing" className="space-y-4">
                <div className="grid gap-4 sm:grid-cols-3">
                  <Field label="Prix (DA)" required>
                    <Input
                      type="number"
                      value={form.price}
                      onChange={(e) =>
                        setForm((f) => ({ ...f, price: e.target.value }))
                      }
                      placeholder="4500"
                      className="bg-background/60 font-mono"
                    />
                  </Field>
                  <Field label="Prix barré (DA)">
                    <Input
                      type="number"
                      value={form.compareAtPrice}
                      onChange={(e) =>
                        setForm((f) => ({
                          ...f,
                          compareAtPrice: e.target.value,
                        }))
                      }
                      placeholder="6000"
                      className="bg-background/60 font-mono"
                    />
                  </Field>
                  <Field label="Coût (DA)">
                    <Input
                      type="number"
                      value={form.costPrice}
                      onChange={(e) =>
                        setForm((f) => ({ ...f, costPrice: e.target.value }))
                      }
                      placeholder="1800"
                      className="bg-background/60 font-mono"
                    />
                  </Field>
                </div>
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field label="Stock initial">
                    <Input
                      type="number"
                      value={form.stock}
                      onChange={(e) =>
                        setForm((f) => ({ ...f, stock: e.target.value }))
                      }
                      placeholder="100"
                      className="bg-background/60 font-mono"
                      disabled={isEdit || initialLots.length > 0}
                    />
                    {isEdit && (
                      <p className="mt-1 text-[10px] text-muted-foreground">
                        Le stock se gère via l'inventaire après création.
                      </p>
                    )}
                    {!isEdit && initialLots.length > 0 && (
                      <p className="mt-1 text-[10px] text-muted-foreground">
                        Le stock initial vient des lots ci-dessous.
                      </p>
                    )}
                  </Field>
                  <Field label="Seuil stock bas">
                    <Input
                      type="number"
                      value={form.lowStockThreshold}
                      onChange={(e) =>
                        setForm((f) => ({
                          ...f,
                          lowStockThreshold: e.target.value,
                        }))
                      }
                      placeholder="15"
                      className="bg-background/60 font-mono"
                    />
                  </Field>
                </div>
                {form.price && form.costPrice && Number(form.costPrice) > 0 && (
                  <div className="rounded-lg border border-primary/30 bg-primary/5 p-3 text-xs">
                    <span className="text-muted-foreground">Marge estimée: </span>
                    <span className="font-mono font-medium text-primary">
                      {(
                        Number(form.price) - Number(form.costPrice)
                      ).toLocaleString("fr-DZ")}{" "}
                      DA
                    </span>
                    <span className="text-muted-foreground">
                      {" "}
                      (
                      {(
                        ((Number(form.price) - Number(form.costPrice)) /
                          Number(form.price)) *
                        100
                      ).toFixed(1)}
                      %)
                    </span>
                  </div>
                )}
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field label="Code produit (logiciel)">
                    <Input
                      value={form.codeProduit}
                      onChange={(e) =>
                        setForm((f) => ({ ...f, codeProduit: e.target.value }))
                      }
                      placeholder="Ex. 42371 — sert à la synchronisation des lots"
                      className="bg-background/60 font-mono"
                    />
                  </Field>
                </div>
                {!isEdit && (
                  <div className="space-y-3 rounded-xl border border-border/60 p-4">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-sm font-medium">Lots initiaux</p>
                        <p className="text-xs text-muted-foreground">
                          Optionnel — si vous ajoutez des lots, le produit sera géré par lots dès sa création (comme les produits importés). Le prix du produit sert de prix par défaut ; chaque lot peut avoir le sien.
                        </p>
                      </div>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() =>
                          setInitialLots((prev) => [
                            ...prev,
                            { lotNumber: "", barcode: "", quantity: "", price: "", costPrice: "", expiresAt: "" },
                          ])
                        }
                      >
                        <Plus className="size-4" /> Ajouter un lot
                      </Button>
                    </div>
                    {initialLots.map((lot, idx) => (
                      <div key={idx} className="grid items-end gap-2 sm:grid-cols-7">
                        <Field label="N° lot">
                          <Input value={lot.lotNumber} placeholder="15125" onChange={(e) => setInitialLots((prev) => prev.map((l, i) => (i === idx ? { ...l, lotNumber: e.target.value } : l)))} />
                        </Field>
                        <Field label="Code barre lot">
                          <Input value={lot.barcode} onChange={(e) => setInitialLots((prev) => prev.map((l, i) => (i === idx ? { ...l, barcode: e.target.value } : l)))} />
                        </Field>
                        <Field label="Quantité">
                          <Input type="number" min="0" value={lot.quantity} onChange={(e) => setInitialLots((prev) => prev.map((l, i) => (i === idx ? { ...l, quantity: e.target.value } : l)))} />
                        </Field>
                        <Field label="Prix (DA)">
                          <Input type="number" min="0" value={lot.price} placeholder="Défaut produit" onChange={(e) => setInitialLots((prev) => prev.map((l, i) => (i === idx ? { ...l, price: e.target.value } : l)))} />
                        </Field>
                        <Field label="Coût (DA)">
                          <Input type="number" min="0" value={lot.costPrice} onChange={(e) => setInitialLots((prev) => prev.map((l, i) => (i === idx ? { ...l, costPrice: e.target.value } : l)))} />
                        </Field>
                        <Field label="Péremption">
                          <Input type="date" value={lot.expiresAt} onChange={(e) => setInitialLots((prev) => prev.map((l, i) => (i === idx ? { ...l, expiresAt: e.target.value } : l)))} />
                        </Field>
                        <Button type="button" variant="ghost" size="sm" onClick={() => setInitialLots((prev) => prev.filter((_, i) => i !== idx))}>
                          <Trash2 className="size-4" />
                        </Button>
                      </div>
                    ))}
                  </div>
                )}
              </TabsContent>

              {/* Media */}
              <TabsContent value="media" className="space-y-3">
                <div className="flex items-center justify-between">
                  <p className="text-xs text-muted-foreground">
                    {images.length} image(s) — la 1ʳᵉ est l'image principale.
                  </p>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="h-8"
                    onClick={() => fileInputRef.current?.click()}
                    disabled={uploading}
                  >
                    {uploading ? (
                      <Loader2 className="size-4 animate-spin" />
                    ) : (
                      <ImagePlus className="size-4" />
                    )}
                    Ajouter des images
                  </Button>
                  <input
                    ref={fileInputRef}
                    type="file"
                    multiple
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => onUpload(e.target.files)}
                  />
                </div>
                {images.length === 0 ? (
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="flex w-full flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-border/80 bg-card/30 py-12 text-sm text-muted-foreground transition-colors hover:border-primary/50 hover:bg-primary/5"
                  >
                    <Upload className="size-6 opacity-60" />
                    <span>
                      Glissez des images ou{" "}
                      <span className="text-primary">cliquez pour parcourir</span>
                    </span>
                    <span className="text-[10px]">PNG, JPG · max ~5 Mo</span>
                  </button>
                ) : (
                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                    {images.map((img, idx) => (
                      <div
                        key={img.uid}
                        className="group relative aspect-square overflow-hidden rounded-lg border border-border/60 bg-muted"
                      >
                        <Image
                          src={img.url}
                          alt=""
                          fill
                          sizes="120px"
                          className="object-cover"
                        />
                        {idx === 0 && (
                          <Badge className="absolute left-1.5 top-1.5 border-0 bg-primary px-1.5 py-0 text-[10px] text-primary-foreground">
                            Principale
                          </Badge>
                        )}
                        <button
                          type="button"
                          onClick={() => removeImage(img.uid)}
                          className="absolute right-1.5 top-1.5 flex size-6 items-center justify-center rounded-md bg-background/80 text-muted-foreground opacity-0 transition-opacity hover:bg-dz-red hover:text-white group-hover:opacity-100"
                        >
                          <X className="size-3.5" />
                        </button>
                        <div className="absolute inset-x-1.5 bottom-1.5 flex items-center justify-between gap-1 opacity-0 transition-opacity group-hover:opacity-100">
                          <Button
                            type="button"
                            variant="outline"
                            size="icon"
                            className="size-6 bg-background/80"
                            disabled={idx === 0}
                            onClick={() => moveImage(idx, -1)}
                          >
                            <GripVertical className="size-3" />
                          </Button>
                          <div className="flex gap-1">
                            <Button
                              type="button"
                              variant="outline"
                              size="icon"
                              className="size-6 bg-background/80"
                              disabled={idx === 0}
                              onClick={() => moveImage(idx, -1)}
                              title="Monter"
                            >
                              ↑
                            </Button>
                            <Button
                              type="button"
                              variant="outline"
                              size="icon"
                              className="size-6 bg-background/80"
                              disabled={idx === images.length - 1}
                              onClick={() => moveImage(idx, 1)}
                              title="Descendre"
                            >
                              ↓
                            </Button>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                <div className="mt-6 border-t border-border/60 pt-5">
                  <div className="mb-3 flex items-center justify-between gap-3">
                    <div>
                      <p className="text-sm font-medium">Landing page Canva</p>
                      <p className="text-xs text-muted-foreground">Exportez votre page Canva en WebP, puis ajoutez-la ici.</p>
                    </div>
                    <Button type="button" variant="outline" size="sm" onClick={() => landingInputRef.current?.click()} disabled={uploading}>
                      <FileImage className="size-4" /> {landingPageImage ? "Remplacer" : "Ajouter le WebP"}
                    </Button>
                    <input ref={landingInputRef} type="file" accept="image/webp,.webp" className="hidden" onChange={(e) => onLandingUpload(e.target.files?.[0])} />
                  </div>
                  {landingPageImage && (
                    <div className="relative overflow-hidden rounded-xl border border-border/60 bg-muted">
                      <div className="relative aspect-[4/3]">
                        <Image src={landingPageImage} alt="Aperçu landing page" fill sizes="600px" className="object-contain object-top" />
                      </div>
                      <Button type="button" variant="destructive" size="sm" className="absolute right-2 top-2" onClick={() => setLandingPageImage("")}>
                        <Trash2 className="size-4" /> Retirer
                      </Button>
                    </div>
                  )}
                </div>
              </TabsContent>

              {/* Variants / colors */}
              <TabsContent value="variants" className="space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Tags className="size-4 text-primary" />
                    <p className="text-xs text-muted-foreground">{brands.length} variante(s) de marque</p>
                  </div>
                  <Button type="button" variant="outline" size="sm" className="h-8" onClick={addBrand}>
                    <Plus className="size-4" /> Ajouter une marque
                  </Button>
                </div>
                <div className="space-y-2">
                  {brands.map((variant, idx) => (
                    <div key={idx} className="flex items-center gap-3 rounded-lg border border-border/60 bg-card/40 p-3">
                      <Input
                        value={variant.name}
                        onChange={(e) => setBrands((prev) => prev.map((item, i) => i === idx ? { ...item, name: e.target.value } : item))}
                        placeholder="Ex: Marque A"
                        className="h-8 flex-1 bg-background/60"
                      />
                      <Label className="text-[10px] text-muted-foreground">Quantité</Label>
                      <Input
                        type="number"
                        min="0"
                        value={variant.stock}
                        onChange={(e) => setBrands((prev) => prev.map((item, i) => i === idx ? { ...item, stock: Number(e.target.value) } : item))}
                        className="h-8 w-20 bg-background/60 text-right font-mono"
                      />
                      <Button type="button" variant="ghost" size="icon" className="size-8 text-dz-red" onClick={() => removeBrand(idx)}><Trash2 className="size-3.5" /></Button>
                    </div>
                  ))}
                  {brands.length === 0 && <p className="py-3 text-center text-sm text-muted-foreground">Aucune variante de marque.</p>}
                </div>

                <div className="mt-6 border-t border-border/60 pt-5">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Palette className="size-4 text-primary" />
                    <p className="text-xs text-muted-foreground">
                      {colors.length} variante(s) de couleur
                    </p>
                  </div>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="h-8"
                    onClick={addColor}
                  >
                    <Plus className="size-4" />
                    Ajouter une couleur
                  </Button>
                </div>
                <div className="space-y-2">
                  {colors.map((c, idx) => (
                    <div
                      key={idx}
                      className="flex items-center gap-3 rounded-lg border border-border/60 bg-card/40 p-3"
                    >
                      <label className="relative size-9 shrink-0 overflow-hidden rounded-lg border border-border/60">
                        <span
                          className="absolute inset-0"
                          style={{ background: c.hex }}
                        />
                        <input
                          type="color"
                          value={c.hex}
                          onChange={(e) =>
                            setColors((prev) =>
                              prev.map((p, i) =>
                                i === idx ? { ...p, hex: e.target.value } : p,
                              ),
                            )
                          }
                          className="absolute inset-0 cursor-pointer opacity-0"
                        />
                      </label>
                      <Input
                        value={c.name}
                        onChange={(e) =>
                          setColors((prev) =>
                            prev.map((p, i) =>
                              i === idx
                                ? { ...p, name: e.target.value }
                                : p,
                            ),
                          )
                        }
                        placeholder="Nom (ex: Nude, Corail)"
                        className="h-8 flex-1 bg-background/60"
                      />
                      <div className="flex items-center gap-1">
                        <Label className="text-[10px] text-muted-foreground">
                          Quantité
                        </Label>
                        <Input
                          type="number"
                          value={c.stock}
                          onChange={(e) =>
                            setColors((prev) =>
                              prev.map((p, i) =>
                                i === idx
                                  ? { ...p, stock: Number(e.target.value) }
                                  : p,
                              ),
                            )
                          }
                          className="h-8 w-20 bg-background/60 text-right font-mono"
                        />
                      </div>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="size-8 text-muted-foreground hover:bg-dz-red/10 hover:text-dz-red"
                        onClick={() => removeColor(idx)}
                      >
                        <Trash2 className="size-3.5" />
                      </Button>
                    </div>
                  ))}
                  {colors.length === 0 && (
                    <p className="text-center text-sm text-muted-foreground">
                      Aucune variante. Cliquez sur « Ajouter une couleur ».
                    </p>
                  )}
                </div>
                </div>

                <div className="mt-6 border-t border-border/60 pt-5">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <Ruler className="size-4 text-primary" />
                      <p className="text-xs text-muted-foreground">Tailles texte (S, M, L, XL) ou pointures (38, 39, 40…)</p>
                    </div>
                    <Button type="button" variant="outline" size="sm" className="h-8" onClick={addSize}>
                      <Plus className="size-4" /> Ajouter une taille
                    </Button>
                  </div>
                  <div className="mt-3 space-y-2">
                    {sizes.map((size, idx) => (
                      <div key={idx} className="flex items-center gap-3 rounded-lg border border-border/60 bg-card/40 p-3">
                        <Input
                          value={size.name}
                          onChange={(e) => setSizes((prev) => prev.map((s, i) => i === idx ? { ...s, name: e.target.value } : s))}
                          placeholder="Ex: M, XL ou 42"
                          className="h-8 flex-1 bg-background/60"
                        />
                        <Label className="text-[10px] text-muted-foreground">Quantité</Label>
                        <Input
                          type="number"
                          min="0"
                          value={size.stock}
                          onChange={(e) => setSizes((prev) => prev.map((s, i) => i === idx ? { ...s, stock: Number(e.target.value) } : s))}
                          className="h-8 w-20 bg-background/60 text-right font-mono"
                        />
                        <Button type="button" variant="ghost" size="icon" className="size-8 text-dz-red" onClick={() => removeSize(idx)}><Trash2 className="size-3.5" /></Button>
                      </div>
                    ))}
                    {sizes.length === 0 && <p className="py-3 text-center text-sm text-muted-foreground">Aucune taille — ce produit sera vendu sans sélection de taille.</p>}
                  </div>
                </div>

                <div className="mt-6 border-t border-border/60 pt-5">
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <p className="text-sm font-medium">Variantes personnalisées</p>
                      <p className="text-xs text-muted-foreground">Créez vos propres groupes : parfum, pack, matière, capacité…</p>
                    </div>
                    <Button type="button" variant="outline" size="sm" className="h-8" onClick={addCustomVariant}>
                      <Plus className="size-4" /> Nouveau groupe
                    </Button>
                  </div>
                  <div className="mt-3 space-y-4">
                    {customVariants.map((group, groupIndex) => (
                      <div key={groupIndex} className="rounded-xl border border-border/60 bg-card/40 p-3">
                        <div className="flex items-center gap-2">
                          <Input
                            value={group.name}
                            onChange={(e) => setCustomVariants((prev) => prev.map((item, index) => index === groupIndex ? { ...item, name: e.target.value } : item))}
                            placeholder="Nom de la variante (ex: Parfum)"
                            className="h-9 flex-1 bg-background/60 font-medium"
                          />
                          <Button type="button" variant="ghost" size="icon" className="size-8 text-dz-red" onClick={() => removeCustomVariant(groupIndex)}><Trash2 className="size-4" /></Button>
                        </div>
                        <div className="mt-3 space-y-2">
                          {group.options.map((option, optionIndex) => (
                            <div key={optionIndex} className="flex items-center gap-2 pl-3">
                              <Input
                                value={option.name}
                                onChange={(e) => setCustomVariants((prev) => prev.map((item, index) => index === groupIndex ? { ...item, options: item.options.map((current, currentIndex) => currentIndex === optionIndex ? { ...current, name: e.target.value } : current) } : item))}
                                placeholder="Option (ex: Vanille)"
                                className="h-8 flex-1 bg-background/60"
                              />
                              <Label className="text-[10px] text-muted-foreground">Quantité</Label>
                              <Input
                                type="number"
                                min="0"
                                value={option.stock}
                                onChange={(e) => setCustomVariants((prev) => prev.map((item, index) => index === groupIndex ? { ...item, options: item.options.map((current, currentIndex) => currentIndex === optionIndex ? { ...current, stock: Number(e.target.value) } : current) } : item))}
                                className="h-8 w-20 bg-background/60 text-right font-mono"
                              />
                              <Button type="button" variant="ghost" size="icon" className="size-8 text-muted-foreground hover:text-dz-red" onClick={() => removeCustomOption(groupIndex, optionIndex)}><X className="size-3.5" /></Button>
                            </div>
                          ))}
                          <Button type="button" variant="ghost" size="sm" className="ml-3 h-8 text-xs" onClick={() => addCustomOption(groupIndex)}><Plus className="size-3.5" /> Ajouter une option</Button>
                        </div>
                      </div>
                    ))}
                    {customVariants.length === 0 && <p className="py-3 text-center text-sm text-muted-foreground">Aucune variante personnalisée.</p>}
                  </div>
                </div>
              </TabsContent>
            </Tabs>
          </div>
        )}

        <DialogFooter className="border-t border-border/60 p-4">
          <Button
            variant="ghost"
            onClick={() => setProductFormOpen(false)}
            disabled={saving}
          >
            Annuler
          </Button>
          <Button
            onClick={onSubmit}
            disabled={saving || loadingProduct}
            className="bg-primary text-primary-foreground hover:bg-primary/90"
          >
            {saving ? (
              <Loader2 className="size-4 animate-spin" />
            ) : (
              <Plus className="size-4" />
            )}
            {isEdit ? "Enregistrer" : "Créer le produit"}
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

function FlagSwitch({
  label,
  checked,
  onCheckedChange,
}: {
  label: string;
  checked: boolean;
  onCheckedChange: (v: boolean) => void;
}) {
  return (
    <div className="flex items-center gap-2">
      <Switch checked={checked} onCheckedChange={onCheckedChange} id={`flag-${label}`} />
      <Label htmlFor={`flag-${label}`} className="cursor-pointer text-xs">
        {label}
      </Label>
    </div>
  );
}
