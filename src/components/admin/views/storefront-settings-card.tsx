"use client";

import * as React from "react";
import { Facebook, Instagram, Loader2, Mail, MessageCircle, Save, Store } from "lucide-react";
import { toast } from "sonner";
import { api } from "@/components/admin/lib";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

interface Settings {
  phone: string;
  whatsappNumber: string | null;
  instagramUrl: string | null;
  facebookUrl: string | null;
  affiliateEmail: string | null;
}

export function StorefrontSettingsCard() {
  const [values, setValues] = React.useState({ phone: "", whatsappNumber: "", instagramUrl: "", facebookUrl: "", affiliateEmail: "" });
  const [loading, setLoading] = React.useState(true);
  const [saving, setSaving] = React.useState(false);
  React.useEffect(() => {
    api<{ settings: Settings }>("/api/storefront/settings", undefined, { cache: false })
      .then(({ settings }) => setValues({
        phone: settings.phone ?? "",
        whatsappNumber: settings.whatsappNumber ?? "",
        instagramUrl: settings.instagramUrl ?? "",
        facebookUrl: settings.facebookUrl ?? "",
        affiliateEmail: settings.affiliateEmail ?? "",
      }))
      .catch((error) => toast.error("Chargement impossible", { description: error.message }))
      .finally(() => setLoading(false));
  }, []);
  const save = async (event: React.FormEvent) => {
    event.preventDefault();
    setSaving(true);
    try {
      await api("/api/storefront/settings", { method: "PUT", body: JSON.stringify(values) });
      toast.success("Contacts de la boutique enregistrés");
    } catch (error) {
      toast.error("Échec de l’enregistrement", { description: error instanceof Error ? error.message : "Erreur" });
    } finally {
      setSaving(false);
    }
  };
  return (
    <Card className="glass gap-0 border-border/60 p-0 lg:col-span-2">
      <CardHeader className="flex-row items-center gap-3 border-b border-border/60 p-5"><div className="flex size-10 items-center justify-center rounded-xl bg-violet-500/10 text-violet-300"><Store className="size-5"/></div><div><CardTitle className="font-display text-base">Contacts & réseaux de la boutique</CardTitle><CardDescription className="text-xs">WhatsApp flottant, téléphone, Instagram, Facebook et contact affiliation</CardDescription></div></CardHeader>
      <CardContent className="p-5">
        {loading ? <Loader2 className="size-5 animate-spin"/> : <form onSubmit={save} className="grid gap-4 sm:grid-cols-2">
          <SettingField icon={MessageCircle} label="Téléphone public"><Input value={values.phone} onChange={(e) => setValues((v) => ({ ...v, phone: e.target.value }))} placeholder="044354435"/></SettingField>
          <SettingField icon={MessageCircle} label="Numéro WhatsApp"><Input value={values.whatsappNumber} onChange={(e) => setValues((v) => ({ ...v, whatsappNumber: e.target.value }))} placeholder="+213555123456"/></SettingField>
          <SettingField icon={Instagram} label="Lien Instagram"><Input type="url" value={values.instagramUrl} onChange={(e) => setValues((v) => ({ ...v, instagramUrl: e.target.value }))} placeholder="https://instagram.com/parafikra"/></SettingField>
          <SettingField icon={Facebook} label="Lien Facebook"><Input type="url" value={values.facebookUrl} onChange={(e) => setValues((v) => ({ ...v, facebookUrl: e.target.value }))} placeholder="https://facebook.com/parafikra"/></SettingField>
          <SettingField icon={Mail} label="Email affiliation"><Input type="email" value={values.affiliateEmail} onChange={(e) => setValues((v) => ({ ...v, affiliateEmail: e.target.value }))} placeholder="affiliation@parafikra.dz"/></SettingField>
          <div className="flex items-end"><Button disabled={saving} className="w-full sm:w-auto">{saving ? <Loader2 className="size-4 animate-spin"/> : <Save className="size-4"/>}Enregistrer</Button></div>
        </form>}
      </CardContent>
    </Card>
  );
}

function SettingField({ icon: Icon, label, children }: { icon: typeof Mail; label: string; children: React.ReactNode }) {
  return <div className="space-y-1.5"><Label className="flex items-center gap-2 text-xs text-muted-foreground"><Icon className="size-3.5"/>{label}</Label>{children}</div>;
}
