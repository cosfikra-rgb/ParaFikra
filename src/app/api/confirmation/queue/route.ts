import { NextRequest, NextResponse } from "next/server";
import { requireStaff } from "@/lib/auth/roles";
import { db } from "@/lib/db";

/** GET /api/confirmation/queue — pending orders for confirmateurs. */
export async function GET(req: NextRequest) {
  const { error, status, session } = await requireStaff(["admin", "confirmateur"]);
  if (error) return NextResponse.json({ error }, { status });

  const { searchParams } = new URL(req.url);
  const q = searchParams.get("q");
  const ownerFilter = session!.role === "confirmateur" ? { assignedToId: session!.userId } : {};
  const where: any = { status: "pending", ...ownerFilter };
  if (q) {
    where.AND = [
      {
        OR: [
          { orderNumber: { contains: q } },
          { customerName: { contains: q } },
          { customerPhone: { contains: q } },
        ],
      },
    ];
  }

  const historyOwnerFilter = session!.role === "confirmateur"
    ? { confirmedById: session!.userId }
    : {};

  const today = new Date(new Date().setHours(0, 0, 0, 0));
  // Everything in ONE parallel batch — no sequential awaits.
  const [queue, history, confirmedToday, cancelledToday, confirmedTotal] = await Promise.all([
    db.order.findMany({
      where,
      orderBy: { createdAt: "asc" },
      include: {
        items: {
          include: {
            product: {
              select: { id: true, name: true, slug: true, images: true },
            },
          },
        },
        assignedTo: { select: { id: true, name: true, email: true } },
      },
      take: 100,
    }),
    db.order.findMany({
      where: {
        status: { in: ["confirmed", "cancelled"] },
        ...historyOwnerFilter,
      },
      orderBy: { confirmedAt: "desc" },
      include: {
        items: {
          include: {
            product: {
              select: { id: true, name: true, slug: true, images: true },
            },
          },
        },
        assignedTo: { select: { id: true, name: true, email: true } },
      },
      take: 100,
    }),
    db.order.count({
      where: { status: "confirmed", confirmedAt: { gte: today }, ...historyOwnerFilter },
    }),
    db.order.count({
      where: { status: "cancelled", confirmedAt: { gte: today }, ...historyOwnerFilter },
    }),
    db.order.count({
      where: { status: "confirmed", ...historyOwnerFilter },
    }),
  ]);

  return NextResponse.json({
    orders: queue,
    history,
    stats: {
      pending: queue.length,
      confirmedToday,
      cancelledToday,
      confirmedTotal,
    },
  });
}
