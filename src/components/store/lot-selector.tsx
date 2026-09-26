"use client";
import type { ProductLot } from "@/lib/types";
import { formatDA } from "@/lib/format";
import { useLanguage } from "./language-provider";

export function LotSelector({ lots, selectedId, onChange }: { lots: ProductLot[]; selectedId: string; onChange: (id: string) => void }) {
  const { language } = useLanguage();
  const ar = language === "ar";
  return <fieldset className="mt-6 min-w-0 space-y-3">
    <legend className="mb-2 font-semibold">{ar ? "اختر الدفعة" : "Choisissez votre lot"}</legend>
    <p className="text-sm text-muted-foreground">{ar ? "لكل دفعة تاريخ صلاحية وسعر وكمية متاحة." : "Chaque lot possède sa date de péremption, son prix et son stock."}</p>
    {lots.length === 0 && <p className="text-sm">{ar ? "لا توجد دفعة متوفرة" : "Aucun lot disponible."}</p>}
    {lots.map(lot => <label key={lot.id} className={`flex cursor-pointer items-start gap-3 rounded-xl border p-3 ${selectedId === lot.id ? "border-primary bg-primary/5" : "border-border"}`}>
      <input className="mt-1 shrink-0 accent-primary" type="radio" name="product-lot" value={lot.id} checked={selectedId === lot.id} onChange={() => onChange(lot.id)} />
      <span className="min-w-0 flex-1"><span className="block text-sm font-semibold">{lot.label}</span>
        <span className="mt-1 block text-sm text-muted-foreground">{ar ? "تاريخ الصلاحية: " : "Péremption : "}{lot.expiresAt ? new Date(lot.expiresAt).toLocaleDateString(ar ? "ar-DZ" : "fr-DZ", { timeZone: "UTC" }) : ar ? "غير مذكور" : "non renseignée"}</span>
        <span className="mt-2 flex flex-wrap justify-between gap-2 text-sm"><strong>{formatDA(lot.price)}</strong><span>{lot.quantity} {ar ? "متوفر" : "disponible(s)"}</span></span>
      </span>
    </label>)}
  </fieldset>;
}
