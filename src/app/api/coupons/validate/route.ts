import { NextRequest, NextResponse } from "next/server";
import { evaluateCoupon } from "@/lib/promos";

/** POST /api/coupons/validate — public: { code, subtotal } → { valid, discount }. */
export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => ({}));
  const { code, subtotal = 0 } = body ?? {};
  if (!code) return NextResponse.json({ valid: false, discount: 0, error: "Code requis" });
  const r = await evaluateCoupon(String(code), Number(subtotal) || 0);
  return NextResponse.json(r);
}
