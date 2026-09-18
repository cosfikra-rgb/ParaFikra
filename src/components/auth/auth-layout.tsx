import Image from "next/image";
import Link from "next/link";
import * as React from "react";

export function AuthLayout({
  kicker,
  title,
  subtitle,
  children,
  footer,
}: {
  kicker: string;
  title: string;
  subtitle: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
}) {
  return (
    <div className="pf-admin flex min-h-screen w-full bg-background text-foreground">
      <div className="hidden w-[42%] flex-col justify-between bg-[#073570] p-10 text-white lg:flex">
        <Link href="/" aria-label="ParaFikra">
          <Image src="/logo.svg" alt="ParaFikra" width={160} height={56} style={{ filter: "brightness(0) invert(1)" }} />
        </Link>
        <div>
          <p className="text-[11px] tracking-[2px] text-[#b6cce5]">PARAFIKRA · ESPACE ÉQUIPE</p>
          <h2 className="mt-4 text-4xl font-medium leading-tight tracking-tight">
            Confirmez chaque commande,
            <br />
            livrez en toute confiance.
          </h2>
          <ul className="mt-8 space-y-3 text-sm text-[#c5d5e9]">
            <li>· File d&apos;attente des commandes en attente d&apos;appel</li>
            <li>· Confirmation en un clic — prête pour expédition</li>
            <li>· Suivi Yalidine & ZR Express en temps réel</li>
          </ul>
        </div>
        <p className="text-xs text-[#93b2d6]">Parapharmacie algérienne · Paiement à la livraison</p>
      </div>
      <div className="flex min-w-0 flex-1 items-center justify-center p-6 sm:p-10">
        <div className="w-full max-w-[440px]">
          <div className="mb-8 lg:hidden">
            <Link href="/" aria-label="ParaFikra">
              <Image src="/logo.svg" alt="ParaFikra" width={140} height={49} />
            </Link>
          </div>
          <p className="text-[10px] tracking-[1.8px] text-[#75889f]">{kicker}</p>
          <h1 className="mt-2 text-[32px] font-medium tracking-tight">{title}</h1>
          <p className="mt-2 text-sm text-muted-foreground">{subtitle}</p>
          <div className="mt-8">{children}</div>
          {footer && <div className="mt-6 text-center text-xs text-muted-foreground">{footer}</div>}
        </div>
      </div>
    </div>
  );
}
