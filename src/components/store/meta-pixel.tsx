"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import {
  flushPendingMetaEvents,
  initializeMetaPixel,
  trackMetaEvent,
} from "@/lib/meta/pixel";

export function MetaPixel() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [pixelId, setPixelId] = useState<string | null>(null);
  const lastPageView = useRef<string | null>(null);
  const query = searchParams.toString();
  const storefrontPath = ![
    "/admin",
    "/confirmation",
    "/login",
    "/forgot-password",
    "/reset-password",
  ].some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`));

  useEffect(() => {
    if (!storefrontPath) return;
    let active = true;
    fetch("/api/meta/pixel", { cache: "no-store" })
      .then((response) => response.json())
      .then((data: { pixelId?: string | null }) => {
        const id = data.pixelId?.trim();
        if (!active || !id || !initializeMetaPixel(id)) return;
        const currentUrl = `${window.location.pathname}${window.location.search}`;
        trackMetaEvent("PageView");
        lastPageView.current = currentUrl;
        flushPendingMetaEvents();
        setPixelId(id);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [storefrontPath]);

  useEffect(() => {
    if (!pixelId || !storefrontPath) return;
    const currentUrl = query ? `${pathname}?${query}` : pathname;
    if (lastPageView.current === currentUrl) return;
    trackMetaEvent("PageView");
    lastPageView.current = currentUrl;
  }, [pathname, pixelId, query, storefrontPath]);

  return null;
}
