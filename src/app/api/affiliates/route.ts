import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { requireStaff } from "@/lib/auth/roles";

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function GET() {
  const { error, status } = await requireStaff(["admin"]);
  if (error) return NextResponse.json({ error }, { status });
  const affiliates = await db.affiliate.findMany({
    orderBy: { createdAt: "desc" },
    include: {
      emails: { orderBy: { createdAt: "desc" }, take: 5 },
      _count: { select: { emails: true } },
    },
  });
  return NextResponse.json({ affiliates });
}

export async function POST(req: NextRequest) {
  const body = await req.json();
  if (body.website) return NextResponse.json({ ok: true });
  const email = String(body.email ?? "").trim().toLowerCase();
  const name = String(body.name ?? "").trim().slice(0, 100) || null;
  if (!EMAIL.test(email)) {
    return NextResponse.json({ error: "Adresse email invalide" }, { status: 400 });
  }
  await db.affiliate.upsert({
    where: { email },
    update: name ? { name } : {},
    create: { email, name },
  });
  return NextResponse.json({ ok: true }, { status: 201 });
}
