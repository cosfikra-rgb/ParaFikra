"use client";

import * as React from "react";
import Image from "next/image";
import {
  Award,
  Globe,
  Loader2,
  Pencil,
  Plus,
  RefreshCw,
  Save,
  Trash2,
  Upload,
  X,
  Sparkles,
} from "lucide-react";
import { toast } from "sonner";
import type { BrandItem } from "@/lib/types";
import { api } from "@/components/admin/lib";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";

type BrandForm = {
  name: string;
  slug: string;
  logo: string;
  website: string;
  order: string;
  isActive: boolean;
};

const EMPTY_FORM: BrandForm = {
  name: "",
  slug: "",
  logo: "",
  website: "",
  order: "",
  isActive: true,
};

export function BrandsManagerDialog({
  open,
  onOpenChange,
  onChanged,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onChanged?: () => void;
}) {
  const [brands, setBrands] = React.useState<BrandItem[]>([]);
  const [loading, setLoading] = React.useState(false);
  const [editingId, setEditingId] = React.useState<string | null>(null);
  const [form, setForm] = React.useState<BrandForm>(EMPTY_FORM);
  const [saving, setSaving] = React.useState(false);
  const [uploading, setUploading] = React.useState(false);
  const fileInputRef = React.useRef<HTMLInputElement | null>(null);

  const loadBrands = React.useCallback(async () => {
    try {
      const data = await api<{ brands: BrandItem[] }>("/api/brands?all=true", undefined, { cache: false });
      setBrands(data.brands || []);
    } catch (e: any) {
      toast.error("Impossible de charger les marques", { description: e.message });
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    let alive = true;
    if (open) {
      api<{ brands: BrandItem[] }>("/api/brands?all=true", undefined, { cache: false })
        .then((data) => {
          if (alive) setBrands(data.brands || []);
        })
        .catch((e: any) => {
          if (alive) toast.error("Impossible de charger les marques", { description: e.message });
        })
        .finally(() => {
          if (alive) setLoading(false);
        });
    }
    return () => {
      alive = false;
    };
  }, [open]);

  const edit = (brand: BrandItem) => {
    setEditingId(brand.id);
    setForm({
      name: brand.name,
      slug: brand.slug,
      logo: brand.logo ?? "",
      website: brand.website ?? "",
      order: String(brand.order ?? 0),
      isActive: brand.isActive,
    });
  };

  const reset = () => {
    setEditingId(null);
    setForm(EMPTY_FORM);
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploading(true);
    try {
      const fd = new FormData();
      fd.append("files", file);
      const res = await fetch("/api/upload", { method: "POST", body: fd });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Échec de l'upload");
      if (data.urls && data.urls[0]) {
        setForm((f) => ({ ...f, logo: data.urls[0] }));
        toast.success("Logo téléversé avec succès");
      }
    } catch (err: any) {
      toast.error("Erreur de téléversement", { description: err.message });
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  const save = async () => {
    if (!form.name.trim()) {
      return toast.error("Le nom de la marque est obligatoire");
    }
    setSaving(true);
    try {
      const payload = {
        name: form.name.trim(),
        slug: form.slug.trim() || undefined,
        logo: form.logo.trim() || null,
        website: form.website.trim() || null,
        order: form.order === "" ? 0 : Number(form.order) || 0,
        isActive: form.isActive,
      };

      if (editingId) {
        await api(`/api/brands/${editingId}`, {
          method: "PUT",
          body: JSON.stringify(payload),
        });
        toast.success("Marque mise à jour");
      } else {
        await api("/api/brands", {
          method: "POST",
          body: JSON.stringify(payload),
        });
        toast.success("Marque ajoutée");
      }

      reset();
      loadBrands();
      onChanged?.();
    } catch (e: any) {
      toast.error("Enregistrement impossible", { description: e.message });
    } finally {
      setSaving(false);
    }
  };

  const toggleActive = async (brand: BrandItem) => {
    try {
      await api(`/api/brands/${brand.id}`, {
        method: "PUT",
        body: JSON.stringify({ isActive: !brand.isActive }),
      });
      setBrands((prev) =>
        prev.map((b) => (b.id === brand.id ? { ...b, isActive: !b.isActive } : b))
      );
      toast.success(brand.isActive ? "Marque désactivée" : "Marque activée");
      onChanged?.();
    } catch (e: any) {
      toast.error("Action impossible", { description: e.message });
    }
  };

  const remove = async (brand: BrandItem) => {
    if (!window.confirm(`Supprimer la marque « ${brand.name} » ?`)) return;
    try {
      await api(`/api/brands/${brand.id}`, { method: "DELETE" });
      toast.success("Marque supprimée");
      if (editingId === brand.id) reset();
      loadBrands();
      onChanged?.();
    } catch (e: any) {
      toast.error("Suppression impossible", { description: e.message });
    }
  };

  const seedDefaultBrands = async () => {
    try {
      setLoading(true);
      const res = await api<{ ok: boolean; createdCount: number }>("/api/brands/seed", {
        method: "POST",
      });
      toast.success(`${res.createdCount} marque(s) suggérée(s) ajoutée(s)`);
      loadBrands();
      onChanged?.();
    } catch (e: any) {
      toast.error("Erreur", { description: e.message });
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] max-w-4xl overflow-y-auto bg-popover sm:max-w-4xl">
        <DialogHeader>
          <div className="flex items-center justify-between pr-6">
            <div>
              <DialogTitle className="font-display text-lg">
                Gestion des marques & laboratoires
              </DialogTitle>
              <DialogDescription className="text-xs">
                Gérez les logos et marques qui s&apos;affichent dans le carrousel des marques partenaires.
              </DialogDescription>
            </div>
            {brands.length === 0 && !loading && (
              <Button
                variant="outline"
                size="sm"
                onClick={seedDefaultBrands}
                className="gap-1.5 text-xs text-primary border-primary/30 hover:bg-primary/5"
              >
                <Sparkles className="size-3.5" />
                Charger des marques suggérées
              </Button>
            )}
          </div>
        </DialogHeader>

        <div className="grid gap-5 md:grid-cols-[1.1fr_1.3fr]">
          {/* Form */}
          <div className="space-y-4 rounded-xl border border-border/60 bg-card/40 p-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-foreground">
                {editingId ? "Modifier la marque" : "Ajouter une marque"}
              </h3>
              {editingId && (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={reset}
                  className="h-7 px-2 text-xs text-muted-foreground"
                >
                  <X className="size-3.5 mr-1" />
                  Annuler
                </Button>
              )}
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs text-muted-foreground">Nom de la marque *</Label>
              <Input
                value={form.name}
                onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                placeholder="Ex. La Roche-Posay, Avène, CeraVe"
                className="bg-background/60"
              />
            </div>

            {/* Logo image upload or URL */}
            <div className="space-y-2">
              <Label className="text-xs text-muted-foreground">Logo de la marque</Label>
              <div className="flex items-center gap-3">
                <div className="relative flex size-14 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-border/60 bg-background/80">
                  {form.logo ? (
                    <Image
                      src={form.logo}
                      alt={form.name || "Logo"}
                      fill
                      className="object-contain p-1"
                    />
                  ) : (
                    <Award className="size-6 text-muted-foreground/40" />
                  )}
                </div>
                <div className="flex-1 space-y-1.5">
                  <div className="flex gap-2">
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="image/*"
                      onChange={handleFileUpload}
                      className="hidden"
                    />
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => fileInputRef.current?.click()}
                      disabled={uploading}
                      className="h-8 text-xs gap-1.5"
                    >
                      {uploading ? (
                        <Loader2 className="size-3.5 animate-spin" />
                      ) : (
                        <Upload className="size-3.5" />
                      )}
                      Téléverser logo
                    </Button>
                    {form.logo && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => setForm((f) => ({ ...f, logo: "" }))}
                        className="h-8 px-2 text-xs text-destructive hover:bg-destructive/10"
                      >
                        Retirer
                      </Button>
                    )}
                  </div>
                  <Input
                    value={form.logo}
                    onChange={(e) => setForm((f) => ({ ...f, logo: e.target.value }))}
                    placeholder="Ou collez l'URL d'une image"
                    className="h-8 text-xs bg-background/60"
                  />
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label className="text-xs text-muted-foreground">Ordre d&apos;affichage</Label>
                <Input
                  type="number"
                  value={form.order}
                  onChange={(e) => setForm((f) => ({ ...f, order: e.target.value }))}
                  placeholder="0"
                  className="bg-background/60"
                />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs text-muted-foreground">Lien / Site officiel</Label>
                <Input
                  type="url"
                  value={form.website}
                  onChange={(e) => setForm((f) => ({ ...f, website: e.target.value }))}
                  placeholder="https://..."
                  className="bg-background/60 text-xs"
                />
              </div>
            </div>

            <div className="flex items-center justify-between rounded-lg border border-border/40 bg-background/40 p-3">
              <div>
                <span className="text-xs font-medium text-foreground block">Visible dans le carrousel</span>
                <span className="text-[11px] text-muted-foreground">Affiche cette marque aux visiteurs</span>
              </div>
              <Switch
                checked={form.isActive}
                onCheckedChange={(v) => setForm((f) => ({ ...f, isActive: v }))}
              />
            </div>

            <Button
              onClick={save}
              disabled={saving || uploading}
              className="w-full gap-2 bg-primary text-primary-foreground hover:bg-primary/90"
            >
              {saving ? <Loader2 className="size-4 animate-spin" /> : <Save className="size-4" />}
              {editingId ? "Mettre à jour la marque" : "Enregistrer la marque"}
            </Button>
          </div>

          {/* List of brands */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Marques configurées ({brands.length})
              </span>
              <Button
                variant="ghost"
                size="sm"
                onClick={loadBrands}
                disabled={loading}
                className="h-7 px-2 text-xs text-muted-foreground hover:text-foreground"
              >
                <RefreshCw className={`size-3.5 mr-1 ${loading ? "animate-spin" : ""}`} />
                Actualiser
              </Button>
            </div>

            {loading && brands.length === 0 ? (
              <div className="flex h-48 items-center justify-center">
                <Loader2 className="size-6 animate-spin text-primary" />
              </div>
            ) : brands.length === 0 ? (
              <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-border/60 p-8 text-center">
                <Award className="size-10 text-muted-foreground/30 mb-2" />
                <p className="text-sm font-medium text-foreground">Aucune marque configurée</p>
                <p className="mt-1 text-xs text-muted-foreground max-w-xs">
                  Ajoutez vos marques partenaires ci-contre ou chargez des marques suggérées.
                </p>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={seedDefaultBrands}
                  className="mt-4 gap-1.5 text-xs text-primary"
                >
                  <Sparkles className="size-3.5" />
                  Charger les marques suggérées
                </Button>
              </div>
            ) : (
              <div className="max-h-[380px] space-y-2 overflow-y-auto pr-1">
                {brands.map((brand) => (
                  <div
                    key={brand.id}
                    className={`flex items-center justify-between gap-3 rounded-lg border p-2.5 transition-colors ${
                      editingId === brand.id
                        ? "border-primary bg-primary/5"
                        : "border-border/60 bg-card/60 hover:bg-card"
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="relative flex size-10 shrink-0 items-center justify-center overflow-hidden rounded-md border border-border/50 bg-background/80">
                        {brand.logo ? (
                          <Image
                            src={brand.logo}
                            alt={brand.name}
                            fill
                            className="object-contain p-1"
                          />
                        ) : (
                          <Award className="size-4 text-muted-foreground/60" />
                        )}
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <p className="truncate text-xs font-semibold text-foreground">
                            {brand.name}
                          </p>
                          <Badge
                            variant="outline"
                            className={`px-1.5 py-0 text-[10px] ${
                              brand.isActive
                                ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-400"
                                : "border-muted bg-muted/30 text-muted-foreground"
                            }`}
                          >
                            {brand.isActive ? "Actif" : "Masqué"}
                          </Badge>
                        </div>
                        <p className="text-[11px] text-muted-foreground">
                          Ordre: {brand.order ?? 0}
                          {brand.website && (
                            <span className="ml-2 inline-flex items-center gap-0.5 text-primary">
                              <Globe className="size-2.5" /> Lien
                            </span>
                          )}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => toggleActive(brand)}
                        title={brand.isActive ? "Désactiver" : "Activer"}
                        className="size-7 text-muted-foreground hover:text-foreground"
                      >
                        <Switch checked={brand.isActive} className="scale-75 pointer-events-none" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => edit(brand)}
                        className="size-7 text-muted-foreground hover:text-foreground"
                      >
                        <Pencil className="size-3.5" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => remove(brand)}
                        className="size-7 text-muted-foreground hover:text-destructive"
                      >
                        <Trash2 className="size-3.5" />
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
