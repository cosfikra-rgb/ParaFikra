import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { requireStaff } from "@/lib/auth/roles";

/** GET /api/coupons — admin: list all coupons. */
export async function GET() {
  const { error, status } = await requireStaff(["admin"]);
  if (error) return NextResponse.json({ error }, { status });
  const coupons = await db.coupon.findMany({ orderBy: { createdAt: "desc" } });
  return NextResponse.json({ coupons });
}

/** POST — admin creates a coupon. { code, type, value, active?, expiresAt?, usageLimit? } */
export async function POST(req: NextRequest) {
  const { error, status } = await requireStaff(["admin"]);
  if (error) return NextResponse.json({ error }, { status });
  const body = await req.json();
  const { code, type, value, active = true, expiresAt, usageLimit } = body ?? {};
  if (!code || !["percent", "fixed"].includes(type) || value == null) {
    return NextResponse.json({ error: "Code, type (percent|fixed) et valeur requis" }, { status: 400 });
  }
  const coupon = await db.coupon.create({
    data: {
      code: String(code).trim().toUpperCase(),
      type,
      value: Number(value),
      active: !!active,
      expiresAt: expiresAt ? new Date(expiresAt) : null,
      usageLimit: usageLimit != null && usageLimit !== "" ? Number(usageLimit) : null,
    },
  });
  return NextResponse.json({ coupon });
}

/** PATCH — admin updates. { id, ...fields } (code auto-uppercased). */
export async function PATCH(req: NextRequest) {
  const { error, status } = await requireStaff(["admin"]);
  if (error) return NextResponse.json({ error }, { status });
  const body = await req.json();
  const { id, code, value, usageLimit, expiresAt, ...rest } = body ?? {};
  if (!id) return NextResponse.json({ error: "ID requis" }, { status: 400 });
  const data: any = { ...rest };
  if (code) data.code = String(code).trim().toUpperCase();
  if (value != null) data.value = Number(value);
  if (usageLimit !== undefined)
    data.usageLimit = usageLimit === "" || usageLimit == null ? null : Number(usageLimit);
  if (expiresAt !== undefined) data.expiresAt = expiresAt ? new Date(expiresAt) : null;
  const coupon = await db.coupon.update({ where: { id }, data });
  return NextResponse.json({ coupon });
}

/** DELETE — ?id= */
export async function DELETE(req: NextRequest) {
  const { error, status } = await requireStaff(["admin"]);
  if (error) return NextResponse.json({ error }, { status });
  const id = new URL(req.url).searchParams.get("id");
  if (!id) return NextResponse.json({ error: "ID requis" }, { status: 400 });
  await db.coupon.delete({ where: { id } });
  return NextResponse.json({ ok: true });
}
