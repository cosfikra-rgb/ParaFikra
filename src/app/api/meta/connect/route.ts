import { NextRequest, NextResponse } from "next/server";
import { requireStaff } from "@/lib/auth/roles";
import { verifyMetaConnection } from "@/lib/meta/ads";
import { db } from "@/lib/db";

/**
 * POST /api/meta/connect — admin saves + verifies Meta connection for real.
 * Body: { accessToken, adAccountId, pixelId, appId?, appSecret?, name? }
 * Verifies with a live Graph API call before persisting.
 */
export async function POST(req: NextRequest) {
  const { error, status } = await requireStaff(["admin"]);
  if (error) return NextResponse.json({ error }, { status });

  const body = await req.json();
  const { accessToken, adAccountId, pixelId, appId, appSecret, name } = body ?? {};
  if (!accessToken || !adAccountId || !pixelId) {
    return NextResponse.json({ error: "Access Token, Ad Account ID et Pixel ID requis" }, { status: 400 });
  }

  const verification = await verifyMetaConnection({ accessToken, adAccountId, pixelId });
  const now = new Date();
  try {
    const conn = await db.metaConnection.upsert({
      where: { adAccountId },
      update: {
        name: name ?? verification.accountName ?? adAccountId,
        accessToken,
        pixelId: pixelId ?? null,
        appId: appId ?? null,
        appSecret: appSecret ?? null,
        isActive: verification.ok,
        lastCheck: now,
        lastError: verification.ok ? null : verification.error,
      },
      create: {
        name: name ?? verification.accountName ?? adAccountId,
        accessToken,
        adAccountId,
        pixelId: pixelId ?? null,
        appId: appId ?? null,
        appSecret: appSecret ?? null,
        isActive: verification.ok,
        lastCheck: now,
        lastError: verification.ok ? null : verification.error,
      },
    });
    if (!verification.ok) {
      return NextResponse.json(
        { error: verification.error ?? "Connexion Meta refusée", connection: conn },
        { status: 422 },
      );
    }
    return NextResponse.json({ connection: conn, accountName: verification.accountName });
  } catch (e: any) {
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}

/** DELETE /api/meta/connect?id= — remove a connection (admin only). */
export async function DELETE(req: NextRequest) {
  const { error, status } = await requireStaff(["admin"]);
  if (error) return NextResponse.json({ error }, { status });
  const { searchParams } = new URL(req.url);
  const id = searchParams.get("id");
  try {
    if (id) await db.metaConnection.delete({ where: { id } });
    else await db.metaConnection.deleteMany({});
    return NextResponse.json({ ok: true });
  } catch (e: any) {
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}
