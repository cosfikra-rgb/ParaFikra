import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { requireStaff } from "@/lib/auth/roles";

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { error, status } = await requireStaff(["admin"]);
  if (error) return NextResponse.json({ error }, { status });
  const { id } = await params;
  const body = await req.json();
  const affiliateStatus = String(body.status ?? "");
  if (!['pending', 'active', 'inactive'].includes(affiliateStatus)) {
    return NextResponse.json({ error: "Statut invalide" }, { status: 400 });
  }
  const affiliate = await db.affiliate.update({
    where: { id },
    data: {
      status: affiliateStatus,
      notes: typeof body.notes === "string" ? body.notes.trim() || null : undefined,
    },
  });
  return NextResponse.json({ affiliate });
}
