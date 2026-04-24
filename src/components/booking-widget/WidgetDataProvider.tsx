"use client";

import { createContext, useContext, useState, useEffect, type ReactNode } from "react";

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
  lowestPrice: number;
  loading: boolean;
  propertyId: string | undefined;
  propertyName: string;
  cancellationPolicy: CancellationPolicy | null;
  paymentPolicy: PaymentPolicy | null;
  allowPayAtProperty: boolean;
  allowBankTransfer: boolean;
  stripeChargesEnabled: boolean;
  phoneVerificationRequired: boolean;
  idPreBookingAvailable: boolean;
  unavailableDates: Set<string>;
  marketingConsentEnabled: boolean;
  demoMode: boolean;
}

const WidgetDataContext = createContext<WidgetDataContextType>({
  extras: [],
  lowestPrice: 0,
  loading: true,
  propertyId: undefined,
  propertyName: "",
  cancellationPolicy: null,
  paymentPolicy: null,
  allowPayAtProperty: false,
  allowBankTransfer: false,
  stripeChargesEnabled: false,
  phoneVerificationRequired: false,
  idPreBookingAvailable: false,
  unavailableDates: new Set(),
  marketingConsentEnabled: false,
  demoMode: false,
});

export function WidgetDataProvider({ children, propertyId, demoMode = false }: { children: ReactNode; propertyId?: string; demoMode?: boolean }) {
  const [extras, setExtras] = useState<WidgetExtra[]>([]);
  const [lowestPrice, setLowestPrice] = useState(0);
  const [propertyName, setPropertyName] = useState("");
  const [cancellationPolicy, setCancellationPolicy] = useState<CancellationPolicy | null>(null);
  const [paymentPolicy, setPaymentPolicy] = useState<PaymentPolicy | null>(null);
  const [allowPayAtProperty, setAllowPayAtProperty] = useState(false);
  const [allowBankTransfer, setAllowBankTransfer] = useState(false);
  const [stripeChargesEnabled, setStripeChargesEnabled] = useState(false);
  const [phoneVerificationRequired, setPhoneVerificationRequired] = useState(false);
  const [idPreBookingAvailable, setIdPreBookingAvailable] = useState(false);
  const [unavailableDates, setUnavailableDates] = useState<Set<string>>(new Set());
  const [marketingConsentEnabled, setMarketingConsentEnabled] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const pid = propertyId ? `?propertyId=${propertyId}` : "";
    Promise.all([
      fetch(`/api/extras${pid}`).then((r) => { if (!r.ok) throw new Error(`extras: ${r.status}`); return r.json(); }),
      fetch(`/api/rooms${pid}`).then((r) => { if (!r.ok) throw new Error(`rooms: ${r.status}`); return r.json(); }),
      fetch(`/api/property/public${pid}`).then((r) => r.ok ? r.json() : {}).catch(() => ({})),
      fetch(`/api/property/cancellation-policy${pid}`).then((r) => r.ok ? r.json() : null).catch(() => null),
      fetch(`/api/availability${pid}`).then((r) => r.ok ? r.json() : { unavailable: [] }).catch(() => ({ unavailable: [] })),
    ]).then(([extrasData, roomsData, propData, policyData, availData]) => {
      if (Array.isArray(extrasData)) {
        setExtras(extrasData.filter((e: WidgetExtra) => e.price > 0));
      }
      if (Array.isArray(roomsData) && roomsData.length > 0) {
        setLowestPrice(Math.min(...roomsData.map((r: { price: number }) => r.price)));
      }
      const prop = propData as { name?: string; marketingConsentEnabled?: boolean; payment_policy?: PaymentPolicy; allow_pay_at_property?: boolean; bank_transfer_enabled?: boolean; stripe_charges_enabled?: boolean; phone_verification_required?: boolean; id_pre_booking_available?: boolean } | null;
      if (prop?.name) setPropertyName(prop.name);
      if (prop?.marketingConsentEnabled) setMarketingConsentEnabled(true);
      if (prop?.payment_policy) setPaymentPolicy(prop.payment_policy);
      if (prop?.allow_pay_at_property) setAllowPayAtProperty(true);
      if (prop?.bank_transfer_enabled) setAllowBankTransfer(true);
      if (prop?.stripe_charges_enabled) setStripeChargesEnabled(true);
      if (prop?.phone_verification_required) setPhoneVerificationRequired(true);
      if (prop?.id_pre_booking_available) setIdPreBookingAvailable(true);
      if (policyData?.label) setCancellationPolicy(policyData);
      if (availData?.unavailable) setUnavailableDates(new Set(availData.unavailable as string[]));
    }).catch((err) => {
      console.error("[WidgetDataProvider] Failed to load widget data:", err);
    }).finally(() => setLoading(false));
  }, [propertyId]);

  return (
    <WidgetDataContext.Provider value={{ extras, lowestPrice, loading, propertyId, propertyName, cancellationPolicy, paymentPolicy, allowPayAtProperty, allowBankTransfer, stripeChargesEnabled, phoneVerificationRequired, idPreBookingAvailable, unavailableDates, marketingConsentEnabled, demoMode }}>
      {children}
    </WidgetDataContext.Provider>
  );
}

export function useWidgetData() {
  return useContext(WidgetDataContext);
}
