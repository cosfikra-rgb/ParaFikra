import type { MailerConfig } from "@prisma/client";

const GOOGLE_AUTH_URL = "https://accounts.google.com/o/oauth2/v2/auth";
const GOOGLE_TOKEN_URL = "https://oauth2.googleapis.com/token";
export const GMAIL_SEND_SCOPE = "https://www.googleapis.com/auth/gmail.send";

export interface GoogleOAuthCredentials {
  clientId: string;
  clientSecret: string;
  redirectUri: string;
}

export function googleOAuthCredentials(
  config: Pick<MailerConfig, "googleClientId" | "googleClientSecret" | "googleRedirectUri">,
): GoogleOAuthCredentials {
  const clientId = config.googleClientId ?? process.env.GOOGLE_OAUTH_CLIENT_ID ?? "";
  const clientSecret = config.googleClientSecret ?? process.env.GOOGLE_OAUTH_CLIENT_SECRET ?? "";
  const redirectUri =
    config.googleRedirectUri ??
    process.env.GOOGLE_OAUTH_REDIRECT_URI ??
    "https://para-fikra.vercel.app";
  if (!clientId || !clientSecret) throw new Error("Identifiants Google OAuth non configurés");
  return { clientId, clientSecret, redirectUri };
}

export function googleAuthorizationUrl(credentials: GoogleOAuthCredentials, state: string) {
  const query = new URLSearchParams({
    client_id: credentials.clientId,
    redirect_uri: credentials.redirectUri,
    response_type: "code",
    scope: `openid email ${GMAIL_SEND_SCOPE}`,
    access_type: "offline",
    include_granted_scopes: "true",
    prompt: "consent",
    state,
  });
  return `${GOOGLE_AUTH_URL}?${query.toString()}`;
}

export async function exchangeGoogleCode(credentials: GoogleOAuthCredentials, code: string) {
  const response = await fetch(GOOGLE_TOKEN_URL, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: credentials.clientId,
      client_secret: credentials.clientSecret,
      redirect_uri: credentials.redirectUri,
      grant_type: "authorization_code",
      code,
    }),
    cache: "no-store",
  });
  const data = await response.json();
  if (!response.ok || !data.access_token) {
    throw new Error(data.error_description ?? data.error ?? "Google a refusé le code OAuth");
  }
  return data as {
    access_token: string;
    refresh_token?: string;
    expires_in: number;
    scope: string;
  };
}

export async function googleAccountEmail(accessToken: string) {
  const response = await fetch("https://openidconnect.googleapis.com/v1/userinfo", {
    headers: { Authorization: `Bearer ${accessToken}` },
    cache: "no-store",
  });
  const data = await response.json();
  if (!response.ok || !data.email) throw new Error("Google n’a pas retourné l’adresse Gmail");
  return String(data.email).trim().toLowerCase();
}

async function refreshGoogleAccessToken(config: MailerConfig) {
  if (!config.googleRefreshToken) throw new Error("Compte Google non connecté");
  const credentials = googleOAuthCredentials(config);
  const response = await fetch(GOOGLE_TOKEN_URL, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: credentials.clientId,
      client_secret: credentials.clientSecret,
      refresh_token: config.googleRefreshToken,
      grant_type: "refresh_token",
    }),
    cache: "no-store",
  });
  const data = await response.json();
  if (!response.ok || !data.access_token) {
    throw new Error(data.error_description ?? data.error ?? "Impossible de renouveler l’accès Google");
  }
  return String(data.access_token);
}

function encodeHeader(value: string) {
  return `=?UTF-8?B?${Buffer.from(value, "utf8").toString("base64")}?=`;
}

function cleanHeader(value: string) {
  return value.replace(/[\r\n]+/g, " ").trim();
}

function rawEmail(
  config: MailerConfig,
  recipient: string,
  subject: string,
  textBody: string,
  htmlBody: string,
) {
  const boundary = `parafikra_${crypto.randomUUID().replaceAll("-", "")}`;
  const message = [
    `From: ${encodeHeader(cleanHeader(config.senderName))} <${cleanHeader(config.gmailAddress)}>`,
    `To: ${cleanHeader(recipient)}`,
    `Subject: ${encodeHeader(cleanHeader(subject))}`,
    "MIME-Version: 1.0",
    `Content-Type: multipart/alternative; boundary="${boundary}"`,
    "",
    `--${boundary}`,
    "Content-Type: text/plain; charset=UTF-8",
    "Content-Transfer-Encoding: base64",
    "",
    Buffer.from(textBody, "utf8").toString("base64"),
    `--${boundary}`,
    "Content-Type: text/html; charset=UTF-8",
    "Content-Transfer-Encoding: base64",
    "",
    Buffer.from(htmlBody, "utf8").toString("base64"),
    `--${boundary}--`,
  ].join("\r\n");
  return Buffer.from(message, "utf8").toString("base64url");
}

export async function createGmailSender(config: MailerConfig) {
  const accessToken = await refreshGoogleAccessToken(config);
  return async ({ to, subject, text, html }: { to: string; subject: string; text: string; html: string }) => {
    const response = await fetch("https://gmail.googleapis.com/gmail/v1/users/me/messages/send", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ raw: rawEmail(config, to, subject, text, html) }),
      cache: "no-store",
    });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error?.message ?? "Gmail a refusé l’envoi");
    return data;
  };
}

export function emailHtml(body: string) {
  const escaped = body
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;")
    .replaceAll("\n", "<br />");
  return `<div style="font-family:Arial,sans-serif;line-height:1.7;color:#1f2937;max-width:640px;margin:auto"><div style="padding:18px 0;border-bottom:2px solid #073570;color:#073570;font-size:22px;font-weight:700">ParaFikra</div><div style="padding:24px 0">${escaped}</div><div style="padding:16px 0;border-top:1px solid #e5e7eb;color:#6b7280;font-size:12px">ParaFikra · Le soin au quotidien</div></div>`;
}
