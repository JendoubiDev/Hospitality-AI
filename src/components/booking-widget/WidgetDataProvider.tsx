"use client";

import { createContext, useContext, useState, useEffect, type ReactNode } from "react";
import type { LateCheckinTier } from "@/lib/types/late-checkin";
import type { Locale } from "@/lib/i18n/translations";
import type { CityTaxConfig } from "@/lib/pricing/city-tax";
import { BrandStyleOverride } from "@/components/BrandStyleOverride";
import { type BookingCurrency, normalizeCurrency } from "@/lib/currency";

const SUPPORTED_LOCALES: readonly Locale[] = ["en", "it", "de", "fr"] as const;

function asLocale(v: unknown): Locale | null {
  if (typeof v !== "string") return null;
  return (SUPPORTED_LOCALES as readonly string[]).includes(v) ? (v as Locale) : null;
}

export interface WidgetRoom {
  id: string;
  name: string;
  emoji: string | null;
  type: string;
  price: number;
  max_guests: number;
  size_sqm: number | null;
  amenities: string[];
  photos: string[];
  description: string | null;
  pricePerNight: number;
  // Model C tiered pricing — all nullable when host hasn't opted in.
  base_guests: number | null;
  extra_adult_fee: number | null;
  child_fee: number | null;
  child_free_under_age: number | null;
  weekend_price: number | null;
  weekend_days: number[] | null;
  ratePeriods: Array<{
    id: string;
    start_date: string;
    end_date: string;
    nightly_price: number;
    weekend_price: number | null;
    recurring_yearly: boolean;
  }> | null;
  unit_kind: "room" | "unit";
  bedrooms: number | null;
  bathrooms: number | null;
}

export interface WidgetExtra {
  id: string;
  name: string;
  icon: string | null;
  price: number;
  unit: "person/night" | "night" | "one-way" | "flat";
}

interface CancellationPolicy {
  type: string;
  preset?: string;
  label: string;
  description: string;
  hours: number;
  refundable: boolean;
  tiers?: Array<{ days_before_checkin: number; refund_percent: number }>;
  custom_text?: string | null;
}

interface PaymentPolicy {
  type: "full" | "deposit_pct" | "deposit_fixed";
  deposit_amount: number;
  balance_due_days_before_checkin: number;
  description?: string | null;
}

interface WidgetDataContextType {
  extras: WidgetExtra[];
  rooms: WidgetRoom[];
  lowestPrice: number;
  loading: boolean;
  propertyId: string | undefined;
  propertyName: string;
  cancellationPolicy: CancellationPolicy | null;
  paymentPolicy: PaymentPolicy | null;
  allowPayAtProperty: boolean;
  allowBankTransfer: boolean;
  stripeChargesEnabled: boolean;
  hasAnyPaymentChannel: boolean;
  propertyLoadFailed: boolean;
  unavailableDates: Set<string>;
  /** Map of YYYY-MM-DD → lowest per-night quote. Powers the per-day price
   *  badge on the booking calendar (Airbnb-style). Empty when availability
   *  hasn't loaded or the property has no rooms. */
  dayPrices: Map<string, number>;
  marketingConsentEnabled: boolean;
  demoMode: boolean;
  lateCheckinTiers: LateCheckinTier[] | null;
  /** Per-property cap on how far ahead a guest can pick check_in. Always
   *  ≤ the global ceiling (540). Calendar applies it as an `after` matcher. */
  maxBookingWindowDays: number;
  /** Migration 073 — drives the ConfirmationStep timeline copy.
   *  "self" = lockbox/keypad (default), "concierge" = front-desk handover. */
  checkinType: "self" | "concierge";
  /** Property's configured check-in / check-out times (HH:MM, 24h). */
  checkInTime: string;
  checkOutTime: string;
  /** Host-configured default language for guests (`settings.language`),
   *  surfaced as a Locale so useWidgetLocale can use it in the auto-
   *  detect fallback chain. Null when the host hasn't set one OR the
   *  value isn't one of our 4 supported locales. */
  propertyLocale: Locale | null;
  /** property.property_type — used by the unit lexicon to derive the right noun. */
  propertyType: string | null;
  /** Per-property billing currency. "EUR" (default) or "CHF". */
  currency: BookingCurrency;
  /** property.settings.houseRules — shown in the terms checkbox disclosure. */
  houseRules: string | null;
  /** property.settings.agreement_template — host override of the standard terms. */
  agreementTemplate: string | null;
  /** Tourist tax config (Kurtaxe / tassa di soggiorno) — null when not enabled. */
  cityTax: CityTaxConfig | null;
  /** Informational VAT rate (%) — prices are VAT-inclusive; null = exempt/unset. */
  vatRate: number | null;
}

const WidgetDataContext = createContext<WidgetDataContextType>({
  extras: [],
  rooms: [],
  lowestPrice: 0,
  loading: true,
  propertyId: undefined,
  propertyName: "",
  cancellationPolicy: null,
  paymentPolicy: null,
  allowPayAtProperty: false,
  allowBankTransfer: false,
  stripeChargesEnabled: false,
  hasAnyPaymentChannel: false,
  propertyLoadFailed: false,
  unavailableDates: new Set(),
  dayPrices: new Map(),
  marketingConsentEnabled: false,
  demoMode: false,
  lateCheckinTiers: null,
  maxBookingWindowDays: 540,
  checkinType: "self",
  checkInTime: "15:00",
  checkOutTime: "11:00",
  propertyLocale: null,
  propertyType: null,
  currency: "EUR",
  houseRules: null,
  agreementTemplate: null,
  cityTax: null,
  vatRate: null,
});

export function WidgetDataProvider({ children, propertyId, demoMode = false }: { children: ReactNode; propertyId?: string; demoMode?: boolean }) {
  const [extras, setExtras] = useState<WidgetExtra[]>([]);
  const [rooms, setRooms] = useState<WidgetRoom[]>([]);
  const [lowestPrice, setLowestPrice] = useState(0);
  const [propertyName, setPropertyName] = useState("");
  const [cancellationPolicy, setCancellationPolicy] = useState<CancellationPolicy | null>(null);
  const [paymentPolicy, setPaymentPolicy] = useState<PaymentPolicy | null>(null);
  const [allowPayAtProperty, setAllowPayAtProperty] = useState(false);
  const [allowBankTransfer, setAllowBankTransfer] = useState(false);
  const [stripeChargesEnabled, setStripeChargesEnabled] = useState(false);
  const [hasAnyPaymentChannel, setHasAnyPaymentChannel] = useState(false);
  const [propertyLoadFailed, setPropertyLoadFailed] = useState(false);
  const [unavailableDates, setUnavailableDates] = useState<Set<string>>(new Set());
  const [dayPrices, setDayPrices] = useState<Map<string, number>>(new Map());
  const [marketingConsentEnabled, setMarketingConsentEnabled] = useState(false);
  const [lateCheckinTiers, setLateCheckinTiers] = useState<LateCheckinTier[] | null>(null);
  const [maxBookingWindowDays, setMaxBookingWindowDays] = useState<number>(540);
  const [checkinType, setCheckinType] = useState<"self" | "concierge">("self");
  const [checkInTime, setCheckInTime] = useState<string>("15:00");
  const [checkOutTime, setCheckOutTime] = useState<string>("11:00");
  const [brandColor, setBrandColor] = useState<string | null>(null);
  const [propertyLocale, setPropertyLocale] = useState<Locale | null>(null);
  const [propertyType, setPropertyType] = useState<string | null>(null);
  const [currency, setCurrency] = useState<BookingCurrency>("EUR");
  const [houseRules, setHouseRules] = useState<string | null>(null);
  const [agreementTemplate, setAgreementTemplate] = useState<string | null>(null);
  const [cityTax, setCityTax] = useState<CityTaxConfig | null>(null);
  const [vatRate, setVatRate] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const pid = propertyId ? `?propertyId=${propertyId}` : "";
    Promise.all([
      fetch(`/api/extras${pid}`).then((r) => { if (!r.ok) throw new Error(`extras: ${r.status}`); return r.json(); }),
      fetch(`/api/rooms${pid}`).then((r) => { if (!r.ok) throw new Error(`rooms: ${r.status}`); return r.json(); }),
      fetch(`/api/property/public${pid}`).then(async (r) => {
        const data = await r.json().catch(() => ({}));
        if (!r.ok) {
          const message = typeof data?.error === "string" ? data.error : `property: ${r.status}`;
          throw new Error(message);
        }
        return data;
      }),
      fetch(`/api/property/cancellation-policy${pid}`).then((r) => r.ok ? r.json() : null).catch(() => null),
      fetch(`/api/availability${pid}`).then((r) => r.ok ? r.json() : { unavailable: [] }).catch(() => ({ unavailable: [] })),
    ]).then(([extrasData, roomsData, propData, policyData, availData]) => {
      setPropertyLoadFailed(false);
      if (Array.isArray(extrasData)) {
        setExtras(extrasData.filter((e: WidgetExtra) => e.price > 0));
      }
      if (Array.isArray(roomsData) && roomsData.length > 0) {
        setLowestPrice(Math.min(...roomsData.map((r: { price: number }) => r.price)));
        // Persist rooms (with tier-pricing fields) so DateStep / RoomStep
        // can compute party-aware totals without a second fetch.
        const num = (v: unknown): number | null =>
          v == null ? null : Number(v);
        setRooms(
          roomsData.map((r: Record<string, unknown>) => ({
            id: r.id as string,
            name: r.name as string,
            emoji: (r.emoji as string | null) ?? null,
            type: r.type as string,
            price: Number(r.price),
            pricePerNight: Number(r.price),
            max_guests: r.max_guests as number,
            size_sqm: (r.size_sqm as number | null) ?? null,
            amenities: (r.amenities as string[]) ?? [],
            photos: (r.photos as string[]) ?? [],
            description: (r.description as string | null) ?? null,
            base_guests: num(r.base_guests),
            extra_adult_fee: num(r.extra_adult_fee),
            child_fee: num(r.child_fee),
            child_free_under_age: num(r.child_free_under_age),
            weekend_price: num(r.weekend_price),
            weekend_days: Array.isArray(r.weekend_days) ? r.weekend_days as number[] : [5, 6],
            unit_kind: r.unit_kind === "unit" ? "unit" : "room",
            bedrooms: num(r.bedrooms),
            bathrooms: num(r.bathrooms),
            ratePeriods: Array.isArray(r.room_rate_periods)
              ? (r.room_rate_periods as Array<Record<string, unknown>>).map((p) => ({
                  id: p.id as string,
                  start_date: p.start_date as string,
                  end_date: p.end_date as string,
                  nightly_price: Number(p.nightly_price),
                  weekend_price: p.weekend_price != null ? Number(p.weekend_price) : null,
                  recurring_yearly: Boolean(p.recurring_yearly),
                }))
              : null,
          }))
        );
      }
      const prop = propData as { property_public_loaded?: boolean; name?: string; marketingConsentEnabled?: boolean; payment_policy?: PaymentPolicy; allow_pay_at_property?: boolean; bank_transfer_enabled?: boolean; stripe_charges_enabled?: boolean; has_any_payment_channel?: boolean; late_checkin_tiers?: LateCheckinTier[] | null; max_booking_window_days?: number; brand_color?: string | null; checkin_type?: string; check_in_time?: string; check_out_time?: string; default_language?: string | null; house_rules?: string | null; agreement_template?: string | null; property_type?: string | null; currency?: string | null; city_tax?: CityTaxConfig | null; vat_rate?: number | null } | null;
      if (prop?.property_public_loaded !== true) {
        throw new Error("Property payload incomplete");
      }
      setPropertyName(prop?.name || "");
      setMarketingConsentEnabled(prop?.marketingConsentEnabled === true);
      setPaymentPolicy(prop?.payment_policy || null);
      setAllowPayAtProperty(prop?.allow_pay_at_property === true);
      setAllowBankTransfer(prop?.bank_transfer_enabled === true);
      setStripeChargesEnabled(prop?.stripe_charges_enabled === true);
      setHasAnyPaymentChannel(prop?.has_any_payment_channel === true);
      setLateCheckinTiers(Array.isArray(prop?.late_checkin_tiers) && prop.late_checkin_tiers.length > 0 ? prop.late_checkin_tiers : null);
      if (typeof prop?.max_booking_window_days === "number" && prop.max_booking_window_days > 0) {
        setMaxBookingWindowDays(prop.max_booking_window_days);
      }
      setCheckinType(prop?.checkin_type === "concierge" ? "concierge" : "self");
      if (typeof prop?.check_in_time === "string" && prop.check_in_time) {
        setCheckInTime(prop.check_in_time);
      }
      if (typeof prop?.check_out_time === "string" && prop.check_out_time) {
        setCheckOutTime(prop.check_out_time);
      }
      setBrandColor(typeof prop?.brand_color === "string" ? prop.brand_color : null);
      setPropertyLocale(asLocale(prop?.default_language));
      setPropertyType(typeof prop?.property_type === "string" ? prop.property_type : null);
      setCurrency(normalizeCurrency(prop?.currency));
      setHouseRules(typeof prop?.house_rules === "string" ? prop.house_rules : null);
      setAgreementTemplate(typeof prop?.agreement_template === "string" ? prop.agreement_template : null);
      setCityTax((prop?.city_tax as CityTaxConfig | null) ?? null);
      setVatRate(typeof prop?.vat_rate === "number" ? prop.vat_rate : null);
      if (policyData?.label) setCancellationPolicy(policyData);
      if (availData?.unavailable) setUnavailableDates(new Set(availData.unavailable as string[]));
      if (Array.isArray(availData?.days)) {
        const m = new Map<string, number>();
        for (const d of availData.days as Array<{ date: string; lowestPrice: number | null }>) {
          if (d.lowestPrice != null) m.set(d.date, d.lowestPrice);
        }
        setDayPrices(m);
      }
    }).catch((err) => {
      console.error("[WidgetDataProvider] Failed to load widget data:", err);
      setHasAnyPaymentChannel(false);
      setPropertyLoadFailed(true);
    }).finally(() => setLoading(false));
  }, [propertyId]);

  return (
    <WidgetDataContext.Provider value={{ extras, rooms, lowestPrice, loading, propertyId, propertyName, cancellationPolicy, paymentPolicy, allowPayAtProperty, allowBankTransfer, stripeChargesEnabled, hasAnyPaymentChannel, propertyLoadFailed, unavailableDates, dayPrices, marketingConsentEnabled, demoMode, lateCheckinTiers, maxBookingWindowDays, checkinType, checkInTime, checkOutTime, propertyLocale, propertyType, currency, houseRules, agreementTemplate, cityTax, vatRate }}>
      {/* Host's configured brand color overrides --primary inside any
          element marked data-bedly-brand. Renders nothing when the host
          hasn't customized branding (falls back to platform default). */}
      <BrandStyleOverride color={brandColor} />
      <div data-bedly-brand="1">{children}</div>
    </WidgetDataContext.Provider>
  );
}

export function useWidgetData() {
  return useContext(WidgetDataContext);
}
