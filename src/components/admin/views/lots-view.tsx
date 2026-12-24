"use client";

import * as React from "react";
import {
  Search,
  Layers,
  Package,
  Upload,
  RefreshCw,
  AlertTriangle,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  ChevronUp,
  FileSpreadsheet,
  CheckCircle2,
  Loader2,
} from "lucide-react";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { toast } from "sonner";
import { api } from "@/components/admin/lib";
import { useAdminUI } from "@/lib/store/admin-ui";
import { formatDA } from "@/lib/format";

interface LotRow {
  id: string;
  label: string;
  lotNumber: string | null;
  barcode: string | null;
  expiresAt: string | null;
  price: number;
  costPrice: number;
  quantity: number;
  isEnabled: boolean;
}

interface LotProduct {
  id: string;
  name: string;
  codeProduit: string | null;
  publicationStatus: string;
  category?: { name: string } | null;
  lots: LotRow[];
}

interface LotsResponse {
  products: LotProduct[];
  total: number;
  summary: {
    products: number;
    lots: number;
    units: number;
    expiringSoon: number;
    expired: number;
  };
}

interface SyncResponse {
  mode: "preview" | "apply";
  parse: { sourceRows: number; skippedRows: number; products: number; lots: number; totalQuantity: number };
  backfills: { count: number; conflicts: { name: string; codes: string[] }[] };
  plan: {
    totals: {
      matched: number; updatedLots: number; newLots: number; vanishedLots: number;
      outOfStock: number; ignored: number; absent: number;
    };
    outOfStock: { codeProduit: string; name: string }[];
    ignored: { codeProduit: string; name: string; totalQuantity: number }[];
    absentFromExport: { codeProduit: string | null; name: string }[];
  };
  report?: {
    updatedProducts: number; lotsUpdated: number; lotsCreated: number;
    lotsVanished: number; outOfStock: number;
  };
}

function expiryBadge(iso: string | null) {
  if (!iso) return <Badge variant="outline" className="text-[10px]">Sans date</Badge>;
  const today = new Date();
  const day = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`;
  const in6 = new Date(today);
  in6.setMonth(in6.getMonth() + 6);
  const in6Day = `${in6.getFullYear()}-${String(in6.getMonth() + 1).padStart(2, "0")}-${String(in6.getDate()).padStart(2, "0")}`;
  const label = new Date(`${iso.slice(0, 10)}T00:00:00`).toLocaleDateString("fr-FR");
  if (iso.slice(0, 10) < day)
    return <Badge className="bg-red-600 text-[10px] text-white">Périmé · {label}</Badge>;
  if (iso.slice(0, 10) < in6Day)
    return <Badge className="bg-amber-500 text-[10px] text-white">&lt; 6 mois · {label}</Badge>;
  return <Badge variant="outline" className="text-[10px]">{label}</Badge>;
}

export function LotsView() {
  const { refreshTick, refresh } = useAdminUI();
  const [data, setData] = React.useState<LotsResponse | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [search, setSearch] = React.useState("");
  const [page, setPage] = React.useState(1);
  const [expanded, setExpanded] = React.useState<Set<string>>(new Set());

  const [file, setFile] = React.useState<File | null>(null);
  const [syncing, setSyncing] = React.useState(false);
  const [syncMode, setSyncMode] = React.useState<"preview" | "apply" | null>(null);
  const [preview, setPreview] = React.useState<SyncResponse | null>(null);

  const load = React.useCallback(() => {
    let alive = true;
    setLoading(true);
    const params = new URLSearchParams({ page: String(page) });
    if (search.trim()) params.set("q", search.trim());
    api<LotsResponse>(`/api/admin/lots?${params}`)
      .then((res) => alive && setData(res))
      .catch((e) => toast.error("Erreur chargement des lots", { description: e.message }))
      .finally(() => alive && setLoading(false));
    return () => {
      alive = false;
    };
  }, [page, search]);

  React.useEffect(() => load(), [load, refreshTick]);

  const runSync = async (mode: "preview" | "apply") => {
    if (!file) return;
    setSyncing(true);
    setSyncMode(mode);
    try {
      const form = new FormData();
      form.append("file", file);
      form.append("mode", mode);
      const res = await fetch("/api/admin/lots/sync", { method: "POST", body: form });
      const json = (await res.json()) as SyncResponse & { error?: string };
      if (!res.ok) throw new Error(json.error ?? "Échec de la synchronisation");
      if (mode === "preview") {
        setPreview(json);
        toast.success("Prévisualisation prête", {
          description: `${json.plan.totals.matched} produits correspondants, ${json.plan.totals.outOfStock} en rupture, ${json.plan.totals.ignored} ignorés.`,
        });
      } else {
        toast.success("Synchronisation appliquée", {
          description: `${json.report?.lotsUpdated ?? 0} lots mis à jour, ${json.report?.lotsCreated ?? 0} créés, ${json.report?.outOfStock ?? 0} produits en rupture de stock.`,
        });
        setPreview(null);
        refresh();
      }
    } catch (e: any) {
      toast.error("Synchronisation impossible", { description: e.message });
    } finally {
      setSyncing(false);
      setSyncMode(null);
    }
  };

  const totalPages = data ? Math.max(1, Math.ceil(data.total / 25)) : 1;

  return (
    <div className="space-y-4">
      {data && (
        <div className="flex flex-wrap gap-2">
          <Badge variant="secondary" className="gap-1"><Package size={13} /> {data.summary.products} produits gérés par lots</Badge>
          <Badge variant="secondary" className="gap-1"><Layers size={13} /> {data.summary.lots} lots</Badge>
          <Badge variant="secondary">{data.summary.units.toLocaleString("fr-FR")} unités</Badge>
          <Badge className="gap-1 bg-amber-500 text-white"><AlertTriangle size={13} /> {data.summary.expiringSoon} péremptions &lt; 6 mois</Badge>
          <Badge className="gap-1 bg-red-600 text-white"><AlertTriangle size={13} /> {data.summary.expired} périmés</Badge>
        </div>
      )}

      <Card className="space-y-3 p-4">
        <div className="flex items-center gap-2">
          <FileSpreadsheet className="size-5 text-primary" />
          <div>
            <p className="text-sm font-semibold">Synchroniser avec le logiciel</p>
            <p className="text-xs text-muted-foreground">
              Export Excel des lots (même format que Lots_filtre). Correspondance par code produit :
              quantité 0 → produit affiché en rupture de stock ; produit inconnu du site → ignoré ; produit absent de l&apos;export → intact.
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Input
            type="file"
            accept=".xlsx,.xls"
            className="max-w-xs"
            onChange={(e) => {
              setFile(e.target.files?.[0] ?? null);
              setPreview(null);
            }}
          />
          <Button variant="outline" disabled={!file || syncing} onClick={() => runSync("preview")}>
            {syncing && syncMode === "preview" ? (
              <Loader2 size={15} className="mr-1 animate-spin" />
            ) : (
              <RefreshCw size={15} className="mr-1" />
            )}
            {syncing && syncMode === "preview" ? "Prévisualisation…" : "Prévisualiser"}
          </Button>
          <AlertDialog>
            <AlertDialogTrigger asChild>
              <Button disabled={!file || !preview || syncing}>
                {syncing && syncMode === "apply" ? (
                  <Loader2 size={15} className="mr-1 animate-spin" />
                ) : (
                  <Upload size={15} className="mr-1" />
                )}
                {syncing && syncMode === "apply" ? "Synchronisation…" : "Appliquer la synchronisation"}
              </Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>Appliquer la synchronisation ?</AlertDialogTitle>
                <AlertDialogDescription>
                  Les quantités et prix des lots des produits connus seront remplacés par ceux du fichier,
                  les produits à quantité zéro resteront sur le site en rupture de stock, et les produits inconnus seront ignorés.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Annuler</AlertDialogCancel>
                <AlertDialogAction onClick={() => runSync("apply")}>Appliquer</AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </div>

        {syncing && syncMode && <SyncProgress mode={syncMode} />}

        {preview && !syncing && (
          <div className="space-y-2 rounded-lg border border-border/60 p-3 text-sm">
            <p className="flex items-center gap-2 font-medium">
              <CheckCircle2 size={15} className="text-primary" />
              Fichier lu : {preview.parse.sourceRows} lignes · {preview.parse.products} produits · {preview.parse.totalQuantity.toLocaleString("fr-FR")} unités
              {preview.backfills.count > 0 && <> · {preview.backfills.count} codes produit récupérés depuis les lots existants</>}
            </p>
            <div className="flex flex-wrap gap-2">
              <Badge variant="secondary">{preview.plan.totals.matched} correspondances</Badge>
              <Badge variant="secondary">{preview.plan.totals.updatedLots} lots mis à jour</Badge>
              <Badge variant="secondary">{preview.plan.totals.newLots} nouveaux lots</Badge>
              <Badge variant="secondary">{preview.plan.totals.vanishedLots} lots disparus (→ 0)</Badge>
              <Badge className="bg-amber-500 text-white">{preview.plan.totals.outOfStock} en rupture (quantité 0)</Badge>
              <Badge variant="outline">{preview.plan.totals.ignored} ignorés (pas sur le site)</Badge>
              <Badge variant="outline">{preview.plan.totals.absent} absents de l&apos;export (intacts)</Badge>
            </div>
            {preview.plan.outOfStock.length > 0 && (
              <p className="text-xs text-amber-600">
                En rupture : {preview.plan.outOfStock.slice(0, 10).map((r) => `${r.name} (${r.codeProduit})`).join(" · ")}
                {preview.plan.outOfStock.length > 10 && ` · +${preview.plan.outOfStock.length - 10}`}
              </p>
            )}
            {preview.backfills.conflicts.length > 0 && (
              <p className="text-xs text-amber-600">
                Codes ambigus (plusieurs codes source, produits laissés de côté) :{" "}
                {preview.backfills.conflicts.slice(0, 5).map((c) => c.name).join(" · ")}
              </p>
            )}
          </div>
        )}
      </Card>

      <Card className="p-4">
        <div className="mb-3 flex items-center gap-2">
          <div className="relative max-w-sm flex-1">
            <Search className="absolute left-2 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              placeholder="Rechercher par nom ou code produit…"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              className="pl-8"
            />
          </div>
        </div>

        {loading ? (
          <div className="space-y-2">
            {[...Array(6)].map((_, i) => (
              <Skeleton key={i} className="h-12 w-full" />
            ))}
          </div>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Produit</TableHead>
                <TableHead>Catégorie</TableHead>
                <TableHead className="text-right">Lots</TableHead>
                <TableHead className="text-right">Stock</TableHead>
                <TableHead>Péremption proche</TableHead>
                <TableHead />
              </TableRow>
            </TableHeader>
            <TableBody>
              {(data?.products ?? []).map((p) => {
                const stock = p.lots.reduce((n, l) => n + l.quantity, 0);
                const nearest = p.lots.map((l) => l.expiresAt).filter(Boolean).sort()[0] ?? null;
                const open = expanded.has(p.id);
                return (
                  <React.Fragment key={p.id}>
                    <TableRow>
                      <TableCell>
                        <p className="text-sm font-medium">{p.name}</p>
                        <p className="text-xs text-muted-foreground">
                          {p.codeProduit ? `Code ${p.codeProduit}` : "Sans code produit"}
                          {p.publicationStatus !== "published" && ` · ${p.publicationStatus}`}
                        </p>
                      </TableCell>
                      <TableCell className="text-xs">{p.category?.name ?? "—"}</TableCell>
                      <TableCell className="text-right">{p.lots.length}</TableCell>
                      <TableCell className="text-right font-medium">{stock}</TableCell>
                      <TableCell>{expiryBadge(nearest)}</TableCell>
                      <TableCell>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() =>
                            setExpanded((prev) => {
                              const next = new Set(prev);
                              if (next.has(p.id)) next.delete(p.id);
                              else next.add(p.id);
                              return next;
                            })
                          }
                        >
                          {open ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
                        </Button>
                      </TableCell>
                    </TableRow>
                    {open &&
                      p.lots.map((lot) => (
                        <TableRow key={lot.id} className="bg-muted/40">
                          <TableCell className="pl-8 text-xs">
                            {lot.label}
                            {lot.barcode && <span className="text-muted-foreground"> · {lot.barcode}</span>}
                          </TableCell>
                          <TableCell />
                          <TableCell className="text-right text-xs">{formatDA(lot.price)}</TableCell>
                          <TableCell className="text-right text-xs">{lot.quantity}</TableCell>
                          <TableCell>{expiryBadge(lot.expiresAt)}</TableCell>
                          <TableCell>
                            <Badge variant={lot.isEnabled ? "secondary" : "outline"} className="text-[10px]">
                              {lot.isEnabled ? "Activé" : "Désactivé"}
                            </Badge>
                          </TableCell>
                        </TableRow>
                      ))}
                  </React.Fragment>
                );
              })}
              {(data?.products ?? []).length === 0 && (
                <TableRow>
                  <TableCell colSpan={6} className="py-8 text-center text-sm text-muted-foreground">
                    Aucun produit géré par lots pour le moment.
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        )}

        <div className="mt-3 flex items-center justify-end gap-2">
          <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>
            <ChevronLeft size={15} />
          </Button>
          <span className="text-xs text-muted-foreground">
            Page {page} / {totalPages}
          </span>
          <Button variant="outline" size="sm" disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)}>
            <ChevronRight size={15} />
          </Button>
        </div>
      </Card>
    </div>
  );
}

const SYNC_STEPS: Record<"preview" | "apply", string[]> = {
  preview: [
    "Lecture du fichier Excel…",
    "Récupération des codes produit…",
    "Comparaison des lots (produits, quantités, prix)…",
    "Calcul du plan de synchronisation…",
  ],
  apply: [
    "Lecture du fichier Excel…",
    "Écriture des codes produit récupérés…",
    "Mise à jour des lots et des stocks…",
    "Retraits et finalisation…",
  ],
};

/**
 * Animation d'attente pendant une synchronisation : barre de progression
 * indéterminée (le serveur ne renvoie pas d'avancement), étapes qui
 * défilent pour montrer où en est le traitement, compteur de secondes et
 * squelette du panneau de résultat à venir.
 */
function SyncProgress({ mode }: { mode: "preview" | "apply" }) {
  const steps = SYNC_STEPS[mode];
  const [step, setStep] = React.useState(0);
  const [elapsed, setElapsed] = React.useState(0);

  React.useEffect(() => {
    const t0 = Date.now();
    const iv = setInterval(() => {
      const s = Math.floor((Date.now() - t0) / 1000);
      setElapsed(s);
      setStep(Math.min(steps.length - 1, Math.floor(s / 2)));
    }, 250);
    return () => clearInterval(iv);
  }, [steps.length]);

  return (
    <div className="space-y-3 rounded-lg border border-primary/30 bg-primary/5 p-3" role="status" aria-live="polite">
      <style>{`@keyframes sync-slide { 0% { transform: translateX(-110%); } 100% { transform: translateX(430%); } }`}</style>
      <div className="flex items-center gap-2 text-sm font-medium">
        <Loader2 size={15} className="animate-spin text-primary" />
        <span>{steps[step]}</span>
        <span className="ml-auto text-xs font-normal text-muted-foreground">
          depuis {elapsed} s
        </span>
      </div>
      <div className="h-1.5 overflow-hidden rounded-full bg-primary/15">
        <div
          className="h-full w-1/4 rounded-full bg-primary"
          style={{ animation: "sync-slide 1.15s ease-in-out infinite" }}
        />
      </div>
      <ul className="space-y-1">
        {steps.map((label, i) => (
          <li
            key={label}
            className={`flex items-center gap-2 text-xs ${
              i < step
                ? "text-muted-foreground"
                : i === step
                  ? "font-medium text-foreground"
                  : "text-muted-foreground/50"
            }`}
          >
            {i < step ? (
              <CheckCircle2 size={12} className="text-primary" />
            ) : i === step ? (
              <Loader2 size={12} className="animate-spin text-primary" />
            ) : (
              <span className="inline-block size-3 rounded-full border border-current opacity-40" />
            )}
            {label}
          </li>
        ))}
      </ul>
      <div className="flex flex-wrap gap-2">
        <Skeleton className="h-5 w-32 rounded-full" />
        <Skeleton className="h-5 w-28 rounded-full" />
        <Skeleton className="h-5 w-28 rounded-full" />
        <Skeleton className="h-5 w-24 rounded-full" />
      </div>
    </div>
  );
}
