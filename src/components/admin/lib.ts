"use client";

import { Order, Product } from "@/lib/types";

/** Maps order status → {label, color class, dot color}. */
export const ORDER_STATUS_META: Record<
  string,
  { label: string; className: string; dot: string }
> = {
  pending: {
    label: "En attente",
    className:
      "border-amber-500/30 bg-amber-500/15 text-amber-300",
    dot: "bg-amber-400",
  },
  confirmed: {
    label: "Confirmée",
    className:
      "border-primary/30 bg-primary/15 text-primary",
    dot: "bg-primary",
  },
  preparing: {
    label: "En préparation",
    className:
      "border-sky-500/30 bg-sky-500/15 text-sky-300",
    dot: "bg-sky-400",
  },
  shipped: {
    label: "Expédiée",
    className:
      "border-violet-500/30 bg-violet-500/15 text-violet-300",
    dot: "bg-violet-400",
  },
  delivered: {
    label: "Livrée",
    className:
      "border-primary/30 bg-primary/15 text-primary",
    dot: "bg-primary",
  },
  cancelled: {
    label: "Annulée",
    className:
      "border-dz-red/40 bg-dz-red/15 text-dz-red",
    dot: "bg-dz-red",
  },
  returned: {
    label: "Retournée",
    className:
      "border-dz-red/40 bg-dz-red/15 text-dz-red",
    dot: "bg-dz-red",
  },
};

export const DELIVERY_STATE_META: Record<string, { label: string; className: string }> = {
  pending: { label: "En attente", className: "border-muted-foreground/30 bg-muted/30 text-muted-foreground" },
  created: { label: "Colis créé", className: "border-sky-500/30 bg-sky-500/15 text-sky-300" },
  picked: { label: "Récupéré", className: "border-violet-500/30 bg-violet-500/15 text-violet-300" },
  in_transit: { label: "En livraison", className: "border-amber-500/30 bg-amber-500/15 text-amber-300" },
  delivered: { label: "Livré", className: "border-primary/30 bg-primary/15 text-primary" },
  returned: { label: "Retourné", className: "border-dz-red/40 bg-dz-red/15 text-dz-red" },
};

export const CARRIER_META: Record<string, { label: string; className: string; color: string }> = {
  yalidine: {
    label: "Yalidine",
    className: "border-primary/30 bg-primary/15 text-primary",
    color: "var(--pharma)",
  },
  zrexpress: {
    label: "ZR Express",
    className: "border-dz-red/40 bg-dz-red/15 text-dz-red",
    color: "var(--dz-red)",
  },
  none: {
    label: "Aucun",
    className: "border-muted-foreground/30 bg-muted/30 text-muted-foreground",
    color: "#71717a",
  },
};

export function orderStatusMeta(s: string) {
  return ORDER_STATUS_META[s] ?? { label: s, className: "border-border bg-muted/30 text-muted-foreground", dot: "bg-muted-foreground" };
}
export function deliveryStateMeta(s: string) {
  return DELIVERY_STATE_META[s] ?? { label: s, className: "border-border bg-muted/30 text-muted-foreground" };
}
export function carrierMeta(c: string | null) {
  return CARRIER_META[c ?? "none"] ?? CARRIER_META.none;
}

/** Stock status helper. */
export function stockMeta(p: Product): {
  status: "rupture" | "critique" | "bas" | "ok";
  label: string;
  className: string;
} {
  const qty = p.inventory?.quantity ?? 0;
  const threshold = p.inventory?.lowStockThreshold ?? 15;
  if (qty === 0)
    return {
      status: "rupture",
      label: "Rupture",
      className: "border-dz-red/40 bg-dz-red/15 text-dz-red",
    };
  if (qty <= 5)
    return {
      status: "critique",
      label: "Critique",
      className: "border-amber-500/30 bg-amber-500/15 text-amber-300",
    };
  if (qty <= threshold)
    return {
      status: "bas",
      label: "Bas",
      className: "border-yellow-500/30 bg-yellow-500/15 text-yellow-300",
    };
  return {
    status: "ok",
    label: "OK",
    className: "border-primary/30 bg-primary/15 text-primary",
  };
}

/** Fetch JSON helper with GET caching + request dedup.
 *
 *  - GET responses are cached in memory (default 30s TTL).
 *  - Identical inflight requests share one promise (no duplicate hits).
 *  - Any mutation (POST/PATCH/PUT/DELETE) busts the whole GET cache,
 *    so views never show stale data after an action.
 */
const _cache = new Map<string, { data: unknown; exp: number }>();
const _inflight = new Map<string, Promise<unknown>>();

export function bustApiCache() {
  _cache.clear();
}

async function fetchJson<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...(init?.headers ?? {}),
    },
  });
  const body = await res.text();
  let data: unknown;
  try {
    data = body.trim() ? JSON.parse(body) : undefined;
  } catch {
    throw new Error(`Réponse serveur invalide (HTTP ${res.status})`);
  }
  if (!res.ok) {
    throw new Error((data as any)?.error ?? `Erreur ${res.status}`);
  }
  if (data === undefined && res.status !== 204) {
    throw new Error(`Réponse serveur vide (HTTP ${res.status})`);
  }
  return data as T;
}

export async function api<T = any>(
  url: string,
  init?: RequestInit,
  opts?: { ttl?: number; cache?: boolean },
): Promise<T> {
  const method = (init?.method ?? "GET").toUpperCase();
  if (method !== "GET") {
    // Mutations always bust the cache so subsequent reads are fresh.
    const out = await fetchJson<T>(url, init);
    bustApiCache();
    return out;
  }
  if (opts?.cache === false) return fetchJson<T>(url, init);

  const ttl = opts?.ttl ?? 30_000;
  const now = Date.now();
  const hit = _cache.get(url);
  if (hit && hit.exp > now) return hit.data as T;

  const running = _inflight.get(url);
  if (running) return running as Promise<T>;

  const p = fetchJson<T>(url, init)
    .then((data) => {
      _cache.set(url, { data, exp: Date.now() + ttl });
      return data;
    })
    .finally(() => {
      _inflight.delete(url);
    });
  _inflight.set(url, p);
  return p;
}

/** Abbreviate large DZD numbers for axes ("12,5 k DA"). */
export function formatDACompact(n: number): string {
  if (Math.abs(n) >= 1_000_000)
    return `${(n / 1_000_000).toFixed(1).replace(".", ",")} M DA`;
  if (Math.abs(n) >= 1_000)
    return `${(n / 1_000).toFixed(1).replace(".", ",")} k DA`;
  return `${Math.round(n)} DA`;
}
