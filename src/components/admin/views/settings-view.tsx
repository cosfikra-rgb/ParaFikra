"use client";

import * as React from "react";
import {
  User,
  KeyRound,
  Megaphone,
  Save,
  Truck,
  CheckCircle2,
  AlertCircle,
  Loader2,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Separator } from "@/components/ui/separator";
import { toast } from "sonner";
import { CarrierInfo } from "@/lib/types";
import { api } from "@/components/admin/lib";
import { StorefrontSettingsCard } from "@/components/admin/views/storefront-settings-card";
import { StorefrontCarouselsCard } from "@/components/admin/views/storefront-carousels-card";
import { MailerSettingsCard } from "@/components/admin/views/mailer-settings-card";

interface MetaStatus {
  meta: {
    connected: boolean;
    source?: string;
    adAccountId: string | null;
    pixelId: string | null;
    lastCheck?: string | null;
    lastError?: string | null;
    connections?: { id: string; name: string; adAccountId: string; pixelId: string | null; isActive: boolean; lastCheck: string | null; lastError: string | null }[];
  };
  carriers: (CarrierInfo & { source?: string })[];
}

import { useAuth } from "@/components/auth/auth-provider";

export function SettingsView() {
  const { profile: staff } = useAuth();
  const [status, setStatus] = React.useState<MetaStatus | null>(null);
  const [loading, setLoading] = React.useState(true);

  const [profile, setProfile] = React.useState({
    name: staff?.name ?? "Admin ParaFikra",
    email: staff?.email ?? "",
  });
  const [profileStaffId, setProfileStaffId] = React.useState(staff?.id);
  if (staff && staff.id !== profileStaffId) {
    setProfileStaffId(staff.id);
    setProfile({ name: staff.name, email: staff.email });
  }

  const [meta, setMeta] = React.useState({
    accessToken: "",
    adAccountId: "",
    pixelId: "",
    appId: "",
    appSecret: "",
  });

  const [carriers, setCarriers] = React.useState({
    yalidineApiId: "",
    yalidineApiToken: "",
    zrexpressToken: "",
  });

  const [savingProfile, setSavingProfile] = React.useState(false);
  const [savingMeta, setSavingMeta] = React.useState(false);
  const [savingCarriers, setSavingCarriers] = React.useState(false);

  const refreshStatus = React.useCallback(async () => {
    try {
      const s = await api<MetaStatus>("/api/meta/status");
      setStatus(s);
    } catch (e: any) {
      toast.error("Erreur chargement statut", { description: e.message });
    }
  }, []);

  React.useEffect(() => {
    let alive = true;
    api<MetaStatus>("/api/meta/status")
      .then((result) => {
        if (alive) setStatus(result);
      })
      .catch((e: any) => {
        if (alive) toast.error("Erreur chargement statut", { description: e.message });
      })
      .finally(() => {
        if (alive) setLoading(false);
      });
    return () => {
      alive = false;
    };
  }, []);

  const saveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingProfile(true);
    try {
      const supabase = (await import("@/lib/supabase/client")).createClient();
      const { error } = await supabase.auth.updateUser({
        data: { name: profile.name },
      });
      if (error) throw error;
      // Mirror to Prisma profile via team endpoint (self update not allowed → update display only)
      toast.success("Profil mis à jour", {
        description: "Le nom sera visible après reconnexion.",
      });
    } catch (err: any) {
      toast.error("Échec", { description: err.message });
    } finally {
      setSavingProfile(false);
    }
  };

  const saveMeta = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!meta.accessToken || !meta.adAccountId || !meta.pixelId) {
      toast.error("Access Token, Ad Account ID et Pixel ID requis");
      return;
    }
    setSavingMeta(true);
    try {
      // REAL verification: live Graph API call, persisted only if Meta accepts it
      const r = await api<{ connection: any; accountName?: string }>("/api/meta/connect", {
        method: "POST",
        body: JSON.stringify(meta),
      });
      toast.success("Meta connecté (vérifié en direct)", {
        description: `Compte: ${r.accountName ?? meta.adAccountId}`,
      });
      setMeta((m) => ({ ...m, accessToken: "", appSecret: "" }));
      refreshStatus();
    } catch (err: any) {
      toast.error("Connexion Meta refusée", { description: err.message });
    } finally {
      setSavingMeta(false);
    }
  };

  const saveCarriers = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingCarriers(true);
    try {
      const jobs: Promise<any>[] = [];
      if (carriers.zrexpressToken) {
        jobs.push(
          api("/api/delivery/config", {
            method: "POST",
            body: JSON.stringify({ carrier: "zrexpress", apiToken: carriers.zrexpressToken }),
          }),
        );
      }
      if (carriers.yalidineApiId && carriers.yalidineApiToken) {
        jobs.push(
          api("/api/delivery/config", {
            method: "POST",
            body: JSON.stringify({
              carrier: "yalidine",
              apiId: carriers.yalidineApiId,
              apiToken: carriers.yalidineApiToken,
            }),
          }),
        );
      }
      if (!jobs.length) {
        toast.error("Renseignez au moins un transporteur");
        return;
      }
      await Promise.all(jobs);
      toast.success("Transporteurs vérifiés et activés (appel API réel)");
      setCarriers({ yalidineApiId: "", yalidineApiToken: "", zrexpressToken: "" });
      refreshStatus();
    } catch (err: any) {
      toast.error("Transporteur refusé", { description: err.message });
    } finally {
      setSavingCarriers(false);
    }
  };

  if (loading) {
    return (
      <div className="grid gap-4 lg:grid-cols-2">
        {Array.from({ length: 3 }).map((_, i) => (
          <Skeleton key={i} className="h-64 rounded-xl" />
        ))}
      </div>
    );
  }

  return (
    <div className="grid gap-5 lg:grid-cols-2">
      {/* Carrousels d'accueil — placé en premier pour visibilité immédiate */}
      <StorefrontCarouselsCard />

      {/* Admin profile */}
      <Card className="glass gap-0 border-border/60 p-0">
        <CardHeader className="flex-row items-center gap-3 border-b border-border/60 p-5">
          <div className="flex size-10 items-center justify-center rounded-xl bg-primary/10 text-primary">
            <User className="size-5" />
          </div>
          <div>
            <CardTitle className="font-display text-base">Profil administrateur</CardTitle>
            <CardDescription className="text-xs">
              Vos informations de connexion
            </CardDescription>
          </div>
        </CardHeader>
        <CardContent className="p-5">
          <form onSubmit={saveProfile} className="space-y-4">
            <div className="space-y-1.5">
              <Label className="text-xs text-muted-foreground">Nom complet</Label>
              <Input
                value={profile.name}
                onChange={(e) =>
                  setProfile((p) => ({ ...p, name: e.target.value }))
                }
                className="bg-background/60"
              />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs text-muted-foreground">Email</Label>
              <Input
                type="email"
                value={profile.email}
                onChange={(e) =>
                  setProfile((p) => ({ ...p, email: e.target.value }))
                }
                className="bg-background/60"
              />
            </div>
            <Button
              type="submit"
              disabled={savingProfile}
              className="bg-primary text-primary-foreground hover:bg-primary/90"
            >
              {savingProfile ? (
                <Loader2 className="size-4 animate-spin" />
              ) : (
                <Save className="size-4" />
              )}
              Enregistrer
            </Button>
          </form>
        </CardContent>
      </Card>

      {/* Meta connection */}
      <Card className="glass gap-0 border-border/60 p-0">
        <CardHeader className="flex-row items-center gap-3 border-b border-border/60 p-5">
          <div className="flex size-10 items-center justify-center rounded-xl bg-sky-500/10 text-sky-300">
            <Megaphone className="size-5" />
          </div>
          <div className="flex-1">
            <CardTitle className="font-display text-base">Connexion Meta</CardTitle>
            <CardDescription className="text-xs">
              Pixel navigateur · Conversions API
            </CardDescription>
          </div>
          {status?.meta?.connected ? (
            <Badge variant="outline" className="border-primary/30 bg-primary/10 text-primary">
              <CheckCircle2 className="size-3" /> Connecté
            </Badge>
          ) : (
            <Badge variant="outline" className="border-amber-500/30 bg-amber-500/10 text-amber-300">
              <AlertCircle className="size-3" /> Démo
            </Badge>
          )}
        </CardHeader>
        <CardContent className="p-5">
          <form onSubmit={saveMeta} className="space-y-3">
            <div className="space-y-1.5">
              <Label className="text-xs text-muted-foreground">Access Token</Label>
              <Input
                type="password"
                value={meta.accessToken}
                onChange={(e) =>
                  setMeta((m) => ({ ...m, accessToken: e.target.value }))
                }
                placeholder="EAAG…"
                className="bg-background/60 font-mono text-xs"
              />
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label className="text-xs text-muted-foreground">Ad Account ID</Label>
                <Input
                  value={meta.adAccountId}
                  onChange={(e) =>
                    setMeta((m) => ({ ...m, adAccountId: e.target.value }))
                  }
                  placeholder="act_1234567890"
                  className="bg-background/60 font-mono text-xs"
                />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs text-muted-foreground">Pixel / Dataset ID *</Label>
                <Input
                  value={meta.pixelId}
                  onChange={(e) =>
                    setMeta((m) => ({ ...m, pixelId: e.target.value }))
                  }
                  placeholder="123456789012345"
                  className="bg-background/60 font-mono text-xs"
                  required
                />
              </div>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label className="text-xs text-muted-foreground">App ID</Label>
                <Input
                  value={meta.appId}
                  onChange={(e) =>
                    setMeta((m) => ({ ...m, appId: e.target.value }))
                  }
                  placeholder="1234567890123456"
                  className="bg-background/60 font-mono text-xs"
                />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs text-muted-foreground">App Secret</Label>
                <Input
                  type="password"
                  value={meta.appSecret}
                  onChange={(e) =>
                    setMeta((m) => ({ ...m, appSecret: e.target.value }))
                  }
                  placeholder="••••••••••••••••"
                  className="bg-background/60 font-mono text-xs"
                />
              </div>
            </div>
            <Button
              type="submit"
              disabled={savingMeta}
              className="bg-primary text-primary-foreground hover:bg-primary/90"
            >
              {savingMeta ? (
                <Loader2 className="size-4 animate-spin" />
              ) : (
                <Megaphone className="size-4" />
              )}
              Connecter Meta
            </Button>
          </form>
        </CardContent>
      </Card>

      {/* Carrier API keys */}
      <Card className="glass gap-0 border-border/60 p-0 lg:col-span-2">
        <CardHeader className="flex-row items-center gap-3 border-b border-border/60 p-5">
          <div className="flex size-10 items-center justify-center rounded-xl bg-primary/10 text-primary">
            <Truck className="size-5" />
          </div>
          <div className="flex-1">
            <CardTitle className="font-display text-base">
              Clés API transporteurs
            </CardTitle>
            <CardDescription className="text-xs">
              Yalidine & ZR Express — pour création & suivi de colis
            </CardDescription>
          </div>
        </CardHeader>
        <CardContent className="p-5">
          <form onSubmit={saveCarriers} className="space-y-6">
            <div>
              <div className="mb-3 flex items-center gap-2">
                <div className="size-2 rounded-full bg-primary" />
                <h4 className="text-sm font-semibold text-foreground">
                  Yalidine
                </h4>
                {status?.carriers?.find((c) => c.code === "yalidine")?.connected ? (
                  <Badge variant="outline" className="border-primary/30 bg-primary/10 text-primary text-[10px]">
                    Connecté
                  </Badge>
                ) : (
                  <Badge variant="outline" className="border-amber-500/30 bg-amber-500/10 text-amber-300 text-[10px]">
                    Démo
                  </Badge>
                )}
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label className="text-xs text-muted-foreground">API ID</Label>
                  <Input
                    value={carriers.yalidineApiId}
                    onChange={(e) =>
                      setCarriers((c) => ({
                        ...c,
                        yalidineApiId: e.target.value,
                      }))
                    }
                    placeholder="12345"
                    className="bg-background/60 font-mono text-xs"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs text-muted-foreground">API Token</Label>
                  <Input
                    type="password"
                    value={carriers.yalidineApiToken}
                    onChange={(e) =>
                      setCarriers((c) => ({
                        ...c,
                        yalidineApiToken: e.target.value,
                      }))
                    }
                    placeholder="••••••••"
                    className="bg-background/60 font-mono text-xs"
                  />
                </div>
              </div>
            </div>
            <Separator className="bg-border/60" />
            <div>
              <div className="mb-3 flex items-center gap-2">
                <div className="size-2 rounded-full bg-dz-red" />
                <h4 className="text-sm font-semibold text-foreground">
                  ZR Express (Procolis)
                </h4>
                {status?.carriers?.find((c) => c.code === "zrexpress")?.connected ? (
                  <Badge variant="outline" className="border-primary/30 bg-primary/10 text-primary text-[10px]">
                    Connecté
                  </Badge>
                ) : (
                  <Badge variant="outline" className="border-amber-500/30 bg-amber-500/10 text-amber-300 text-[10px]">
                    Démo
                  </Badge>
                )}
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1.5 sm:col-span-2">
                  <Label className="text-xs text-muted-foreground">API Token</Label>
                  <Input
                    type="password"
                    value={carriers.zrexpressToken}
                    onChange={(e) =>
                      setCarriers((c) => ({
                        ...c,
                        zrexpressToken: e.target.value,
                      }))
                    }
                    placeholder="••••••••"
                    className="bg-background/60 font-mono text-xs"
                  />
                </div>
              </div>
            </div>
            <div className="flex items-center justify-between gap-3 rounded-lg border border-border/60 bg-card/40 p-3">
              <p className="text-xs text-muted-foreground">
                <KeyRound className="mr-1 inline size-3" />
                Connexion vérifiée en direct via l&apos;API du transporteur. Seul un admin peut gérer ces clés.
              </p>
              <Button
                type="submit"
                disabled={savingCarriers}
                className="bg-primary text-primary-foreground hover:bg-primary/90"
              >
                {savingCarriers ? (
                  <Loader2 className="size-4 animate-spin" />
                ) : (
                  <Save className="size-4" />
                )}
                Enregistrer
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
      <StorefrontSettingsCard />
      <MailerSettingsCard />
    </div>
  );
}
