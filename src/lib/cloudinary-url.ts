/**
 * Add a width cap (and auto format/quality when missing) to a Cloudinary delivery URL.
 * Handles URLs that already carry transformations (e.g. the `f_auto,q_auto` URLs saved
 * by the admin upload) — those used to be served at full original size.
 */
export function cldOptimize(src: string, width: number, opts: { format?: string; quality?: string | number } = {}): string {
  const marker = "/upload/";
  const at = src.indexOf(marker);
  if (!src.includes("res.cloudinary.com") || at === -1) return src;
  const head = src.slice(0, at + marker.length);
  const rest = src.slice(at + marker.length);
  const m = rest.match(/^([a-z]{1,3}_[^/]*)\//);
  const existing = m && !/^v\d+$/.test(m[1]) ? m[1] : "";
  const tail = existing ? rest.slice(existing.length + 1) : rest;
  const parts = existing ? existing.split(",") : [];
  const has = (p: string) => parts.some((x) => x.startsWith(p));
  if (has("w_")) return src;
  if (!has("f_")) parts.push(`f_${opts.format ?? "auto"}`);
  if (!has("q_")) parts.push(`q_${opts.quality ?? "auto"}`);
  parts.push(`w_${width}`, "c_limit");
  return `${head}${parts.join(",")}/${tail}`;
}
