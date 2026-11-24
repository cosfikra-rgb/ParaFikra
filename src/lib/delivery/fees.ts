import type { Prisma } from "@prisma/client";
import { getDeliveryFee, findWilaya } from "@/lib/data/wilayas";
import { carriers } from "@/lib/delivery/carriers";
import { db } from "@/lib/db";

type Client = Pick<Prisma.TransactionClient, "carrierSetting" | "carrierFee">;

/** Home/stopdesk fees per ACTIVE carrier for a wilaya.
 *  Priority per carrier: custom per-wilaya matrix → flat price → base table.
 *  Single source of truth for /api/delivery/fees AND order creation. */
export async function computeCarrierFees(wilaya: string, client: Client = db) {
  const w = findWilaya(wilaya);
  const code = w?.code ?? 16;
  const base = getDeliveryFee(code);

  const [settings, matrix] = await Promise.all([
    client.carrierSetting.findMany().catch(() => []),
    client.carrierFee.findMany({ where: { wilayaCode: code } }).catch(() => []),
  ]);
  const settingOf = (c: string) =>
    (settings as any[]).find((s) => s.carrier === c) ?? { active: true, useCustom: false };

  const list = Object.values(carriers).filter((c) => settingOf(c.code).active !== false);
  const perCarrier = list.map((c) => {
    const s = settingOf(c.code);
    const custom = s.useCustom && (matrix as any[]).find((f) => f.carrier === c.code);
    const source: "custom" | "flat" | "base" = custom
      ? "custom"
      : s.flatHome != null || s.flatStopdesk != null
        ? "flat"
        : "base";
    const home = custom ? custom.home : (s.flatHome ?? base.home);
    const stopdesk = custom ? custom.stopdesk : (s.flatStopdesk ?? base.stopdesk);
    return { carrier: c.code, name: c.name, home, stopdesk, source };
  });

  return { code, fees: base, carriers: perCarrier };
}

/** Server-side shipping price — mirrors the checkout dialog exactly. */
export async function shippingFor(
  wilaya: string,
  carrier: string | null | undefined,
  mode: "home" | "stopdesk",
  client: Client = db,
) {
  const { fees, carriers: list } = await computeCarrierFees(wilaya, client);
  const c = list.find((x) => x.carrier === carrier);
  return Number((c ? c[mode] : fees[mode]) ?? 0) || 0;
}
