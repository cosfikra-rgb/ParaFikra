/**
 * Create the first admin account (Supabase Auth + Prisma profile).
 * Usage: EMAIL="admin@parafikra.dz" PASSWORD="..." NAME="Admin" node scripts/create-admin.mjs
 */
import { createClient } from "@supabase/supabase-js";
import { PrismaClient } from "@prisma/client";

const url = process.env.SUPABASE_URL ?? process.env.NEXT_PUBLIC_SUPABASE_URL;
const secret = process.env.SUPABASE_SECRET_KEY;
const email = process.env.EMAIL;
const password = process.env.PASSWORD;
const name = process.env.NAME ?? "Admin ParaFikra";

if (!url || !secret || !email || !password) {
  console.error("Missing SUPABASE_URL / SUPABASE_SECRET_KEY / EMAIL / PASSWORD");
  process.exit(1);
}

const admin = createClient(url, secret, { auth: { autoRefreshToken: false, persistSession: false } });
const prisma = new PrismaClient();

const { data, error } = await admin.auth.admin.createUser({
  email,
  password,
  email_confirm: true,
  user_metadata: { name, role: "admin" },
});

let userId = data?.user?.id;
if (error) {
  console.log("createUser:", error.message, "— searching existing users…");
  const { data: list } = await admin.auth.admin.listUsers();
  const found = list?.users?.find((u) => u.email?.toLowerCase() === email.toLowerCase());
  if (!found) {
    console.error("User not found and creation failed.");
    process.exit(1);
  }
  userId = found.id;
}

await prisma.profile.upsert({
  where: { id: userId },
  update: { email, name, role: "admin", isActive: true },
  create: { id: userId, email, name, role: "admin", isActive: true },
});

console.log(`Admin ready: ${email} (${userId})`);
await prisma.$disconnect();
