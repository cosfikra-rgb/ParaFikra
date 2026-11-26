"use client";

import { useEffect, useState, useCallback, useRef } from "react";
import Image from "next/image";
import {
  Check,
  ChevronRight,
  ChevronLeft,
  ChevronsUpDown,
  Truck,
  Banknote,
  MapPin,
  User,
  Phone,
  StickyNote,
  Loader2,
  PartyPopper,
  ShieldCheck,
  Copy,
  Home,
} from "lucide-react";
import { toast } from "sonner";
import type { Wilaya, Order } from "@/lib/types";
import { useCart } from "@/lib/store/cart";
import { useUI } from "@/lib/store/ui";
import { formatDA } from "@/lib/format";
import { readAttribution } from "@/components/store/attribution-capture";
import { createMetaEventId, trackMetaEvent } from "@/lib/meta/pixel";
import { markCartConverted, saveCartContact } from "@/components/store/cart-sync";
import { useLanguage } from "@/components/store/language-provider";
import {
  Dialog,
  DialogContent,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import {
  RadioGroup,
  RadioGroupItem,
} from "@/components/ui/radio-group";
import { cn } from "@/lib/utils";

interface CarrierFee {
  carrier: string;
  name: string;
  home: number;
  stopdesk: number;
}

interface FeesResponse {
  wilaya: string;
  code: number;
  fees: { home: number; stopdesk: number };
  carriers: CarrierFee[];
}

type Step = 1 | 2 | 3;

const STEPS: { num: Step; icon: typeof User }[] = [
  { num: 1, icon: MapPin },
  { num: 2, icon: Banknote },
  { num: 3, icon: Check },
];

interface ShippingOffer {
  id: string;
  name: string;
  minSubtotal: number;
  wilaya: string;
}

export function CheckoutDialog() {
  const { t, language } = useLanguage();
  const open = useUI((s) => s.checkoutOpen);
  const setOpen = useUI((s) => s.setCheckoutOpen);

  const items = useCart((s) => s.items);
  const subtotal = useCart((s) => s.subtotal());
  const clear = useCart((s) => s.clear);

  const [step, setStep] = useState<Step>(1);
  const [wilayas, setWilayas] = useState<Wilaya[]>([]);

  // Form state
  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [wilaya, setWilaya] = useState("");
  const [commune, setCommune] = useState("");
  const [address, setAddress] = useState("");
  const [notes, setNotes] = useState("");
  const [coupon, setCoupon] = useState("");
  const [couponApplied, setCouponApplied] = useState(false);
  const [couponDiscount, setCouponDiscount] = useState(0);
  const [couponChecking, setCouponChecking] = useState(false);

  // Live free-shipping offers (admin → Promos)
  const [offers, setOffers] = useState<ShippingOffer[]>([]);

  // Step 2 state
  const [fees, setFees] = useState<FeesResponse | null>(null);
  const [feesLoading, setFeesLoading] = useState(false);
  const [selectedCarrier, setSelectedCarrier] = useState<string>("");
  const [deliveryMode, setDeliveryMode] = useState<"home" | "stopdesk">("home");

  // Step 3 state
  const [submitting, setSubmitting] = useState(false);
  const [order, setOrder] = useState<Order | null>(null);
  const checkoutWasOpen = useRef(false);

  useEffect(() => {
    if (open && !checkoutWasOpen.current && items.length > 0) {
      trackMetaEvent("InitiateCheckout", {
        content_ids: items.map((item) => item.productId),
        content_type: "product",
        contents: items.map((item) => ({
          id: item.productId,
          quantity: item.quantity,
          item_price: item.price,
        })),
        num_items: items.reduce((sum, item) => sum + item.quantity, 0),
        value: subtotal,
        currency: "DZD",
      });
    }
    checkoutWasOpen.current = open;
  }, [items, open, subtotal]);

  // Remember who this cart belongs to as soon as a usable phone number is typed.
  useEffect(() => {
    const digits = customerPhone.replace(/\D/g, "");
    if (digits.length < 9) return;
    const t = setTimeout(() => saveCartContact({ name: customerName.trim() || undefined, phone: digits, wilaya: wilaya || undefined }), 800);
    return () => clearTimeout(t);
  }, [customerName, customerPhone, wilaya]);

  // Reset on close
  useEffect(() => {
    if (!open) {
      // Small delay so closing animation isn't janky
      const t = setTimeout(() => {
        if (!open) {
          setStep(1);
          setOrder(null);
          setFees(null);
          setSelectedCarrier("");
          setDeliveryMode("home");
        }
      }, 300);
      return () => clearTimeout(t);
    }
  }, [open]);

  // Fetch wilayas + shipping offers on mount
  useEffect(() => {
    if (wilayas.length === 0) {
      fetch("/api/wilayas")
        .then((r) => r.json())
        .then((d) => setWilayas(d.wilayas ?? []))
        .catch(() => {});
    }
    fetch("/api/shipping-offers")
      .then((r) => r.json())
      .then((d) => setOffers(d.offers ?? []))
      .catch(() => {});
  }, [wilayas.length]);

  const selectedWilaya = wilayas.find((w) => w.name === wilaya);
  const communes = selectedWilaya?.communes ?? [];

  // Fetch delivery fees when wilaya changes
  const fetchFees = useCallback(async () => {
    if (!wilaya) return;
    setFeesLoading(true);
    try {
      const res = await fetch("/api/delivery/fees", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ wilaya }),
      });
      const data = (await res.json()) as FeesResponse;
      setFees(data);
      // Pre-select first carrier with home option
      const first = data.carriers?.[0];
      if (first) {
        setSelectedCarrier(first.carrier);
        setDeliveryMode(first.home > 0 ? "home" : "stopdesk");
      }
    } catch {
      toast.error("Impossible de récupérer les frais de livraison");
    } finally {
      setFeesLoading(false);
    }
  }, [wilaya]);

  // Step 1 validation
  const step1Valid =
    customerName.trim().length >= 3 &&
    /^0?[5-7]\d{8}$/.test(customerPhone.replace(/\s/g, "")) &&
    wilaya &&
    commune;

  const discount = couponApplied ? couponDiscount : 0;
  // (baseShipping removed — pricing comes from the selected carrier below)
  // Free shipping if an active offer matches wilaya + subtotal
  const freeShipping = offers.some(
    (o) =>
      subtotal >= o.minSubtotal &&
      (o.wilaya === "ALL" || o.wilaya === wilaya),
  );
  // Priced by the SELECTED carrier (each company has its own grid)
  const activeCarrierFee = fees?.carriers.find((c) => c.carrier === selectedCarrier);
  const modeHome = activeCarrierFee ? activeCarrierFee.home : (fees?.fees.home ?? 0);
  const modeStopdesk = activeCarrierFee ? activeCarrierFee.stopdesk : (fees?.fees.stopdesk ?? 0);
  const shippingCost = freeShipping ? 0 : (deliveryMode === "home" ? modeHome : modeStopdesk);
  const total = Math.max(0, subtotal - discount) + shippingCost;

  const goToStep2 = async () => {
    if (!step1Valid) {
      toast.error(t("checkout.required"));
      return;
    }
    setStep(2);
    await fetchFees();
  };

  const applyCoupon = async () => {
    const code = coupon.trim();
    if (!code) return;
    setCouponChecking(true);
    try {
      const res = await fetch("/api/coupons/validate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code, subtotal }),
      });
      const data = await res.json();
      if (data.valid) {
        setCouponApplied(true);
        setCouponDiscount(data.discount);
        toast.success("Code promo appliqué", {
          description: `−${formatDA(data.discount)} sur votre commande`,
        });
      } else {
        setCouponApplied(false);
        setCouponDiscount(0);
        toast.error("Code promo invalide", { description: data.error });
      }
    } catch {
      toast.error("Vérification impossible");
    } finally {
      setCouponChecking(false);
    }
  };

  const submitOrder = async () => {
    setSubmitting(true);
    try {
      const attribution = readAttribution();
      const metaEventId = createMetaEventId("purchase");
      const body = {
        customerName,
        customerPhone: customerPhone.replace(/\s/g, ""),
        wilaya,
        commune,
        address: address.trim() || null,
        notes: notes || null,
        items: items.map((i) => ({
          productId: i.productId,
          quantity: i.quantity,
          brandName: i.brandName ?? null,
          colorName: i.colorName ?? null,
          sizeName: i.sizeName ?? null,
          customVariants: i.customVariants ?? null,
          lotId: i.lotId ?? null,
          expectedUnitPrice: i.price,
        })),
        shippingCost,
        discount,
        couponCode: couponApplied ? coupon.trim().toUpperCase() : null,
        paymentMethod: "cod",
        deliveryMode,
        carrier: selectedCarrier || null,
        utmSource: attribution.utmSource ?? "storefront",
        utmCampaign: attribution.utmCampaign ?? null,
        utmAd: attribution.utmAd ?? null,
        landingPath: attribution.landingPath ?? window.location.pathname,
        fbp: typeof document !== "undefined" ? getCookie("_fbp") : null,
        fbc: typeof document !== "undefined" ? getCookie("_fbc") : null,
        userAgent:
          typeof navigator !== "undefined" ? navigator.userAgent : null,
        metaEventId,
      };
      const res = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Erreur de commande");
      trackMetaEvent(
        "Purchase",
        {
          content_ids: items.map((item) => item.productId),
          content_type: "product",
          contents: items.map((item) => ({
            id: item.productId,
            quantity: item.quantity,
            item_price: item.price,
          })),
          num_items: items.reduce((sum, item) => sum + item.quantity, 0),
          value: Math.max(0, Number(data.order.total) - Number(data.order.shippingCost || 0)),
          currency: "DZD",
          order_id: data.order.id,
        },
        { eventId: data.metaEventId ?? metaEventId },
      );
      setOrder(data.order as Order);
      setStep(3);
      markCartConverted(data.order?.id);
      clear();
      toast.success("Commande confirmée !", {
        description: `N° ${data.order.orderNumber}`,
      });
    } catch (e: any) {
      toast.error("Échec de la commande", {
        description: e.message,
      });
    } finally {
      setSubmitting(false);
    }
  };

  const carrierLabel = (_code: string) => {
    return "Livraison standard";
  };

  return (
    <Dialog open={open} onOpenChange={(o) => !o && setOpen(false)}>
      <DialogContent
        showCloseButton
        className="max-h-[92vh] max-w-3xl gap-0 overflow-hidden rounded-2xl border-border/60 bg-background p-0"
      >
        <DialogTitle className="sr-only">Commander</DialogTitle>
        <DialogDescription className="sr-only">
          Finalisez votre commande en quelques étapes
        </DialogDescription>

        {/* Stepper header */}
        <div className="border-b border-border/60 px-5 py-4 sm:px-7">
          <div className="flex items-center justify-between">
            {STEPS.map((s, i) => {
              const isActive = step === s.num;
              const isDone = step > s.num;
              return (
                <div key={s.num} className="flex flex-1 items-center">
                  <div className="flex flex-col items-center gap-1.5">
                    <div
                      className={cn(
                        "grid size-9 place-items-center rounded-full border-2 text-sm font-semibold transition-colors",
                        isDone
                          ? "border-primary bg-primary text-primary-foreground"
                          : isActive
                            ? "border-primary bg-primary/10 text-primary"
                            : "border-border bg-background text-muted-foreground",
                      )}
                    >
                      {isDone ? <Check className="size-4" /> : s.num}
                    </div>
                    <span
                      className={cn(
                        "text-[10px] font-medium uppercase tracking-wider sm:text-xs",
                        isActive
                          ? "text-foreground"
                          : "text-muted-foreground",
                      )}
                    >
                      {s.num === 1 ? t("checkout.delivery") : s.num === 2 ? t("checkout.payment") : t("checkout.confirmation")}
                    </span>
                  </div>
                  {i < STEPS.length - 1 && (
                    <div
                      className={cn(
                        "mx-2 h-px flex-1 sm:mx-3",
                        step > s.num ? "bg-primary" : "bg-border",
                      )}
                    />
                  )}
                </div>
              );
            })}
          </div>
        </div>

        <ScrollArea className="max-h-[70vh]">
          <div className="p-5 sm:p-7">
            {/* STEP 1 — Livraison */}
            {step === 1 && (
              <div className="flex flex-col gap-5">
                <div>
                  <h2 className="font-display text-xl font-semibold text-foreground">
                    {language === "ar" ? "معلومات التوصيل" : "Coordonnées de livraison"}
                  </h2>
                  <p className="text-sm text-muted-foreground">
                    {language === "ar" ? "أدخل معلوماتك لإيصال طلبك." : "Renseignez vos informations pour livrer votre commande."}
                  </p>
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <Field
                    label={t("checkout.name")}
                    icon={User}
                    required
                  >
                    <Input
                      value={customerName}
                      onChange={(e) => setCustomerName(e.target.value)}
                      placeholder="Ex. Amina Benali"
                      className="h-11"
                    />
                  </Field>
                  <Field label={t("checkout.phone")} icon={Phone} required>
                    <Input
                      value={customerPhone}
                      onChange={(e) => setCustomerPhone(e.target.value)}
                      placeholder="Ex. 0555 12 34 56"
                      inputMode="tel"
                      className="h-11"
                    />
                  </Field>
                  <Field label={t("checkout.wilaya")} icon={MapPin} required>
                    <Select value={wilaya} onValueChange={(v) => { setWilaya(v); setCommune(""); }}>
                      <SelectTrigger className="h-11 w-full">
                        <SelectValue placeholder={t("checkout.wilaya")} />
                      </SelectTrigger>
                      <SelectContent>
                        {wilayas.map((w) => (
                          <SelectItem key={w.code} value={w.name}>
                            {w.code.toString().padStart(2, "0")} · {w.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </Field>
                  <Field label={t("checkout.commune")} required>
                    <CommunePicker
                      communes={communes}
                      value={commune}
                      onChange={setCommune}
                      disabled={!wilaya}
                    />
                  </Field>
                  <Field label={t("checkout.address")}>
                    <Input
                      value={address}
                      onChange={(e) => setAddress(e.target.value)}
                      placeholder="Rue, n°, quartier…"
                      className="h-11"
                    />
                  </Field>
                </div>

                <Field label={t("checkout.notes")} icon={StickyNote}>
                  <Textarea
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Instructions de livraison, code d'accès, horaires…"
                    rows={2}
                  />
                </Field>

                <OrderSummary
                  items={items}
                  subtotal={subtotal}
                  discount={discount}
                  coupon={coupon}
                  setCoupon={setCoupon}
                  couponApplied={couponApplied}
                  couponChecking={couponChecking}
                  applyCoupon={applyCoupon}
                  shippingCost={null}
                  total={null}
                />

                <div className="flex items-center justify-between gap-3 pt-2">
                  <Button
                    variant="ghost"
                    onClick={() => setOpen(false)}
                    className="rounded-full"
                  >
                    {t("product.back")}
                  </Button>
                  <Button
                    onClick={goToStep2}
                    disabled={!step1Valid}
                    size="lg"
                    className="h-12 gap-2 rounded-full gradient-pharma text-white shadow-pharma hover:opacity-90"
                  >
                    {t("checkout.continue")}
                    <ChevronRight className="size-4" />
                  </Button>
                </div>
              </div>
            )}

            {/* STEP 2 — Livraison & paiement */}
            {step === 2 && (
              <div className="flex flex-col gap-5">
                <div>
                  <h2 className="font-display text-xl font-semibold text-foreground">
                    {language === "ar" ? "طريقة التوصيل والدفع" : "Mode de livraison & paiement"}
                  </h2>
                  <p className="text-sm text-muted-foreground">
                    {language === "ar" ? "اختر طريقة استلام طلبك." : "Choisissez le mode de réception de votre commande."}
                  </p>
                </div>

                {/* Delivery options — only ACTIVE carriers (priced per company) */}
                {feesLoading ? (
                  <div className="grid place-items-center py-10 text-sm text-muted-foreground">
                    <Loader2 className="size-6 animate-spin text-primary" />
                    <span className="mt-2">Calcul des frais…</span>
                  </div>
                ) : fees ? (
                  fees.carriers.length === 0 ? (
                    <p className="rounded-xl border border-dz-red/30 bg-dz-red/5 p-4 text-center text-sm text-dz-red">
                      Aucun transporteur disponible pour cette wilaya pour le moment.
                    </p>
                  ) : (
                  <div className="flex flex-col gap-3">
                    {fees.carriers.length > 1 && (
                      <div className="grid grid-cols-2 gap-2">
                        {fees.carriers.map((c) => (
                          <button
                            key={c.carrier}
                            onClick={() => setSelectedCarrier(c.carrier)}
                            className={cn(
                              "rounded-xl border-2 px-3 py-2.5 text-left text-xs font-medium transition-colors",
                              selectedCarrier === c.carrier
                                ? "border-primary bg-primary/5 text-foreground"
                                : "border-border/70 text-muted-foreground hover:border-primary/40",
                            )}
                          >
                            <Truck className="mb-1 size-4" />
                            {c.name}
                          </button>
                        ))}
                      </div>
                    )}
                    <div className="rounded-2xl border border-primary bg-primary/5 p-4">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-3">
                          <div className="grid size-10 place-items-center rounded-xl gradient-pharma text-white">
                            <Truck className="size-5" />
                          </div>
                          <div>
                            <p className="font-display text-base font-semibold text-foreground">
                              {fees.carriers.find((c) => c.carrier === selectedCarrier)?.name ?? "Livraison standard"}
                            </p>
                            <p className="text-xs text-muted-foreground">
                              24-72h · partout en Algérie
                            </p>
                          </div>
                        </div>
                      </div>

                      <div className="mt-3 grid grid-cols-2 gap-2">
                        <DeliveryModeOption
                          mode="home"
                          label={language === "ar" ? "إلى المنزل" : "À domicile"}
                          price={freeShipping ? 0 : modeHome}
                          selected={deliveryMode === "home"}
                          onSelect={() => setDeliveryMode("home")}
                        />
                        <DeliveryModeOption
                          mode="stopdesk"
                          label={language === "ar" ? "مكتب التوصيل" : "Stop desk"}
                          price={freeShipping ? 0 : modeStopdesk}
                          selected={deliveryMode === "stopdesk"}
                          onSelect={() => setDeliveryMode("stopdesk")}
                        />
                      </div>
                      {freeShipping && (
                        <p className="mt-2 rounded-lg border border-primary/30 bg-primary/5 p-2 text-center text-xs font-medium text-primary">
                          🎉 Livraison offerte grâce à une offre en cours
                        </p>
                      )}
                    </div>
                  </div>
                  ))
                : (
                  <p className="text-sm text-muted-foreground">
                    Sélectionnez une wilaya à l&apos;étape précédente.
                  </p>
                )}

                {/* Payment method */}
                <div className="rounded-2xl border border-border/70 p-4">
                  <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                    {t("checkout.payment")}
                  </p>
                  <div className="flex items-center gap-3 rounded-xl border-2 border-primary bg-primary/5 p-3">
                    <Banknote className="size-5 text-primary" />
                    <div className="flex-1">
                      <p className="text-sm font-medium text-foreground">
                        {t("checkout.cod")}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {t("checkout.codHint")}
                      </p>
                    </div>
                    <Check className="size-5 text-primary" />
                  </div>
                </div>

                <OrderSummary
                  items={items}
                  subtotal={subtotal}
                  discount={discount}
                  coupon={coupon}
                  setCoupon={setCoupon}
                  couponApplied={couponApplied}
                  couponChecking={couponChecking}
                  applyCoupon={applyCoupon}
                  shippingCost={shippingCost}
                  total={total}
                />

                <div className="flex items-center justify-between gap-3 pt-2">
                  <Button
                    variant="ghost"
                    onClick={() => setStep(1)}
                    className="rounded-full"
                  >
                    <ChevronLeft className="size-4" />
                    {t("checkout.back")}
                  </Button>
                  <Button
                    onClick={submitOrder}
                    disabled={submitting || !selectedCarrier}
                    size="lg"
                    className="h-12 gap-2 rounded-full gradient-pharma text-white shadow-pharma hover:opacity-90"
                  >
                    {submitting ? (
                      <Loader2 className="size-4 animate-spin" />
                    ) : (
                      <ShieldCheck className="size-4" />
                    )}
                    {submitting ? (language === "ar" ? "جارٍ المعالجة…" : "Traitement…") : `${t("checkout.order")} · ${formatDA(total)}`}
                  </Button>
                </div>
              </div>
            )}

            {/* STEP 3 — Confirmation */}
            {step === 3 && order && (
              <div className="flex flex-col items-center gap-5 py-6 text-center">
                <div className="grid size-20 place-items-center rounded-full bg-primary/10 text-primary">
                  <PartyPopper className="size-10" />
                </div>
                <div>
                  <h2 className="font-display text-2xl font-semibold text-foreground sm:text-3xl">
                    {t("checkout.thanks")}
                  </h2>
                  <p className="mt-2 max-w-md text-sm text-muted-foreground">
                    {t("checkout.thanksBody")}
                  </p>
                </div>

                <div className="w-full max-w-sm rounded-2xl border border-border/70 bg-muted/30 p-5">
                  <p className="text-xs uppercase tracking-wider text-muted-foreground">
                    Numéro de commande
                  </p>
                  <div className="mt-1 flex items-center justify-center gap-2">
                    <span className="font-display text-xl font-semibold text-foreground">
                      {order.orderNumber}
                    </span>
                    <button
                      onClick={() => {
                        navigator.clipboard?.writeText(order.orderNumber);
                        toast.success("Numéro copié");
                      }}
                      className="rounded-md p-1 text-muted-foreground hover:bg-accent hover:text-foreground"
                      aria-label="Copier le numéro"
                    >
                      <Copy className="size-4" />
                    </button>
                  </div>
                  <Separator className="my-4" />
                  <dl className="space-y-2 text-sm">
                    <div className="flex justify-between">
                      <dt className="text-muted-foreground">Transporteur</dt>
                      <dd className="font-medium text-foreground">
                        {carrierLabel(order.carrier ?? "")}
                      </dd>
                    </div>
                    <div className="flex justify-between">
                      <dt className="text-muted-foreground">Wilaya</dt>
                      <dd className="font-medium text-foreground">{order.wilaya}</dd>
                    </div>
                    <div className="flex justify-between">
                      <dt className="text-muted-foreground">Total</dt>
                      <dd className="font-display text-base font-semibold text-foreground">
                        {formatDA(order.total)}
                      </dd>
                    </div>
                  </dl>
                </div>

                <p className="flex items-center gap-2 text-xs text-muted-foreground">
                  <Phone className="size-3.5 text-primary" />
                  Vous recevrez un SMS avec le suivi de votre commande sous 24h.
                </p>

                <Button
                  onClick={() => setOpen(false)}
                  size="lg"
                  className="mt-2 h-12 gap-2 rounded-full gradient-pharma text-white shadow-pharma hover:opacity-90"
                >
                  <Home className="size-4" />
                  {t("product.back")}
                </Button>
              </div>
            )}
          </div>
        </ScrollArea>
      </DialogContent>
    </Dialog>
  );
}

/* ---------------- Helpers ---------------- */

function getCookie(name: string): string | null {
  if (typeof document === "undefined") return null;
  const match = document.cookie.match(
    new RegExp("(?:^|; )" + name.replace(/([.$?*|{}()[\]\\/+^])/g, "\\$1") + "=([^;]*)"),
  );
  return match ? decodeURIComponent(match[1]) : null;
}

function Field({
  label,
  icon: Icon,
  required,
  children,
}: {
  label: string;
  icon?: typeof User;
  required?: boolean;
  children: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <Label className="flex items-center gap-1.5 text-xs font-medium text-foreground">
        {Icon && <Icon className="size-3.5 text-muted-foreground" />}
        {label}
        {required && <span className="text-dz-red">*</span>}
      </Label>
      {children}
    </div>
  );
}

/** Searchable commune picker — 1541 baladiyate need filtering, not a plain list. */
function CommunePicker({
  communes,
  value,
  onChange,
  disabled,
}: {
  communes: string[];
  value: string;
  onChange: (v: string) => void;
  disabled?: boolean;
}) {
  const [open, setOpen] = useState(false);
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          variant="outline"
          role="combobox"
          aria-expanded={open}
          disabled={disabled}
          className="h-11 w-full justify-between font-normal"
        >
          <span className="truncate">
            {value ||
              (disabled
                ? "Sélectionnez une wilaya"
                : `Choisir une commune (${communes.length})`)}
          </span>
          <ChevronsUpDown className="ml-2 size-4 shrink-0 opacity-50" />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-[--radix-popover-trigger-width] p-0" align="start">
        <Command>
          <CommandInput placeholder="Rechercher une commune…" />
          <CommandList>
            <CommandEmpty>Aucune commune trouvée.</CommandEmpty>
            <CommandGroup>
              {communes.map((c) => (
                <CommandItem
                  key={c}
                  value={c}
                  onSelect={() => {
                    onChange(c);
                    setOpen(false);
                  }}
                >
                  <Check className={cn("mr-2 size-4", value === c ? "opacity-100" : "opacity-0")} />
                  {c}
                </CommandItem>
              ))}
            </CommandGroup>
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}

function DeliveryModeOption({
  label,
  price,
  selected,
  onSelect,
}: {
  mode: "home" | "stopdesk";
  label: string;
  price: number;
  selected: boolean;
  onSelect: () => void;
}) {
  return (
    <button
      onClick={onSelect}
      className={cn(
        "flex items-center justify-between rounded-xl border-2 px-3 py-2.5 text-left transition-colors",
        selected
          ? "border-primary bg-primary/5"
          : "border-border/70 hover:border-primary/40",
      )}
    >
      <span className="text-xs font-medium text-foreground">{label}</span>
      <span className="font-display text-sm font-semibold text-foreground">
        {price > 0 ? formatDA(price) : "Offerte 🎉"}
      </span>
    </button>
  );
}

function OrderSummary({
  items,
  subtotal,
  discount,
  coupon,
  setCoupon,
  couponApplied,
  couponChecking,
  applyCoupon,
  shippingCost,
  total,
}: {
  items: ReturnType<typeof useCart.getState>["items"];
  subtotal: number;
  discount: number;
  coupon: string;
  setCoupon: (v: string) => void;
  couponApplied: boolean;
  couponChecking: boolean;
  applyCoupon: () => void;
  shippingCost: number | null;
  total: number | null;
}) {
  const { t } = useLanguage();
  return (
    <div className="rounded-2xl border border-border/70 bg-muted/30 p-4">
      <p className="mb-3 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
        {t("checkout.summary")}
      </p>
      <ScrollArea className={cn(items.length > 3 ? "max-h-40" : "")}>
        <ul className="space-y-2">
          {items.map((i) => (
            <li
              key={`${i.productId}-${i.lotId ?? ""}-${i.brandName ?? ""}-${i.colorName ?? ""}-${i.sizeName ?? ""}-${JSON.stringify(i.customVariants ?? {})}`}
              className="flex items-center gap-3"
            >
              <div className="relative size-11 shrink-0 overflow-hidden rounded-lg bg-background">
                {i.image && (
                  <Image
                    src={i.image}
                    alt={i.name}
                    fill
                    sizes="44px"
                    className="object-cover"
                  />
                )}
                <span className="absolute -right-1 -top-1 grid size-4 min-w-4 place-items-center rounded-full bg-foreground px-1 text-[10px] font-bold text-background">
                  {i.quantity}
                </span>
              </div>
              <span className="line-clamp-1 flex-1 text-sm text-foreground">
                {i.name}
                {i.brandName && <span className="text-muted-foreground"> · {i.brandName}</span>}
                {i.colorName && (
                  <span className="text-muted-foreground"> · {i.colorName}</span>
                )}
                {i.sizeName && <span className="text-muted-foreground"> · Taille {i.sizeName}</span>}
                {i.lotLabel && <span className="block text-muted-foreground">{i.lotLabel} · {i.lotExpiresAt?.slice(0, 10) ?? "Date non renseignée"}</span>}
                {i.customVariants && Object.entries(i.customVariants).map(([group, option]) => <span key={group} className="text-muted-foreground"> · {group}: {option}</span>)}
              </span>
              <span className="text-sm font-medium text-foreground">
                {formatDA(i.price * i.quantity)}
              </span>
            </li>
          ))}
        </ul>
      </ScrollArea>

      {/* Coupon */}
      <div className="mt-3 flex gap-2">
        <Input
          value={coupon}
          onChange={(e) => setCoupon(e.target.value.toUpperCase())}
          placeholder={t("checkout.coupon")}
          disabled={couponApplied}
          className="h-9 rounded-lg text-sm uppercase"
        />
        <Button
          variant="outline"
          size="sm"
          onClick={applyCoupon}
          disabled={couponApplied || couponChecking || !coupon.trim()}
          className="h-9 rounded-lg border-primary/30 px-4 text-primary hover:bg-primary hover:text-primary-foreground"
        >
          {couponApplied ? (
            <>
              <Check className="size-4" /> Appliqué
            </>
          ) : couponChecking ? (
            "Vérification…"
          ) : (
            t("checkout.apply")
          )}
        </Button>
      </div>

      <Separator className="my-3" />
      <div className="space-y-1.5 text-sm">
        <div className="flex justify-between text-muted-foreground">
          <span>Sous-total</span>
          <span className="text-foreground">{formatDA(subtotal)}</span>
        </div>
        {discount > 0 && (
          <div className="flex justify-between text-dz-red">
            <span>Remise {coupon.trim().toUpperCase()}</span>
            <span>−{formatDA(discount)}</span>
          </div>
        )}
        <div className="flex justify-between text-muted-foreground">
          <span>Livraison</span>
          <span className="text-foreground">
            {shippingCost == null
              ? "Calculée à l'étape suivante"
              : shippingCost > 0
                ? formatDA(shippingCost)
                : "Offerte"}
          </span>
        </div>
        {total != null && (
          <>
            <Separator className="my-2" />
            <div className="flex items-center justify-between">
              <span className="font-medium text-foreground">Total</span>
              <span className="font-display text-lg font-semibold text-foreground">
                {formatDA(total)}
              </span>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
