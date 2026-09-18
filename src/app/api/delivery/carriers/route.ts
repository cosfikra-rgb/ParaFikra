import { NextResponse } from "next/server";
import { carrierStatusLive } from "@/lib/delivery/carriers";

export async function GET() {
  const carriers = await carrierStatusLive();
  return NextResponse.json({ carriers });
}
