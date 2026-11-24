import { createClient } from "@/lib/supabase/server";
import { db } from "@/lib/db";

export type StaffRole = "admin" | "confirmateur";

export interface StaffSession {
  userId: string;
  email: string;
  role: StaffRole;
  name: string;
  isActive: boolean;
}

/** Resolve the current staff session (Supabase user + Prisma profile). */
export async function getStaffSession(): Promise<StaffSession | null> {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user?.email) return null;
    const profile = await db.profile.findUnique({ where: { id: user.id } });
    if (!profile || !profile.isActive) return null;
    return {
      userId: user.id,
      email: profile.email,
      role: profile.role as StaffRole,
      name: profile.name,
      isActive: profile.isActive,
    };
  } catch {
    return null;
  }
}

export async function requireStaff(roles: StaffRole[] = ["admin", "confirmateur"]) {
  const session = await getStaffSession();
  if (!session) return { error: "Non authentifié", status: 401 as const, session: null };
  if (!roles.includes(session.role))
    return { error: "Accès refusé — rôle insuffisant", status: 403 as const, session: null };
  return { error: null, status: 200 as const, session };
}

/** Confirmateurs may only move orders between pending/confirmed/cancelled. */
export const CONFIRMATEUR_ALLOWED_STATUSES = ["pending", "confirmed", "cancelled"];

export function canSetStatus(role: StaffRole, status: string) {
  if (role === "admin") return true;
  return CONFIRMATEUR_ALLOWED_STATUSES.includes(status);
}

/** Confirmateurs only see/act on orders assigned to them (same rule as the
 *  order list and the confirmation queue). Admins see everything. */
export function canAccessOrder(
  session: StaffSession,
  order: { assignedToId?: string | null },
) {
  return session.role === "admin" || order.assignedToId === session.userId;
}
