import { NextRequest, NextResponse } from "next/server";
import { requireStaff } from "@/lib/auth/roles";
import { db } from "@/lib/db";
import { exchangeGoogleCode, googleAccountEmail, googleOAuthCredentials } from "@/lib/mailer";

function adminRedirect(req: NextRequest, result: string) {
  const response = NextResponse.redirect(new URL(`/admin?view=settings&gmail=${result}`, req.url));
  response.cookies.delete("pf_google_oauth_state");
  return response;
}

export async function GET(req: NextRequest) {
  const { error } = await requireStaff(["admin"]);
  if (error) return NextResponse.redirect(new URL("/login?next=/admin", req.url));
  const expectedState = req.cookies.get("pf_google_oauth_state")?.value;
  const receivedState = req.nextUrl.searchParams.get("state");
  const code = req.nextUrl.searchParams.get("code");
  const oauthError = req.nextUrl.searchParams.get("error");
  if (!expectedState || !receivedState || expectedState !== receivedState || !code || oauthError) {
    return adminRedirect(req, oauthError === "access_denied" ? "cancelled" : "invalid_state");
  }

  const config = await db.mailerConfig.findUnique({ where: { id: "main" } });
  if (!config) return adminRedirect(req, "not_configured");
  try {
    const credentials = googleOAuthCredentials(config);
    const tokens = await exchangeGoogleCode(credentials, code);
    const email = await googleAccountEmail(tokens.access_token);
    const refreshToken = tokens.refresh_token ?? config.googleRefreshToken;
    if (!refreshToken) throw new Error("Google n’a pas fourni de jeton permanent. Réessayez en autorisant l’accès.");
    await db.mailerConfig.update({
      where: { id: "main" },
      data: {
        gmailAddress: email,
        googleRefreshToken: refreshToken,
        isActive: true,
        lastCheck: new Date(),
        lastError: null,
      },
    });
    return adminRedirect(req, "connected");
  } catch (caught) {
    const reason = caught instanceof Error ? caught.message : "Connexion Google refusée";
    await db.mailerConfig.update({
      where: { id: "main" },
      data: { isActive: false, lastCheck: new Date(), lastError: reason },
    });
    return adminRedirect(req, "failed");
  }
}
