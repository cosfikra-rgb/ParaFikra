import { execFileSync } from "node:child_process";
import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { PrismaClient } from "@prisma/client";

const sourcePath = resolve(process.argv[2] ?? "db/custom.db");

if (!existsSync(sourcePath)) {
  throw new Error(`SQLite source database not found: ${sourcePath}`);
}

if (!process.env.DATABASE_URL || process.env.DATABASE_URL.startsWith("file:")) {
  throw new Error("DATABASE_URL must point to the Supabase PostgreSQL database.");
}

const db = new PrismaClient();

function readTable(table) {
  const sql = `SELECT * FROM "${table}"`;
  const output = execFileSync("sqlite3", ["-json", sourcePath, sql], {
    encoding: "utf8",
  }).trim();
  return output ? JSON.parse(output) : [];
}

const dateFields = new Set(["createdAt", "updatedAt", "expiresAt", "lastSync", "date"]);
const booleanFields = new Set([
  "active",
  "isActive",
  "isFeatured",
  "isBestseller",
  "isNew",
  "prescriptionRequired",
]);

function normalizeRow(row) {
  return Object.fromEntries(
    Object.entries(row).map(([key, value]) => {
      if (value !== null && dateFields.has(key)) return [key, new Date(value)];
      if (value !== null && booleanFields.has(key)) return [key, Boolean(value)];
      return [key, value];
    }),
  );
}

const tables = [
  ["Category", db.category],
  ["Product", db.product],
  ["ProductImage", db.productImage],
  ["ColorVariant", db.colorVariant],
  ["Inventory", db.inventory],
  ["InventoryMovement", db.inventoryMovement],
  ["Order", db.order],
  ["OrderItem", db.orderItem],
  ["MetaAdMetric", db.metaAdMetric],
  ["MetaConnection", db.metaConnection],
  ["Admin", db.admin],
  ["Coupon", db.coupon],
];

async function main() {
  const existing = await Promise.all([
    db.category.count(),
    db.product.count(),
    db.order.count(),
  ]);

  if (existing.some(Boolean)) {
    throw new Error(
      "Supabase already contains catalog or order data. Migration stopped to avoid duplicates.",
    );
  }

  for (const [tableName, model] of tables) {
    const rows = readTable(tableName).map(normalizeRow);
    if (!rows.length) {
      console.log(`${tableName}: 0 rows`);
      continue;
    }

    const result = await model.createMany({ data: rows });
    console.log(`${tableName}: ${result.count} rows`);
  }

  console.log("SQLite data migrated to Supabase successfully.");
}

main()
  .catch((error) => {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await db.$disconnect();
  });
