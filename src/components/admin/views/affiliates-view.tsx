"use client";

import * as React from "react";
import { CheckSquare, Loader2, Mail, Send, Square, UserRoundCheck, Users } from "lucide-react";
import { toast } from "sonner";
import { api } from "@/components/admin/lib";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

interface Affiliate {
  id: string;
  email: string;
  name: string | null;
  status: "pending" | "active" | "inactive";
  notes: string | null;
  lastEmailedAt: string | null;
  createdAt: string;
  _count: { emails: number };
  emails: { id: string; subject: string; status: string; createdAt: string }[];
}

const statusMeta = {
  pending: { label: "En attente", className: "border-amber-500/30 bg-amber-500/10 text-amber-300" },
  active: { label: "Actif", className: "border-primary/30 bg-primary/10 text-primary" },
  inactive: { label: "Inactif", className: "border-muted-foreground/30 bg-muted/20 text-muted-foreground" },
};

export function AffiliatesView() {
  const [affiliates, setAffiliates] = React.useState<Affiliate[]>([]);
  const [selected, setSelected] = React.useState<Set<string>>(new Set());
  const [subject, setSubject] = React.useState("");
  const [message, setMessage] = React.useState("");
  const [loading, setLoading] = React.useState(true);
  const [sending, setSending] = React.useState(false);

  const load = React.useCallback(() => api<{ affiliates: Affiliate[] }>("/api/affiliates", undefined, { cache: false })
    .then((data) => setAffiliates(data.affiliates))
    .catch((error) => toast.error("Affiliés indisponibles", { description: error.message }))
    .finally(() => setLoading(false)), []);
  React.useEffect(() => { void load(); }, [load]);

  const toggle = (id: string) => setSelected((current) => {
    const next = new Set(current);
    if (next.has(id)) next.delete(id); else next.add(id);
    return next;
  });
  const selectAll = () => setSelected((current) => current.size === affiliates.length ? new Set() : new Set(affiliates.map((affiliate) => affiliate.id)));
  const changeStatus = async (id: string, status: string) => {
    try {
      await api(`/api/affiliates/${id}`, { method: "PATCH", body: JSON.stringify({ status }) });
      setAffiliates((current) => current.map((affiliate) => affiliate.id === id ? { ...affiliate, status: status as Affiliate["status"] } : affiliate));
    } catch (error) {
      toast.error("Statut non modifié", { description: error instanceof Error ? error.message : "Erreur" });
    }
  };
  const send = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!selected.size) return toast.error("Sélectionnez au moins un affilié");
    setSending(true);
    try {
      const result = await api<{ sent: number; failed: number }>("/api/affiliates/send", { method: "POST", body: JSON.stringify({ affiliateIds: [...selected], subject, message }) });
      toast.success(`${result.sent} email(s) envoyé(s)`, result.failed ? { description: `${result.failed} envoi(s) échoué(s)` } : undefined);
      setSubject("");
      setMessage("");
      await load();
    } catch (error) {
      toast.error("Envoi impossible", { description: error instanceof Error ? error.message : "Erreur" });
    } finally {
      setSending(false);
    }
  };

  if (loading) return <div className="grid min-h-72 place-items-center"><Loader2 className="size-7 animate-spin text-primary"/></div>;
  return <div className="grid gap-5 xl:grid-cols-[1.25fr_.75fr]">
    <Card className="glass gap-0 border-border/60 p-0"><CardHeader className="flex-row items-center gap-3 border-b border-border/60 p-5"><div className="flex size-10 items-center justify-center rounded-xl bg-primary/10 text-primary"><Users className="size-5"/></div><div className="flex-1"><CardTitle className="font-display text-base">Comptes affiliés</CardTitle><CardDescription className="text-xs">{affiliates.length} inscription(s) depuis la boutique</CardDescription></div><Button variant="outline" size="sm" onClick={selectAll}>{selected.size === affiliates.length && affiliates.length ? <CheckSquare className="size-4"/> : <Square className="size-4"/>}Tout sélectionner</Button></CardHeader><CardContent className="p-0">{affiliates.length === 0 ? <div className="grid min-h-64 place-items-center text-sm text-muted-foreground">Aucune inscription affiliée.</div> : <div className="divide-y divide-border/60">{affiliates.map((affiliate) => <div key={affiliate.id} className="flex flex-wrap items-center gap-3 p-4"><button onClick={() => toggle(affiliate.id)} aria-label={`Sélectionner ${affiliate.email}`} className="text-primary">{selected.has(affiliate.id) ? <CheckSquare className="size-5"/> : <Square className="size-5 text-muted-foreground"/>}</button><div className="flex size-10 items-center justify-center rounded-full bg-primary/10 text-primary"><UserRoundCheck className="size-5"/></div><div className="min-w-0 flex-1"><p className="truncate text-sm font-medium">{affiliate.name || "Sans nom"}</p><p className="truncate text-xs text-muted-foreground">{affiliate.email}</p><p className="mt-1 text-[10px] text-muted-foreground">Inscrit le {new Date(affiliate.createdAt).toLocaleDateString("fr-DZ")} · {affiliate._count.emails} email(s){affiliate.lastEmailedAt ? ` · dernier ${new Date(affiliate.lastEmailedAt).toLocaleDateString("fr-DZ")}` : ""}</p></div><Badge variant="outline" className={statusMeta[affiliate.status].className}>{statusMeta[affiliate.status].label}</Badge><Select value={affiliate.status} onValueChange={(value) => changeStatus(affiliate.id, value)}><SelectTrigger className="w-32"><SelectValue/></SelectTrigger><SelectContent><SelectItem value="pending">En attente</SelectItem><SelectItem value="active">Actif</SelectItem><SelectItem value="inactive">Inactif</SelectItem></SelectContent></Select></div>)}</div>}</CardContent></Card>
    <Card className="glass h-fit gap-0 border-border/60 p-0 xl:sticky xl:top-6"><CardHeader className="flex-row items-center gap-3 border-b border-border/60 p-5"><div className="flex size-10 items-center justify-center rounded-xl bg-sky-500/10 text-sky-300"><Mail className="size-5"/></div><div><CardTitle className="font-display text-base">Écrire aux affiliés</CardTitle><CardDescription className="text-xs">{selected.size} destinataire(s) sélectionné(s)</CardDescription></div></CardHeader><CardContent className="p-5"><form onSubmit={send} className="space-y-4"><div className="space-y-1.5"><Label>Objet</Label><Input required value={subject} onChange={(event) => setSubject(event.target.value)} placeholder="Bienvenue chez ParaFikra"/></div><div className="space-y-1.5"><Label>Message</Label><Textarea required rows={12} value={message} onChange={(event) => setMessage(event.target.value)} placeholder="Écrivez votre message…"/></div><Button className="w-full" disabled={sending || !selected.size}>{sending ? <Loader2 className="size-4 animate-spin"/> : <Send className="size-4"/>}Envoyer avec Gmail</Button><p className="text-xs leading-relaxed text-muted-foreground">Chaque destinataire reçoit un email séparé. Les adresses des autres affiliés restent confidentielles.</p></form></CardContent></Card>
  </div>;
}
