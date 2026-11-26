/**
 * Pharma DZ — Meta Ads integration
 *
 * Connects to the Meta Marketing API to:
 *   • list ad accounts & campaigns
 *   • pull campaign insights (spend, impressions, clicks, conversions, ROAS)
 *   • send server-side conversion events (Conversions API / CAPI)
 *
 * Credentials come from MetaConnection rows in the DB (managed in admin) OR
 * env vars for bootstrapping. When no credentials are present, the module
 * returns deterministic mock data so the dashboard KPIs render realistically.
 *
 * Env vars (optional):
 *   META_ACCESS_TOKEN
 *   META_AD_ACCOUNT_ID     (e.g. "act_1234567890")
 *   META_PIXEL_ID
 *   META_APP_ID
 *   META_APP_SECRET
 */

import { createHash } from "crypto";

const GRAPH = "https://graph.facebook.com/v21.0";

export interface MetaCredentials {
  accessToken: string;
  adAccountId: string;
  pixelId?: string;
  appId?: string;
  appSecret?: string;
}

export function getMetaCredentials(): MetaCredentials | null {
  const accessToken = process.env.META_ACCESS_TOKEN;
  const adAccountId = process.env.META_AD_ACCOUNT_ID;
  if (accessToken && adAccountId) {
    return {
      accessToken,
      adAccountId,
      pixelId: process.env.META_PIXEL_ID,
      appId: process.env.META_APP_ID,
      appSecret: process.env.META_APP_SECRET,
    };
  }
  return null;
}

/** DB-backed credentials (MetaConnection table) — preferred when present. */
export async function getDbMetaCredentials(): Promise<(MetaCredentials & { id: string }) | null> {
  try {
    const { db } = await import("@/lib/db");
    const conn = await db.metaConnection.findFirst({
      where: { isActive: true },
      orderBy: { updatedAt: "desc" },
    });
    if (!conn) return null;
    return {
      id: conn.id,
      accessToken: conn.accessToken,
      adAccountId: conn.adAccountId,
      pixelId: conn.pixelId ?? undefined,
      appId: conn.appId ?? undefined,
      appSecret: conn.appSecret ?? undefined,
    };
  } catch {
    return null;
  }
}

export async function getEffectiveMetaCredentials(): Promise<MetaCredentials | null> {
  const dbCred = await getDbMetaCredentials();
  if (dbCred) return dbCred;
  return getMetaCredentials();
}

/**
 * Verify Meta credentials against the real Graph API.
 * Returns { ok, accountName?, error? } — no mock, always a live call.
 */
export async function verifyMetaConnection(cred: MetaCredentials): Promise<{
  ok: boolean;
  accountName?: string;
  error?: string;
}> {
  try {
    const accountId = cred.adAccountId.startsWith("act_")
      ? cred.adAccountId
      : `act_${cred.adAccountId}`;
    const res = await fetch(
      `${GRAPH}/${accountId}?fields=name,account_status&access_token=${encodeURIComponent(cred.accessToken)}`,
    );
    const json = await res.json();
    if (json?.error) {
      const rawError = json.error.message ?? "Token Meta invalide";
      const permissionDenied =
        json.error.code === 200 ||
        /ads_management|ads_read|permission/i.test(rawError);
      return {
        ok: false,
        error: permissionDenied
          ? "Le propriétaire du jeton n’a pas accès à ce compte publicitaire. Dans Meta Business, attribuez-lui le compte avec l’autorisation de gérer les campagnes, puis générez un nouveau jeton avec ads_management ou ads_read."
          : rawError,
      };
    }
    if (json?.name || json?.id) {
      if (cred.pixelId) {
        const pixelRes = await fetch(
          `${GRAPH}/${encodeURIComponent(cred.pixelId)}?fields=id,name&access_token=${encodeURIComponent(cred.accessToken)}`,
        );
        const pixelJson = await pixelRes.json();
        if (!pixelRes.ok || pixelJson?.error) {
          return {
            ok: false,
            error:
              pixelJson?.error?.message ??
              "Le Pixel/Dataset Meta est introuvable ou inaccessible avec ce jeton.",
          };
        }
      }
      return { ok: true, accountName: json.name ?? json.id };
    }
    return { ok: false, error: "Réponse Meta inattendue" };
  } catch (e: any) {
    return { ok: false, error: e.message ?? "Échec connexion Meta" };
  }
}

export interface CampaignInsight {
  campaignId: string;
  campaignName: string;
  date: string;
  impressions: number;
  reach: number;
  clicks: number;
  spend: number;
  conversions: number;
  cpc: number;
  cpm: number;
  ctr: number;
  roas: number;
  landingPageViews: number;
  viewContent: number;
  addToCart: number;
  initiateCheckout: number;
  purchases: number;
  revenue: number;
}

type MetaAction = { action_type: string; value: string };

/** Read one action value; accepts the first matching action_type (Meta reports several aliases). */
function actionValue(list: MetaAction[] | undefined, ...types: string[]): number {
  if (!list) return 0;
  for (const type of types) {
    const hit = list.find((a) => a.action_type === type);
    if (hit) return Number(hit.value) || 0;
  }
  return 0;
}

/**
 * Fetch campaign insights for the last N days.
 * Falls back to deterministic mock data when not connected.
 */
export async function fetchInsights(days = 14): Promise<CampaignInsight[]> {
  const cred = (await getEffectiveMetaCredentials()) ?? getMetaCredentials();
  if (!cred) return mockInsights(days);

  try {
    const since = new Date(Date.now() - days * 86400000).toISOString().slice(0, 10);
    const until = new Date().toISOString().slice(0, 10);
    const accountId = cred.adAccountId.startsWith("act_")
      ? cred.adAccountId
      : `act_${cred.adAccountId}`;
    const url =
      `${GRAPH}/${accountId}/insights` +
      `?fields=campaign_id,campaign_name,impressions,reach,clicks,spend,actions,action_values` +
      `&time_range={"since":"${since}","until":"${until}"}` +
      `&time_increment=1&limit=500` +
      `&level=campaign&access_token=${cred.accessToken}`;
    const res = await fetch(url, { next: { revalidate: 900 } });
    const json = await res.json();
    const data = json?.data ?? [];
    return data.map((d: any) => {
      const spend = Number(d.spend ?? 0);
      const clicks = Number(d.clicks ?? 0);
      const impressions = Number(d.impressions ?? 0);
      const reach = Number(d.reach ?? 0);
      const landingPageViews = actionValue(d.actions, "landing_page_view");
      const viewContent = actionValue(d.actions, "omni_view_content", "offsite_conversion.fb_pixel_view_content", "view_content");
      const addToCart = actionValue(d.actions, "omni_add_to_cart", "offsite_conversion.fb_pixel_add_to_cart", "add_to_cart");
      const initiateCheckout = actionValue(d.actions, "omni_initiated_checkout", "offsite_conversion.fb_pixel_initiate_checkout", "initiate_checkout");
      const purchases = actionValue(d.actions, "omni_purchase", "offsite_conversion.fb_pixel_purchase", "purchase");
      const revenue = actionValue(d.action_values, "omni_purchase", "offsite_conversion.fb_pixel_purchase", "purchase");
      return {
        campaignId: d.campaign_id,
        campaignName: d.campaign_name,
        date: d.date_start,
        impressions,
        reach,
        clicks,
        spend,
        conversions: purchases,
        cpc: clicks ? spend / clicks : 0,
        cpm: impressions ? (spend / impressions) * 1000 : 0,
        ctr: impressions ? (clicks / impressions) * 100 : 0,
        roas: spend ? revenue / spend : 0,
        landingPageViews,
        viewContent,
        addToCart,
        initiateCheckout,
        purchases,
        revenue,
      };
    });
  } catch {
    return mockInsights(days);
  }
}

/**
 * Send a purchase event to the Meta Conversions API (CAPI) for attribution.
 */
export async function sendPurchaseEvent(event: {
  orderId: string;
  eventId?: string;
  value: number;
  currency?: string;
  email?: string;
  phone?: string;
  fbp?: string;
  fbc?: string;
  userAgent?: string;
  clientIpAddress?: string;
  sourceUrl?: string;
  contents?: Array<{ id: string; quantity: number; item_price: number }>;
}): Promise<{ success: boolean; eventId?: string }> {
  const cred = (await getEffectiveMetaCredentials()) ?? getMetaCredentials();
  if (!cred?.pixelId) return { success: false };

  const eventId = event.eventId ?? `parafikra-purchase-${event.orderId}-${Date.now()}`;
  try {
    const body = {
      data: [
        {
          event_name: "Purchase",
          event_id: eventId,
          event_time: Math.floor(Date.now() / 1000),
          action_source: "website",
          event_source_url: event.sourceUrl ?? "https://pharma-dz.store",
          user_data: {
            em: event.email ? hashSha256(event.email) : undefined,
            ph: event.phone ? hashSha256(event.phone) : undefined,
            fbp: event.fbp,
            fbc: event.fbc,
            client_user_agent: event.userAgent,
            client_ip_address: event.clientIpAddress,
          },
          custom_data: {
            currency: event.currency ?? "DZD",
            value: event.value,
            order_id: event.orderId,
            content_type: "product",
            content_ids: event.contents?.map((item) => item.id),
            contents: event.contents,
          },
        },
      ],
      access_token: cred.accessToken,
    };
    const res = await fetch(`${GRAPH}/${cred.pixelId}/events`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const json = await res.json();
    const success = !!json?.events_received;
    if (!success) {
      console.error("Meta CAPI Purchase refused:", json?.error?.message ?? "Unknown Meta error");
    }
    return { success, eventId };
  } catch {
    return { success: false };
  }
}

function hashSha256(value: string): string {
  // In Node 18+ crypto is global. Simple synchronous hash for PII.
  try {
    return createHash("sha256").update(value.trim().toLowerCase()).digest("hex");
  } catch {
    return value;
  }
}

// ─────────────────────────────────────────────
//  Deterministic mock data (used when not connected)
// ─────────────────────────────────────────────

const MOCK_CAMPAIGNS = [
  "DZ — Soins Visage (Prospection)",
  "DZ — Compléments Ramadan",
  "DZ — Démaquillants (Retargeting)",
  "DZ — Solaire Été",
  "DZ — Bébé & Maman",
];

export function mockInsights(days: number): CampaignInsight[] {
  const out: CampaignInsight[] = [];
  for (let d = days - 1; d >= 0; d--) {
    const date = new Date(Date.now() - d * 86400000).toISOString().slice(0, 10);
    for (let c = 0; c < MOCK_CAMPAIGNS.length; c++) {
      const seed = (days - d) * (c + 1) * 17;
      const rnd = (n: number) => ((Math.sin(seed * n) + 1) / 2);
      const impressions = Math.round(2000 + rnd(3) * 9000);
      const clicks = Math.round(impressions * (0.012 + rnd(7) * 0.02));
      const spend = Math.round((clicks * (18 + rnd(5) * 12)) / 10) * 10;
      const conversions = Math.round(clicks * (0.04 + rnd(11) * 0.05));
      const revenue = conversions * (2500 + c * 400);
      out.push({
        campaignId: `1202${c}0000${1000 + d}`,
        campaignName: MOCK_CAMPAIGNS[c],
        date,
        impressions,
        reach: Math.round(impressions * 0.78),
        clicks,
        spend,
        conversions,
        cpc: clicks ? spend / clicks : 0,
        cpm: impressions ? (spend / impressions) * 1000 : 0,
        ctr: impressions ? (clicks / impressions) * 100 : 0,
        roas: spend ? revenue / spend : 0,
        landingPageViews: Math.round(clicks * 0.82),
        viewContent: Math.round(clicks * 0.6),
        addToCart: Math.round(clicks * 0.14),
        initiateCheckout: Math.round(clicks * 0.08),
        purchases: conversions,
        revenue,
      });
    }
  }
  return out;
}
