"use client";

import * as React from "react";
import { CheckCircle2, Loader2, Mail, Save, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { api } from "@/components/admin/lib";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

interface MailerStatus { gmailAddress: string; senderName: string; isActive: boolean; hasAppPassword: boolean; lastError: string | null }

export function MailerSettingsCard() {
  const [status, setStatus] = React.useState<MailerStatus | null>(null);
  const [values, setValues] = React.useState({ gmailAddress: "", senderName: "ParaFikra", appPassword: "" });
  const [saving, setSaving] = React.useState(false);
  React.useEffect(() => {
    api<{ config: MailerStatus | null }>("/api/mailer/config", undefined, { cache: false }).then(({ config }) => {
      setStatus(config);
      if (config) setValues((value) => ({ ...value, gmailAddress: config.gmailAddress, senderName: config.senderName }));
    }).catch(() => {});
  }, []);
  const save = async (event: React.FormEvent) => {
    event.preventDefault();
    setSaving(true);
    try {
      const result = await api<{ config: MailerStatus }>("/api/mailer/config", { method: "POST", body: JSON.stringify(values) });
      setStatus(result.config);
      setValues((value) => ({ ...value, appPassword: "" }));
      toast.success("Gmail connecté et vérifié");
    } catch (error) {
      toast.error("Connexion Gmail refusée", { description: error instanceof Error ? error.message : "Erreur" });
    } finally {
      setSaving(false);
    }
  };
  return (
    <Card className="glass gap-0 border-border/60 p-0 lg:col-span-2">
      <CardHeader className="flex-row items-center gap-3 border-b border-border/60 p-5"><div className="flex size-10 items-center justify-center rounded-xl bg-red-500/10 text-red-300"><Mail className="size-5"/></div><div className="flex-1"><CardTitle className="font-display text-base">Service email Gmail</CardTitle><CardDescription className="text-xs">Utilisé uniquement pour écrire aux affiliés depuis le dashboard</CardDescription></div>{status?.isActive && <Badge variant="outline" className="border-primary/30 bg-primary/10 text-primary"><CheckCircle2 className="size-3"/>Actif</Badge>}</CardHeader>
      <CardContent className="p-5"><form onSubmit={save} className="grid gap-4 sm:grid-cols-3"><div className="space-y-1.5"><Label>Adresse Gmail</Label><Input type="email" required value={values.gmailAddress} onChange={(e) => setValues((v) => ({ ...v, gmailAddress: e.target.value }))} placeholder="parafikra@gmail.com"/></div><div className="space-y-1.5"><Label>Nom expéditeur</Label><Input required value={values.senderName} onChange={(e) => setValues((v) => ({ ...v, senderName: e.target.value }))}/></div><div className="space-y-1.5"><Label>Mot de passe d’application</Label><Input type="password" required={!status?.hasAppPassword} value={values.appPassword} onChange={(e) => setValues((v) => ({ ...v, appPassword: e.target.value }))} placeholder={status?.hasAppPassword ? "Laisser vide pour conserver" : "16 caractères Gmail"}/></div><div className="sm:col-span-3 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border/60 p-3"><p className="max-w-2xl text-xs text-muted-foreground"><ShieldCheck className="mr-1 inline size-3.5"/>Activez la validation en deux étapes Google, puis créez un mot de passe d’application. N’utilisez jamais le mot de passe normal du compte.</p><Button disabled={saving}>{saving ? <Loader2 className="size-4 animate-spin"/> : <Save className="size-4"/>}Vérifier et enregistrer</Button></div>{status?.lastError && <p className="text-xs text-red-400 sm:col-span-3">{status.lastError}</p>}</form></CardContent>
    </Card>
  );
}
