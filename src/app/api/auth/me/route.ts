import { NextResponse } from "next/server";
import { getStaffSession } from "@/lib/auth/roles";
import { db } from "@/lib/db";

export async function GET() {
  const session = await getStaffSession();
  if (!session) return NextResponse.json({ profile: null }, { status: 401 });
  const profile = await db.profile.findUnique({ where: { id: session.userId } });
  return NextResponse.json({ profile });
}
