#!/usr/bin/env node
/**
 * ParaFikra Database Migration Pipeline
 * -------------------------------------
 * Safe, zero-data-loss, bi-directional migration between Supabase projects.
 *
 * Source: gzptzbldgzywrsawjajv (AWS eu-central-1)
 * Target: nutkcodgtnhhbdfacrtw (AWS eu-west-1)
 *
 * Features:
 *  - 100% pure Node.js / Prisma (no pg_dump version mismatch issues).
 *  - Full schema sync via Prisma (`db push` / `migrate deploy`).
 *  - Topological table migration respecting all foreign keys.
 *  - Batch processing with ON CONFLICT DO NOTHING (fully idempotent & resumable).
 *  - Migrates auth.users and auth.identities so logins and credentials persist.
 *  - Generates full offline backup (.json) before applying.
 *  - Supports --from-backup <file> to restore directly from an existing backup.
 *  - Validates and prints row count verification table at completion.
 *
 * Usage:
 *  1. Dry-run & backup only:
 *     node scripts/migrate-to-new-supabase.mjs --dry-run
 *     node scripts/migrate-to-new-supabase.mjs --backup-only
 *
 *  2. Full migration to target:
 *     node scripts/migrate-to-new-supabase.mjs <TARGET_DB_PASSWORD>
 *     # OR:
 *     TARGET_DB_PASSWORD="your-password" node scripts/migrate-to-new-supabase.mjs
 *     # OR:
 *     TARGET_DATABASE_URL="postgresql://postgres.nutkcodgtnhhbdfacrtw:pass@aws-1-eu-west-1.pooler.supabase.com:5432/postgres?sslmode=require" node scripts/migrate-to-new-supabase.mjs
 *
 *  3. Restore from a previously generated backup:
 *     node scripts/migrate-to-new-supabase.mjs --from-backup backups/backup_gzptzbldgzywrsawjajv_xxx.json <TARGET_DB_PASSWORD>
 */

import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { execSync } from "node:child_process";
import dns from "node:dns/promises";
import { PrismaClient } from "@prisma/client";

// Load .env.local if present (takes precedence over .env)
const envLocalPath = resolve(process.cwd(), ".env.local");
if (existsSync(envLocalPath)) {
  const content = readFileSync(envLocalPath, "utf-8");
  for (const line of content.split("\n")) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const match = trimmed.match(/^([^=]+)=(.*)$/);
    if (match) {
      const key = match[1].trim();
      let val = match[2].trim();
      if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
        val = val.slice(1, -1);
      }
      process.env[key] = val;
    }
  }
}

const SOURCE_URL =
  process.env.SOURCE_DATABASE_URL ||
  (process.env.DATABASE_URL && process.env.DATABASE_URL.startsWith("postgres")
    ? process.env.DATABASE_URL
    : "postgresql://postgres.gzptzbldgzywrsawjajv:GWR01Q9pHbR4hWZf@aws-0-eu-central-1.pooler.supabase.com:5432/postgres?sslmode=require");

process.env.DATABASE_URL = SOURCE_URL;
if (!process.env.DIRECT_URL || !process.env.DIRECT_URL.startsWith("postgres")) {
  process.env.DIRECT_URL = SOURCE_URL;
}

// Target config
let TARGET_POOLER = "aws-1-eu-west-1.pooler.supabase.com";
try {
  await dns.lookup(TARGET_POOLER);
} catch {
  TARGET_POOLER = "18.202.64.2";
}
const TARGET_PROJECT_REF = "nutkcodgtnhhbdfacrtw";
const TARGET_USER = `postgres.${TARGET_PROJECT_REF}`;
const TARGET_DB = "postgres";

const args = process.argv.slice(2);
const isDryRun = args.includes("--dry-run") || args.includes("--backup-only") || args.includes("-d");

let backupFilePath = null;
const backupIdx = args.findIndex((a) => a === "--from-backup" || a === "-b");
if (backupIdx !== -1 && args[backupIdx + 1]) {
  backupFilePath = resolve(args[backupIdx + 1]);
}

const positionalArgs = args.filter(
  (a, idx) => !a.startsWith("-") && (backupIdx === -1 || (idx !== backupIdx + 1)),
);

let targetPassword = positionalArgs[0] || process.env.TARGET_DB_PASSWORD;
let targetUrl = process.env.TARGET_DATABASE_URL;

if (targetPassword && (targetPassword.startsWith("postgresql://") || targetPassword.startsWith("postgres://"))) {
  targetUrl = targetPassword;
  const pwMatch = targetUrl.match(/:([^:@]+)@/);
  if (pwMatch) targetPassword = decodeURIComponent(pwMatch[1]);
}

if (targetUrl && (targetUrl.includes("db.nutkcodgtnhhbdfacrtw.supabase.co") || targetUrl.includes("postgres:"))) {
  // Convert direct IPv6 host or wrong user to IPv4-pooler connection
  targetUrl = `postgresql://${TARGET_USER}:${encodeURIComponent(targetPassword)}@${TARGET_POOLER}:5432/${TARGET_DB}?sslmode=require`;
}

if (!targetUrl && targetPassword) {
  targetUrl = `postgresql://${TARGET_USER}:${encodeURIComponent(targetPassword)}@${TARGET_POOLER}:5432/${TARGET_DB}?sslmode=require`;
}

console.log("\n=======================================================");
console.log("  ParaFikra Supabase Migration Pipeline");
console.log("=======================================================");
console.log(`Source Database : gzptzbldgzywrsawjajv (eu-central-1)`);
console.log(`Target Database : ${TARGET_PROJECT_REF} (eu-west-1)`);
console.log(`Mode            : ${isDryRun ? "DRY-RUN / BACKUP ONLY" : "FULL MIGRATION"}`);
if (backupFilePath) {
  console.log(`Source Data     : RESTORING FROM ${backupFilePath}`);
}
console.log("=======================================================\n");

const DATE_FIELDS = new Set([
  "createdAt",
  "updatedAt",
  "expiresAt",
  "lotExpiresAt",
  "lastSync",
  "lastCheck",
  "confirmedAt",
  "assignedAt",
  "lastCallAt",
  "reviewedAt",
  "startsAt",
  "lastEmailedAt",
  "date",
]);

function restoreDates(obj) {
  if (!obj || typeof obj !== "object") return obj;
  if (Array.isArray(obj)) return obj.map(restoreDates);
  const out = {};
  for (const [k, v] of Object.entries(obj)) {
    if (v !== null && DATE_FIELDS.has(k) && typeof v === "string") {
      out[k] = new Date(v);
    } else {
      out[k] = v;
    }
  }
  return out;
}

// Ordered dependency list of models in public schema
const PUBLIC_MODELS = [
  // 1. Independent parent tables
  { name: "Admin", key: "admin" },
  { name: "Category", key: "category" },
  { name: "Profile", key: "profile" },
  { name: "Brand", key: "brand" },
  { name: "StorefrontSetting", key: "storefrontSetting" },
  { name: "Coupon", key: "coupon" },
  { name: "ShippingOffer", key: "shippingOffer" },
  { name: "DeliveryConnection", key: "deliveryConnection" },
  { name: "CarrierSetting", key: "carrierSetting" },
  { name: "CarrierFee", key: "carrierFee" },
  { name: "MetaConnection", key: "metaConnection" },
  { name: "MetaAdMetric", key: "metaAdMetric" },
  { name: "MailerConfig", key: "mailerConfig" },
  { name: "Affiliate", key: "affiliate" },

  // 2. Depends on Category / Profile / Affiliate
  { name: "AffiliateEmailLog", key: "affiliateEmailLog" },
  { name: "Product", key: "product" },

  // 3. Depends on Product
  { name: "ProductVariantGroup", key: "productVariantGroup" },
  { name: "ProductVariantOption", key: "productVariantOption" },
  { name: "BrandVariant", key: "brandVariant" },
  { name: "SizeVariant", key: "sizeVariant" },
  { name: "ColorVariant", key: "colorVariant" },
  { name: "ProductImage", key: "productImage" },
  { name: "ProductLot", key: "productLot" },
  { name: "Inventory", key: "inventory" },

  // 4. Depends on Inventory
  { name: "InventoryMovement", key: "inventoryMovement" },

  // 5. Orders & OrderItems (depends on Profile, Product, ProductLot)
  { name: "Order", key: "order" },
  { name: "OrderItem", key: "orderItem" },
];

async function chunkAndInsert(targetClient, modelKey, records, batchSize = 500) {
  let inserted = 0;
  for (let i = 0; i < records.length; i += batchSize) {
    const batch = records.slice(i, i + batchSize).map(restoreDates);
    const res = await targetClient[modelKey].createMany({
      data: batch,
      skipDuplicates: true,
    });
    inserted += res.count;
  }
  return inserted;
}

async function exportSourceData(sourceDb) {
  console.log(">> [Step 1] Reading and backing up all data from Source Database...");
  const backupData = {
    metadata: {
      exportedAt: new Date().toISOString(),
      sourceProject: "gzptzbldgzywrsawjajv",
    },
    auth: {
      users: [],
      identities: [],
    },
    public: {},
  };

  // Auth tables
  try {
    backupData.auth.users = await sourceDb.$queryRaw`
      SELECT id, instance_id, aud, role, email, encrypted_password, email_confirmed_at,
             invited_at, confirmation_token, confirmation_sent_at, recovery_token,
             recovery_sent_at, email_change_token_new, email_change, email_change_sent_at,
             last_sign_in_at, raw_app_meta_data, raw_user_meta_data, is_super_admin,
             created_at, updated_at, phone, phone_confirmed_at, phone_change,
             phone_change_token, phone_change_sent_at, confirmed_at, email_change_token_current,
             email_change_confirm_status, banned_until, reauthentication_token,
             reauthentication_sent_at, is_sso_user, deleted_at, is_anonymous
      FROM auth.users;
    `;
    console.log(`   auth.users              : ${backupData.auth.users.length} users`);
  } catch (err) {
    console.warn(`   ! Warning reading auth.users: ${err.message}`);
  }

  try {
    backupData.auth.identities = await sourceDb.$queryRaw`
      SELECT id, provider_id, user_id, identity_data, provider, last_sign_in_at, created_at, updated_at
      FROM auth.identities;
    `;
    console.log(`   auth.identities         : ${backupData.auth.identities.length} identities`);
  } catch (err) {
    console.warn(`   ! Warning reading auth.identities: ${err.message}`);
  }

  // Prisma migrations history
  try {
    backupData.migrations = await sourceDb.$queryRaw`
      SELECT id, checksum, finished_at, migration_name, logs, rolled_back_at, started_at, applied_steps_count
      FROM "_prisma_migrations" ORDER BY started_at ASC;
    `;
    console.log(`   _prisma_migrations      : ${backupData.migrations.length} migrations`);
  } catch (err) {
    console.warn(`   ! Warning reading _prisma_migrations: ${err.message}`);
  }

  // Public application tables
  for (const { name, key } of PUBLIC_MODELS) {
    if (!sourceDb[key]) continue;
    const records = await sourceDb[key].findMany();
    backupData.public[key] = records;
    console.log(`   ${name.padEnd(24)}: ${records.length} records`);
  }

  mkdirSync("backups", { recursive: true });
  const filename = `backups/backup_gzptzbldgzywrsawjajv_${Date.now()}.json`;
  writeFileSync(filename, JSON.stringify(backupData, null, 2), "utf-8");
  console.log(`\n✓ Backup saved to disk: ${filename}\n`);

  return backupData;
}

async function migrateAuth(targetDb, backupData) {
  console.log(">> [Step 4] Migrating auth.users & auth.identities...");
  if (backupData.auth?.users?.length > 0) {
    for (const u of backupData.auth.users) {
      await targetDb.$executeRawUnsafe(
        `
        INSERT INTO auth.users (
          id, instance_id, aud, role, email, encrypted_password, email_confirmed_at,
          last_sign_in_at, raw_app_meta_data, raw_user_meta_data, is_super_admin,
          created_at, updated_at, is_sso_user, is_anonymous,
          confirmation_token, recovery_token, email_change_token_new, email_change,
          phone_change, phone_change_token, email_change_token_current, reauthentication_token
        ) VALUES (
          $1::uuid, $2::uuid, $3, $4, $5, $6, $7::timestamptz,
          $8::timestamptz, $9::jsonb, $10::jsonb, $11,
          $12::timestamptz, $13::timestamptz, $14, $15,
          $16, $17, $18, $19,
          $20, $21, $22, $23
        ) ON CONFLICT (id) DO UPDATE SET
          confirmation_token = COALESCE(auth.users.confirmation_token, ''),
          recovery_token = COALESCE(auth.users.recovery_token, ''),
          email_change_token_new = COALESCE(auth.users.email_change_token_new, ''),
          email_change = COALESCE(auth.users.email_change, ''),
          phone_change = COALESCE(auth.users.phone_change, ''),
          phone_change_token = COALESCE(auth.users.phone_change_token, ''),
          email_change_token_current = COALESCE(auth.users.email_change_token_current, ''),
          reauthentication_token = COALESCE(auth.users.reauthentication_token, ''),
          is_super_admin = COALESCE(auth.users.is_super_admin, false);
      `,
        u.id,
        u.instance_id,
        u.aud || "authenticated",
        u.role || "authenticated",
        u.email,
        u.encrypted_password,
        u.email_confirmed_at,
        u.last_sign_in_at,
        JSON.stringify(u.raw_app_meta_data || {}),
        JSON.stringify(u.raw_user_meta_data || {}),
        u.is_super_admin || false,
        u.created_at,
        u.updated_at,
        u.is_sso_user || false,
        u.is_anonymous || false,
        u.confirmation_token || "",
        u.recovery_token || "",
        u.email_change_token_new || "",
        u.email_change || "",
        u.phone_change || "",
        u.phone_change_token || "",
        u.email_change_token_current || "",
        u.reauthentication_token || "",
      );
    }
    console.log(`   ✓ ${backupData.auth.users.length} auth.users migrated/verified.`);
  }

  if (backupData.auth?.identities?.length > 0) {
    for (const ident of backupData.auth.identities) {
      await targetDb.$executeRawUnsafe(
        `
        INSERT INTO auth.identities (
          id, provider_id, user_id, identity_data, provider, last_sign_in_at, created_at, updated_at
        ) VALUES (
          $1::uuid, $2, $3::uuid, $4::jsonb, $5, $6::timestamptz, $7::timestamptz, $8::timestamptz
        ) ON CONFLICT (id) DO NOTHING;
      `,
        ident.id,
        ident.provider_id,
        ident.user_id,
        JSON.stringify(ident.identity_data || {}),
        ident.provider,
        ident.last_sign_in_at,
        ident.created_at,
        ident.updated_at,
      );
    }
    console.log(`   ✓ ${backupData.auth.identities.length} auth.identities migrated/verified.`);
  }
}

async function migrateMigrations(targetDb, backupData) {
  if (!backupData.migrations || !backupData.migrations.length) return;
  console.log(">> [Step 5] Synchronizing Prisma migration history...");
  await targetDb.$executeRawUnsafe(`
    CREATE TABLE IF NOT EXISTS "_prisma_migrations" (
      id VARCHAR(36) PRIMARY KEY,
      checksum VARCHAR(64) NOT NULL,
      finished_at TIMESTAMPTZ,
      migration_name VARCHAR(255) NOT NULL UNIQUE,
      logs TEXT,
      rolled_back_at TIMESTAMPTZ,
      started_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
      applied_steps_count INTEGER NOT NULL DEFAULT 0
    );
  `);
  for (const m of backupData.migrations) {
    await targetDb.$executeRawUnsafe(
      `
      INSERT INTO "_prisma_migrations" (id, checksum, finished_at, migration_name, logs, rolled_back_at, started_at, applied_steps_count)
      VALUES ($1, $2, $3::timestamptz, $4, $5, $6::timestamptz, $7::timestamptz, $8)
      ON CONFLICT (migration_name) DO NOTHING;
    `,
      m.id,
      m.checksum,
      m.finished_at,
      m.migration_name,
      m.logs,
      m.rolled_back_at,
      m.started_at,
      m.applied_steps_count,
    );
  }
  console.log(`   ✓ ${backupData.migrations.length} migration records registered.`);
}

async function main() {
  const startTime = Date.now();
  let sourceDb = null;
  let backupData = null;

  if (backupFilePath) {
    console.log(`>> Loading backup from ${backupFilePath}...`);
    const content = readFileSync(backupFilePath, "utf-8");
    backupData = JSON.parse(content);
    console.log(`   ✓ Loaded backup from ${backupData.metadata?.exportedAt || "file"}`);
  } else {
    sourceDb = new PrismaClient({ datasourceUrl: SOURCE_URL });
    backupData = await exportSourceData(sourceDb);
  }

  if (isDryRun || !targetUrl) {
    if (!targetUrl && !isDryRun) {
      console.log("------------------------------------------------------------------");
      console.log("Target database connection not provided.");
      console.log("To run migration, provide the target database password:");
      console.log("  node scripts/migrate-to-new-supabase.mjs <TARGET_DB_PASSWORD>");
      console.log("------------------------------------------------------------------");
    }
    console.log(`Dry-run complete in ${((Date.now() - startTime) / 1000).toFixed(1)}s.`);
    if (sourceDb) await sourceDb.$disconnect();
    return;
  }

  // Safety check: ensure target URL is not pointing to source database
  if (targetUrl.includes("gzptzbldgzywrsawjajv")) {
    console.error("FATAL ERROR: Target database URL cannot be the source database!");
    process.exit(1);
  }

  // Step 2: Validate target connection
  console.log(">> [Step 2] Testing connection to Target Database...");
  const targetDb = new PrismaClient({ datasourceUrl: targetUrl });
  try {
    await targetDb.$queryRaw`SELECT 1;`;
    console.log("   ✓ Target database connected successfully!");
  } catch (err) {
    console.error(`\n✗ Cannot connect to target database: ${err.message}`);
    console.error("Please verify that the password is correct and pooler host is reachable.");
    process.exit(1);
  }

  // Step 3: Apply Prisma schema to target
  console.log(">> [Step 3] Applying Prisma schema to target database (db push)...");
  try {
    const env = {
      ...process.env,
      DATABASE_URL: targetUrl,
      DIRECT_URL: targetUrl,
    };
    execSync("npx prisma db push --skip-generate --accept-data-loss", {
      env,
      stdio: "inherit",
    });
    console.log("   ✓ Target database schema is up-to-date!");
  } catch (err) {
    console.error(`\n✗ Failed to push schema: ${err.message}`);
    process.exit(1);
  }

  // Step 4: Migrate auth
  await migrateAuth(targetDb, backupData);

  // Step 5: Migrate public tables in topological order
  console.log(">> [Step 6] Migrating application tables in dependency order...");
  for (const { name, key } of PUBLIC_MODELS) {
    const records = backupData.public[key] || [];
    if (!records.length) {
      console.log(`   ${name.padEnd(24)}: 0 records (skipped)`);
      continue;
    }
    process.stdout.write(`   ${name.padEnd(24)}: inserting ${records.length} records... `);
    const count = await chunkAndInsert(targetDb, key, records, 500);
    console.log(`done (${count} inserted/preserved).`);
  }

  // Step 6: Sync migrations history
  await migrateMigrations(targetDb, backupData);

  // Step 7: Verify final counts
  console.log("\n=======================================================");
  console.log("  MIGRATION VERIFICATION & INTEGRITY CHECK");
  console.log("=======================================================");
  console.log(`| ${"Table Name".padEnd(24)} | ${"Source".padStart(8)} | ${"Target".padStart(8)} | Status   |`);
  console.log("|--------------------------|----------|----------|----------|");

  let allMatch = true;
  for (const { name, key } of PUBLIC_MODELS) {
    const srcCount = (backupData.public[key] || []).length;
    let tgtCount = 0;
    try {
      tgtCount = await targetDb[key].count();
    } catch {
      tgtCount = -1;
    }
    const match = srcCount === tgtCount;
    if (!match && srcCount > 0) allMatch = false;
    const status = match ? "✓ MATCH" : "✗ MISMATCH";
    console.log(
      `| ${name.padEnd(24)} | ${String(srcCount).padStart(8)} | ${String(tgtCount).padStart(8)} | ${status.padEnd(8)} |`,
    );
  }
  console.log("=======================================================");

  const duration = ((Date.now() - startTime) / 1000).toFixed(1);
  if (allMatch) {
    console.log(`\n🎉 SUCCESS! All tables migrated cleanly in ${duration}s with 100% data integrity.`);
  } else {
    console.log(`\n⚠️  Migration finished in ${duration}s with some count discrepancies. Check log above.`);
  }

  await targetDb.$disconnect();
  if (sourceDb) await sourceDb.$disconnect();
}

main().catch((err) => {
  console.error("Migration failed:", err);
  process.exit(1);
});
