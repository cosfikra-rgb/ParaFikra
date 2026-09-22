"use client";

export type MetaEventParameters = Record<
  string,
  string | number | boolean | string[] | Array<Record<string, string | number>> | null | undefined
>;

type PendingMetaEvent = {
  name: string;
  parameters?: MetaEventParameters;
  eventId?: string;
  custom?: boolean;
};

type MetaPixelFunction = {
  (...args: unknown[]): void;
  callMethod?: (...args: unknown[]) => void;
  queue: unknown[][];
  loaded: boolean;
  version: string;
  push: MetaPixelFunction;
};

declare global {
  interface Window {
    fbq?: MetaPixelFunction;
    _fbq?: MetaPixelFunction;
    __parafikraMetaPixelId?: string;
    __parafikraMetaPending?: PendingMetaEvent[];
  }
}

function getPendingEvents() {
  window.__parafikraMetaPending ??= [];
  return window.__parafikraMetaPending;
}

function dispatchMetaEvent(event: PendingMetaEvent) {
  if (!window.fbq) return;
  const method = event.custom ? "trackCustom" : "track";
  const options = event.eventId ? { eventID: event.eventId } : undefined;
  window.fbq(method, event.name, event.parameters ?? {}, options);
}

export function initializeMetaPixel(pixelId: string) {
  if (typeof window === "undefined" || !pixelId) return false;

  if (!window.fbq) {
    const fbq = function (...args: unknown[]) {
      if (fbq.callMethod) fbq.callMethod(...args);
      else fbq.queue.push(args);
    } as MetaPixelFunction;
    fbq.queue = [];
    fbq.loaded = true;
    fbq.version = "2.0";
    fbq.push = fbq;
    window.fbq = fbq;
    window._fbq = fbq;

    if (!document.getElementById("meta-pixel-script")) {
      const script = document.createElement("script");
      script.id = "meta-pixel-script";
      script.async = true;
      script.src = "https://connect.facebook.net/en_US/fbevents.js";
      document.head.appendChild(script);
    }
  }

  if (window.__parafikraMetaPixelId !== pixelId) {
    window.fbq("init", pixelId);
    window.__parafikraMetaPixelId = pixelId;
  }
  return true;
}

export function flushPendingMetaEvents() {
  if (typeof window === "undefined" || !window.fbq || !window.__parafikraMetaPixelId) return;
  const pending = getPendingEvents().splice(0);
  pending.forEach(dispatchMetaEvent);
}

export function trackMetaEvent(
  name: string,
  parameters?: MetaEventParameters,
  options?: { eventId?: string; custom?: boolean },
) {
  if (typeof window === "undefined") return;
  const event: PendingMetaEvent = {
    name,
    parameters,
    eventId: options?.eventId,
    custom: options?.custom,
  };
  if (window.fbq && window.__parafikraMetaPixelId) dispatchMetaEvent(event);
  else getPendingEvents().push(event);
}

export function createMetaEventId(prefix: string) {
  const random =
    typeof crypto !== "undefined" && "randomUUID" in crypto
      ? crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
  return `parafikra-${prefix}-${random}`;
}
