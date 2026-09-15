import { NextResponse } from "next/server";
import { carrierStatus } from "@/lib/delivery/carriers";

export async function GET() {
  return NextResponse.json({ carriers: carrierStatus() });
}
