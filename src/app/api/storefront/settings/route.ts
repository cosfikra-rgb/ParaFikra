import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { requireStaff } from "@/lib/auth/roles";

const DEFAULTS = {
  phone: "044354435",
  whatsappNumber: null,
  instagramUrl: null,
  facebookUrl: null,
  affiliateEmail: null,
};

export async function GET() {
  const settings = await db.storefrontSetting.findUnique({ where: { id: "main" } }).catch(() => null);
  return NextResponse.json(
    { settings: settings ?? DEFAULTS },
    { headers: { "Cache-Control": "no-store, max-age=0" } },
  );
}

export async function PUT(req: NextRequest) {
  const { error, status } = await requireStaff(["admin"]);
  if (error) return NextResponse.json({ error }, { status });
  const body = await req.json();
  const clean = (value: unknown) => String(value ?? "").trim() || null;
  const data = {
    phone: clean(body.phone) ?? DEFAULTS.phone,
    whatsappNumber: clean(body.whatsappNumber)?.replace(/[^\d+]/g, "") ?? null,
    instagramUrl: clean(body.instagramUrl),
    facebookUrl: clean(body.facebookUrl),
    affiliateEmail: clean(body.affiliateEmail)?.toLowerCase() ?? null,
  };
  for (const key of ["instagramUrl", "facebookUrl"] as const) {
    if (data[key] && !/^https:\/\//i.test(data[key]!)) {
      return NextResponse.json({ error: `${key} doit commencer par https://` }, { status: 400 });
    }
  }
  const settings = await db.storefrontSetting.upsert({
    where: { id: "main" },
    update: data,
    create: { id: "main", ...data },
  });
  return NextResponse.json({ settings });
}
