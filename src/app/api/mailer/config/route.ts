import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { requireStaff } from "@/lib/auth/roles";

function publicConfig(config: Awaited<ReturnType<typeof db.mailerConfig.findUnique>>) {
  if (!config) return null;
  return {
    gmailAddress: config.gmailAddress,
    senderName: config.senderName,
    isActive: config.isActive && !!config.googleRefreshToken,
    oauthConfigured: !!config.googleClientId && !!config.googleClientSecret,
    connected: !!config.googleRefreshToken,
    lastCheck: config.lastCheck,
    lastError: config.lastError,
  };
}

export async function GET() {
  const { error, status } = await requireStaff(["admin"]);
  if (error) return NextResponse.json({ error }, { status });
  const config = await db.mailerConfig.findUnique({ where: { id: "main" } });
  return NextResponse.json({ config: publicConfig(config) });
}

export async function POST(req: NextRequest) {
  const { error, status } = await requireStaff(["admin"]);
  if (error) return NextResponse.json({ error }, { status });
  const senderName = String((await req.json()).senderName ?? "ParaFikra").trim() || "ParaFikra";
  const config = await db.mailerConfig.update({ where: { id: "main" }, data: { senderName } });
  return NextResponse.json({ config: publicConfig(config) });
}

export async function DELETE() {
  const { error, status } = await requireStaff(["admin"]);
  if (error) return NextResponse.json({ error }, { status });
  const config = await db.mailerConfig.update({
    where: { id: "main" },
    data: { googleRefreshToken: null, gmailAddress: "", isActive: false, lastError: null },
  });
  return NextResponse.json({ config: publicConfig(config) });
}
