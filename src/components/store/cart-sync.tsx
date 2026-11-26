"use client";

import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import { useCart } from "@/lib/store/cart";
import { readAttribution } from "@/components/store/attribution-capture";

const SESSION_KEY = "parafikra-cart-session";
const CONTACT_KEY = "parafikra-cart-contact";
const CONTACT_EVENT = "parafikra-cart-contact";

function getSessionId() {
  try {
    let id = localStorage.getItem(SESSION_KEY);
    if (!id) {
      id = (crypto.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2)}`).replace(/[^A-Za-z0-9_-]/g, "");
      localStorage.setItem(SESSION_KEY, id);
    }
    return id;
  } catch {
    return null;
  }
}

function cookie(name: string) {
  const m = document.cookie.match(new RegExp(`(?:^|; )${name}=([^;]*)`));
  return m ? decodeURIComponent(m[1]) : null;
}

/** Called by the checkout form once the customer typed a usable phone number. */
export function saveCartContact(contact: { name?: string; phone?: string; wilaya?: string }) {
  try {
    localStorage.setItem(CONTACT_KEY, JSON.stringify(contact));
    window.dispatchEvent(new Event(CONTACT_EVENT));
  } catch {}
}

/** Called right after an order is created, before the cart is cleared. */
export function markCartConverted(orderId?: string) {
  const id = getSessionId();
  if (!id) return;
  fetch("/api/cart-sessions", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ id, converted: true, orderId }),
    keepalive: true,
  }).catch(() => {});
}

/** Mirrors the browser cart to the server so abandoned carts show up in the admin. */
export function CartSync() {
  const pathname = usePathname();
  const items = useCart((s) => s.items);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const hasSynced = useRef(false);
  const storefront = !["/admin", "/confirmation", "/login", "/forgot-password", "/reset-password"].some(
    (p) => pathname === p || pathname.startsWith(`${p}/`),
  );

  useEffect(() => {
    if (!storefront) return;
    const send = () => {
      const id = getSessionId();
      if (!id) return;
      const current = useCart.getState().items;
      if (current.length === 0 && !hasSynced.current) return;
      let contact: { name?: string; phone?: string; wilaya?: string } = {};
      try {
        contact = JSON.parse(localStorage.getItem(CONTACT_KEY) ?? "{}");
      } catch {}
      const attribution = readAttribution();
      hasSynced.current = true;
      fetch("/api/cart-sessions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        keepalive: true,
        body: JSON.stringify({
          id,
          items: current,
          customerName: contact.name,
          customerPhone: contact.phone,
          wilaya: contact.wilaya,
          fbp: cookie("_fbp"),
          fbc: cookie("_fbc"),
          utmSource: attribution.utmSource,
          utmCampaign: attribution.utmCampaign,
          utmAd: attribution.utmAd,
        }),
      }).catch(() => {});
    };
    const schedule = () => {
      clearTimeout(timer.current);
      timer.current = setTimeout(send, 2500);
    };
    schedule();
    window.addEventListener(CONTACT_EVENT, schedule);
    return () => {
      clearTimeout(timer.current);
      window.removeEventListener(CONTACT_EVENT, schedule);
    };
  }, [items, storefront]);

  return null;
}
