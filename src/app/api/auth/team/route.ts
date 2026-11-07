import { NextRequest, NextResponse } from "next/server";
import { requireStaff } from "@/lib/auth/roles";
import { createAdminClient } from "@/lib/supabase/server";
import { db } from "@/lib/db";

/** GET /api/auth/team — list staff (admin only). */
export async function GET() {
  const { error, status } = await requireStaff(["admin"]);
  if (error) return NextResponse.json({ error }, { status });
  const team = await db.profile.findMany({ orderBy: { createdAt: "desc" } });
  return NextResponse.json({ team });
}

/**
 * POST /api/auth/team — admin creates a confirmateur (or admin) account.
 * Body: { email, name, role, password? }
 * Creates the Supabase Auth user via service-role, then upserts the profile.
 */
export async function POST(req: NextRequest) {
  const { error, status } = await requireStaff(["admin"]);
  if (error) return NextResponse.json({ error }, { status });

  const body = await req.json();
  const { email, name, role = "confirmateur", password } = body ?? {};
  if (!email || !name) {
    return NextResponse.json({ error: "Email et nom requis" }, { status: 400 });
  }
  if (!["admin", "confirmateur"].includes(role)) {
    return NextResponse.json({ error: "Rôle invalide" }, { status: 400 });
  }

  try {
    const admin = await createAdminClient();
    const usedPassword = password || crypto.randomUUID().slice(0, 12) + "A1!";
    // Try to create the auth user. If it already exists, fetch it.
    let userId: string | null = null;
    let isNew = false;
    const { data, error: createError } = await admin.auth.admin.createUser({
      email,
      password: usedPassword,
      email_confirm: true,
      user_metadata: { name, role },
    });
    if (createError) {
      const { data: existing } = await admin.auth.admin.listUsers();
      const found = existing?.users?.find(
        (u) => u.email?.toLowerCase() === String(email).toLowerCase(),
      );
      if (!found) {
        return NextResponse.json({ error: createError.message }, { status: 400 });
      }
      userId = found.id;
    } else {
      userId = data.user?.id ?? null;
      isNew = true;
    }
    if (!userId) return NextResponse.json({ error: "Création impossible" }, { status: 500 });

    const profile = await db.profile.upsert({
      where: { id: userId },
      update: { email, name, role, isActive: true },
      create: { id: userId, email, name, role, isActive: true },
    });
    // One-time reveal: only for freshly created accounts. Never stored.
    return NextResponse.json({ profile, tempPassword: isNew ? usedPassword : null });
  } catch (e: any) {
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}

/** PATCH /api/auth/team — toggle active / change role / reset password. */
export async function PATCH(req: NextRequest) {
  const { error, status } = await requireStaff(["admin"]);
  if (error) return NextResponse.json({ error }, { status });

  const body = await req.json();
  const { id, isActive, role, newPassword } = body ?? {};
  if (!id) return NextResponse.json({ error: "ID requis" }, { status: 400 });

  try {
    const data: any = {};
    if (typeof isActive === "boolean") data.isActive = isActive;
    if (role && ["admin", "confirmateur"].includes(role)) data.role = role;
    let profile: any = null;
    if (Object.keys(data).length) {
      profile = await db.profile.update({ where: { id }, data });
    } else {
      profile = await db.profile.findUnique({ where: { id } });
    }

    if (role && ["admin", "confirmateur"].includes(role)) {
      try {
        const admin = await createAdminClient();
        await admin.auth.admin.updateUserById(id, {
          user_metadata: { role },
        });
      } catch (authErr) {
        console.error("Failed to update user_metadata in Supabase auth:", authErr);
      }
    }

    if (newPassword) {
      const admin = await createAdminClient();
      const { error: pwError } = await admin.auth.admin.updateUserById(id, {
        password: newPassword,
      });
      if (pwError) return NextResponse.json({ error: pwError.message }, { status: 400 });
    }
    return NextResponse.json({ profile });
  } catch (e: any) {
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}

/** DELETE /api/auth/team?id= — revoke access (deactivates + deletes auth user). */
export async function DELETE(req: NextRequest) {
  const { error, status } = await requireStaff(["admin"]);
  if (error) return NextResponse.json({ error }, { status });
  const { searchParams } = new URL(req.url);
  const id = searchParams.get("id");
  if (!id) return NextResponse.json({ error: "ID requis" }, { status: 400 });
  try {
    const admin = await createAdminClient();
    await admin.auth.admin.deleteUser(id).catch(() => {});
    await db.profile.delete({ where: { id } }).catch(() => {});
    return NextResponse.json({ ok: true });
  } catch (e: any) {
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}
