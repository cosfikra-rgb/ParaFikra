"use client";

import { useEffect } from "react";
import { useSearchParams } from "next/navigation";

export const ATTRIBUTION_KEY = "parafikra-attribution";

export function AttributionCapture() {
  const params = useSearchParams();
  useEffect(() => {
    const current = {
      utmSource: params.get("utm_source"),
      utmCampaign: params.get("utm_campaign"),
      utmAd: params.get("utm_content") ?? params.get("utm_ad"),
      fbclid: params.get("fbclid"),
      landingPath: window.location.pathname,
    };
    if (Object.values(current).some(Boolean)) sessionStorage.setItem(ATTRIBUTION_KEY, JSON.stringify(current));
  }, [params]);
  return null;
}

export function readAttribution(): { utmSource?: string; utmCampaign?: string; utmAd?: string; landingPath?: string } {
  if (typeof window === "undefined") return {};
  try { return JSON.parse(sessionStorage.getItem(ATTRIBUTION_KEY) ?? "{}"); } catch { return {}; }
}
