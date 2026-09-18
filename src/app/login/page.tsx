"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Loader2, Mail, Lock, LogIn } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { createClient } from "@/lib/supabase/client";
import { AuthLayout } from "@/components/auth/auth-layout";

export default function LoginPage() {
  return (
    <React.Suspense fallback={null}>
      <LoginForm />
    </React.Suspense>
  );
}

function NextReader({ onNext }: { onNext: (v: string) => void }) {
  const params = useSearchParams();
  const next = params.get("next") ?? "/admin";
  React.useEffect(() => onNext(next), [next, onNext]);
  return null;
}

function LoginForm() {
  const router = useRouter();
  const [next, setNext] = React.useState("/admin");
  const [email, setEmail] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [loading, setLoading] = React.useState(false);
  const onNext = React.useCallback((v: string) => setNext(v), []);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const supabase = createClient();
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) throw error;
      // Resolve role to route to the right workspace
      const res = await fetch("/api/auth/me");
      const data = await res.json().catch(() => ({}));
      const role = data?.profile?.role;
      if (!data?.profile || data?.profile?.isActive === false) {
        await supabase.auth.signOut();
        throw new Error("Compte désactivé ou sans accès équipe. Contactez l'administrateur.");
      }
      toast.success("Bienvenue", { description: data.profile.name });
      router.push(role === "confirmateur" ? "/confirmation" : next);
      router.refresh();
    } catch (err: any) {
      toast.error("Connexion impossible", { description: err.message });
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthLayout
      kicker="PARAFIKRA · CONNEXION ÉQUIPE"
      title="Bon retour 👋"
      subtitle="Connectez-vous pour accéder à votre espace de travail."
      footer={
        <>
          <Link href="/forgot-password" className="font-medium text-[#073570] hover:underline">
            Mot de passe oublié ?
          </Link>
          <span className="mx-2">·</span>
          <Link href="/" className="hover:underline">Retour à la boutique</Link>
        </>
      }
    >
      <React.Suspense fallback={null}>
        <NextReader onNext={onNext} />
      </React.Suspense>
      <Card className="border-[#e0e7f0] bg-white shadow-[0_3px_12px_#143a6408]">
        <CardContent className="p-6">
          <form onSubmit={submit} className="space-y-4">
            <div className="space-y-1.5">
              <Label className="text-xs text-muted-foreground">Email professionnel</Label>
              <div className="relative">
                <Mail className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                <Input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="equipe@parafikra.dz" className="bg-white pl-9" />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs text-muted-foreground">Mot de passe</Label>
              <div className="relative">
                <Lock className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                <Input type="password" required value={password} onChange={(e) => setPassword(e.target.value)} placeholder="••••••••" className="bg-white pl-9" />
              </div>
            </div>
            <Button type="submit" disabled={loading} className="h-11 w-full bg-[#073570] text-white hover:bg-[#144981]">
              {loading ? <Loader2 className="size-4 animate-spin" /> : <LogIn className="size-4" />}
              Se connecter
            </Button>
          </form>
        </CardContent>
      </Card>
    </AuthLayout>
  );
}
