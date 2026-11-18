"use client";

import { useId } from "react";
import type { ProductLot } from "@/lib/types";
import { formatDA } from "@/lib/format";
import { useLanguage } from "./language-provider";
import { getNewestLot } from "@/lib/lots";

export function LotSelector({
  lots,
  selectedId,
  onChange,
}: {
  lots: ProductLot[];
  selectedId: string;
  onChange: (id: string) => void;
}) {
  const { language } = useLanguage();
  const ar = language === "ar";
  const groupName = useId();
  const newestLot = getNewestLot(lots);

  const formatExpiry = (expiresAt?: string | null) => {
    if (!expiresAt) return ar ? "غير مذكور" : "non renseignée";
    const date = new Date(expiresAt);
    if (Number.isNaN(date.getTime())) return ar ? "غير مذكور" : "non renseignée";
    return date.toLocaleDateString(ar ? "ar-DZ" : "fr-DZ", { timeZone: "UTC" });
  };

  return (
    <fieldset className="mt-6 min-w-0 space-y-3">
      <legend className="mb-2 font-semibold">
        {ar ? "اختر الدفعة" : "Choisissez votre lot"}
      </legend>
      <p className="text-sm text-muted-foreground">
        {ar
          ? "لكل دفعة تاريخ صلاحية وسعر وكمية متاحة."
          : "Chaque lot possède sa date de péremption, son prix et son stock."}
      </p>
      {lots.length === 0 && (
        <p className="text-sm text-muted-foreground">
          {ar ? "لا توجد دفعة متوفرة" : "Aucun lot disponible."}
        </p>
      )}
      {lots.map((lot) => {
        const isSelected = selectedId === lot.id;
        const isNewest = newestLot?.id === lot.id && lots.length > 1;

        return (
          <label
            key={lot.id}
            className={`flex cursor-pointer items-start gap-3 rounded-xl border p-3 transition-colors ${
              isSelected
                ? "border-primary bg-primary/5"
                : "border-border hover:bg-muted/40"
            }`}
          >
            <input
              className="mt-1 shrink-0 accent-primary"
              type="radio"
              name={groupName}
              value={lot.id}
              checked={isSelected}
              onChange={() => onChange(lot.id)}
            />
            <span className="min-w-0 flex-1">
              <span className="flex flex-wrap items-center justify-between gap-2">
                <span className="block text-sm font-semibold">{lot.label}</span>
                {isNewest && (
                  <span className="inline-flex items-center rounded-full bg-primary/10 px-2 py-0.5 text-[11px] font-medium text-primary">
                    {ar ? "الأحدث" : "Plus récent"}
                  </span>
                )}
              </span>
              <span className="mt-1 block text-sm text-muted-foreground">
                {ar ? "تاريخ الصلاحية: " : "Péremption : "}
                {formatExpiry(lot.expiresAt)}
              </span>
              <span className="mt-2 flex flex-wrap justify-between gap-2 text-sm">
                <strong>{formatDA(lot.price)}</strong>
                <span>
                  {lot.quantity} {ar ? "متوفر" : "disponible(s)"}
                </span>
              </span>
            </span>
          </label>
        );
      })}
    </fieldset>
  );
}
