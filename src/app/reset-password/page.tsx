"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Loader2, Lock, KeyRound } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { createClient } from "@/lib/supabase/client";
import { AuthLayout } from "@/components/auth/auth-layout";

export default function ResetPasswordPage() {
  const router = useRouter();
  const [password, setPassword] = React.useState("");
  const [confirm, setConfirm] = React.useState("");
  const [loading, setLoading] = React.useState(false);
  const [ready, setReady] = React.useState(false);

  React.useEffect(() => {
    const supabase = createClient();
    supabase.auth.getSession().then(({ data }) => setReady(!!data.session));
    const { data: sub } = supabase.auth.onAuthStateChange((_e, session) => {
      setReady(!!session);
    });
    return () => sub.subscription.unsubscribe();
  }, []);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (password.length < 8) {
      toast.error("Mot de passe trop court", { description: "8 caractères minimum." });
      return;
    }
    if (password !== confirm) {
      toast.error("Les mots de passe ne correspondent pas");
      return;
    }
    setLoading(true);
    try {
      const supabase = createClient();
      const { error } = await supabase.auth.updateUser({ password });
      if (error) throw error;
      toast.success("Mot de passe mis à jour");
      router.push("/login");
    } catch (err: any) {
      toast.error("Échec", { description: err.message });
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthLayout
      kicker="PARAFIKRA · NOUVEAU MOT DE PASSE"
      title="Réinitialiser"
      subtitle={ready ? "Définissez votre nouveau mot de passe." : "Ouvrez le lien reçu par email pour activer ce formulaire."}
      footer={<Link href="/login" className="font-medium text-[#073570] hover:underline">Retour à la connexion</Link>}
    >
      <Card className="border-[#e0e7f0] bg-white shadow-[0_3px_12px_#143a6408]">
        <CardContent className="p-6">
          <form onSubmit={submit} className="space-y-4">
            <div className="space-y-1.5">
              <Label className="text-xs text-muted-foreground">Nouveau mot de passe</Label>
              <div className="relative">
                <Lock className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                <Input type="password" required value={password} onChange={(e) => setPassword(e.target.value)} placeholder="8 caractères minimum" className="bg-white pl-9" />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs text-muted-foreground">Confirmer</Label>
              <div className="relative">
                <KeyRound className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                <Input type="password" required value={confirm} onChange={(e) => setConfirm(e.target.value)} placeholder="Répétez le mot de passe" className="bg-white pl-9" />
              </div>
            </div>
            <Button type="submit" disabled={loading || !ready} className="h-11 w-full bg-[#073570] text-white hover:bg-[#144981]">
              {loading ? <Loader2 className="size-4 animate-spin" /> : <KeyRound className="size-4" />}
              Mettre à jour
            </Button>
          </form>
        </CardContent>
      </Card>
    </AuthLayout>
  );
}
