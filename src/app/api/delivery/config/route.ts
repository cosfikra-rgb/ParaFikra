import { NextRequest, NextResponse } from "next/server";
import { requireStaff } from "@/lib/auth/roles";
import { verifyCarrierConnection, clearDeliveryDbCache, type CarrierCode } from "@/lib/delivery/carriers";
import { db } from "@/lib/db";

/** GET /api/delivery/config — list saved carrier credentials (admin only, tokens masked). */
export async function GET() {
  const { error, status } = await requireStaff(["admin"]);
  if (error) return NextResponse.json({ error }, { status });
  const rows = await db.deliveryConnection.findMany({ orderBy: { carrier: "asc" } });
  return NextResponse.json({
    connections: rows.map((r) => ({
      carrier: r.carrier,
      hasApiId: !!r.apiId,
      maskedToken: r.apiToken ? `••••${r.apiToken.slice(-4)}` : null,
      isActive: r.isActive,
      lastCheck: r.lastCheck,
      lastError: r.lastError,
      updatedAt: r.updatedAt,
    })),
  });
}

/**
 * POST /api/delivery/config — save + verify carrier credentials for real.
 * Body: { carrier: "yalidine"|"zrexpress", apiId?, apiToken }
 */
export async function POST(req: NextRequest) {
  const { error, status } = await requireStaff(["admin"]);
  if (error) return NextResponse.json({ error }, { status });

  const body = await req.json();
  const carrier = body?.carrier;
  const apiId = body?.apiId ? String(body.apiId).trim() : undefined;
  const apiToken = body?.apiToken ? String(body.apiToken).trim() : "";
  if (!["yalidine", "zrexpress"].includes(carrier)) {
    return NextResponse.json({ error: "Transporteur invalide" }, { status: 400 });
  }
  if (!apiToken) {
    return NextResponse.json({ error: "API Token requis" }, { status: 400 });
  }

  const verification = await verifyCarrierConnection(carrier as CarrierCode, apiId, apiToken);
  try {
    const conn = await db.deliveryConnection.upsert({
      where: { carrier },
      update: {
        apiId: apiId ?? null,
        apiToken,
        isActive: verification.ok,
        lastCheck: new Date(),
        lastError: verification.ok ? null : verification.error,
      },
      create: {
        carrier,
        apiId: apiId ?? null,
        apiToken,
        isActive: verification.ok,
        lastCheck: new Date(),
        lastError: verification.ok ? null : verification.error,
      },
    });
    clearDeliveryDbCache();
    if (!verification.ok) {
      return NextResponse.json(
        { error: verification.error ?? "Transporteur refusé", connection: { carrier: conn.carrier, isActive: false } },
        { status: 422 },
      );
    }
    return NextResponse.json({ ok: true, carrier: conn.carrier });
  } catch (e: any) {
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}
