"use client";

import { cldOptimize } from "@/lib/cloudinary-url";

/**
 * Custom Next.js Image loader that injects Cloudinary on-the-fly transformations.
 * Reduces 4MB PNG raw assets down to ~20KB modern WebP/AVIF images.
 * Bypasses Vercel image optimization entirely to prevent 402 quota limits.
 * Also caps the width of URLs that already carry f_auto,q_auto (admin uploads).
 */
export default function cloudinaryLoader({
  src,
  width,
  quality,
}: {
  src: string;
  width: number;
  quality?: number;
}): string {
  return cldOptimize(src, width, { quality: quality || "auto" });
}
