import { NextRequest, NextResponse } from "next/server";
import { requireStaff } from "@/lib/auth/roles";
import { db } from "@/lib/db";

/** Assign one or more pending orders to an active confirmation agent. */
export async function POST(req: NextRequest) {
  const { error, status } = await requireStaff(["admin"]);
  if (error) return NextResponse.json({ error }, { status });

  const body = await req.json().catch(() => ({}));
  const orderIds: string[] = Array.isArray(body.orderIds)
    ? Array.from(new Set<string>(body.orderIds.filter((id: unknown): id is string => typeof id === "string" && id.length > 0)))
    : [];
  const assigneeId = typeof body.assigneeId === "string" ? body.assigneeId : null;
  if (!orderIds.length || !assigneeId) {
    return NextResponse.json({ error: "Commandes et confirmateur requis" }, { status: 400 });
  }

  const assignee = await db.profile.findFirst({
    where: { id: assigneeId, role: "confirmateur", isActive: true },
    select: { id: true, name: true, email: true },
  });
  if (!assignee) {
    return NextResponse.json({ error: "Confirmateur indisponible" }, { status: 404 });
  }

  const result = await db.order.updateMany({
    where: { id: { in: orderIds }, status: "pending" },
    data: { assignedToId: assignee.id, assignedAt: new Date() },
  });
  return NextResponse.json({ assigned: result.count, assignee });
}
