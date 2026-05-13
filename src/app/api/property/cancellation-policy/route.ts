import { NextRequest, NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { readPolicy, sortTiers } from "@/lib/cancellation-policy";

const PRESET_LABELS: Record<string, { label: string; description: string }> = {
  "flex-48h": {
    label: "Free cancellation up to 48h before check-in",
    description: "Free cancellation up to 48 hours before check-in. After that, no refund.",
  },
  "flex-7d": {
    label: "Free cancellation up to 7 days before check-in",
    description: "Free cancellation up to 7 days before check-in. After that, no refund.",
  },
  "flex-14d": {
    label: "Free cancellation up to 14 days before check-in",
    description: "Free cancellation up to 14 days before check-in. After that, no refund.",
  },
  "non-refundable": {
    label: "Non-refundable",
    description: "This booking is non-refundable. No refund will be issued for cancellations.",
  },
  custom: {
    label: "Custom cancellation policy",
    description: "See full terms below.",
  },
};

export async function GET(request: NextRequest) {
  const propertyId = request.nextUrl.searchParams.get("propertyId");
  if (!propertyId) {
    return NextResponse.json({ error: "propertyId is required" }, { status: 400 });
  }
  const supabase = createAdminClient();

  const { data } = await supabase
    .from("properties")
    .select("settings")
    .eq("id", propertyId)
    .single();

  const policy = readPolicy((data?.settings || {}) as Record<string, unknown>);
  const meta = PRESET_LABELS[policy.preset] || PRESET_LABELS["flex-48h"];

  // Top-tier hours (longest free-refund window) for legacy compatibility
  const sorted = sortTiers(policy.tiers);
  const fullRefundTier = sorted.find((t) => t.refund_percent === 100);
  const hours = fullRefundTier ? Math.round(fullRefundTier.days_before_checkin * 24) : 0;

  return NextResponse.json(
    {
      type: policy.type,
      preset: policy.preset,
      tiers: policy.tiers,
      custom_text: policy.custom_text || null,
      label: meta.label,
      description: policy.custom_text || meta.description,
      hours,
      refundable: hours > 0 || policy.tiers.some((t) => t.refund_percent > 0),
    },
    { headers: { "Cache-Control": "public, s-maxage=60, stale-while-revalidate=300" } },
  );
}
