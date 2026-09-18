"use client";

import * as React from "react";
import Link from "next/link";
import { Loader2, Mail, Send } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { createClient } from "@/lib/supabase/client";
import { AuthLayout } from "@/components/auth/auth-layout";

export default function ForgotPasswordPage() {
  const [email, setEmail] = React.useState("");
  const [loading, setLoading] = React.useState(false);
  const [sent, setSent] = React.useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const supabase = createClient();
      const { error } = await supabase.auth.resetPasswordForEmail(email, {
        redirectTo: `${window.location.origin}/reset-password`,
      });
      if (error) throw error;
      setSent(true);
      toast.success("Email envoyé", { description: "Vérifiez votre boîte de réception." });
    } catch (err: any) {
      toast.error("Envoi impossible", { description: err.message });
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthLayout
      kicker="PARAFIKRA · RÉCUPÉRATION"
      title="Mot de passe oublié"
      subtitle="Recevez un lien sécurisé pour réinitialiser votre mot de passe."
      footer={<Link href="/login" className="font-medium text-[#073570] hover:underline">Retour à la connexion</Link>}
    >
      <Card className="border-[#e0e7f0] bg-white shadow-[0_3px_12px_#143a6408]">
        <CardContent className="p-6">
          {sent ? (
            <div className="rounded-lg border border-[#07357026] bg-[#eef3fa] p-4 text-sm">
              Lien envoyé à <strong>{email}</strong>. Cliquez sur le lien dans l&apos;email puis définissez un nouveau mot de passe.
            </div>
          ) : (
            <form onSubmit={submit} className="space-y-4">
              <div className="space-y-1.5">
                <Label className="text-xs text-muted-foreground">Email du compte</Label>
                <div className="relative">
                  <Mail className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                  <Input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="equipe@parafikra.dz" className="bg-white pl-9" />
                </div>
              </div>
              <Button type="submit" disabled={loading} className="h-11 w-full bg-[#073570] text-white hover:bg-[#144981]">
                {loading ? <Loader2 className="size-4 animate-spin" /> : <Send className="size-4" />}
                Envoyer le lien
              </Button>
            </form>
          )}
        </CardContent>
      </Card>
    </AuthLayout>
  );
}
