"use client";

import * as React from "react";
import { CheckCircle2, Link2, Loader2, Mail, Save, ShieldCheck, Unplug } from "lucide-react";
import { toast } from "sonner";
import { api } from "@/components/admin/lib";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

interface MailerStatus {
  gmailAddress: string;
  senderName: string;
  isActive: boolean;
  oauthConfigured: boolean;
  connected: boolean;
  lastError: string | null;
}

export function MailerSettingsCard() {
  const [status, setStatus] = React.useState<MailerStatus | null>(null);
  const [senderName, setSenderName] = React.useState("ParaFikra");
  const [loading, setLoading] = React.useState(true);
  const [saving, setSaving] = React.useState(false);

  React.useEffect(() => {
    api<{ config: MailerStatus | null }>("/api/mailer/config", undefined, { cache: false })
      .then(({ config }) => {
        setStatus(config);
        if (config) setSenderName(config.senderName);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const saveName = async (event: React.FormEvent) => {
    event.preventDefault();
    setSaving(true);
    try {
      const result = await api<{ config: MailerStatus }>("/api/mailer/config", {
        method: "POST",
        body: JSON.stringify({ senderName }),
      });
      setStatus(result.config);
      toast.success("Nom d’expéditeur enregistré");
    } catch (error) {
      toast.error("Enregistrement impossible", {
        description: error instanceof Error ? error.message : "Erreur",
      });
    } finally {
      setSaving(false);
    }
  };

  const disconnect = async () => {
    try {
      const result = await api<{ config: MailerStatus }>("/api/mailer/config", { method: "DELETE" });
      setStatus(result.config);
      toast.success("Compte Google déconnecté");
    } catch (error) {
      toast.error("Déconnexion impossible", {
        description: error instanceof Error ? error.message : "Erreur",
      });
    }
  };

  return (
    <Card className="glass gap-0 border-border/60 p-0 lg:col-span-2">
      <CardHeader className="flex-row items-center gap-3 border-b border-border/60 p-5">
        <div className="flex size-10 items-center justify-center rounded-xl bg-red-500/10 text-red-300"><Mail className="size-5" /></div>
        <div className="flex-1">
          <CardTitle className="font-display text-base">Service email Google</CardTitle>
          <CardDescription className="text-xs">Connexion OAuth sécurisée pour écrire aux affiliés avec Gmail</CardDescription>
        </div>
        {status?.isActive && <Badge variant="outline" className="border-primary/30 bg-primary/10 text-primary"><CheckCircle2 className="size-3" />Connecté</Badge>}
      </CardHeader>
      <CardContent className="p-5">
        {loading ? <Loader2 className="size-5 animate-spin" /> : (
          <div className="grid gap-5">
            <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-border/60 bg-background/40 p-4">
              <div>
                <p className="text-sm font-semibold">{status?.connected ? status.gmailAddress : "Aucun compte Google connecté"}</p>
                <p className="mt-1 max-w-2xl text-xs leading-relaxed text-muted-foreground">
                  <ShieldCheck className="mr-1 inline size-3.5" />
                  Google demandera uniquement l’autorisation d’envoyer des emails. Le mot de passe Gmail n’est jamais demandé ni stocké.
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button asChild disabled={!status?.oauthConfigured}>
                  <a href="/api/mailer/google/start"><Link2 className="size-4" />{status?.connected ? "Reconnecter Google" : "Connecter avec Google"}</a>
                </Button>
                {status?.connected && <Button type="button" variant="outline" onClick={disconnect}><Unplug className="size-4" />Déconnecter</Button>}
              </div>
            </div>
            {!status?.oauthConfigured && <p className="text-xs text-amber-400">Le fichier OAuth Google n’est pas encore configuré sur le serveur.</p>}
            {status?.lastError && <p className="text-xs text-red-400">{status.lastError}</p>}
            <form onSubmit={saveName} className="flex flex-wrap items-end gap-3">
              <div className="min-w-64 flex-1 space-y-1.5">
                <Label>Nom affiché comme expéditeur</Label>
                <Input required value={senderName} onChange={(event) => setSenderName(event.target.value)} />
              </div>
              <Button variant="outline" disabled={saving}>{saving ? <Loader2 className="size-4 animate-spin" /> : <Save className="size-4" />}Enregistrer le nom</Button>
            </form>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
