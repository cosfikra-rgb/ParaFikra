"use client";

import { FormEvent, useState } from "react";
import { ArrowUpRight, Loader2, Mail } from "lucide-react";
import { useLanguage } from "@/components/store/language-provider";

export function AffiliateSignup() {
  const { t } = useLanguage();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [website, setWebsite] = useState("");
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setLoading(true);
    setMessage(null);
    try {
      const response = await fetch("/api/affiliates", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, email, website }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error);
      setEmail("");
      setName("");
      setMessage({ ok: true, text: t("affiliate.success") });
    } catch {
      setMessage({ ok: false, text: t("affiliate.error") });
    } finally {
      setLoading(false);
    }
  };

  return (
    <section className="pf-affiliate-signup">
      <div>
        <span className="pf-eyebrow"><Mail className="size-4" /> {t("affiliate.eyebrow")}</span>
        <h2>{t("affiliate.title")}</h2>
        <p>{t("affiliate.body")}</p>
      </div>
      <form onSubmit={submit}>
        <input className="pf-affiliate-honeypot" tabIndex={-1} autoComplete="off" value={website} onChange={(event) => setWebsite(event.target.value)} aria-hidden="true" />
        <input value={name} onChange={(event) => setName(event.target.value)} placeholder={t("affiliate.name")} maxLength={100} />
        <div className="pf-affiliate-email-row">
          <input type="email" required value={email} onChange={(event) => setEmail(event.target.value)} placeholder={t("affiliate.email")} />
          <button disabled={loading} aria-label={t("affiliate.submit")}>
            {loading ? <Loader2 className="size-5 animate-spin" /> : <ArrowUpRight className="size-5" />}
          </button>
        </div>
        {message && <p className={message.ok ? "text-emerald-700" : "text-red-600"}>{message.text}</p>}
      </form>
    </section>
  );
}
