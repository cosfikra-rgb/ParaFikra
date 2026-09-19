/** Full restore: seed + history + settings + admin profile. Idempotent-ish. */
import { execFileSync } from "node:child_process";
import { PrismaClient } from "@prisma/client";
import { createClient } from "@supabase/supabase-js";
import crypto from "crypto";
import fs from "fs";

const db = new PrismaClient();

// 1. seed catalog if empty
const pc = await db.product.count();
if (pc === 0) {
  console.log("seeding catalog…");
  execFileSync("node", ["scripts/migrate-sqlite-to-supabase.mjs"], { stdio: "inherit" });
} else {
  console.log(`catalog present (${pc} products), skip seed`);
}

// 2. images -> cloudinary urls (idempotent)
console.log("images → cloudinary…");
execFileSync("node", ["scripts/migrate-images-to-cloudinary.mjs"], { stdio: "inherit" });

// 3. history table
await db.$executeRawUnsafe(
  `CREATE TABLE IF NOT EXISTS _prisma_migrations (id VARCHAR(36) PRIMARY KEY, checksum VARCHAR(64) NOT NULL, finished_at TIMESTAMPTZ, migration_name VARCHAR(255) NOT NULL UNIQUE, logs TEXT, rolled_back_at TIMESTAMPTZ, started_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP, applied_steps_count INTEGER NOT NULL DEFAULT 0)`,
);
for (const f of [
  "20260916000000_init_supabase",
  "20260918_auth_confirmation_delivery",
  "20260919_shipping_offers",
  "20260920_carrier_pricing",
  "20260920_carrier_flat",
]) {
  const sum = crypto.createHash("sha256").update(fs.readFileSync(`./prisma/migrations/${f}/migration.sql`)).digest("hex");
  await db.$executeRawUnsafe(
    "INSERT INTO _prisma_migrations (id, checksum, finished_at, migration_name, logs, started_at, applied_steps_count) VALUES (gen_random_uuid(), $1, NOW(), $2, NULL, NOW(), 1) ON CONFLICT (migration_name) DO NOTHING",
    sum,
    f,
  );
}

// 4. carrier settings
await db.carrierSetting.createMany({ data: [{ carrier: "yalidine" }, { carrier: "zrexpress" }] }).catch(() => {});

// 5. admin profile
const admin = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SECRET_KEY, {
  auth: { autoRefreshToken: false, persistSession: false },
});
const { data: list } = await admin.auth.admin.listUsers();
const found = list.users.find((u) => u.email === "admin@parafikra.dz");
if (found) {
  await db.profile.upsert({
    where: { id: found.id },
    update: { email: "admin@parafikra.dz", name: "Admin ParaFikra", role: "admin", isActive: true },
    create: { id: found.id, email: "admin@parafikra.dz", name: "Admin ParaFikra", role: "admin", isActive: true },
  });
}

console.log(
  JSON.stringify({
    products: await db.product.count(),
    profiles: await db.profile.count(),
    settings: (await db.carrierSetting.findMany()).length,
    images_cloudinary: await db.productImage.count({ where: { url: { contains: "cloudinary" } } }),
  }),
);
await db.$disconnect();
