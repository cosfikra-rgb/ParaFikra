"use client";

import * as React from "react";
import {
  Award,
  Layers,
  Loader2,
  Save,
  Sparkles,
  TrendingUp,
  Sliders,
} from "lucide-react";
import { toast } from "sonner";
import { api } from "@/components/admin/lib";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { BrandsManagerDialog } from "./brands-manager-dialog";

interface CarouselSettingsData {
  newProductsEnabled: boolean;
  newProductsCount: number;
  newProductsTitle: string;
  newProductsSubtitle: string | null;

  bestSellersEnabled: boolean;
  bestSellersCount: number;
  bestSellersTitle: string;
  bestSellersSubtitle: string | null;

  brandsCarouselEnabled: boolean;
  brandsCarouselTitle: string;
  brandsCarouselSubtitle: string | null;
}

export function StorefrontCarouselsCard({ onBrandsChanged }: { onBrandsChanged?: () => void }) {
  const [values, setValues] = React.useState<CarouselSettingsData>({
    newProductsEnabled: true,
    newProductsCount: 5,
    newProductsTitle: "Nouveautés",
    newProductsSubtitle: "Découvrez nos derniers arrivages et soins d'exception",

    bestSellersEnabled: true,
    bestSellersCount: 8,
    bestSellersTitle: "Meilleures Ventes",
    bestSellersSubtitle: "Les soins et produits les plus plébiscités par nos clients",

    brandsCarouselEnabled: true,
    brandsCarouselTitle: "Nos Marques Partenaires",
    brandsCarouselSubtitle: "Les plus grands laboratoires dermatologiques et de parapharmacie",
  });

  const [loading, setLoading] = React.useState(true);
  const [saving, setSaving] = React.useState(false);
  const [brandsDialogOpen, setBrandsDialogOpen] = React.useState(false);

  React.useEffect(() => {
    api<{ settings: CarouselSettingsData }>("/api/storefront/settings", undefined, { cache: false })
      .then(({ settings }) => {
        setValues({
          newProductsEnabled: settings.newProductsEnabled ?? true,
          newProductsCount: settings.newProductsCount ?? 5,
          newProductsTitle: settings.newProductsTitle ?? "Nouveautés",
          newProductsSubtitle: settings.newProductsSubtitle ?? "Découvrez nos derniers arrivages et soins d'exception",

          bestSellersEnabled: settings.bestSellersEnabled ?? true,
          bestSellersCount: settings.bestSellersCount ?? 8,
          bestSellersTitle: settings.bestSellersTitle ?? "Meilleures Ventes",
          bestSellersSubtitle: settings.bestSellersSubtitle ?? "Les soins et produits les plus plébiscités par nos clients",

          brandsCarouselEnabled: settings.brandsCarouselEnabled ?? true,
          brandsCarouselTitle: settings.brandsCarouselTitle ?? "Nos Marques Partenaires",
          brandsCarouselSubtitle: settings.brandsCarouselSubtitle ?? "Les plus grands laboratoires dermatologiques et de parapharmacie",
        });
      })
      .catch((error) => toast.error("Chargement impossible des carrousels", { description: error.message }))
      .finally(() => setLoading(false));
  }, []);

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await api("/api/storefront/settings", {
        method: "PUT",
        body: JSON.stringify(values),
      });
      toast.success("Paramètres des carrousels enregistrés");
    } catch (error: any) {
      toast.error("Échec de l'enregistrement", { description: error.message || "Erreur" });
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <Card id="carrousels" className="glass gap-0 border-border/60 p-0 lg:col-span-2 scroll-mt-20">
        <CardHeader className="flex-row items-center justify-between border-b border-border/60 p-5">
          <div className="flex items-center gap-3">
            <div className="flex size-10 items-center justify-center rounded-xl bg-primary/10 text-primary">
              <Layers className="size-5" />
            </div>
            <div>
              <CardTitle className="font-display text-base">
                Carrousels de la page d&apos;accueil
              </CardTitle>
              <CardDescription className="text-xs">
                Gérez la visibilité, le nombre de produits et les titres des carrousels d&apos;accueil
              </CardDescription>
            </div>
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setBrandsDialogOpen(true)}
            className="gap-1.5 text-xs border-primary/30 text-primary hover:bg-primary/5"
          >
            <Award className="size-3.5" />
            Gérer les marques & logos
          </Button>
        </CardHeader>

        <CardContent className="p-5">
          {loading ? (
            <div className="flex h-40 items-center justify-center">
              <Loader2 className="size-6 animate-spin text-primary" />
            </div>
          ) : (
            <form onSubmit={save} className="space-y-6">
              {/* Section 1: Nouveautés */}
              <div className="rounded-xl border border-border/60 bg-card/40 p-4 space-y-4">
                <div className="flex items-center justify-between border-b border-border/40 pb-3">
                  <div className="flex items-center gap-2">
                    <Sparkles className="size-4 text-primary" />
                    <div>
                      <h4 className="text-sm font-semibold text-foreground">
                        Carrousel « Nouveautés »
                      </h4>
                      <p className="text-[11px] text-muted-foreground">
                        S&apos;affiche avant « À chaque jour, son essentiel »
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs text-muted-foreground">
                      {values.newProductsEnabled ? "Activé" : "Désactivé"}
                    </span>
                    <Switch
                      checked={values.newProductsEnabled}
                      onCheckedChange={(checked) =>
                        setValues((v) => ({ ...v, newProductsEnabled: checked }))
                      }
                    />
                  </div>
                </div>

                <div className="grid gap-3 sm:grid-cols-3">
                  <div className="space-y-1.5">
                    <Label className="text-xs text-muted-foreground">
                      Nombre de produits à afficher * (défaut : 5)
                    </Label>
                    <Input
                      type="number"
                      min={1}
                      max={30}
                      value={values.newProductsCount}
                      onChange={(e) =>
                        setValues((v) => ({
                          ...v,
                          newProductsCount: parseInt(e.target.value, 10) || 0,
                        }))
                      }
                      disabled={!values.newProductsEnabled}
                      className="bg-background/60"
                      placeholder="5"
                    />
                  </div>
                  <div className="space-y-1.5 sm:col-span-2">
                    <Label className="text-xs text-muted-foreground">Titre du carrousel</Label>
                    <Input
                      value={values.newProductsTitle}
                      onChange={(e) =>
                        setValues((v) => ({ ...v, newProductsTitle: e.target.value }))
                      }
                      disabled={!values.newProductsEnabled}
                      className="bg-background/60"
                      placeholder="Nouveautés"
                    />
                  </div>
                  <div className="space-y-1.5 sm:col-span-3">
                    <Label className="text-xs text-muted-foreground">Sous-titre (optionnel)</Label>
                    <Input
                      value={values.newProductsSubtitle ?? ""}
                      onChange={(e) =>
                        setValues((v) => ({ ...v, newProductsSubtitle: e.target.value }))
                      }
                      disabled={!values.newProductsEnabled}
                      className="bg-background/60"
                      placeholder="Découvrez nos derniers arrivages et soins d'exception"
                    />
                  </div>
                </div>
              </div>

              {/* Section 2: Meilleures Ventes */}
              <div className="rounded-xl border border-border/60 bg-card/40 p-4 space-y-4">
                <div className="flex items-center justify-between border-b border-border/40 pb-3">
                  <div className="flex items-center gap-2">
                    <TrendingUp className="size-4 text-amber-500" />
                    <div>
                      <h4 className="text-sm font-semibold text-foreground">
                        Carrousel « Meilleures Ventes »
                      </h4>
                      <p className="text-[11px] text-muted-foreground">
                        S&apos;affiche sous la grille des produits du catalogue
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs text-muted-foreground">
                      {values.bestSellersEnabled ? "Activé" : "Désactivé"}
                    </span>
                    <Switch
                      checked={values.bestSellersEnabled}
                      onCheckedChange={(checked) =>
                        setValues((v) => ({ ...v, bestSellersEnabled: checked }))
                      }
                    />
                  </div>
                </div>

                <div className="grid gap-3 sm:grid-cols-3">
                  <div className="space-y-1.5">
                    <Label className="text-xs text-muted-foreground">
                      Nombre de produits à afficher * (défaut : 8)
                    </Label>
                    <Input
                      type="number"
                      min={1}
                      max={30}
                      value={values.bestSellersCount}
                      onChange={(e) =>
                        setValues((v) => ({
                          ...v,
                          bestSellersCount: parseInt(e.target.value, 10) || 0,
                        }))
                      }
                      disabled={!values.bestSellersEnabled}
                      className="bg-background/60"
                      placeholder="8"
                    />
                  </div>
                  <div className="space-y-1.5 sm:col-span-2">
                    <Label className="text-xs text-muted-foreground">Titre du carrousel</Label>
                    <Input
                      value={values.bestSellersTitle}
                      onChange={(e) =>
                        setValues((v) => ({ ...v, bestSellersTitle: e.target.value }))
                      }
                      disabled={!values.bestSellersEnabled}
                      className="bg-background/60"
                      placeholder="Meilleures Ventes"
                    />
                  </div>
                  <div className="space-y-1.5 sm:col-span-3">
                    <Label className="text-xs text-muted-foreground">Sous-titre (optionnel)</Label>
                    <Input
                      value={values.bestSellersSubtitle ?? ""}
                      onChange={(e) =>
                        setValues((v) => ({ ...v, bestSellersSubtitle: e.target.value }))
                      }
                      disabled={!values.bestSellersEnabled}
                      className="bg-background/60"
                      placeholder="Les soins et produits les plus plébiscités par nos clients"
                    />
                  </div>
                </div>
              </div>

              {/* Section 3: Marques Partenaires */}
              <div className="rounded-xl border border-border/60 bg-card/40 p-4 space-y-4">
                <div className="flex items-center justify-between border-b border-border/40 pb-3">
                  <div className="flex items-center gap-2">
                    <Award className="size-4 text-primary" />
                    <div>
                      <h4 className="text-sm font-semibold text-foreground">
                        Carrousel « Marques & Laboratoires »
                      </h4>
                      <p className="text-[11px] text-muted-foreground">
                        S&apos;affiche en bas de page pour mettre en valeur vos marques partenaires
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs text-muted-foreground">
                      {values.brandsCarouselEnabled ? "Activé" : "Désactivé"}
                    </span>
                    <Switch
                      checked={values.brandsCarouselEnabled}
                      onCheckedChange={(checked) =>
                        setValues((v) => ({ ...v, brandsCarouselEnabled: checked }))
                      }
                    />
                  </div>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label className="text-xs text-muted-foreground">Titre du carrousel</Label>
                    <Input
                      value={values.brandsCarouselTitle}
                      onChange={(e) =>
                        setValues((v) => ({ ...v, brandsCarouselTitle: e.target.value }))
                      }
                      disabled={!values.brandsCarouselEnabled}
                      className="bg-background/60"
                      placeholder="Nos Marques Partenaires"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label className="text-xs text-muted-foreground">Sous-titre (optionnel)</Label>
                    <Input
                      value={values.brandsCarouselSubtitle ?? ""}
                      onChange={(e) =>
                        setValues((v) => ({ ...v, brandsCarouselSubtitle: e.target.value }))
                      }
                      disabled={!values.brandsCarouselEnabled}
                      className="bg-background/60"
                      placeholder="Les plus grands laboratoires dermatologiques et de parapharmacie"
                    />
                  </div>
                </div>

                <div className="flex items-center justify-between rounded-lg border border-border/40 bg-background/50 p-3">
                  <div className="text-xs text-muted-foreground">
                    Astuce : Cliquez sur « Gérer les marques » pour ajouter des marques, téléverser des logos et réordonner la liste.
                  </div>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => setBrandsDialogOpen(true)}
                    className="gap-1.5 text-xs shrink-0"
                  >
                    <Sliders className="size-3.5" />
                    Gérer la liste des marques
                  </Button>
                </div>
              </div>

              {/* Submit button */}
              <div className="flex justify-end pt-2">
                <Button
                  type="submit"
                  disabled={saving}
                  className="gap-2 bg-primary text-primary-foreground hover:bg-primary/90"
                >
                  {saving ? <Loader2 className="size-4 animate-spin" /> : <Save className="size-4" />}
                  Enregistrer les carrousels
                </Button>
              </div>
            </form>
          )}
        </CardContent>
      </Card>

      <BrandsManagerDialog
        open={brandsDialogOpen}
        onOpenChange={setBrandsDialogOpen}
        onChanged={onBrandsChanged}
      />
    </>
  );
}
