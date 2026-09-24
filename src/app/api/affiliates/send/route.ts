import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { requireStaff } from "@/lib/auth/roles";
import { createGmailSender, emailHtml } from "@/lib/mailer";

export async function POST(req: NextRequest) {
  const { error, status, session } = await requireStaff(["admin"]);
  if (error) return NextResponse.json({ error }, { status });
  const body = await req.json();
  const affiliateIds: string[] = Array.isArray(body.affiliateIds)
    ? [...new Set<string>(body.affiliateIds.filter((id: unknown): id is string => typeof id === "string"))]
    : [];
  const subject = String(body.subject ?? "").trim();
  const message = String(body.message ?? "").trim();
  if (!affiliateIds.length || !subject || !message) {
    return NextResponse.json({ error: "Destinataire, objet et message requis" }, { status: 400 });
  }
  const [config, affiliates] = await Promise.all([
    db.mailerConfig.findUnique({ where: { id: "main" } }),
    db.affiliate.findMany({ where: { id: { in: affiliateIds } } }),
  ]);
  if (!config?.isActive || !config.googleRefreshToken) {
    return NextResponse.json({ error: "Connectez d’abord un compte Google actif" }, { status: 409 });
  }
  let sendEmail: Awaited<ReturnType<typeof createGmailSender>>;
  try {
    sendEmail = await createGmailSender(config);
  } catch (caught) {
    const reason = caught instanceof Error ? caught.message : "Connexion Google expirée";
    await db.mailerConfig.update({ where: { id: "main" }, data: { isActive: false, lastError: reason } });
    return NextResponse.json({ error: reason }, { status: 422 });
  }
  let sent = 0;
  const failures: string[] = [];
  for (const affiliate of affiliates) {
    try {
      await sendEmail({
        to: affiliate.email,
        subject,
        text: message,
        html: emailHtml(message),
      });
      await db.$transaction([
        db.affiliate.update({ where: { id: affiliate.id }, data: { lastEmailedAt: new Date() } }),
        db.affiliateEmailLog.create({
          data: { affiliateId: affiliate.id, recipient: affiliate.email, subject, body: message, status: "sent", sentById: session?.userId },
        }),
      ]);
      sent += 1;
    } catch (caught) {
      const reason = caught instanceof Error ? caught.message : "Envoi refusé";
      failures.push(affiliate.email);
      await db.affiliateEmailLog.create({
        data: { affiliateId: affiliate.id, recipient: affiliate.email, subject, body: message, status: "failed", error: reason, sentById: session?.userId },
      });
    }
  }
  return NextResponse.json({ sent, failed: failures.length, failures });
}
