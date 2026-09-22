import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { requireStaff } from "@/lib/auth/roles";
import { createGmailTransport } from "@/lib/mailer";

export async function GET() {
  const { error, status } = await requireStaff(["admin"]);
  if (error) return NextResponse.json({ error }, { status });
  const config = await db.mailerConfig.findUnique({ where: { id: "main" } });
  return NextResponse.json({
    config: config
      ? {
          gmailAddress: config.gmailAddress,
          senderName: config.senderName,
          isActive: config.isActive,
          hasAppPassword: !!config.appPassword,
          lastCheck: config.lastCheck,
          lastError: config.lastError,
        }
      : null,
  });
}

export async function POST(req: NextRequest) {
  const { error, status } = await requireStaff(["admin"]);
  if (error) return NextResponse.json({ error }, { status });
  const body = await req.json();
  const current = await db.mailerConfig.findUnique({ where: { id: "main" } });
  const gmailAddress = String(body.gmailAddress ?? "").trim().toLowerCase();
  const appPassword = String(body.appPassword ?? "").replace(/\s+/g, "") || current?.appPassword;
  const senderName = String(body.senderName ?? "ParaFikra").trim() || "ParaFikra";
  if (!/^\S+@gmail\.com$/i.test(gmailAddress) || !appPassword) {
    return NextResponse.json({ error: "Adresse Gmail et mot de passe d’application requis" }, { status: 400 });
  }

  let verificationError: string | null = null;
  try {
    await createGmailTransport({ gmailAddress, appPassword, senderName }).verify();
  } catch (caught) {
    verificationError = caught instanceof Error ? caught.message : "Connexion Gmail refusée";
  }
  const config = await db.mailerConfig.upsert({
    where: { id: "main" },
    update: {
      gmailAddress,
      appPassword,
      senderName,
      isActive: !verificationError,
      lastCheck: new Date(),
      lastError: verificationError,
    },
    create: {
      id: "main",
      gmailAddress,
      appPassword,
      senderName,
      isActive: !verificationError,
      lastCheck: new Date(),
      lastError: verificationError,
    },
  });
  if (verificationError) {
    return NextResponse.json({ error: verificationError }, { status: 422 });
  }
  return NextResponse.json({
    config: {
      gmailAddress: config.gmailAddress,
      senderName: config.senderName,
      isActive: config.isActive,
      hasAppPassword: true,
      lastCheck: config.lastCheck,
      lastError: null,
    },
  });
}
