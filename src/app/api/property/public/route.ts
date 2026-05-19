import { NextRequest, NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { readPaymentPolicy } from "@/lib/payment-policy";
import { readBankTransfer } from "@/lib/bank-transfer";
import { hasFeature, type Plan } from "@/lib/plans/config";

export async function GET(request: NextRequest) {
  const propertyId = request.nextUrl.searchParams.get("propertyId");
  if (!propertyId) {
    return NextResponse.json({ error: "propertyId is required" }, { status: 400 });
  }
  const supabase = createAdminClient();

  const { data, error } = await supabase
    .from("properties")
    .select("name, address, settings, stripe_charges_enabled, stripe_onboarding_status, late_checkin_tiers, max_booking_window_days, checkin_type")
    .eq("id", propertyId)
    .maybeSingle();

  if (error) {
    console.error("[api/property/public GET]", error);
    return NextResponse.json({ error: "Failed to load property" }, { status: 500 });
  }

  if (!data) {
    return NextResponse.json({ error: "Property not found" }, { status: 404 });
  }

  const settings = (data.settings || {}) as Record<string, unknown>;

  const bank = readBankTransfer(settings);
  const plan = ((settings.plan as Plan) || "free") as Plan;
  const allowPayAtProperty = settings.allow_pay_at_property === true;
  const bankTransferEnabled = bank.enabled;
  const stripeChargesEnabled = data.stripe_charges_enabled ?? false;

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
    stripe_onboarding_status: data.stripe_onboarding_status ?? "not_started",
    has_any_payment_channel: stripeChargesEnabled || allowPayAtProperty || bankTransferEnabled,
    // Trust features — gated by plan, surfaced to the widget so it can show/hide steps.
    phone_verification_required: hasFeature(plan, "phone_verification"),
    id_pre_booking_available: hasFeature(plan, "id_pre_booking"),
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
  },
  { headers: { "Cache-Control": "public, s-maxage=60, stale-while-revalidate=300" } },
  );
}
