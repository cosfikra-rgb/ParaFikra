/**
 * Migrate product images to Cloudinary.
 * - Local /public paths and remote (Supabase/...) URLs are uploaded to
 *   Cloudinary (folder parafikra/products) with f_auto,q_auto delivery.
 * - ProductImage rows are rewritten to the Cloudinary URLs.
 * - Idempotent: already-Cloudinary URLs are skipped; uploads use
 *   overwrite:false so re-runs are safe.
 *
 * Requires: CLOUDINARY_URL + DATABASE_URL (Supabase) in env.
 * Usage: node scripts/migrate-images-to-cloudinary.mjs
 */
import { v2 as cloudinary } from "cloudinary";
import { existsSync } from "node:fs";
import { resolve, basename } from "node:path";
import { PrismaClient } from "@prisma/client";

if (!process.env.CLOUDINARY_URL) {
  throw new Error("CLOUDINARY_URL manquant dans l'environnement.");
}
cloudinary.config({ secure: true });

const prisma = new PrismaClient();
const PUBLIC_DIR = resolve("public");
const FOLDER = "parafikra/products";

function publicIdFor(url) {
  const base = basename(url.split("?")[0]).replace(/\.[a-z0-9]+$/i, "");
  return `${FOLDER}/${base.replace(/[^a-z0-9-_]+/gi, "-").toLowerCase()}`;
}

function optimizedUrl(publicId) {
  return cloudinary.url(publicId, {
    fetch_format: "auto",
    quality: "auto",
    secure: true,
  });
}

async function uploadOne(url) {
  if (url.includes("res.cloudinary.com")) return { url, skipped: true };
  const publicId = publicIdFor(url);
  let source = url;
  if (url.startsWith("/")) {
    const local = resolve(PUBLIC_DIR, url.replace(/^\//, ""));
    if (!existsSync(local)) {
      console.log(`  ! fichier local introuvable: ${url} — conservé tel quel`);
      return { url, skipped: true };
    }
    source = local;
  }
  const result = await cloudinary.uploader.upload(source, {
    public_id: publicId,
    overwrite: false,
    resource_type: "image",
  });
  return { url: optimizedUrl(result.public_id), uploaded: true };
}

async function main() {
  const rows = await prisma.productImage.findMany();
  console.log(`${rows.length} ProductImage à traiter…`);
  const cache = new Map();
  let updated = 0;
  let uploaded = 0;
  for (const row of rows) {
    if (!cache.has(row.url)) {
      const r = await uploadOne(row.url);
      cache.set(row.url, r.url);
      if (r.uploaded) uploaded++;
      console.log(`${r.skipped ? "skip " : "ok   "} ${row.url} → ${r.url.slice(0, 90)}`);
    }
    const next = cache.get(row.url);
    if (next !== row.url) {
      await prisma.productImage.update({ where: { id: row.id }, data: { url: next } });
      updated++;
    }
  }
  console.log(`Terminé: ${uploaded} upload(s), ${updated} ligne(s) mise(s) à jour.`);
}

main()
  .catch((e) => {
    console.error(e instanceof Error ? e.message : e);
    process.exitCode = 1;
  })
  .finally(async () => prisma.$disconnect());
