"use client";

import Image from "next/image";
import Link from "next/link";
import { LayoutDashboard, Package, Boxes, Layers, Truck, ShoppingBag, Megaphone, Settings, Menu, ArrowUpRight, Users, LogOut, Ticket, Handshake, ShoppingCart, ShoppingBasket } from "lucide-react";
import { useAdminUI, type AdminView } from "@/lib/store/admin-ui";
import { useAuth } from "@/components/auth/auth-provider";
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet";

const NAV = [
  { id: "dashboard", label: "Vue d’ensemble", icon: LayoutDashboard },
  { id: "orders", label: "Commandes", icon: ShoppingBag },
  { id: "addtocart", label: "Ajouts panier", icon: ShoppingBasket },
  { id: "carts", label: "Paniers abandonnés", icon: ShoppingCart },
  { id: "products", label: "Produits", icon: Package },
  { id: "inventory", label: "Inventaire", icon: Boxes },
  { id: "lots", label: "Lots", icon: Layers },
  { id: "delivery", label: "Livraison", icon: Truck },
  { id: "meta", label: "Meta Ads", icon: Megaphone },
  { id: "promos", label: "Promos", icon: Ticket },
  { id: "affiliates", label: "Affiliés", icon: Handshake },
  { id: "team", label: "Équipe", icon: Users },
  { id: "settings", label: "Paramètres", icon: Settings },
] satisfies { id: AdminView; label: string; icon: typeof Menu }[];

function Brand() {
  const setView = useAdminUI(s => s.setView);
  return <Link className="pf-admin-brand" href="/admin" onClick={e => { e.preventDefault(); setView("dashboard"); }} aria-label="ParaFikra — Vue d’ensemble"><Image src="/logo.svg" alt="ParaFikra" width={160} height={56} priority/><span>ESPACE DE GESTION</span></Link>;
}
function NavList({ onNavigate }: { onNavigate?: () => void }) {
  const { view, setView } = useAdminUI();
  return <nav className="pf-admin-nav" aria-label="Gestion de la boutique"><span className="pf-admin-nav-label">VOTRE BOUTIQUE</span>{NAV.map(({id, label, icon: Icon}) => <button key={id} aria-current={view === id ? "page" : undefined} onClick={() => { setView(id); onNavigate?.(); }}><Icon size={18} strokeWidth={1.6}/><span>{label}</span>{view === id && <span className="pf-admin-active-marker"/>}</button>)}</nav>;
}
function SidebarFooter() {
  const { profile, signOut } = useAuth();
  return <div className="pf-admin-sidebar-footer"><Link href="/" className="pf-admin-shop-link">Voir la boutique <ArrowUpRight size={17}/></Link><div className="pf-admin-profile"><span>{(profile?.name ?? "PF").slice(0,2).toUpperCase()}</span><div><strong>{profile?.name ?? "Équipe ParaFikra"}</strong><small>{profile?.role === "admin" ? "Administrateur" : "Administration"}</small></div></div><button onClick={signOut} className="mt-3 flex w-full items-center gap-2 rounded-md px-1 py-2 text-[13px] text-[#c5d5e9] hover:text-white"><LogOut size={15}/> Déconnexion</button></div>;
}
export function Sidebar() {
  return <aside className="pf-admin-sidebar"><Brand/><NavList/><SidebarFooter/></aside>;
}
export function MobileSidebar() {
  const { sidebarOpen, setSidebarOpen } = useAdminUI();
  return <Sheet open={sidebarOpen} onOpenChange={setSidebarOpen}><SheetContent side="left" className="pf-admin-mobile-sidebar w-72 p-0"><SheetTitle className="sr-only">Navigation ParaFikra</SheetTitle><Brand/><NavList onNavigate={() => setSidebarOpen(false)}/><SidebarFooter/></SheetContent></Sheet>;
}
export function MobileTopBar() {
  const setSidebarOpen = useAdminUI(s => s.setSidebarOpen);
  return <div className="pf-admin-mobile-bar"><button onClick={() => setSidebarOpen(true)} aria-label="Ouvrir la navigation"><Menu size={22}/></button><Image src="/logo.svg" alt="ParaFikra" width={122} height={43}/><Link href="/" aria-label="Voir la boutique"><ArrowUpRight size={20}/></Link></div>;
}
