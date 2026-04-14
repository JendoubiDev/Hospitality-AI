import { NextRequest, NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";

const FALLBACK_PROPERTY_ID = "00000000-0000-0000-0000-000000000001";

const DEFAULT_POLICIES: Record<string, { label: string; description: string; hours: number }> = {
  "flexible-48h": {
    label: "Free cancellation up to 48h before check-in",
    description: "Free cancellation up to 48 hours before check-in. After that, the full amount is charged.",
    hours: 48,
  },
  "flexible-7d": {
    label: "Free cancellation up to 7 days before check-in",
    description: "Free cancellation up to 7 days before check-in. After that, the full amount is charged.",
    hours: 168,
  },
  "non-refundable": {
    label: "Non-refundable",
    description: "This booking is non-refundable. No refund will be issued for cancellations.",
    hours: 0,
  },
};

export async function GET(request: NextRequest) {
  const propertyId = request.nextUrl.searchParams.get("propertyId") || FALLBACK_PROPERTY_ID;
  const supabase = createAdminClient();

  const { data } = await supabase
    .from("properties")
    .select("settings")
    .eq("id", propertyId)
    .single();

  const settings = (data?.settings || {}) as Record<string, unknown>;
  const policyType = (settings.cancellation_policy as string) || "flexible-48h";
  const customText = settings.cancellation_policy_text as string | undefined;

  if (policyType === "custom" && customText) {
    return NextResponse.json({
      type: "custom",
      label: customText.slice(0, 100),
      description: customText,
      hours: 0,
      refundable: false,
    });
  }

  const policy = DEFAULT_POLICIES[policyType] || DEFAULT_POLICIES["flexible-48h"];

  return NextResponse.json({
    type: policyType,
    ...policy,
    refundable: policy.hours > 0,
  });
}
