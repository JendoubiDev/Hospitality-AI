import { NextRequest, NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { readPaymentPolicy } from "@/lib/payment-policy";
import { readBankTransfer } from "@/lib/bank-transfer";

const FALLBACK_PROPERTY_ID = "00000000-0000-0000-0000-000000000001";

export async function GET(request: NextRequest) {
  const propertyId = request.nextUrl.searchParams.get("propertyId") || FALLBACK_PROPERTY_ID;
  const supabase = createAdminClient();

  const { data, error } = await supabase
    .from("properties")
    .select("name, address, settings")
    .eq("id", propertyId)
    .single();

  if (error || !data) {
    return NextResponse.json({ name: "", address: "", marketingConsentEnabled: false, payment_policy: null });
  }

  const settings = (data.settings || {}) as Record<string, unknown>;

  const bank = readBankTransfer(settings);
  return NextResponse.json({
    name: data.name,
    address: data.address,
    marketingConsentEnabled: settings.marketing_consent_enabled === true,
    payment_policy: readPaymentPolicy(settings),
    allow_pay_at_property: settings.allow_pay_at_property === true,
    // Only surface the public-safe subset to the widget — no BIC leak etc.
    bank_transfer_enabled: bank.enabled,
  });
}
