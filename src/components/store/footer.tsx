"use client";

import Image from "next/image";
import { ArrowUpRight, Facebook, Instagram, Mail, Phone } from "lucide-react";
import { CareRitual } from "./care-ritual";
import { AffiliateSignup } from "./affiliate-signup";
import { useLanguage } from "@/components/store/language-provider";
import { useStorefrontSettings } from "@/components/store/storefront-settings-provider";

export function Footer() {
  const { t } = useLanguage();
  const settings = useStorefrontSettings();
  return <>
    <section id="philosophie" className="pf-philosophy"><CareRitual/><div><span className="pf-eyebrow">{t("footer.spirit")}</span><h2>{t("footer.title")}</h2><p>{t("footer.body")}</p><a className="pf-text-link" href="/#boutique">{t("footer.discover")} <ArrowUpRight size={17}/></a></div></section>
    <footer id="contact" className="pf-footer"><AffiliateSignup/><div className="pf-footer-top"><div><span className="pf-eyebrow">{t("footer.here")}</span><h2>{t("footer.question")}<a href={`tel:${settings.phone}`} aria-label="Appeler ParaFikra"><ArrowUpRight/></a></h2></div><div className="pf-footer-contact"><a href={`tel:${settings.phone}`}><Phone size={20}/>{settings.phone}</a>{settings.affiliateEmail && <a href={`mailto:${settings.affiliateEmail}`} className="mt-3 text-base"><Mail size={18}/>{settings.affiliateEmail}</a>}<p>{t("footer.tagline")}</p><div className="pf-footer-socials">{settings.instagramUrl && <a href={settings.instagramUrl} target="_blank" rel="noreferrer" aria-label="Instagram"><Instagram size={17}/></a>}{settings.facebookUrl && <a href={settings.facebookUrl} target="_blank" rel="noreferrer" aria-label="Facebook"><Facebook size={17}/></a>}</div></div></div><div className="pf-footer-bottom"><a href="/#accueil"><Image src="/logo.svg" width={145} height={51} alt="ParaFikra"/></a><span>© {new Date().getFullYear()} ParaFikra.</span><a href="/#boutique">{t("nav.shop")} ↗</a><a href="/privacy-policy">{t("footer.privacy")} ↗</a><a href="/admin">{t("footer.team")} ↗</a></div></footer>
  </>;
}
