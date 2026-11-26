"use client";

import { useState } from "react";
import { ArrowUpRight, ArrowDown, Truck, ShieldCheck, Phone, Pause, Play } from "lucide-react";
import { useLanguage } from "@/components/store/language-provider";
import { useStorefrontSettings } from "@/components/store/storefront-settings-provider";

function CareSculpture() {
  return <svg className="care-sculpture" viewBox="0 0 660 660" fill="none" aria-hidden="true" direction="ltr" style={{ direction: "ltr", unicodeBidi: "isolate" }}>
    <defs>
      <linearGradient id="bottle" x1="235" y1="300" x2="410" y2="320" gradientUnits="userSpaceOnUse"><stop stopColor="#b9cbe0"/><stop offset=".28" stopColor="#fff"/><stop offset=".65" stopColor="#f6f9fd"/><stop offset="1" stopColor="#b6cbe4"/></linearGradient>
      <linearGradient id="cap" x1="265" x2="368" gradientUnits="userSpaceOnUse"><stop stopColor="#062853"/><stop offset=".45" stopColor="#285c96"/><stop offset="1" stopColor="#052855"/></linearGradient>
      <linearGradient id="tube" x1="400" x2="540" gradientUnits="userSpaceOnUse"><stop stopColor="#d1deed"/><stop offset=".4" stopColor="white"/><stop offset="1" stopColor="#c1d2e6"/></linearGradient>
      <radialGradient id="halo"><stop stopColor="#d0e2f8"/><stop offset="1" stopColor="#edf3fa" stopOpacity="0"/></radialGradient>
      <filter id="shadow" x="-80%" y="-30%" width="260%" height="200%"><feDropShadow dx="10" dy="24" stdDeviation="14" floodColor="#073570" floodOpacity=".16"/></filter>
      <path id="circle-text" d="M330 330 m-267 0 a267 267 0 1 1 534 0 a267 267 0 1 1 -534 0"/>
    </defs>
    <circle cx="330" cy="330" r="315" fill="url(#halo)"/>
    <g className="orbit-lines" stroke="#073570" strokeOpacity=".16"><circle cx="330" cy="330" r="256"/><ellipse cx="330" cy="330" rx="310" ry="125" transform="rotate(-35 330 330)"/><ellipse cx="330" cy="330" rx="295" ry="160" transform="rotate(48 330 330)"/></g>
    <g className="orbital-dot"><circle cx="330" cy="74" r="7" fill="#073570"/><circle cx="330" cy="74" r="15" stroke="#073570" strokeOpacity=".2"/></g>
    <text className="orbit-copy" fill="#073570" fontSize="10" letterSpacing="4"><textPath href="#circle-text" startOffset="7%">LE SOIN COMMENCE PAR VOUS · PARAFIKRA ·</textPath></text>
    <ellipse cx="354" cy="556" rx="181" ry="23" fill="#073570" opacity=".06"/>
    <g className="float-tube"><g transform="rotate(14 463 368)" filter="url(#shadow)">
      <path d="M404 255 H529 L515 481 Q514 492 503 493 H432 Q420 491 419 480Z" fill="url(#tube)" stroke="#c6d5e5"/>
      <path d="M404 255 H529 L528 270 H405Z" fill="#d7e2ef"/><path d="M430 491 H504 V518 Q468 527 431 518Z" fill="url(#cap)"/>
      <path d="M439 315h58" stroke="#073570" strokeWidth="2"/><text x="468" y="340" textAnchor="middle" fill="#073570" fontSize="17" fontWeight="700">ParaFikra</text>
      <text x="468" y="377" textAnchor="middle" fill="#073570" fontSize="9" letterSpacing="2">DAILY CARE</text><text x="468" y="398" textAnchor="middle" fill="#073570" fontSize="8">LE RITUEL ESSENTIEL</text>
      <circle cx="468" cy="440" r="16" stroke="#073570" strokeOpacity=".4"/><path d="M461 440h14m-7-7v14" stroke="#073570"/>
    </g></g>
    <g className="float-bottle"><g transform="rotate(-10 298 349)" filter="url(#shadow)">
      <rect x="231" y="253" width="150" height="272" rx="28" fill="url(#bottle)" stroke="#c4d5e7"/>
      <path d="M267 222H345V259H267Z" fill="#c3d3e5"/><rect x="260" y="177" width="92" height="62" rx="7" fill="url(#cap)"/>
      <path d="M270 175V157 Q270 147 281 147H357V167H313V176" fill="url(#cap)"/>
      <rect x="240" y="325" width="133" height="140" rx="1" fill="#f7f9fc" fillOpacity=".75"/>
      <text x="306" y="356" textAnchor="middle" fill="#073570" fontSize="23" fontWeight="700" letterSpacing="-1">ParaFikra</text>
      <text x="306" y="383" textAnchor="middle" fill="#073570" fontSize="9" letterSpacing="3">L’ESSENTIEL</text>
      <path d="M282 402 Q306 381 330 402 Q306 426 282 402Z" stroke="#073570" strokeWidth="1.2"/><path d="M289 402H323" stroke="#073570"/>
      <text x="306" y="441" textAnchor="middle" fill="#073570" fontSize="8" letterSpacing="1.5">PRENDRE SOIN DE SOI</text><text x="306" y="490" textAnchor="middle" fill="#073570" fontSize="9">250 ml</text>
    </g></g>
    <g className="sparkle" stroke="#073570" strokeWidth="1.3"><path d="M163 215v30m-15-15h30M516 157v20m-10-10h20M183 475v20m-10-10h20"/></g>
    <g className="float-label"><rect x="69" y="359" width="153" height="56" rx="12" fill="white" stroke="#dbe5f0"/><circle cx="96" cy="387" r="13" fill="#edf3fa"/><path d="m90 387 4 4 8-9" stroke="#073570" strokeWidth="1.5"/><text x="117" y="384" fill="#073570" fontSize="10" fontWeight="600">Votre rituel,</text><text x="117" y="399" fill="#657c97" fontSize="10">notre attention.</text></g>
  </svg>;
}

export function Hero() {
  const [paused, setPaused] = useState(false);
  const { t } = useLanguage();
  const settings = useStorefrontSettings();
  return <>
    <section id="accueil" className={`pf-hero ${paused ? "motion-paused" : ""}`}>
      <div className="pf-hero-inner">
        <div className="pf-hero-copy">
          <div className="pf-eyebrow"><span/> {t("hero.eyebrow")}</div>
          <h1>{t("hero.title1")}<br/><span>{t("hero.title2")}<svg viewBox="0 0 460 30" fill="none" aria-hidden="true"><path d="M4 20C98 0 292 0 451 13M32 27C164 9 322 10 420 18" stroke="currentColor" strokeWidth="2" pathLength="1"/></svg></span></h1>
          <p>{t("hero.body")}</p>
          <div className="pf-hero-actions"><a className="pf-button" href="#boutique">{t("hero.cta")} <ArrowUpRight size={19}/></a><a className="pf-text-link" href="#philosophie">{t("hero.spirit")}</a></div>
          <div className="pf-hero-note"><span lang="ar" dir="rtl">العناية تبدأ بفكرة</span><span>{t("hero.note")}</span></div>
        </div>
        <div className="pf-art"><span className="pf-art-index">01 / LE RITUEL QUOTIDIEN</span><CareSculpture/><div className="pf-art-bottom"><span>ILLUSTRATION DE NOTRE UNIVERS</span><button onClick={()=>setPaused(!paused)} aria-label={paused ? "Reprendre les animations" : "Mettre les animations en pause"}>{paused ? <Play size={13}/> : <Pause size={13}/>}</button></div></div>
      </div>
      <a href="#boutique" className="pf-scroll"><ArrowDown size={15}/> {t("hero.scroll")}</a>
    </section>
    <div className="pf-service-strip"><div><Truck/><span>{t("service.delivery")}<strong>{t("service.door")}</strong></span></div><div><ShieldCheck/><span>{t("service.cod")}<strong>{t("service.simple")}</strong></span></div><a href={`tel:${settings.phone}`}><Phone/><span>{t("service.listen")}<strong>{settings.phone}</strong></span></a><div className="pf-arabic" dir="rtl" lang="ar">فكرة صغيرة، عناية كبيرة.</div></div>
  </>;
}
