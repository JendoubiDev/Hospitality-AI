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
    .select("name, address, settings, stripe_charges_enabled, stripe_onboarding_status")
    .eq("id", propertyId)
    .single();

  if (error || !data) {
    return NextResponse.json({
      name: "",
      address: "",
      marketingConsentEnabled: false,
      payment_policy: null,
      stripe_charges_enabled: false,
      stripe_onboarding_status: "not_started",
      allow_pay_at_property: false,
      bank_transfer_enabled: false,
    });
  }

  const settings = (data.settings || {}) as Record<string, unknown>;

  const bank = readBankTransfer(settings);
  const plan = ((settings.plan as Plan) || "free") as Plan;
  return NextResponse.json({
    name: data.name,
    address: data.address,
    marketingConsentEnabled: settings.marketing_consent_enabled === true,
    payment_policy: readPaymentPolicy(settings),
    allow_pay_at_property: settings.allow_pay_at_property === true,
    // Only surface the public-safe subset to the widget — no BIC leak etc.
    bank_transfer_enabled: bank.enabled,
    // Stripe Connect state. The widget gates the payment step on
    // stripe_charges_enabled=true — a property without Connect, pay-at-property,
    // or bank transfer enabled has no way to collect money and must show the
    // "not accepting bookings yet" overlay instead of letting guests complete
    // a phantom booking. Source of truth for these flags is Stripe's
    // account.updated webhook (see src/app/api/stripe/connect/webhook/route.ts).
    stripe_charges_enabled: data.stripe_charges_enabled ?? false,
    stripe_onboarding_status: data.stripe_onboarding_status ?? "not_started",
    // Trust features — gated by plan, surfaced to the widget so it can show/hide steps.
    phone_verification_required: hasFeature(plan, "phone_verification"),
    id_pre_booking_available: hasFeature(plan, "id_pre_booking"),
  });
}
