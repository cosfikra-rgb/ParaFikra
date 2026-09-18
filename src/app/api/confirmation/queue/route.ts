import { NextRequest, NextResponse } from "next/server";
import { requireStaff } from "@/lib/auth/roles";
import { db } from "@/lib/db";

/** GET /api/confirmation/queue — pending orders for confirmateurs. */
export async function GET(req: NextRequest) {
  const { error, status } = await requireStaff(["admin", "confirmateur"]);
  if (error) return NextResponse.json({ error }, { status });

  const { searchParams } = new URL(req.url);
  const q = searchParams.get("q");
  const where: any = { status: "pending" };
  if (q) {
    where.AND = [
      { status: "pending" },
      {
        OR: [
          { orderNumber: { contains: q } },
          { customerName: { contains: q } },
          { customerPhone: { contains: q } },
        ],
      },
    ];
  }

  const [queue, counts] = await Promise.all([
    db.order.findMany({
      where,
      orderBy: { createdAt: "asc" },
      include: { items: true },
      take: 100,
    }),
    db.order.groupBy({
      by: ["status"],
      _count: { status: true },
      where: { status: { in: ["pending", "confirmed", "cancelled"] } },
    }),
  ]);

  const stats = {
    pending: counts.find((c) => c.status === "pending")?._count.status ?? 0,
    confirmedToday:
      (await db.order.count({
        where: {
          status: "confirmed",
          confirmedAt: { gte: new Date(new Date().setHours(0, 0, 0, 0)) },
        },
      })) ?? 0,
    cancelledToday:
      (await db.order.count({
        where: {
          status: "cancelled",
          updatedAt: { gte: new Date(new Date().setHours(0, 0, 0, 0)) },
        },
      })) ?? 0,
  };

  return NextResponse.json({ orders: queue, stats });
}
