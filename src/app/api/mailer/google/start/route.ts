import { randomBytes } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { requireStaff } from "@/lib/auth/roles";
import { db } from "@/lib/db";
import { googleAuthorizationUrl, googleOAuthCredentials } from "@/lib/mailer";

export async function GET(req: NextRequest) {
  const { error } = await requireStaff(["admin"]);
  if (error) return NextResponse.redirect(new URL("/login?next=/admin", req.url));
  const config = await db.mailerConfig.findUnique({ where: { id: "main" } });
  if (!config) return NextResponse.redirect(new URL("/admin?view=settings&gmail=not_configured", req.url));
  try {
    const credentials = googleOAuthCredentials(config);
    const state = randomBytes(32).toString("hex");
    const response = NextResponse.redirect(googleAuthorizationUrl(credentials, state));
    response.cookies.set("pf_google_oauth_state", state, {
      httpOnly: true,
      secure: true,
      sameSite: "lax",
      path: "/",
      maxAge: 600,
    });
    return response;
  } catch (caught) {
    const reason = caught instanceof Error ? caught.message : "Configuration OAuth invalide";
    await db.mailerConfig.update({ where: { id: "main" }, data: { isActive: false, lastError: reason } });
    return NextResponse.redirect(new URL("/admin?view=settings&gmail=not_configured", req.url));
  }
}
