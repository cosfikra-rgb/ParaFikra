"use client";
import Image from "next/image";
import Link from "next/link";
import { Search, ShoppingBag, Menu, X, ArrowUpRight, UserRound, LogOut, LayoutDashboard } from "lucide-react";
import { useState } from "react";
import { useCart } from "@/lib/store/cart";
import { useUI } from "@/lib/store/ui";
import { useHydrated } from "@/lib/hooks/use-hydrated";
import { useAuth } from "@/components/auth/auth-provider";
import { useLanguage } from "@/components/store/language-provider";
import { useStorefrontSettings } from "@/components/store/storefront-settings-provider";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

export function Header() {
 const [menu,setMenu]=useState(false);
 const mounted=useHydrated();
 const count=useCart(s=>s.items.reduce((n,i)=>n+i.quantity,0));
 const open=useCart(s=>s.open);
  const query=useUI(s=>s.searchQuery);
  const setQuery=useUI(s=>s.setSearchQuery);
  const { profile, signOut } = useAuth();
  const { language, toggleLanguage, t } = useLanguage();
  const settings = useStorefrontSettings();
  const workspace = profile?.role === "confirmateur" ? "/confirmation" : "/admin";
 return <>
  <div className="pf-announcement"><span>{t("announcement.text")}</span><a href={`tel:${settings.phone}`}>{t("announcement.help")} {settings.phone} <ArrowUpRight size={12}/></a></div>
  <header className="pf-header"><div className="pf-header-inner">
   <Link href="/#accueil" aria-label="ParaFikra — Accueil"><Image src="/logo.svg" width={157} height={55} alt="ParaFikra — بارافيکرا" priority/></Link>
   <nav className={menu ? "pf-nav is-open" : "pf-nav"} aria-label="Navigation principale">{[[t("nav.shop"),"/#boutique"],[t("nav.philosophy"),"/#philosophie"],[t("nav.contact"),"/#contact"]].map(([label,href])=><a key={href} href={href} onClick={()=>setMenu(false)}>{label}</a>)}<form className="pf-mobile-search" onSubmit={e=>{e.preventDefault();setMenu(false);document.getElementById("boutique")?.scrollIntoView({behavior:"smooth"});}}><input aria-label={t("nav.search")} placeholder={t("nav.search")} value={query} onChange={e=>setQuery(e.target.value)}/><button aria-label={t("nav.search")}><Search size={18}/></button></form></nav>
    <div className="pf-header-actions"><button type="button" className="pf-language-toggle" onClick={toggleLanguage} aria-label={language === "fr" ? "Passer en arabe" : "التبديل إلى الفرنسية"}>{t("language.switch")}</button><label className="pf-search"><Search size={16}/><input aria-label={t("nav.searchProduct")} placeholder={t("nav.searchProduct")} value={query} onChange={e=>{setQuery(e.target.value);document.getElementById("boutique")?.scrollIntoView({behavior:"smooth"});}}/></label><button className="pf-cart" onClick={open} aria-label={`${t("cart.title")}, ${mounted ? count : 0}`}><ShoppingBag size={19}/><span>{mounted ? count : 0}</span></button>{mounted && (profile ? (
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <button className="pf-account" aria-label={`Compte ${profile.name}`}>
            <span aria-hidden>{profile.name.slice(0, 2).toUpperCase()}</span>
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-56">
          <DropdownMenuLabel>
            <span className="block truncate text-sm">{profile.name}</span>
            <span className="block text-xs font-normal text-muted-foreground">{profile.role === "admin" ? "Administrateur" : "Confirmateur"}</span>
          </DropdownMenuLabel>
          <DropdownMenuSeparator />
          <DropdownMenuItem asChild>
            <Link href={workspace}><LayoutDashboard size={15}/> {t("nav.workspace")}</Link>
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem onClick={signOut} className="text-dz-red focus:text-dz-red">
            <LogOut size={15}/> {t("nav.logout")}
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    ) : (
      <Link href="/login" className="pf-account pf-account-ghost" aria-label="Espace équipe — connexion"><UserRound size={19}/></Link>
    ))}<button className="pf-menu" aria-label={menu?"Fermer le menu":"Ouvrir le menu"} aria-expanded={menu} onClick={()=>setMenu(!menu)}>{menu?<X/>:<Menu/>}</button></div>
  </div></header>
 </>;
}
