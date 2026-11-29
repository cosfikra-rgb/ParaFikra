"use client";

import { readAttribution } from "@/components/store/attribution-capture";

export const CART_SESSION_KEY = "parafikra-cart-session";

export function getCartSessionId() {
  try {
    let id = localStorage.getItem(CART_SESSION_KEY);
    if (!id) {
      id = (crypto.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2)}`).replace(/[^A-Za-z0-9_-]/g, "");
      localStorage.setItem(CART_SESSION_KEY, id);
    }
    return id;
  } catch {
    return null;
  }
}

/** Logs one add-to-cart click in our own DB (same eventId as the Meta Pixel event). */
export function logCartEvent(e: {
  eventId: string;
  productId: string;
  productName: string;
  brandName?: string;
  quantity: number;
  unitPrice: number;
}) {
  if (typeof window === "undefined") return;
  const sessionId = getCartSessionId();
  if (!sessionId) return;
  const a = readAttribution();
  fetch("/api/cart-events", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    keepalive: true,
    body: JSON.stringify({ ...e, sessionId, utmSource: a.utmSource, utmCampaign: a.utmCampaign, utmAd: a.utmAd }),
  }).catch(() => {});
}
