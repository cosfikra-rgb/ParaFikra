"use client";

import * as React from "react";
import {
  ColumnDef,
  flexRender,
  getCoreRowModel,
  getFilteredRowModel,
  getSortedRowModel,
  useReactTable,
  type SortingState,
} from "@tanstack/react-table";
import {
  Search,
  ArrowUpDown,
  ShoppingBag,
  Clock,
  Truck,
  ChevronRight,
  Loader2,
  UserCheck,
  Home,
  Building2,
} from "lucide-react";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Badge } from "@/components/ui/badge";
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
import { toast } from "sonner";
import { Order } from "@/lib/types";
import { api, carrierMeta, orderStatusMeta } from "@/components/admin/lib";
import { useAdminUI } from "@/lib/store/admin-ui";
import { formatDA, formatDate } from "@/lib/format";

const STATUSES = [
  { value: "all", label: "Tous statuts" },
  { value: "pending", label: "En attente" },
  { value: "confirmed", label: "Confirmée" },
  { value: "preparing", label: "En préparation" },
  { value: "shipped", label: "Expédiée" },
  { value: "delivered", label: "Livrée" },
  { value: "cancelled", label: "Annulée" },
  { value: "returned", label: "Retournée" },
];

const CARRIERS = [
  { value: "all", label: "Tous transporteurs" },
  { value: "yalidine", label: "Yalidine" },
  { value: "zrexpress", label: "ZR Express" },
  { value: "none", label: "Aucun" },
];

export function OrdersView() {
  const { refreshTick, openOrder } = useAdminUI();
  const [orders, setOrders] = React.useState<Order[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [search, setSearch] = React.useState("");
  const [statusFilter, setStatusFilter] = React.useState("all");
  const [carrierFilter, setCarrierFilter] = React.useState("all");
  const [sorting, setSorting] = React.useState<SortingState>([
    { id: "date", desc: true },
  ]);
  const [confirmers, setConfirmers] = React.useState<Array<{ id: string; name: string; email: string }>>([]);
  const [selectedIds, setSelectedIds] = React.useState<Set<string>>(new Set());
  const [assigneeId, setAssigneeId] = React.useState("");
  const [assigning, setAssigning] = React.useState(false);
  const [localRefresh, setLocalRefresh] = React.useState(0);

  React.useEffect(() => {
    api<{ team: Array<{ id: string; name: string; email: string; role: string; isActive: boolean }> }>("/api/auth/team")
      .then(({ team }) => setConfirmers(team.filter((member) => member.role === "confirmateur" && member.isActive)))
      .catch((e) => toast.error("Impossible de charger les confirmateurs", { description: e.message }));
  }, []);

  // Debounce search so each keystroke doesn't fire a request.
  const [debouncedSearch, setDebouncedSearch] = React.useState(search);
  React.useEffect(() => {
    const t = setTimeout(() => setDebouncedSearch(search), 400);
    return () => clearTimeout(t);
  }, [search]);

  React.useEffect(() => {
    let alive = true;
    setLoading(true);
    const params = new URLSearchParams();
    if (statusFilter !== "all") params.set("status", statusFilter);
    if (carrierFilter !== "all") params.set("carrier", carrierFilter);
    if (debouncedSearch.trim()) params.set("q", debouncedSearch.trim());
    api<{ orders: Order[] }>(`/api/orders?${params.toString()}`)
      .then((r) => alive && setOrders(r.orders))
      .catch((e) =>
        toast.error("Erreur chargement commandes", { description: e.message }),
      )
      .finally(() => alive && setLoading(false));
    return () => {
      alive = false;
    };
  }, [refreshTick, localRefresh, statusFilter, carrierFilter, debouncedSearch]);

  React.useEffect(() => {
    const visible = new Set(orders.map((order) => order.id));
    setSelectedIds((current) => new Set([...current].filter((id) => visible.has(id))));
  }, [orders]);

  const assignSelected = async () => {
    if (!assigneeId || selectedIds.size === 0) return;
    setAssigning(true);
    try {
      const result = await api<{ assigned: number; assignee: { name: string } }>("/api/orders/assign", {
        method: "POST",
        body: JSON.stringify({ orderIds: [...selectedIds], assigneeId }),
      });
      toast.success(`${result.assigned} commande(s) attribuée(s) à ${result.assignee.name}`);
      setSelectedIds(new Set());
      setAssigneeId("");
      setLocalRefresh((value) => value + 1);
    } catch (e: any) {
      toast.error("Attribution impossible", { description: e.message });
    } finally {
      setAssigning(false);
    }
  };

  const summary = React.useMemo(() => {
    let revenue = 0;
    let pending = 0;
    let delivered = 0;
    for (const o of orders) {
      revenue += Math.max(0, (o.total || 0) - (o.shippingCost || 0));
      if (o.status === "pending") pending++;
      if (o.status === "delivered") delivered++;
    }
    return { count: orders.length, revenue, pending, delivered };
  }, [orders]);

  const columns = React.useMemo<ColumnDef<Order>[]>(
    () => [
      {
        id: "select",
        header: () => {
          const pendingIds = orders.filter((order) => order.status === "pending").map((order) => order.id);
          const allSelected = pendingIds.length > 0 && pendingIds.every((id) => selectedIds.has(id));
          return (
            <Checkbox
              checked={allSelected}
              aria-label="Sélectionner toutes les commandes en attente"
              onCheckedChange={(checked) =>
                setSelectedIds(checked ? new Set(pendingIds) : new Set())
              }
              onClick={(event) => event.stopPropagation()}
            />
          );
        },
        cell: ({ row }) => (
          <Checkbox
            checked={selectedIds.has(row.original.id)}
            disabled={row.original.status !== "pending"}
            aria-label={`Sélectionner ${row.original.orderNumber}`}
            onCheckedChange={(checked) =>
              setSelectedIds((current) => {
                const next = new Set(current);
                if (checked) next.add(row.original.id);
                else next.delete(row.original.id);
                return next;
              })
            }
            onClick={(event) => event.stopPropagation()}
          />
        ),
      },
      {
        id: "assignedTo",
        header: "Confirmation",
        cell: ({ row }) => row.original.assignedTo ? (
          <Badge variant="outline" className="gap-1 text-[10px]">
            <UserCheck className="size-3" /> {row.original.assignedTo.name}
          </Badge>
        ) : (
          <span className="text-xs text-muted-foreground">Non attribuée</span>
        ),
      },
      {
        id: "orderNumber",
        header: "Commande",
        accessorKey: "orderNumber",
        cell: ({ row }) => (
          <span className="font-mono text-xs font-semibold text-foreground">
            {row.original.orderNumber}
          </span>
        ),
      },
      {
        id: "customer",
        header: "Client",
        cell: ({ row }) => (
          <div className="flex flex-col">
            <span className="text-sm font-medium text-foreground">
              {row.original.customerName}
            </span>
            <span className="text-xs text-muted-foreground">
              {row.original.customerPhone}
            </span>
          </div>
        ),
      },
      {
        id: "wilaya",
        header: "Wilaya",
        cell: ({ row }) => (
          <span className="text-xs text-muted-foreground">
            {row.original.wilaya}
          </span>
        ),
      },
      {
        id: "total",
        header: ({ column }) => (
          <button
            className="flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground"
            onClick={() => column.toggleSorting(column.getIsSorted() === "asc")}
          >
            Total <ArrowUpDown className="size-3" />
          </button>
        ),
        accessorKey: "total",
        cell: ({ row }) => (
          <span className="font-mono text-sm font-semibold tabular-nums text-foreground">
            {formatDA(row.original.total)}
          </span>
        ),
      },
      {
        id: "carrier",
        header: "Transporteur",
        cell: ({ row }) => {
          const c = carrierMeta(row.original.carrier);
          return (
            <Badge variant="outline" className={`text-[10px] ${c.className}`}>
              {c.label}
            </Badge>
          );
        },
      },
      {
        id: "deliveryMode",
        header: "Livraison",
        cell: ({ row }) => {
          const isStopdesk = row.original.deliveryMode === "stopdesk";
          return (
            <Badge
              variant="outline"
              className={`gap-1 text-[10px] font-medium ${
                isStopdesk
                  ? "border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-300"
                  : "border-blue-500/30 bg-blue-500/10 text-blue-700 dark:text-blue-300"
              }`}
            >
              {isStopdesk ? (
                <>
                  <Building2 className="size-3" /> Stop desk
                </>
              ) : (
                <>
                  <Home className="size-3" /> À domicile
                </>
              )}
            </Badge>
          );
        },
      },
      {
        id: "status",
        header: "Statut",
        cell: ({ row }) => {
          const m = orderStatusMeta(row.original.status);
          return (
            <Badge variant="outline" className={`gap-1 text-[10px] ${m.className}`}>
              <span className={`size-1.5 rounded-full ${m.dot}`} />
              {m.label}
            </Badge>
          );
        },
      },
      {
        id: "date",
        header: ({ column }) => (
          <button
            className="flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground"
            onClick={() => column.toggleSorting(column.getIsSorted() === "asc")}
          >
            Date <ArrowUpDown className="size-3" />
          </button>
        ),
        accessorKey: "createdAt",
        cell: ({ row }) => (
          <span className="text-xs text-muted-foreground">
            {formatDate(row.original.createdAt)}
          </span>
        ),
      },
      {
        id: "actions",
        header: "",
        cell: ({ row }) => (
          <Button
            variant="ghost"
            size="sm"
            className="h-7 gap-1 text-xs text-muted-foreground hover:text-foreground"
            onClick={() => openOrder(row.original.id)}
          >
            Détails <ChevronRight className="size-3" />
          </Button>
        ),
      },
    ],
    [openOrder, orders, selectedIds],
  );

  const table = useReactTable({
    data: orders,
    columns,
    state: { sorting },
    onSortingChange: setSorting,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
  });

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <SummaryPill icon={ShoppingBag} label="Commandes" value={String(summary.count)} />
        <SummaryPill icon={Truck} label="Livrées" value={String(summary.delivered)} accent="primary" />
        <SummaryPill icon={Clock} label="En attente" value={String(summary.pending)} accent="amber" />
        <SummaryPill icon={ArrowUpDown} label="Revenu" value={formatDA(summary.revenue)} accent="primary" />
      </div>

      <Card className="glass gap-0 border-border/60 p-3">
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative min-w-[200px] flex-1">
            <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              placeholder="N° commande, téléphone, nom, suivi…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="h-9 border-border/60 bg-background/60 pl-9 pr-9"
            />
            {loading && orders.length > 0 && (
              <Loader2 className="absolute right-3 top-1/2 size-4 -translate-y-1/2 animate-spin text-muted-foreground" />
            )}
          </div>
          <Select value={statusFilter} onValueChange={setStatusFilter}>
            <SelectTrigger className="h-9 w-[170px] border-border/60 bg-background/60">
              <SelectValue placeholder="Statut" />
            </SelectTrigger>
            <SelectContent>
              {STATUSES.map((s) => (
                <SelectItem key={s.value} value={s.value}>
                  {s.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select value={carrierFilter} onValueChange={setCarrierFilter}>
            <SelectTrigger className="h-9 w-[180px] border-border/60 bg-background/60">
              <SelectValue placeholder="Transporteur" />
            </SelectTrigger>
            <SelectContent>
              {CARRIERS.map((s) => (
                <SelectItem key={s.value} value={s.value}>
                  {s.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </Card>

      {selectedIds.size > 0 && (
        <Card className="glass gap-0 border-primary/30 bg-primary/5 p-3">
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex min-w-[190px] flex-1 items-center gap-2 text-sm font-medium">
              <UserCheck className="size-4 text-primary" />
              {selectedIds.size} commande(s) sélectionnée(s)
            </div>
            <Select value={assigneeId} onValueChange={setAssigneeId}>
              <SelectTrigger className="h-9 w-[230px] bg-background">
                <SelectValue placeholder="Choisir un confirmateur" />
              </SelectTrigger>
              <SelectContent>
                {confirmers.map((member) => (
                  <SelectItem key={member.id} value={member.id}>{member.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Button size="sm" onClick={assignSelected} disabled={!assigneeId || assigning}>
              {assigning ? <Loader2 className="size-4 animate-spin" /> : <UserCheck className="size-4" />}
              Attribuer
            </Button>
            <Button size="sm" variant="ghost" onClick={() => setSelectedIds(new Set())}>Annuler</Button>
          </div>
        </Card>
      )}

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
              {loading && orders.length === 0 ? (
                Array.from({ length: 8 }).map((_, i) => (
                  <TableRow key={i} className="border-border/40">
                    <TableCell colSpan={columns.length} className="p-3">
                      <Skeleton className="h-10 w-full" />
                    </TableCell>
                  </TableRow>
                ))
              ) : table.getRowModel().rows.length === 0 ? (
                <TableRow className="border-border/40">
                  <TableCell colSpan={columns.length} className="p-10 text-center text-sm text-muted-foreground">
                    Aucune commande trouvée.
                  </TableCell>
                </TableRow>
              ) : (
                table.getRowModel().rows.map((row) => (
                  <TableRow
                    key={row.id}
                    className="cursor-pointer border-border/40 transition-colors hover:bg-accent/30"
                    onClick={() => openOrder(row.original.id)}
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
  value: string;
  accent?: "default" | "primary" | "amber";
}) {
  const color =
    accent === "primary" ? "text-primary" : accent === "amber" ? "text-amber-300" : "text-foreground";
  const bg =
    accent === "primary"
      ? "border-primary/30 bg-primary/5"
      : accent === "amber"
        ? "border-amber-500/30 bg-amber-500/5"
        : "border-border/60 bg-card/40";
  return (
    <div className={`flex items-center gap-3 rounded-xl border p-3 ${bg}`}>
      <div className="flex size-9 items-center justify-center rounded-lg bg-background/60">
        <Icon className={`size-4 ${color}`} />
      </div>
      <div className="min-w-0">
        <p className="text-[10px] font-medium uppercase tracking-wider text-muted-foreground">
          {label}
        </p>
        <p className={`font-mono text-base font-semibold tabular-nums ${color}`}>
          {value}
        </p>
      </div>
    </div>
  );
}
