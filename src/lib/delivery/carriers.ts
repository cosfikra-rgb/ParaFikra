/**
 * Pharma DZ — Unified Delivery SDK
 *
 * A single abstraction over Algerian COD delivery carriers:
 *   • Yalidine   (https://api.yalidine.app/v1)
 *   • ZR Express (https://procolis.com/api/v1)  — ZR Express uses Procolis API
 *
 * Each carrier implements the `DeliveryCarrier` interface so the rest of the
 * app (admin dashboard, checkout) can talk to any carrier through one API.
 *
 * NOTE: Credentials are read from env vars. If absent, the SDK runs in
 * "mock mode" and returns realistic fake data so the UI is fully functional
 * for demos. Swap in real keys and everything works against the live APIs.
 */

export type CarrierCode = "yalidine" | "zrexpress";

export interface ParcelInput {
  reference: string;
  fullName: string;
  phone: string;
  wilaya: string;
  commune: string;
  address: string;
  product: string;
  price: number; // COD amount in DZD
  declaredValue: number; // valeur assurée : produits seuls, sans frais de livraison (DZD)
  quantity: number;
  weight?: number; // grams
  note?: string;
  isStopdesk?: boolean;
  freeshipping?: boolean;
}

export interface ParcelResult {
  success: boolean;
  tracking: string;
  labelUrl?: string;
  error?: string;
  raw?: unknown;
  carrier: CarrierCode;
}

export interface TrackingEvent {
  status: string;
  label: string;
  location?: string;
  date?: string;
}

export interface TrackingResult {
  success: boolean;
  tracking: string;
  state: string; // pending | created | picked | in_transit | delivered | returned
  history: TrackingEvent[];
  carrier: CarrierCode;
}

export interface DeliveryFee {
  carrier: CarrierCode;
  home: number; // home delivery DZD
  stopdesk: number; // stop-desk pickup DZD
}

/** Existence d'un colis chez le transporteur, pour vérification avant bordereau. */
export type ParcelExistence = "exists" | "not_found" | "unknown";

export interface DeliveryCarrier {
  code: CarrierCode;
  name: string;
  color: string;
  hasCredentials: boolean;
  /** Create a COD parcel and return the tracking number. */
  createParcel(input: ParcelInput): Promise<ParcelResult>;
  /** Track an existing parcel. */
  track(tracking: string): Promise<TrackingResult>;
  /**
   * Vérifie qu'un colis EXISTE toujours chez le transporteur.
   * "unknown" = impossible à vérifier (pas d'identifiants, mode mock,
   * erreur réseau) — ne doit jamais bloquer à lui seul.
   */
  verifyParcel(tracking: string): Promise<ParcelExistence>;
  /** Get delivery fee for a wilaya (home + stopdesk). */
  getFee(wilaya: string): Promise<DeliveryFee>;
}

/** DB-backed carrier credentials (DeliveryConnection table). Cached per-process. */
let deliveryDbCache: Record<string, { apiId?: string | null; apiToken: string } | null> | null = null;

export async function getDeliveryDbCreds(): Promise<Record<string, { apiId?: string | null; apiToken: string } | null>> {
  if (deliveryDbCache) return deliveryDbCache;
  try {
    const { db } = await import("@/lib/db");
    const rows = await db.deliveryConnection.findMany({ where: { isActive: true } });
    const map: Record<string, any> = {};
    for (const r of rows) map[r.carrier] = { apiId: r.apiId, apiToken: r.apiToken };
    deliveryDbCache = map;
    return map;
  } catch {
    return {};
  }
}

export function clearDeliveryDbCache() {
  deliveryDbCache = null;
}

/**
 * Verify carrier credentials with a REAL API call (no mock).
 * Yalidine: GET /wilayas (authenticated wilaya list).
 * ZR Express/Procolis: GET /user (profile) — falls back to parcel list probe.
 */
export async function verifyCarrierConnection(
  code: CarrierCode,
  apiId?: string,
  apiToken?: string,
): Promise<{ ok: boolean; error?: string }> {
  try {
    if (code === "yalidine") {
      const trimmedId = apiId?.trim();
      const trimmedToken = apiToken?.trim();
      if (!trimmedId || !trimmedToken) return { ok: false, error: "API ID + Token requis" };
      const res = await fetch("https://api.yalidine.app/v1/wilayas/", {
        headers: { "X-API-ID": trimmedId, "X-API-TOKEN": trimmedToken },
      });
      const json = await res.json().catch(() => null);
      if (res.ok && json) return { ok: true };
      const errMsg = (json as any)?.error?.message ?? (json as any)?.message ?? `Yalidine: HTTP ${res.status}`;
      return { ok: false, error: errMsg };
    }
    if (!apiToken) return { ok: false, error: "API Token requis" };
    const res = await fetch("https://procolis.com/api/v1/user", {
      headers: { Authorization: `Bearer ${apiToken}` },
    });
    if (res.ok) return { ok: true };
    // Fallback probe: some Procolis keys only allow parcel endpoints
    const probe = await fetch("https://procolis.com/api/v1/parcels?limit=1", {
      headers: { Authorization: `Bearer ${apiToken}` },
    });
    if (probe.ok) return { ok: true };
    const json = await probe.json().catch(() => null);
    return { ok: false, error: (json as any)?.message ?? `ZR Express: HTTP ${probe.status}` };
  } catch (e: any) {
    return { ok: false, error: e.message ?? "Échec connexion transporteur" };
  }
}

// ─────────────────────────────────────────────
//  Yalidine
// ─────────────────────────────────────────────

class YalidineCarrier implements DeliveryCarrier {
  code: CarrierCode = "yalidine";
  name = "Yalidine";
  color = "#0B5C3B";

  private get base() {
    return "https://api.yalidine.app/v1";
  }
  private get auth() {
    const id = process.env.YALIDINE_API_ID;
    const token = process.env.YALIDINE_API_TOKEN;
    return id && token ? { id, token } : null;
  }
  private async dbAuth(): Promise<{ id: string; token: string } | null> {
    const map = await getDeliveryDbCreds();
    const c = map["yalidine"];
    if (c?.apiToken && c?.apiId) return { id: c.apiId, token: c.apiToken };
    return null;
  }
  get hasCredentials() {
    return !!this.auth;
  }
  async hasLiveCredentials(): Promise<boolean> {
    if (this.auth) return true;
    return !!(await this.dbAuth());
  }

  async createParcel(input: ParcelInput): Promise<ParcelResult> {
    const live = this.auth ?? (await this.dbAuth());
    if (!live) return this.mockCreate(input);

    const nameParts = input.fullName.trim().split(/\s+/);
    const firstname = nameParts[0] || "Client";
    const familyname = nameParts.slice(1).join(" ") || firstname;
    const cleanPhone = input.phone.replace(/[^\d+]/g, "").replace(/^\+213/, "0");
    const cleanAddress = input.address?.trim() || `${input.commune}, ${input.wilaya}`;

    const declaredValue = Math.max(0, Math.round(input.declaredValue));

    const parcelPayload = [
      {
        order_id: input.reference,
        firstname,
        familyname,
        contact_phone: cleanPhone,
        address: cleanAddress,
        to_commune_name: input.commune?.trim(),
        to_wilaya_name: input.wilaya?.trim(),
        product_list: input.product?.trim() || "Commande ParaFikra",
        price: Math.max(0, Math.round(input.price)),
        do_insurance: declaredValue > 0,
        declared_value: declaredValue,
        freeshipping: !!input.freeshipping,
        is_stopdesk: !!input.isStopdesk,
        has_exchange: 0,
      },
    ];

    try {
      const res = await fetch(`${this.base}/parcels/`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-API-ID": live.id.trim(),
          "X-API-TOKEN": live.token.trim(),
        },
        body: JSON.stringify(parcelPayload),
      });
      const data = await res.json().catch(() => null);
      const orderResult =
        data?.[input.reference] ||
        (Array.isArray(data) ? data[0] : null) ||
        (data && typeof data === "object" ? Object.values(data)[0] : null);

      if (orderResult && (orderResult as any).success && (orderResult as any).tracking) {
        return {
          success: true,
          tracking: (orderResult as any).tracking,
          labelUrl: (orderResult as any).label || (orderResult as any).labels,
          raw: data,
          carrier: this.code,
        };
      }

      const errMsg =
        (orderResult as any)?.message ||
        (data as any)?.error?.message ||
        (data as any)?.message ||
        (!res.ok ? `Yalidine: HTTP ${res.status}` : "Échec de création du colis chez Yalidine");

      return {
        success: false,
        tracking: "",
        error: errMsg,
        raw: data,
        carrier: this.code,
      };
    } catch (e: any) {
      return {
        success: false,
        tracking: "",
        error: e.message || "Erreur réseau avec Yalidine",
        carrier: this.code,
      };
    }
  }

  async track(tracking: string): Promise<TrackingResult> {
    const live = this.auth ?? (await this.dbAuth());
    if (!live) return this.mockTrack(tracking);
    try {
      const res = await fetch(
        `${this.base}/histories/?tracking=${encodeURIComponent(tracking.trim())}`,
        {
          headers: {
            "X-API-ID": live.id.trim(),
            "X-API-TOKEN": live.token.trim(),
          },
        },
      );
      const data = await res.json().catch(() => null);
      const historyList: any[] = Array.isArray(data?.data) ? data.data : [];
      const latest = historyList[0] || historyList[historyList.length - 1];

      return {
        success: true,
        tracking,
        state: mapState(latest?.status),
        history: historyList.map((h: any) => ({
          status: h.status,
          label: h.status + (h.reason ? ` (${h.reason})` : ""),
          location: h.center_name || h.commune_name || h.wilaya_name || undefined,
          date: h.date_status,
        })),
        carrier: this.code,
      };
    } catch {
      return this.mockTrack(tracking);
    }
  }

  async verifyParcel(tracking: string): Promise<ParcelExistence> {
    const live = this.auth ?? (await this.dbAuth());
    if (!live) return "unknown";
    try {
      const res = await fetch(
        `${this.base}/histories/?tracking=${encodeURIComponent(tracking.trim())}`,
        {
          headers: {
            "X-API-ID": live.id.trim(),
            "X-API-TOKEN": live.token.trim(),
          },
        },
      );
      if (res.status === 404) return "not_found";
      if (!res.ok) return "unknown";
      const data = await res.json().catch(() => null);
      const historyList: any[] = Array.isArray(data?.data) ? data.data : [];
      // Un colis supprimé chez Yalidine ne renvoie aucun historique.
      return historyList.length > 0 ? "exists" : "not_found";
    } catch {
      return "unknown";
    }
  }

  async getFee(_wilaya: string): Promise<DeliveryFee> {
    return { carrier: this.code, home: 600, stopdesk: 350 };
  }

  private mockCreate(_input: ParcelInput): ParcelResult {
    const track = `YAL-${Date.now().toString().slice(-8)}`;
    return { success: true, tracking: track, carrier: this.code };
  }
  private mockTrack(tracking: string): TrackingResult {
    return {
      success: true,
      tracking,
      state: "in_transit",
      history: [
        {
          status: "created",
          label: "Colis enregistré",
          date: new Date(Date.now() - 86400000 * 2).toISOString(),
        },
        {
          status: "picked",
          label: "Colis ramassé",
          date: new Date(Date.now() - 86400000).toISOString(),
        },
        {
          status: "in_transit",
          label: "En cours de livraison",
          date: new Date().toISOString(),
        },
      ],
      carrier: this.code,
    };
  }
}

// ─────────────────────────────────────────────
//  ZR Express (via Procolis)
// ─────────────────────────────────────────────

class ZrExpressCarrier implements DeliveryCarrier {
  code: CarrierCode = "zrexpress";
  name = "ZR Express";
  color = "#C8102E";

  private get base() {
    return "https://procolis.com/api/v1";
  }
  private get token() {
    return process.env.ZREXPRESS_API_TOKEN;
  }
  private async dbToken(): Promise<string | null> {
    const map = await getDeliveryDbCreds();
    return map["zrexpress"]?.apiToken ?? null;
  }
  get hasCredentials() {
    return !!this.token;
  }
  async hasLiveCredentials(): Promise<boolean> {
    if (this.token) return true;
    return !!(await this.dbToken());
  }

  async createParcel(input: ParcelInput): Promise<ParcelResult> {
    const live = this.token ?? (await this.dbToken());
    if (!live) return this.mockCreate(input);
    try {
      const res = await fetch(`${this.base}/parcel/create`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${live}`,
        },
        body: JSON.stringify({
          reference: input.reference,
          name: input.fullName,
          phone: input.phone,
          wilaya: input.wilaya,
          commune: input.commune,
          address: input.address,
          product: input.product,
          price: input.price,
          qty: input.quantity,
        }),
      });
      const data = await res.json();
      const track = data?.tracking ?? data?.parcel?.tracking;
      return {
        success: !!track,
        tracking: track ?? "",
        labelUrl: data?.label,
        raw: data,
        carrier: this.code,
      };
    } catch {
      return this.mockCreate(input);
    }
  }

  async track(tracking: string): Promise<TrackingResult> {
    const live = this.token ?? (await this.dbToken());
    if (!live) return this.mockTrack(tracking);
    try {
      const res = await fetch(
        `${this.base}/parcel/track?tracking=${tracking}`,
        { headers: { Authorization: `Bearer ${live}` } },
      );
      const data = await res.json();
      const t = data?.parcel ?? data;
      return {
        success: true,
        tracking,
        state: mapState(t?.status),
        history: (t?.history ?? []).map((h: any) => ({
          status: h.status,
          label: h.status,
          location: h.city,
          date: h.date,
        })),
        carrier: this.code,
      };
    } catch {
      return this.mockTrack(tracking);
    }
  }

  async verifyParcel(tracking: string): Promise<ParcelExistence> {
    const live = this.token ?? (await this.dbToken());
    if (!live) return "unknown";
    try {
      const res = await fetch(
        `${this.base}/parcel/track?tracking=${encodeURIComponent(tracking)}`,
        { headers: { Authorization: `Bearer ${live}` } },
      );
      if (res.status === 404) return "not_found";
      if (!res.ok) return "unknown";
      const data = await res.json().catch(() => null);
      const t = data?.parcel ?? data;
      return t && (t.tracking || t.status || (Array.isArray(t.history) && t.history.length > 0))
        ? "exists"
        : "not_found";
    } catch {
      return "unknown";
    }
  }

  async getFee(_wilaya: string): Promise<DeliveryFee> {
    return { carrier: this.code, home: 550, stopdesk: 320 };
  }

  private mockCreate(_input: ParcelInput): ParcelResult {
    const track = `ZRE-${Date.now().toString().slice(-8)}`;
    return { success: true, tracking: track, carrier: this.code };
  }
  private mockTrack(tracking: string): TrackingResult {
    return {
      success: true,
      tracking,
      state: "picked",
      history: [
        {
          status: "created",
          label: "Colis créé",
          date: new Date(Date.now() - 86400000).toISOString(),
        },
        {
          status: "picked",
          label: "Récupéré par le livreur",
          date: new Date().toISOString(),
        },
      ],
      carrier: this.code,
    };
  }
}

// ─────────────────────────────────────────────
//  Registry
// ─────────────────────────────────────────────

export const carriers: Record<CarrierCode, DeliveryCarrier> = {
  yalidine: new YalidineCarrier(),
  zrexpress: new ZrExpressCarrier(),
};

export function getCarrier(code: CarrierCode): DeliveryCarrier {
  return carriers[code];
}

export function listCarriers(): DeliveryCarrier[] {
  return Object.values(carriers);
}

export function carrierStatus() {
  return listCarriers().map((c) => ({
    code: c.code,
    name: c.name,
    color: c.color,
    connected: c.hasCredentials,
  }));
}

export async function carrierStatusLive() {
  const [dbMap, list] = await Promise.all([getDeliveryDbCreds(), Promise.resolve(listCarriers())]);
  return Promise.all(
    list.map(async (c) => {
      const envConnected = c.hasCredentials;
      const dbConnected =
        c.code === "yalidine"
          ? !!dbMap["yalidine"]?.apiToken
          : !!dbMap["zrexpress"]?.apiToken;
      return {
        code: c.code,
        name: c.name,
        color: c.color,
        connected: envConnected || dbConnected,
        source: envConnected ? ("env" as const) : dbConnected ? ("db" as const) : ("none" as const),
      };
    }),
  );
}

function mapState(s?: string): string {
  if (!s) return "pending";
  const v = s.toLowerCase();
  if (v.includes("livré") || v.includes("delivered")) return "delivered";
  if (v.includes("retour") || v.includes("returned")) return "returned";
  if (v.includes("transit") || v.includes("cours")) return "in_transit";
  if (v.includes("ramass") || v.includes("picked") || v.includes("récupér"))
    return "picked";
  if (v.includes("créé") || v.includes("created") || v.includes("enregistr"))
    return "created";
  return "pending";
}

export const DELIVERY_STATE_LABELS: Record<string, string> = {
  pending: "En attente",
  created: "Colis créé",
  picked: "Récupéré",
  in_transit: "En livraison",
  delivered: "Livré",
  returned: "Retourné",
};

export const ORDER_STATUS_LABELS: Record<string, string> = {
  pending: "En attente",
  confirmed: "Confirmée",
  preparing: "En préparation",
  shipped: "Expédiée",
  delivered: "Livrée",
  cancelled: "Annulée",
  returned: "Retournée",
};
