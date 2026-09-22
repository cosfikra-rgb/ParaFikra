"use client";

import { Facebook, Instagram } from "lucide-react";
import { usePathname } from "next/navigation";
import { useStorefrontSettings } from "@/components/store/storefront-settings-provider";

function WhatsAppIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className="size-6" fill="currentColor">
      <path d="M12.04 2a9.84 9.84 0 0 0-8.45 14.86L2.05 22l5.27-1.5A9.95 9.95 0 1 0 12.04 2Zm0 17.91a8 8 0 0 1-4.08-1.11l-.29-.17-3.13.89.91-3.04-.19-.31a7.91 7.91 0 1 1 6.78 3.74Zm4.34-5.92c-.24-.12-1.4-.69-1.62-.77-.21-.08-.37-.12-.53.12-.15.24-.61.77-.74.93-.14.16-.28.18-.52.06-.24-.12-1-.37-1.9-1.18a7.17 7.17 0 0 1-1.32-1.64c-.14-.24-.02-.37.1-.49.11-.11.24-.28.36-.42.12-.14.16-.24.24-.4.08-.15.04-.29-.02-.41-.06-.12-.53-1.28-.72-1.75-.19-.46-.38-.4-.53-.41h-.45c-.16 0-.41.06-.63.29-.21.24-.82.81-.82 1.96 0 1.16.85 2.28.96 2.44.12.16 1.66 2.53 4.02 3.55.56.24 1 .39 1.34.5.56.18 1.07.15 1.48.09.45-.07 1.4-.57 1.59-1.12.2-.55.2-1.02.14-1.12-.06-.1-.22-.16-.46-.28Z" />
    </svg>
  );
}

function whatsappHref(number: string) {
  let digits = number.replace(/\D/g, "");
  if (digits.startsWith("0")) digits = `213${digits.slice(1)}`;
  return `https://wa.me/${digits}`;
}

export function FloatingContacts() {
  const pathname = usePathname();
  const settings = useStorefrontSettings();
  const hidden = ["/admin", "/confirmation", "/login", "/forgot-password", "/reset-password"].some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
  );
  if (hidden || (!settings.whatsappNumber && !settings.instagramUrl && !settings.facebookUrl)) return null;
  return (
    <aside className="pf-floating-social" aria-label="Réseaux sociaux ParaFikra">
      {settings.instagramUrl && (
        <a href={settings.instagramUrl} target="_blank" rel="noreferrer" aria-label="Instagram ParaFikra" className="pf-social-small">
          <Instagram className="size-5" />
        </a>
      )}
      {settings.facebookUrl && (
        <a href={settings.facebookUrl} target="_blank" rel="noreferrer" aria-label="Facebook ParaFikra" className="pf-social-small">
          <Facebook className="size-5" />
        </a>
      )}
      {settings.whatsappNumber && (
        <a href={whatsappHref(settings.whatsappNumber)} target="_blank" rel="noreferrer" className="pf-whatsapp" aria-label={`WhatsApp ${settings.whatsappNumber}`}>
          <WhatsAppIcon />
          <span>{settings.whatsappNumber}</span>
        </a>
      )}
    </aside>
  );
}
