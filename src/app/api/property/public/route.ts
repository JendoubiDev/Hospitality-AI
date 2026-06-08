import { NextRequest, NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { readPaymentPolicy } from "@/lib/payment-policy";
import { readBankTransfer } from "@/lib/bank-transfer";
import { normalizeCurrency } from "@/lib/currency";
import { readCityTaxConfig } from "@/lib/pricing/city-tax";

export async function GET(request: NextRequest) {
  const propertyId = request.nextUrl.searchParams.get("propertyId");
  if (!propertyId) {
    return NextResponse.json({ error: "propertyId is required" }, { status: 400 });
  }
  const supabase = createAdminClient();

  // T16 host-account refactor: payment-channel readiness is sourced from the
  // FK-joined stripe_connect_accounts row, not the deprecated
  // properties.stripe_charges_enabled / stripe_onboarding_status columns.
  // The public DTO field names below are unchanged because the widget
  // (WidgetDataProvider) reads them — they're a stable public API surface.
  type PropertyWithAccount = {
    name: string | null;
    address: string | null;
    settings: unknown;
    late_checkin_tiers: unknown;
    max_booking_window_days: number | null;
    checkin_type: string | null;
    property_type: string | null;
    currency?: string | null;
    connect_account?:
      | { charges_enabled: boolean | null; onboarding_status: string | null }
      | { charges_enabled: boolean | null; onboarding_status: string | null }[]
      | null;
  };

  const { data: dataRaw, error } = await supabase
    .from("properties")
    .select(
      `name, address, settings, late_checkin_tiers, max_booking_window_days, checkin_type, property_type, currency, archived_at,
       connect_account:stripe_connect_accounts(charges_enabled, onboarding_status)`
    )
    .eq("id", propertyId)
    .maybeSingle();

  if (error) {
    console.error("[api/property/public GET]", error);
    return NextResponse.json({ error: "Failed to load property" }, { status: 500 });
  }

  // Archived (e.g. the owner deleted their account) → the public booking page
  // must not be live, so guests can't book an ownerless property.
  if (dataRaw && (dataRaw as { archived_at?: string | null }).archived_at) {
    return NextResponse.json({ error: "Property not found" }, { status: 404 });
  }

  if (!dataRaw) {
    return NextResponse.json({ error: "Property not found" }, { status: 404 });
  }

  const data = dataRaw as PropertyWithAccount;
  const settings = (data.settings || {}) as Record<string, unknown>;
  const connectAccount = Array.isArray(data.connect_account)
    ? data.connect_account[0]
    : data.connect_account;

  const bank = readBankTransfer(settings);
  const allowPayAtProperty = settings.allow_pay_at_property === true;
  const bankTransferEnabled = bank.enabled;
  const stripeChargesEnabled = connectAccount?.charges_enabled === true;
  const stripeOnboardingStatus = connectAccount?.onboarding_status ?? "not_started";

  return NextResponse.json({
    property_public_loaded: true,
    name: data.name,
    address: data.address,
    marketingConsentEnabled: settings.marketing_consent_enabled === true,
    payment_policy: readPaymentPolicy(settings),
    allow_pay_at_property: allowPayAtProperty,
    // Only surface the public-safe subset to the widget — no BIC leak etc.
    bank_transfer_enabled: bankTransferEnabled,
    // Stripe Connect state. The widget gates the payment step on
    // stripe_charges_enabled=true — a property without Connect, pay-at-property,
    // or bank transfer enabled has no way to collect money and must show the
    // "not accepting bookings yet" overlay instead of letting guests complete
    // a phantom booking. Source of truth for these flags is Stripe's
    // account.updated webhook (see src/app/api/stripe/connect/webhook/route.ts).
    stripe_charges_enabled: stripeChargesEnabled,
    stripe_onboarding_status: stripeOnboardingStatus,
    has_any_payment_channel: stripeChargesEnabled || allowPayAtProperty || bankTransferEnabled,
    // Late check-in tiers — NULL means the host hasn't enabled the feature.
    late_checkin_tiers: data.late_checkin_tiers ?? null,
    // Migration 075 — host's per-property cap (defaults to global 540).
    // Calendar widget caps the date picker at min(540, this).
    max_booking_window_days: data.max_booking_window_days ?? 540,
    // Branding — surfaced so guest-facing pages can override the DS
    // primary color (BrandStyleOverride). Logo URL ditto. Both null when
    // the host hasn't customized branding.
    brand_color: typeof settings.brandColor === "string" ? settings.brandColor : null,
    logo_url: typeof settings.logoUrl === "string" ? settings.logoUrl : null,
    // Adaptive post-booking copy (fix/post-booking-adaptive): drives the
    // ConfirmationStep timeline so we don't promise smart-lock/WhatsApp
    // delivery for properties that don't support it. Defaults match the
    // manager settings defaults.
    checkin_type: data.checkin_type === "concierge" ? "concierge" : "self",
    check_in_time: typeof settings.checkInTime === "string" ? settings.checkInTime : "15:00",
    check_out_time: typeof settings.checkOutTime === "string" ? settings.checkOutTime : "11:00",
    // Host-configured default guest language (settings.language). The
    // widget uses this as step 3 of the auto-detect fallback chain
    // (URL ?lang → localStorage → property default → browser → "en"),
    // so an Italian B&B serves Italian by default to first-time visitors
    // who don't have a language preference yet.
    //
    // NOTE: there is no `default_language` COLUMN on `properties` — the
    // value lives at `settings.language` (JSONB) and is set via the
    // manager Settings → Account language switcher. If we ever promote
    // this to a column, the API contract here (`default_language`) and
    // the widget client stay unchanged.
    default_language: typeof settings.language === "string" ? settings.language : null,
    // Guest-facing stay terms inputs (for the widget's terms checkbox).
    house_rules: typeof settings.houseRules === "string" ? settings.houseRules : null,
    agreement_template: typeof settings.agreement_template === "string" ? settings.agreement_template : null,
    // Unit-inventory lexicon: let the widget derive the right noun ("room" vs
    // "apartment" vs "unit") from the property type without a second DB call.
    property_type: typeof data.property_type === "string" ? data.property_type : null,
    // Per-property billing currency ("EUR" | "CHF"). Normalized to ensure
    // legacy null / unexpected values default to EUR.
    currency: normalizeCurrency((data as { currency?: string }).currency),
    // Tourist tax config (Kurtaxe / tassa di soggiorno) — null when not enabled.
    // The widget uses this to compute and display the tax amount on the review step.
    city_tax: readCityTaxConfig(data.settings),
    // Informational only — prices are VAT-inclusive; the widget shows an
    // "incl. VAT x%" line under the total when set (0/absent = exempt host).
    vat_rate: (() => {
      const v = Number((data.settings as Record<string, unknown> | null)?.vatRate);
      return Number.isFinite(v) && v > 0 && v <= 30 ? v : null;
    })(),
  },
  { headers: { "Cache-Control": "public, s-maxage=60, stale-while-revalidate=300" } },
  );
}
