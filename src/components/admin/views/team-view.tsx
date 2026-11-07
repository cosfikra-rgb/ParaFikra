"use client";

import * as React from "react";
import {
  Users,
  UserPlus,
  ShieldCheck,
  PhoneCall,
  Loader2,
  Trash2,
  KeyRound,
  CheckCircle2,
  Ban,
  Copy,
  Check,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { toast } from "sonner";
import { api } from "@/components/admin/lib";
import { useAdminUI } from "@/lib/store/admin-ui";

interface TeamMember {
  id: string;
  email: string;
  name: string;
  role: string;
  isActive: boolean;
  createdAt: string;
}

export function TeamView() {
  const { refreshTick, refresh } = useAdminUI();
  const [team, setTeam] = React.useState<TeamMember[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [dialog, setDialog] = React.useState(false);
  const [form, setForm] = React.useState({ name: "", email: "", role: "confirmateur", password: "" });
  const [creating, setCreating] = React.useState(false);
  const [createdCreds, setCreatedCreds] = React.useState<{ email: string; password: string } | null>(null);
  const [resetId, setResetId] = React.useState<string | null>(null);
  const [newPw, setNewPw] = React.useState("");
  const [acting, setActing] = React.useState(false);

  const load = React.useCallback(async () => {
    setLoading(true);
    try {
      const r = await api<{ team: TeamMember[] }>("/api/auth/team");
      setTeam(r.team);
    } catch (e: any) {
      toast.error("Erreur chargement équipe", { description: e.message });
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    load();
  }, [load, refreshTick]);

  const create = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreating(true);
    try {
      const r = await api<{ profile: TeamMember; tempPassword: string | null }>("/api/auth/team", {
        method: "POST",
        body: JSON.stringify(form),
      });
      setDialog(false);
      setForm({ name: "", email: "", role: "confirmateur", password: "" });
      if (r.tempPassword) {
        // One-time reveal: copy it now, it will never be shown again.
        setCreatedCreds({ email: r.profile.email, password: r.tempPassword });
      } else {
        toast.success("Compte rattaché", { description: `${r.profile.name} peut se connecter.` });
      }
      load();
      refresh();
    } catch (err: any) {
      toast.error("Création impossible", { description: err.message });
    } finally {
      setCreating(false);
    }
  };

  const changeRole = async (m: TeamMember, newRole: string) => {
    if (m.role === newRole) return;
    try {
      await api("/api/auth/team", {
        method: "PATCH",
        body: JSON.stringify({ id: m.id, role: newRole }),
      });
      toast.success("Rôle mis à jour", {
        description: `${m.name} est maintenant ${newRole === "admin" ? "Administrateur" : "Confirmateur"}.`,
      });
      load();
      refresh();
    } catch (e: any) {
      toast.error("Échec modification du rôle", { description: e.message });
    }
  };

  const toggleActive = async (m: TeamMember) => {
    try {
      await api("/api/auth/team", {
        method: "PATCH",
        body: JSON.stringify({ id: m.id, isActive: !m.isActive }),
      });
      toast.success(m.isActive ? "Accès suspendu" : "Accès réactivé");
      load();
    } catch (e: any) {
      toast.error("Échec", { description: e.message });
    }
  };

  const remove = async (m: TeamMember) => {
    if (!confirm(`Supprimer définitivement ${m.email} ?`)) return;
    try {
      await api(`/api/auth/team?id=${m.id}`, { method: "DELETE" });
      toast.success("Compte supprimé");
      load();
    } catch (e: any) {
      toast.error("Échec", { description: e.message });
    }
  };

  const resetPassword = async () => {
    if (!resetId || newPw.length < 8) {
      toast.error("8 caractères minimum");
      return;
    }
    setActing(true);
    try {
      await api("/api/auth/team", {
        method: "PATCH",
        body: JSON.stringify({ id: resetId, newPassword: newPw }),
      });
      toast.success("Mot de passe réinitialisé");
      setResetId(null);
      setNewPw("");
    } catch (e: any) {
      toast.error("Échec", { description: e.message });
    } finally {
      setActing(false);
    }
  };

  const admins = team.filter((t) => t.role === "admin").length;
  const confirmateurs = team.filter((t) => t.role === "confirmateur").length;
  const actifs = team.filter((t) => t.isActive).length;

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <MiniStat icon={Users} label="Membres" value={String(team.length)} />
        <MiniStat icon={ShieldCheck} label="Admins" value={String(admins)} accent="primary" />
        <MiniStat icon={PhoneCall} label="Confirmateurs" value={String(confirmateurs)} accent="primary" />
        <MiniStat icon={CheckCircle2} label="Actifs" value={String(actifs)} />
      </div>

      <Card className="glass gap-0 border-border/60 p-0">
        <CardHeader className="flex-row items-center gap-3 border-b border-border/60 p-5">
          <div className="flex size-10 items-center justify-center rounded-xl bg-primary/10 text-primary">
            <Users className="size-5" />
          </div>
          <div className="flex-1">
            <CardTitle className="font-display text-base">Équipe — confirmateurs de commandes</CardTitle>
            <CardDescription className="text-xs">
              Créez les comptes confirmateurs ici. Ils confirment les commandes (le client veut vraiment être livré) depuis leur espace dédié.
            </CardDescription>
          </div>
          <Button onClick={() => setDialog(true)} className="bg-[#073570] text-white hover:bg-[#144981]">
            <UserPlus className="size-4" /> Nouveau compte
          </Button>
        </CardHeader>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow className="border-border/60 hover:bg-transparent">
                  <TableHead className="px-4">Membre</TableHead>
                  <TableHead className="px-4">Rôle</TableHead>
                  <TableHead className="px-4">Statut</TableHead>
                  <TableHead className="px-4 text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {loading ? (
                  Array.from({ length: 4 }).map((_, i) => (
                    <TableRow key={i}><TableCell colSpan={4} className="p-3"><Skeleton className="h-10 w-full" /></TableCell></TableRow>
                  ))
                ) : team.length === 0 ? (
                  <TableRow><TableCell colSpan={4} className="p-10 text-center text-sm text-muted-foreground">Aucun membre. Créez le premier compte confirmateur.</TableCell></TableRow>
                ) : (
                  team.map((m) => (
                    <TableRow key={m.id} className="border-border/40">
                      <TableCell className="px-4 py-3">
                        <div className="font-medium text-foreground">{m.name}</div>
                        <div className="text-xs text-muted-foreground">{m.email}</div>
                      </TableCell>
                      <TableCell className="px-4 py-3">
                        <Select
                          value={m.role}
                          onValueChange={(newRole) => changeRole(m, newRole)}
                        >
                          <SelectTrigger className="h-7 w-[125px] text-xs">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="confirmateur">Confirmateur</SelectItem>
                            <SelectItem value="admin">Admin</SelectItem>
                          </SelectContent>
                        </Select>
                      </TableCell>
                      <TableCell className="px-4 py-3">
                        <Badge variant="outline" className={m.isActive ? "border-primary/30 bg-primary/10 text-primary" : "border-dz-red/40 bg-dz-red/10 text-dz-red"}>
                          {m.isActive ? "Actif" : "Suspendu"}
                        </Badge>
                      </TableCell>
                      <TableCell className="px-4 py-3">
                        <div className="flex justify-end gap-1.5">
                          <Button variant="ghost" size="sm" className="h-8 text-xs" onClick={() => { setResetId(m.id); setNewPw(""); }}>
                            <KeyRound className="size-3.5" /> Reset
                          </Button>
                          <Button variant="ghost" size="sm" className="h-8 text-xs" onClick={() => toggleActive(m)}>
                            <Ban className="size-3.5" /> {m.isActive ? "Suspendre" : "Activer"}
                          </Button>
                          <Button variant="ghost" size="sm" className="h-8 text-xs text-dz-red" onClick={() => remove(m)}>
                            <Trash2 className="size-3.5" />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>

      {/* Create dialog */}
      <Dialog open={dialog} onOpenChange={setDialog}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Créer un compte équipe</DialogTitle>
            <DialogDescription>Le membre recevra ses identifiants et pourra se connecter via /login.</DialogDescription>
          </DialogHeader>
          <form onSubmit={create} className="space-y-3">
            <div className="space-y-1.5">
              <Label className="text-xs">Nom complet</Label>
              <Input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Ex. Amine Benali" />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">Email</Label>
              <Input required type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} placeholder="confirmateur@parafikra.dz" />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label className="text-xs">Rôle</Label>
                <Select value={form.role} onValueChange={(v) => setForm({ ...form, role: v })}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="confirmateur">Confirmateur</SelectItem>
                    <SelectItem value="admin">Admin</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs">Mot de passe (optionnel)</Label>
                <Input type="text" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} placeholder="Auto-généré" />
              </div>
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setDialog(false)}>Annuler</Button>
              <Button type="submit" disabled={creating} className="bg-[#073570] text-white hover:bg-[#144981]">
                {creating && <Loader2 className="size-4 animate-spin" />} Créer le compte
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* One-time credentials reveal */}
      <CredentialsDialog creds={createdCreds} onClose={() => setCreatedCreds(null)} />

      {/* Reset password dialog */}
      <Dialog open={!!resetId} onOpenChange={(o) => !o && setResetId(null)}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>Réinitialiser le mot de passe</DialogTitle>
            <DialogDescription>Définissez un nouveau mot de passe temporaire (8 caractères min).</DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <Input type="text" value={newPw} onChange={(e) => setNewPw(e.target.value)} placeholder="Nouveau mot de passe" />
            <DialogFooter>
              <Button variant="outline" onClick={() => setResetId(null)}>Annuler</Button>
              <Button disabled={acting} onClick={resetPassword} className="bg-[#073570] text-white hover:bg-[#144981]">
                {acting && <Loader2 className="size-4 animate-spin" />} Réinitialiser
              </Button>
            </DialogFooter>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function CredentialsDialog({
  creds,
  onClose,
}: {
  creds: { email: string; password: string } | null;
  onClose: () => void;
}) {
  const [copied, setCopied] = React.useState(false);
  React.useEffect(() => setCopied(false), [creds]);

  const copy = async () => {
    if (!creds) return;
    try {
      await navigator.clipboard.writeText(
        `ParaFikra — accès équipe\nEmail: ${creds.email}\nMot de passe: ${creds.password}\nConnexion: /login`,
      );
      setCopied(true);
      toast.success("Identifiants copiés — transmettez-les au membre");
    } catch {
      toast.error("Copie impossible — recopiez manuellement");
    }
  };

  return (
    <Dialog open={!!creds} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-md" onInteractOutside={(e) => e.preventDefault()}>
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <CheckCircle2 className="size-5 text-primary" /> Compte créé
          </DialogTitle>
          <DialogDescription>
            Copiez ce mot de passe <strong>maintenant</strong> et transmettez-le au membre (WhatsApp, SMS…).
            Il ne sera plus jamais affiché — seul un Reset pourra en générer un nouveau.
          </DialogDescription>
        </DialogHeader>
        {creds && (
          <div className="space-y-3">
            <div className="space-y-1.5">
              <Label className="text-xs text-muted-foreground">Email</Label>
              <Input readOnly value={creds.email} className="bg-muted/40 font-mono text-xs" onFocus={(e) => e.target.select()} />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs text-muted-foreground">Mot de passe temporaire</Label>
              <Input readOnly value={creds.password} className="border-primary/40 bg-primary/5 font-mono text-sm font-semibold" onFocus={(e) => e.target.select()} />
            </div>
            <DialogFooter className="gap-2">
              <Button variant="outline" onClick={onClose}>J&apos;ai noté, fermer</Button>
              <Button onClick={copy} className="bg-[#073570] text-white hover:bg-[#144981]">
                {copied ? <Check className="size-4" /> : <Copy className="size-4" />}
                {copied ? "Copié !" : "Copier les identifiants"}
              </Button>
            </DialogFooter>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}

function MiniStat({ icon: Icon, label, value, accent = "default" }: { icon: React.ComponentType<{ className?: string }>; label: string; value: string; accent?: "default" | "primary" }) {
  return (
    <div className={`flex items-center gap-3 rounded-xl border p-3 ${accent === "primary" ? "border-primary/30 bg-primary/5" : "border-border/60 bg-card/40"}`}>
      <div className="flex size-9 items-center justify-center rounded-lg bg-background/60">
        <Icon className={`size-4 ${accent === "primary" ? "text-primary" : "text-foreground"}`} />
      </div>
      <div>
        <p className="text-[10px] font-medium uppercase tracking-wider text-muted-foreground">{label}</p>
        <p className="font-mono text-base font-semibold tabular-nums">{value}</p>
      </div>
    </div>
  );
}
