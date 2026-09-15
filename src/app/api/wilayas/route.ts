import { NextResponse } from "next/server";
import { WILAYAS } from "@/lib/data/wilayas";

export async function GET() {
  return NextResponse.json({ wilayas: WILAYAS });
}
