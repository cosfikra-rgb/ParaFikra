import { NextRequest, NextResponse } from "next/server";
import { sendPurchaseEvent } from "@/lib/meta/ads";

export async function POST(req: NextRequest) {
  const body = await req.json();
  const res = await sendPurchaseEvent(body);
  return NextResponse.json(res);
}
