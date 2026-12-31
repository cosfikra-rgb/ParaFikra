"use client";

import * as React from "react";
import {
  ColumnDef,
  flexRender,
  getCoreRowModel,
  getFilteredRowModel,
  getPaginationRowModel,
  getSortedRowModel,
  useReactTable,
  type RowSelectionState,
  type SortingState,
} from "@tanstack/react-table";
import {
  Search,
  Plus,
  Pencil,
  Trash2,
  Package,
  Star,
  Sparkles,
  Crown,
  Tags,
  Award,
  ChevronLeft,
  ChevronRight,
  Boxes,
  Sliders,
  Eye,
  EyeOff,
} from "lucide-react";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { Skeleton } from "@/components/ui/skeleton";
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
import Image from "next/image";
import { Product, Category } from "@/lib/types";
import { api, stockMeta } from "@/components/admin/lib";
import { useAdminUI } from "@/lib/store/admin-ui";
import { formatDA } from "@/lib/format";
import { CategoryManagerDialog } from "./category-manager-dialog";
import { BrandsManagerDialog } from "./brands-manager-dialog";

export function ProductsView() {
  const { refreshTick, refresh, setProductFormOpen, setExpertProductFormOpen, openProductEdit, setView } = useAdminUI();
  const [products, setProducts] = React.useState<Product[]>([]);
  const [categories, setCategories] = React.useState<Category[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [search, setSearch] = React.useState("");
  const [categoryFilter, setCategoryFilter] = React.useState<string>("all");
  const [statusFilter, setStatusFilter] = React.useState<string>("all");
  const [rowSelection, setRowSelection] = React.useState<RowSelectionState>({});
  const [publishing, setPublishing] = React.useState(false);
  const [sorting, setSorting] = React.useState<SortingState>([]);
  const [pagination, setPagination] = React.useState({ pageIndex: 0, pageSize: 25 });
  const [goToPage, setGoToPage] = React.useState("");
  const [deleteId, setDeleteId] = React.useState<string | null>(null);
  const [categoriesOpen, setCategoriesOpen] = React.useState(false);
  const [brandsOpen, setBrandsOpen] = React.useState(false);

  const load = React.useCallback(() => {
    let alive = true;
    setLoading(true);
    Promise.all([
      api<{ products: Product[] }>("/api/admin/products"),
      api<{ categories: Category[] }>("/api/categories"),
    ])
      .then(([p, c]) => {
        if (!alive) return;
        setProducts(p.products);
        setCategories(c.categories);
      })
      .catch((e) =>
        toast.error("Erreur chargement produits", { description: e.message }),
      )
      .finally(() => alive && setLoading(false));
    return () => {
      alive = false;
    };
  }, []);

  React.useEffect(() => load(), [load, refreshTick]);

  const filtered = React.useMemo(() => {
    let list = products;
    if (categoryFilter !== "all") {
      list = list.filter((p) => p.categoryId === categoryFilter);
    }
    if (statusFilter !== "all") {
      list = list.filter((p) => (p.publicationStatus ?? "published") === statusFilter);
    }
    if (search.trim()) {
      const q = search.toLowerCase();
      list = list.filter(
        (p) =>
          p.name.toLowerCase().includes(q) ||
          p.sku.toLowerCase().includes(q) ||
          (p.codeProduit ?? "").toLowerCase().includes(q) ||
          (p.brand ?? "").toLowerCase().includes(q),
      );
    }
    return list;
  }, [products, categoryFilter, statusFilter, search]);

  const columns = React.useMemo<ColumnDef<Product>[]>(
    () => [
      {
        id: "select",
        header: ({ table }) => (
          <Checkbox
            checked={table.getIsAllRowsSelected() || (table.getIsSomeRowsSelected() && "indeterminate")}
            onCheckedChange={(value) => table.toggleAllRowsSelected(!!value)}
            aria-label="Sélectionner tous les produits filtrés"
          />
        ),
        cell: ({ row }) => (
          <Checkbox
            checked={row.getIsSelected()}
            onCheckedChange={(value) => row.toggleSelected(!!value)}
            aria-label={`Sélectionner ${row.original.name}`}
          />
        ),
      },
      {
        id: "product",
        header: "Produit",
        cell: ({ row }) => {
          const p = row.original;
          const img = p.images?.[0]?.url;
          return (
            <div className="flex items-center gap-3">
              <div className="relative size-12 shrink-0 overflow-hidden rounded-lg border border-border/60 bg-muted">
                {img ? (
                  <Image
                    src={img}
                    alt={p.name}
                    fill
                    sizes="48px"
                    className="object-cover"
                  />
                ) : (
                  <div className="flex size-full items-center justify-center text-muted-foreground">
                    <Package className="size-4" />
                  </div>
                )}
              </div>
              <div className="min-w-0">
                <p className="max-w-[260px] truncate text-sm font-medium text-foreground">
                  {p.name}
                </p>
                <p className="text-xs text-muted-foreground">
                  {p.brand ?? "Sans marque"} · {p.sku}
                  {p.codeProduit ? ` · Code ${p.codeProduit}` : ""}
                </p>
              </div>
            </div>
          );
        },
      },
      {
        id: "category",
        header: "Catégorie",
        cell: ({ row }) => (
          <Badge variant="outline" className="text-[10px]">
            {row.original.category?.name ?? "—"}
          </Badge>
        ),
      },
      {
        id: "price",
        header: "Prix",
        cell: ({ row }) => {
          const p = row.original;
          return (
            <div className="flex flex-col">
              <span className="font-mono text-sm font-semibold tabular-nums text-foreground">
                {formatDA(p.price)}
              </span>
              {p.compareAtPrice ? (
                <span className="text-[10px] text-muted-foreground line-through">
                  {formatDA(p.compareAtPrice)}
                </span>
              ) : null}
            </div>
          );
        },
      },
      {
        id: "stock",
        header: "Stock",
        cell: ({ row }) => {
          const m = stockMeta(row.original);
          const qty = row.original.inventory?.quantity ?? 0;
          return (
            <div className="flex flex-col gap-0.5">
              <span className="font-mono text-sm tabular-nums text-foreground">
                {qty}
              </span>
              <Badge variant="outline" className={`text-[10px] w-fit ${m.className}`}>
                {m.label}
              </Badge>
            </div>
          );
        },
      },
      {
        id: "status",
        header: "ParaFikra",
        cell: ({ row }) => {
          const status = row.original.publicationStatus ?? "published";
          return (
            <Badge variant={status === "published" ? "secondary" : "outline"} className="gap-1 text-[10px]">
              {status === "published" ? <Eye className="size-2.5" /> : <EyeOff className="size-2.5" />}
              {status === "published" ? "Visible" : status === "archived" ? "Archivé" : "Masqué"}
            </Badge>
          );
        },
      },
      {
        id: "flags",
        header: "Drapeaux",
        cell: ({ row }) => {
          const p = row.original;
          return (
            <div className="flex flex-wrap gap-1">
              {p.isFeatured && (
                <Badge variant="outline" className="gap-1 border-primary/30 bg-primary/10 text-primary text-[10px]">
                  <Star className="size-2.5" /> Vedette
                </Badge>
              )}
              {p.isBestseller && (
                <Badge variant="outline" className="gap-1 border-amber-500/30 bg-amber-500/10 text-amber-300 text-[10px]">
                  <Crown className="size-2.5" /> Top
                </Badge>
              )}
              {p.isNew && (
                <Badge variant="outline" className="gap-1 border-sky-500/30 bg-sky-500/10 text-sky-300 text-[10px]">
                  <Sparkles className="size-2.5" /> Nouveau
                </Badge>
              )}
              {!p.isFeatured && !p.isBestseller && !p.isNew && (
                <span className="text-[10px] text-muted-foreground">—</span>
              )}
            </div>
          );
        },
      },
      {
        id: "actions",
        header: "",
        cell: ({ row }) => (
          <div className="flex items-center justify-end gap-1">
            <Button
              variant="ghost"
              size="icon"
              className="size-8 text-muted-foreground hover:text-foreground"
              onClick={() => (row.original.importKey || row.original.codeProduit || !(row.original.price > 0) || (row.original.lots?.length ?? 0) > 0) ? useAdminUI.getState().openLotProductEdit(row.original.id) : openProductEdit(row.original.id)}
              title="Modifier"
            >
              <Pencil className="size-4" />
            </Button>
            <AlertDialog
              open={deleteId === row.original.id}
              onOpenChange={(open) => setDeleteId(open ? row.original.id : null)}
            >
              <AlertDialogTrigger asChild>
                <Button
                  variant="ghost"
                  size="icon"
                  className="size-8 text-muted-foreground hover:bg-dz-red/10 hover:text-dz-red"
                  title="Supprimer"
                >
                  <Trash2 className="size-4" />
                </Button>
              </AlertDialogTrigger>
              <AlertDialogContent className="bg-popover">
                <AlertDialogHeader>
                  <AlertDialogTitle className="font-display">
                    Supprimer « {row.original.name} » ?
                  </AlertDialogTitle>
                  <AlertDialogDescription>
                    Cette action est irréversible. Le produit, ses images et
                    variantes seront supprimés définitivement.
                  </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel className="bg-transparent">
                    Annuler
                  </AlertDialogCancel>
                  <AlertDialogAction
                    className="bg-dz-red text-white hover:bg-dz-red/90"
                    onClick={async (e) => {
                      e.preventDefault();
                      try {
                        await api(`/api/products/${row.original.id}`, {
                          method: "DELETE",
                        });
                        toast.success("Produit supprimé");
                        refresh();
                      } catch (err: any) {
                        toast.error("Échec suppression", {
                          description: err.message,
                        });
                      } finally {
                        setDeleteId(null);
                      }
                    }}
                  >
                    Supprimer définitivement
                  </AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          </div>
        ),
      },
    ],
    [openProductEdit, refresh, deleteId],
  );

  React.useEffect(() => {
    setPagination((prev) => ({ ...prev, pageIndex: 0 }));
    setRowSelection({});
  }, [search, categoryFilter, statusFilter]);

  const selectedIds = Object.keys(rowSelection).filter((id) => rowSelection[id]);

  const setVisibility = async (publicationStatus: "published" | "draft") => {
    setPublishing(true);
    try {
      const { updated, skipped } = await api<{ updated: number; skipped: number }>("/api/admin/products", {
        method: "PATCH",
        body: JSON.stringify({ ids: selectedIds, publicationStatus }),
      });
      if (updated) toast.success(`${updated} produit(s) ${publicationStatus === "published" ? "visibles" : "masqués"} sur ParaFikra`);
      if (skipped) toast.warning(`${skipped} produit(s) ignoré(s)`, { description: "Sans prix : ajoutez d'abord leurs lots." });
      setRowSelection({});
      refresh();
    } catch (e: any) {
      toast.error("Échec de la mise à jour", { description: e.message });
    } finally {
      setPublishing(false);
    }
  };

  const table = useReactTable({
    data: filtered,
    columns,
    state: { sorting, pagination, rowSelection },
    getRowId: (row) => row.id,
    onRowSelectionChange: setRowSelection,
    onSortingChange: setSorting,
    onPaginationChange: setPagination,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
    autoResetPageIndex: false,
  });

  return (
    <div className="space-y-5">
      <Card className="glass gap-0 border-border/60 p-3">
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative min-w-[200px] flex-1">
            <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              placeholder="Rechercher un produit…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="h-9 border-border/60 bg-background/60 pl-9"
            />
          </div>
          <Select value={categoryFilter} onValueChange={setCategoryFilter}>
            <SelectTrigger className="h-9 w-[200px] border-border/60 bg-background/60">
              <SelectValue placeholder="Catégorie" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Toutes catégories</SelectItem>
              {categories.map((c) => (
                <SelectItem key={c.id} value={c.id}>
                  {c.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select value={statusFilter} onValueChange={setStatusFilter}>
            <SelectTrigger className="h-9 w-[150px] border-border/60 bg-background/60" aria-label="Visibilité">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Tous statuts</SelectItem>
              <SelectItem value="published">Visibles</SelectItem>
              <SelectItem value="draft">Masqués</SelectItem>
              <SelectItem value="archived">Archivés</SelectItem>
            </SelectContent>
          </Select>
          <Button
            variant="outline"
            onClick={() => setCategoriesOpen(true)}
            className="h-9"
          >
            <Tags className="size-4" />
            Gérer les catégories
          </Button>
          <Button
            variant="outline"
            onClick={() => setExpertProductFormOpen(true)}
            className="h-9"
            title="Créer un produit géré par lots, avec son code produit, en une seule fois"
          >
            <Boxes className="size-4" />
            Ajouter un produit expert
          </Button>
          <Button
            variant="outline"
            onClick={() => setBrandsOpen(true)}
            className="h-9"
          >
            <Award className="size-4" />
            Gérer les marques
          </Button>
          <Button
            variant="outline"
            onClick={() => setView("settings")}
            className="h-9"
            title="Configurer les carrousels de la page d'accueil"
          >
            <Sliders className="size-4" />
            Carrousels vitrine
          </Button>
          <Button
            onClick={() => setProductFormOpen(true)}
            className="h-9 bg-primary text-primary-foreground hover:bg-primary/90"
          >
            <Plus className="size-4" />
            Créer un produit
          </Button>
        </div>
      </Card>
      <CategoryManagerDialog
        open={categoriesOpen}
        onOpenChange={setCategoriesOpen}
        categories={categories}
        onChanged={refresh}
      />
      <BrandsManagerDialog
        open={brandsOpen}
        onOpenChange={setBrandsOpen}
        onChanged={refresh}
      />

      {selectedIds.length > 0 && (
        <Card className="glass flex-row flex-wrap items-center gap-3 border-primary/40 p-3">
          <span className="text-sm font-medium">{selectedIds.length} produit(s) sélectionné(s)</span>
          <Button size="sm" disabled={publishing} onClick={() => setVisibility("published")}>
            <Eye className="size-4" /> Rendre visibles
          </Button>
          <Button size="sm" variant="outline" disabled={publishing} onClick={() => setVisibility("draft")}>
            <EyeOff className="size-4" /> Masquer
          </Button>
          <Button size="sm" variant="ghost" disabled={publishing} onClick={() => setRowSelection({})}>
            Annuler
          </Button>
        </Card>
      )}

      <Card className="glass gap-0 border-border/60 p-0">
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              {table.getHeaderGroups().map((hg) => (
                <TableRow key={hg.id} className="border-border/60 hover:bg-transparent">
                  {hg.headers.map((header) => (
                    <TableHead
                      key={header.id}
                      className="h-10 px-4 text-xs uppercase tracking-wider text-muted-foreground"
                    >
                      {header.isPlaceholder
                        ? null
                        : flexRender(
                            header.column.columnDef.header,
                            header.getContext(),
                          )}
                    </TableHead>
                  ))}
                </TableRow>
              ))}
            </TableHeader>
            <TableBody>
              {loading ? (
                Array.from({ length: 6 }).map((_, i) => (
                  <TableRow key={i} className="border-border/40">
                    <TableCell colSpan={columns.length} className="p-3">
                      <Skeleton className="h-12 w-full" />
                    </TableCell>
                  </TableRow>
                ))
              ) : table.getRowModel().rows.length === 0 ? (
                <TableRow className="border-border/40">
                  <TableCell
                    colSpan={columns.length}
                    className="p-10 text-center text-sm text-muted-foreground"
                  >
                    Aucun produit trouvé.
                  </TableCell>
                </TableRow>
              ) : (
                table.getRowModel().rows.map((row) => (
                  <TableRow
                    key={row.id}
                    className="border-border/40 transition-colors hover:bg-accent/30"
                  >
                    {row.getVisibleCells().map((cell) => (
                      <TableCell key={cell.id} className="px-4 py-3">
                        {flexRender(
                          cell.column.columnDef.cell,
                          cell.getContext(),
                        )}
                      </TableCell>
                    ))}
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </div>
      </Card>

      {/* Pagination */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border/60 bg-white p-3 text-sm shadow-sm">
        <div className="flex items-center gap-2">
          <span className="text-muted-foreground">Lignes par page</span>
          <Select
            value={String(pagination.pageSize)}
            onValueChange={(v) => {
              setPagination({ pageIndex: 0, pageSize: Number(v) });
            }}
          >
            <SelectTrigger className="h-8 w-[70px] border-border/60 bg-background/60">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {[25, 50, 100].map((n) => (
                <SelectItem key={n} value={String(n)}>{n}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="flex items-center gap-2">
          <span className="tabular-nums text-muted-foreground">
            Page {table.getState().pagination.pageIndex + 1} sur {Math.max(1, table.getPageCount())}
          </span>
          <span className="text-muted-foreground">·</span>
          <span className="tabular-nums text-muted-foreground">{filtered.length} produits</span>
        </div>

        <div className="flex items-center gap-2">
          <div className="flex items-center gap-1.5">
            <span className="text-muted-foreground">Aller à</span>
            <Input
              type="number"
              min={1}
              max={Math.max(1, table.getPageCount())}
              value={goToPage}
              onChange={(e) => setGoToPage(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  const page = Number(goToPage);
                  const maxPage = Math.max(1, table.getPageCount());
                  if (!Number.isNaN(page) && page >= 1 && page <= maxPage) {
                    setPagination((prev) => ({ ...prev, pageIndex: page - 1 }));
                    setGoToPage("");
                  } else {
                    toast.error(`Page invalide (1 à ${maxPage})`);
                  }
                }
              }}
              placeholder="#"
              className="h-8 w-[56px] border-border/60 bg-background/60 px-2 text-center"
            />
            <Button
              variant="outline"
              size="sm"
              className="h-8 px-2.5 text-xs"
              onClick={() => {
                const page = Number(goToPage);
                const maxPage = Math.max(1, table.getPageCount());
                if (!Number.isNaN(page) && page >= 1 && page <= maxPage) {
                  setPagination((prev) => ({ ...prev, pageIndex: page - 1 }));
                  setGoToPage("");
                } else {
                  toast.error(`Page invalide (1 à ${maxPage})`);
                }
              }}
            >
              Aller
            </Button>
          </div>
          <Button
            variant="outline"
            size="icon"
            className="size-8"
            onClick={() => table.previousPage()}
            disabled={!table.getCanPreviousPage()}
          >
            <ChevronLeft className="size-4" />
          </Button>
          <Button
            variant="outline"
            size="icon"
            className="size-8"
            onClick={() => table.nextPage()}
            disabled={!table.getCanNextPage()}
          >
            <ChevronRight className="size-4" />
          </Button>
        </div>
      </div>
    </div>
  );
}
