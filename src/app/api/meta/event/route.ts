import { NextRequest, NextResponse } from "next/server";
import { sendPurchaseEvent } from "@/lib/meta/ads";
import { requireStaff } from "@/lib/auth/roles";

export async function POST(req: NextRequest) {
  const { error, status } = await requireStaff(["admin"]);
  if (error) return NextResponse.json({ error }, { status });
  const body = await req.json();
  const res = await sendPurchaseEvent(body);
  return NextResponse.json(res);
}
