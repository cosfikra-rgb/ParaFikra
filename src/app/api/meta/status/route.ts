import { NextResponse } from "next/server";
import { getMetaCredentials, getDbMetaCredentials } from "@/lib/meta/ads";
import { carrierStatusLive } from "@/lib/delivery/carriers";
import { db } from "@/lib/db";
import { requireStaff } from "@/lib/auth/roles";

export async function GET() {
  const { error, status } = await requireStaff(["admin", "confirmateur"]);
  if (error) return NextResponse.json({ error }, { status });
  const [envMeta, dbMeta, carriers, connections] = await Promise.all([
    Promise.resolve(getMetaCredentials()),
    getDbMetaCredentials().catch(() => null),
    carrierStatusLive().catch(() => []),
    db.metaConnection.findMany({ orderBy: { updatedAt: "desc" } }).catch(() => []),
  ]);
  const active = connections.find((c) => c.isActive) ?? null;
  return NextResponse.json({
    meta: {
      connected: !!active || !!envMeta,
      source: active ? "db" : envMeta ? "env" : "none",
      adAccountId: active?.adAccountId ?? envMeta?.adAccountId ?? null,
      pixelId: active?.pixelId ?? envMeta?.pixelId ?? null,
      lastCheck: active?.lastCheck ?? null,
      lastError: active?.lastError ?? null,
      connections: connections.map((c) => ({
        id: c.id,
        name: c.name,
        adAccountId: c.adAccountId,
        pixelId: c.pixelId,
        isActive: c.isActive,
        lastCheck: c.lastCheck,
        lastError: c.lastError,
      })),
      dbConnected: !!dbMeta,
    },
    carriers,
  });
}
