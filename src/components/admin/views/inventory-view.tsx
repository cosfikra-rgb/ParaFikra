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
  type SortingState,
} from "@tanstack/react-table";
import {
  Boxes,
  Minus,
  Plus,
  Search,
  History,
  ArrowUpDown,
  Package,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
} from "@/components/ui/sheet";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import Image from "next/image";
import { Product, Category } from "@/lib/types";
import { api, stockMeta } from "@/components/admin/lib";
import { useAdminUI } from "@/lib/store/admin-ui";
import { formatDate, relativeTime } from "@/lib/format";

interface InventoryMovement {
  id: string;
  type: string;
  delta: number;
  resultingQty: number;
  reason: string | null;
  note: string | null;
  createdAt: string;
}

export function InventoryView() {
  const { refreshTick, refresh } = useAdminUI();
  const [products, setProducts] = React.useState<Product[]>([]);
  const [categories, setCategories] = React.useState<Category[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [search, setSearch] = React.useState("");
  const [categoryFilter, setCategoryFilter] = React.useState<string>("all");
  const [lowOnly, setLowOnly] = React.useState(false);
  const [sorting, setSorting] = React.useState<SortingState>([
    { id: "stock", desc: false },
  ]);
  const [movementProductId, setMovementProductId] = React.useState<string | null>(
    null,
  );
  const [pagination, setPagination] = React.useState({ pageIndex: 0, pageSize: 25 });
  const [goToPage, setGoToPage] = React.useState("");

  React.useEffect(() => {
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
        toast.error("Erreur chargement inventaire", { description: e.message }),
      )
      .finally(() => alive && setLoading(false));
    return () => {
      alive = false;
    };
  }, [refreshTick]);

  const filtered = React.useMemo(() => {
    let list = products;
    if (categoryFilter !== "all") {
      list = list.filter((p) => p.categoryId === categoryFilter);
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
    if (lowOnly) {
      list = list.filter((p) => {
        const qty = p.inventory?.quantity ?? 0;
        const th = p.inventory?.lowStockThreshold ?? 15;
        return qty <= th;
      });
    }
    return list;
  }, [products, categoryFilter, search, lowOnly]);

  const summary = React.useMemo(() => {
    let units = 0;
    let low = 0;
    let out = 0;
    for (const p of products) {
      const qty = p.inventory?.quantity ?? 0;
      const th = p.inventory?.lowStockThreshold ?? 15;
      units += qty;
      if (qty === 0) out++;
      if (qty <= th) low++;
    }
    return { skus: products.length, units, low, out };
  }, [products]);

  const columns = React.useMemo<ColumnDef<Product>[]>(
    () => [
      {
        id: "product",
        header: "Produit",
        cell: ({ row }) => {
          const p = row.original;
          const img = p.images?.[0]?.url;
          return (
            <div className="flex items-center gap-3">
              <div className="relative size-10 shrink-0 overflow-hidden rounded-lg border border-border/60 bg-muted">
                {img && (
                  <Image
                    src={img}
                    alt={p.name}
                    fill
                    sizes="40px"
                    className="object-cover"
                  />
                )}
              </div>
              <div className="min-w-0">
                <p className="truncate text-sm font-medium text-foreground">
                  {p.name}
                </p>
                <p className="text-xs text-muted-foreground">
                  {p.sku}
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
          <span className="text-xs text-muted-foreground">
            {row.original.category?.name ?? "—"}
          </span>
        ),
      },
      {
        id: "stock",
        header: ({ column }) => (
          <button
            className="flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground"
            onClick={() => column.toggleSorting(column.getIsSorted() === "asc")}
          >
            Stock <ArrowUpDown className="size-3" />
          </button>
        ),
        accessorFn: (row) => row.inventory?.quantity ?? 0,
        cell: ({ row }) => {
          const qty = row.original.inventory?.quantity ?? 0;
          return (
            <span className="font-mono text-sm font-semibold tabular-nums text-foreground">
              {qty}
            </span>
          );
        },
      },
      {
        id: "threshold",
        header: "Seuil",
        cell: ({ row }) => (
          <span className="font-mono text-xs tabular-nums text-muted-foreground">
            {row.original.inventory?.lowStockThreshold ?? 15}
          </span>
        ),
      },
      {
        id: "status",
        header: "Statut",
        cell: ({ row }) => {
          const m = stockMeta(row.original);
          return (
            <Badge variant="outline" className={`text-[10px] ${m.className}`}>
              {m.label}
            </Badge>
          );
        },
      },
      {
        id: "controls",
        header: "Contrôle stock",
        cell: ({ row }) => (
          <StockControls product={row.original} onUpdated={refresh} />
        ),
      },
      {
        id: "actions",
        header: "",
        cell: ({ row }) => (
          <Button
            variant="ghost"
            size="icon"
            className="size-8 text-muted-foreground hover:text-foreground"
            onClick={() => setMovementProductId(row.original.id)}
            title="Mouvements"
          >
            <History className="size-4" />
          </Button>
        ),
      },
    ],
    [refresh],
  );

  React.useEffect(() => {
    setPagination((prev) => ({ ...prev, pageIndex: 0 }));
  }, [search, categoryFilter, lowOnly]);

  const table = useReactTable({
    data: filtered,
    columns,
    state: { sorting, globalFilter: search, pagination },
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
      {/* Summary bar */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <SummaryPill icon={Package} label="SKUs" value={summary.skus} />
        <SummaryPill icon={Boxes} label="Unités" value={summary.units} />
        <SummaryPill
          icon={ArrowUpDown}
          label="Stock bas"
          value={summary.low}
          accent="amber"
        />
        <SummaryPill
          icon={Boxes}
          label="Ruptures"
          value={summary.out}
          accent="red"
        />
      </div>

      {/* Filters */}
      <Card className="glass gap-0 border-border/60 p-3">
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative min-w-[200px] flex-1">
            <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              placeholder="Rechercher par nom, SKU, code produit, marque…"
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
          <div className="flex items-center gap-2 rounded-md border border-border/60 bg-background/60 px-3 py-1.5">
            <Switch
              id="low-only"
              checked={lowOnly}
              onCheckedChange={setLowOnly}
            />
            <Label htmlFor="low-only" className="cursor-pointer text-xs">
              Stock bas uniquement
            </Label>
          </div>
        </div>
      </Card>

      {/* Table */}
      <Card className="glass gap-0 border-border/60 p-0">
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              {table.getHeaderGroups().map((hg) => (
                <TableRow key={hg.id} className="border-border/60 hover:bg-transparent">
                  {hg.headers.map((header) => (
                    <TableHead key={header.id} className="h-10 px-4 text-xs uppercase tracking-wider text-muted-foreground">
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
                      <Skeleton className="h-10 w-full" />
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

      <MovementsSheet
        productId={movementProductId}
        products={products}
        onClose={() => setMovementProductId(null)}
      />
    </div>
  );
}

function SummaryPill({
  icon: Icon,
  label,
  value,
  accent = "default",
}: {
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  value: number;
  accent?: "default" | "amber" | "red";
}) {
  const color =
    accent === "red"
      ? "text-dz-red"
      : accent === "amber"
        ? "text-amber-300"
        : "text-primary";
  const bg =
    accent === "red"
      ? "border-dz-red/30 bg-dz-red/5"
      : accent === "amber"
        ? "border-amber-500/30 bg-amber-500/5"
        : "border-primary/30 bg-primary/5";
  return (
    <div className={`flex items-center gap-3 rounded-xl border p-3 ${bg}`}>
      <div className="flex size-9 items-center justify-center rounded-lg bg-background/60">
        <Icon className={`size-4 ${color}`} />
      </div>
      <div className="min-w-0">
        <p className="text-[10px] font-medium uppercase tracking-wider text-muted-foreground">
          {label}
        </p>
        <p className="font-mono text-lg font-semibold tabular-nums text-foreground">
          {value.toLocaleString("fr-DZ")}
        </p>
      </div>
    </div>
  );
}

function StockControls({
  product,
  onUpdated,
}: {
  product: Product;
  onUpdated: () => void;
}) {
  const [val, setVal] = React.useState<string>(
    String(product.inventory?.quantity ?? 0),
  );
  const [busy, setBusy] = React.useState(false);

  // Sync local val when product prop changes after refresh
  React.useEffect(() => {
    setVal(String(product.inventory?.quantity ?? 0));
  }, [product.id, product.inventory?.quantity]);

  const adjust = async (action: "add" | "subtract" | "set", value: number) => {
    if (busy) return;
    setBusy(true);
    const prev = product.inventory?.quantity ?? 0;
    // Optimistic update on local input only (table will refresh)
    try {
      const res = await api<{
        inventory: { quantity: number };
        product: Product;
      }>(`/api/inventory/${product.id}`, {
        method: "PATCH",
        body: JSON.stringify({ action, value }),
      });
      const newQty = res.inventory.quantity;
      setVal(String(newQty));
      toast.success("Stock mis à jour", {
        description: `${product.name}: ${prev} → ${newQty}`,
      });
      onUpdated();
    } catch (e: any) {
      toast.error("Échec mise à jour stock", { description: e.message });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex items-center gap-1.5">
      <Button
        variant="outline"
        size="icon"
        className="size-8 border-border/60 bg-background/60"
        disabled={busy}
        onClick={() => adjust("subtract", 1)}
        title="Retirer 1"
      >
        <Minus className="size-3.5" />
      </Button>
      <Input
        type="number"
        value={val}
        disabled={busy}
        onChange={(e) => setVal(e.target.value)}
        onBlur={() => {
          const n = parseInt(val, 10);
          if (!Number.isNaN(n) && n !== (product.inventory?.quantity ?? 0)) {
            adjust("set", n);
          } else {
            setVal(String(product.inventory?.quantity ?? 0));
          }
        }}
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            (e.target as HTMLInputElement).blur();
          }
        }}
        className="h-8 w-16 border-border/60 bg-background/60 text-center font-mono text-sm tabular-nums"
      />
      <Button
        variant="outline"
        size="icon"
        className="size-8 border-border/60 bg-background/60"
        disabled={busy}
        onClick={() => adjust("add", 1)}
        title="Ajouter 1"
      >
        <Plus className="size-3.5" />
      </Button>
    </div>
  );
}

function MovementsSheet({
  productId,
  products,
  onClose,
}: {
  productId: string | null;
  products: Product[];
  onClose: () => void;
}) {
  const [movements, setMovements] = React.useState<InventoryMovement[]>([]);
  const [loading, setLoading] = React.useState(false);
  const product = products.find((p) => p.id === productId);

  React.useEffect(() => {
    if (!productId) {
      setMovements([]);
      return;
    }
    let alive = true;
    setLoading(true);
    api<{ movements: InventoryMovement[] }>(
      `/api/inventory/${productId}`,
    )
      .then((r) => alive && setMovements(r.movements))
      .catch(() => alive && setMovements([]))
      .finally(() => alive && setLoading(false));
    return () => {
      alive = false;
    };
  }, [productId]);

  return (
    <Sheet open={!!productId} onOpenChange={(o) => !o && onClose()}>
      <SheetContent
        side="right"
        className="w-full gap-0 border-border/60 bg-background p-0 sm:max-w-lg"
      >
        <SheetHeader className="border-b border-border/60 p-5">
          <SheetTitle className="font-display text-base">
            Mouvements de stock
          </SheetTitle>
          <SheetDescription>
            {product ? (
              <>
                <span className="text-foreground">{product.name}</span>{" "}
                · {product.sku}
              </>
            ) : (
              ""
            )}
          </SheetDescription>
        </SheetHeader>
        <div className="flex-1 overflow-y-auto p-5">
          {loading ? (
            <div className="space-y-3">
              {Array.from({ length: 5 }).map((_, i) => (
                <Skeleton key={i} className="h-16 w-full" />
              ))}
            </div>
          ) : movements.length === 0 ? (
            <div className="flex flex-col items-center justify-center gap-2 py-16 text-center text-sm text-muted-foreground">
              <History className="size-6 opacity-40" />
              <p>Aucun mouvement enregistré pour ce produit.</p>
              <p className="text-xs">
                Les ajustements de stock apparaîtront ici.
              </p>
            </div>
          ) : (
            <ol className="relative space-y-3 border-l border-border/60 pl-4">
              {movements.map((m) => {
                const positive = m.delta > 0;
                const neutral = m.delta === 0;
                return (
                  <li key={m.id} className="relative">
                    <span
                      className={`absolute -left-[21px] top-1.5 size-3 rounded-full border-2 border-background ${
                        neutral
                          ? "bg-muted-foreground"
                          : positive
                            ? "bg-primary"
                            : "bg-dz-red"
                      }`}
                    />
                    <div className="rounded-lg border border-border/60 bg-card/40 p-3">
                      <div className="flex items-center justify-between gap-3">
                        <Badge
                          variant="outline"
                          className={`text-[10px] ${
                            m.type === "set"
                              ? "border-sky-500/30 bg-sky-500/10 text-sky-300"
                              : positive
                                ? "border-primary/30 bg-primary/10 text-primary"
                                : "border-dz-red/30 bg-dz-red/10 text-dz-red"
                          }`}
                        >
                          {m.type === "set"
                            ? "Défini"
                            : m.type === "add"
                              ? "Entrée"
                              : m.type === "subtract"
                                ? "Sortie"
                                : m.type}
                        </Badge>
                        <span
                          className={`font-mono text-sm font-semibold tabular-nums ${
                            neutral
                              ? "text-muted-foreground"
                              : positive
                                ? "text-primary"
                                : "text-dz-red"
                          }`}
                        >
                          {positive ? "+" : ""}
                          {m.delta}
                        </span>
                      </div>
                      <div className="mt-1.5 flex items-center justify-between text-xs text-muted-foreground">
                        <span>
                          Stock résultant:{" "}
                          <span className="font-mono text-foreground/80">
                            {m.resultingQty}
                          </span>
                        </span>
                        <span>{relativeTime(m.createdAt)}</span>
                      </div>
                      {m.reason && (
                        <p className="mt-1.5 text-xs text-foreground/70">
                          <span className="text-muted-foreground">Motif:</span>{" "}
                          {m.reason}
                        </p>
                      )}
                      {m.note && (
                        <p className="text-xs text-muted-foreground">{m.note}</p>
                      )}
                    </div>
                  </li>
                );
              })}
            </ol>
          )}
        </div>
      </SheetContent>
    </Sheet>
  );
}
