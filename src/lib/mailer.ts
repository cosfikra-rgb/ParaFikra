import nodemailer from "nodemailer";

export interface GmailCredentials {
  gmailAddress: string;
  appPassword: string;
  senderName?: string;
}

export function createGmailTransport(credentials: GmailCredentials) {
  return nodemailer.createTransport({
    service: "gmail",
    auth: {
      user: credentials.gmailAddress.trim(),
      pass: credentials.appPassword.replace(/\s+/g, ""),
    },
  });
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
