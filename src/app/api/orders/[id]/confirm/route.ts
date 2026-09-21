import { NextRequest, NextResponse } from "next/server";
import { requireStaff, canSetStatus } from "@/lib/auth/roles";
import { db } from "@/lib/db";

/**
 * POST /api/orders/:id/confirm — confirmateur workflow.
 * Body: { action: "confirm" | "cancel" | "retry", note?: string }
 * confirm → status=confirmed (client veut vraiment être livré, prêt pour expédition)
 * cancel  → status=cancelled
 * retry   → stays pending, increments callAttempts
 */
export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const { error, status, session } = await requireStaff(["admin", "confirmateur"]);
  if (error) return NextResponse.json({ error }, { status });

  const { id } = await params;
  const body = await req.json().catch(() => ({}));
  const { action, note } = body ?? {};

  if (!["confirm", "cancel", "retry"].includes(action)) {
    return NextResponse.json({ error: "Action invalide" }, { status: 400 });
  }

  const target = action === "confirm" ? "confirmed" : action === "cancel" ? "cancelled" : "pending";
  if (!canSetStatus(session!.role, target)) {
    return NextResponse.json({ error: "Rôle non autorisé pour ce statut" }, { status: 403 });
  }

  const order = await db.order.findUnique({ where: { id } });
  if (!order) return NextResponse.json({ error: "Commande introuvable" }, { status: 404 });
  if (session!.role === "confirmateur" && order.assignedToId !== session!.userId) {
    return NextResponse.json({ error: "Cette commande ne vous est pas attribuée" }, { status: 403 });
  }
  if (order.status !== "pending" && session!.role !== "admin") {
    return NextResponse.json(
      { error: "Seules les commandes en attente peuvent être confirmées" },
      { status: 409 },
    );
  }

  const updated = await db.order.update({
    where: { id },
    data: {
      status: target,
      confirmNote: note ?? order.confirmNote,
      confirmedBy: action === "retry" ? order.confirmedBy : session!.email,
      confirmedById: action === "retry" ? order.confirmedById : session!.userId,
      confirmedAt: action === "retry" ? order.confirmedAt : new Date(),
      callAttempts: { increment: 1 },
      lastCallAt: new Date(),
    },
    include: {
      items: true,
      assignedTo: { select: { id: true, name: true, email: true } },
    },
  });

  return NextResponse.json({ order: updated });
}
