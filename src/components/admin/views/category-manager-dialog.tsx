"use client";

import * as React from "react";
import { Loader2, Pencil, Plus, Save, Trash2, X } from "lucide-react";
import { toast } from "sonner";
import type { Category } from "@/lib/types";
import { api } from "@/components/admin/lib";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

type Form = { name: string; slug: string; description: string; color: string; order: string };
const EMPTY: Form = { name: "", slug: "", description: "", color: "#073570", order: "" };

export function CategoryManagerDialog({
  open,
  onOpenChange,
  categories,
  onChanged,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  categories: Category[];
  onChanged: () => void;
}) {
  const [editingId, setEditingId] = React.useState<string | null>(null);
  const [form, setForm] = React.useState<Form>(EMPTY);
  const [saving, setSaving] = React.useState(false);

  const edit = (category: Category) => {
    setEditingId(category.id);
    setForm({
      name: category.name,
      slug: category.slug,
      description: category.description ?? "",
      color: category.color ?? "#073570",
      order: String(category.order),
    });
  };

  const reset = () => {
    setEditingId(null);
    setForm(EMPTY);
  };

  const save = async () => {
    if (!form.name.trim()) return toast.error("Le nom est obligatoire");
    setSaving(true);
    try {
      await api(editingId ? `/api/categories/${editingId}` : "/api/categories", {
        method: editingId ? "PUT" : "POST",
        body: JSON.stringify({ ...form, order: form.order === "" ? undefined : Number(form.order) }),
      });
      toast.success(editingId ? "Catégorie mise à jour" : "Catégorie créée");
      reset();
      onChanged();
    } catch (e: any) {
      toast.error("Enregistrement impossible", { description: e.message });
    } finally {
      setSaving(false);
    }
  };

  const remove = async (category: Category) => {
    if (!window.confirm(`Supprimer « ${category.name} » ?`)) return;
    try {
      await api(`/api/categories/${category.id}`, { method: "DELETE" });
      toast.success("Catégorie supprimée");
      if (editingId === category.id) reset();
      onChanged();
    } catch (e: any) {
      toast.error("Suppression impossible", { description: e.message });
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] max-w-3xl overflow-y-auto bg-popover sm:max-w-3xl">
        <DialogHeader>
          <DialogTitle>Gérer les catégories</DialogTitle>
          <DialogDescription>Ajoutez, renommez et organisez les catégories visibles dans la boutique.</DialogDescription>
        </DialogHeader>

        <div className="grid gap-5 md:grid-cols-[1fr_1.15fr]">
          <div className="space-y-3 rounded-xl border border-border/60 p-4">
            <h3 className="text-sm font-semibold">{editingId ? "Modifier la catégorie" : "Nouvelle catégorie"}</h3>
            <Field label="Nom">
              <Input value={form.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} placeholder="Ex. Cheveux" />
            </Field>
            <Field label="Lien (optionnel)">
              <Input value={form.slug} onChange={(e) => setForm((f) => ({ ...f, slug: e.target.value }))} placeholder="Créé depuis le nom" />
            </Field>
            <Field label="Description">
              <Textarea value={form.description} onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))} rows={3} />
            </Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Couleur">
                <Input type="color" value={form.color} onChange={(e) => setForm((f) => ({ ...f, color: e.target.value }))} className="h-10 p-1" />
              </Field>
              <Field label="Ordre">
                <Input type="number" value={form.order} onChange={(e) => setForm((f) => ({ ...f, order: e.target.value }))} placeholder="Auto" />
              </Field>
            </div>
            <div className="flex gap-2">
              <Button onClick={save} disabled={saving} className="flex-1">
                {saving ? <Loader2 className="size-4 animate-spin" /> : editingId ? <Save className="size-4" /> : <Plus className="size-4" />}
                {editingId ? "Enregistrer" : "Ajouter"}
              </Button>
              {editingId && <Button variant="outline" size="icon" onClick={reset}><X className="size-4" /></Button>}
            </div>
          </div>

          <div className="space-y-2">
            {categories.map((category) => (
              <div key={category.id} className="flex items-center gap-3 rounded-lg border border-border/60 bg-card/40 p-3">
                <span className="size-5 shrink-0 rounded-full border" style={{ backgroundColor: category.color ?? "#073570" }} />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">{category.name}</p>
                  <p className="truncate text-xs text-muted-foreground">/categories/{category.slug} · {category._count?.products ?? 0} produit(s)</p>
                </div>
                <Button variant="ghost" size="icon" onClick={() => edit(category)}><Pencil className="size-4" /></Button>
                <Button variant="ghost" size="icon" className="text-dz-red" onClick={() => remove(category)} disabled={(category._count?.products ?? 0) > 0}><Trash2 className="size-4" /></Button>
              </div>
            ))}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return <div className="space-y-1.5"><Label className="text-xs text-muted-foreground">{label}</Label>{children}</div>;
}
