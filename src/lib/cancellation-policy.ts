/**
 * Tiered cancellation policy types, presets, and refund calculation.
 * See Notion: Bedly — Cancellation Policies — Product Spec.
 */

export type PolicyType = "flexible" | "non-refundable" | "tiered";

export type PolicyPreset =
  | "flex-48h"
  | "flex-7d"
  | "flex-14d"
  | "non-refundable"
  | "custom";

export interface PolicyTier {
  days_before_checkin: number;
  refund_percent: number;
}

export interface CancellationPolicy {
  type: PolicyType;
  preset: PolicyPreset;
  tiers: PolicyTier[];
  custom_text?: string | null;
}

export const PRESETS: Record<Exclude<PolicyPreset, "custom">, CancellationPolicy> = {
  "flex-48h": {
    type: "flexible",
    preset: "flex-48h",
    tiers: [
      { days_before_checkin: 2, refund_percent: 100 },
      { days_before_checkin: 0, refund_percent: 0 },
    ],
  },
  "flex-7d": {
    type: "flexible",
    preset: "flex-7d",
    tiers: [
      { days_before_checkin: 7, refund_percent: 100 },
      { days_before_checkin: 0, refund_percent: 0 },
    ],
  },
  "flex-14d": {
    type: "flexible",
    preset: "flex-14d",
    tiers: [
      { days_before_checkin: 14, refund_percent: 100 },
      { days_before_checkin: 0, refund_percent: 0 },
    ],
  },
  "non-refundable": {
    type: "non-refundable",
    preset: "non-refundable",
    tiers: [{ days_before_checkin: 0, refund_percent: 0 }],
  },
};

export const DEFAULT_POLICY: CancellationPolicy = PRESETS["flex-48h"];

/**
 * Map legacy `cancellation_policy` string values stored in property settings
 * to the canonical CancellationPolicy object.
 */
export function fromLegacy(value: unknown): CancellationPolicy {
  if (typeof value === "string") {
    if (value === "flexible-48h") return PRESETS["flex-48h"];
    if (value === "flexible-7d") return PRESETS["flex-7d"];
    if (value === "non-refundable") return PRESETS["non-refundable"];
  }
  return DEFAULT_POLICY;
}

/**
 * Read a policy object from arbitrary settings JSON.
 * Accepts either a CancellationPolicy object (new) or a legacy string preset.
 */
const VALID_PRESETS: PolicyPreset[] = ["flex-48h", "flex-7d", "flex-14d", "non-refundable", "custom"];

export function readPolicy(settings: Record<string, unknown> | null | undefined): CancellationPolicy {
  if (!settings) return DEFAULT_POLICY;
  const raw = settings.cancellation_policy;
  if (raw && typeof raw === "object" && Array.isArray((raw as CancellationPolicy).tiers)) {
    const policy = raw as CancellationPolicy;
    // Older saved policies may lack a preset field; normalize so the Select
    // always has a known value to render (otherwise it appears blank).
    if (!VALID_PRESETS.includes(policy.preset)) {
      return { ...policy, preset: "custom" };
    }
    return policy;
  }
  return fromLegacy(raw);
}

export function validatePolicy(policy: CancellationPolicy): string | null {
  if (!policy || !Array.isArray(policy.tiers) || policy.tiers.length === 0) {
    return "At least one refund tier is required";
  }
  for (const tier of policy.tiers) {
    if (!Number.isFinite(tier.days_before_checkin) || tier.days_before_checkin < 0) {
      return "Tier days must be a non-negative number";
    }
    if (!Number.isFinite(tier.refund_percent) || tier.refund_percent < 0 || tier.refund_percent > 100) {
      return "Tier percentage must be between 0 and 100";
    }
  }
  return null;
}

/**
 * Sort tiers descending by days_before_checkin so the longest window comes first.
 */
export function sortTiers(tiers: PolicyTier[]): PolicyTier[] {
  return [...tiers].sort((a, b) => b.days_before_checkin - a.days_before_checkin);
}

export interface RefundCalculation {
  refund_amount: number;
  refund_percent: number;
  matched_tier: PolicyTier | null;
  days_until_checkin: number;
  reason: "tier_matched" | "outside_all_tiers" | "no_payment";
}

/**
 * Calculate the refund a guest is entitled to right now.
 * `checkInDate` should be the booking's check-in (we treat 15:00 local as the cutoff).
 */
export function calculateRefund(
  policy: CancellationPolicy,
  checkInISO: string,
  totalPaid: number,
  now: Date = new Date()
): RefundCalculation {
  const checkIn = new Date(checkInISO + "T15:00:00");
  const msUntil = checkIn.getTime() - now.getTime();
  const daysUntil = msUntil / (1000 * 60 * 60 * 24);

  if (totalPaid <= 0) {
    return {
      refund_amount: 0,
      refund_percent: 0,
      matched_tier: null,
      days_until_checkin: daysUntil,
      reason: "no_payment",
    };
  }

  const sorted = sortTiers(policy.tiers);
  const match = sorted.find((t) => daysUntil >= t.days_before_checkin);

  if (!match) {
    return {
      refund_amount: 0,
      refund_percent: 0,
      matched_tier: null,
      days_until_checkin: daysUntil,
      reason: "outside_all_tiers",
    };
  }

  const refund_amount = Math.round((totalPaid * match.refund_percent) / 100);
  return {
    refund_amount,
    refund_percent: match.refund_percent,
    matched_tier: match,
    days_until_checkin: daysUntil,
    reason: "tier_matched",
  };
}

/**
 * Human-readable summary line: "Free cancellation until Jan 1 · 50% until Jan 5 · 0% after"
 */
export function describePolicy(policy: CancellationPolicy, checkInISO: string): string[] {
  const checkIn = new Date(checkInISO + "T15:00:00");
  const sorted = sortTiers(policy.tiers);
  return sorted.map((t) => {
    const cutoff = new Date(checkIn.getTime() - t.days_before_checkin * 86400000);
    const dateStr = cutoff.toLocaleDateString("en-GB", { day: "numeric", month: "short" });
    if (t.refund_percent === 100) return `Full refund until ${dateStr}`;
    if (t.refund_percent === 0) return `No refund after ${dateStr}`;
    return `${t.refund_percent}% refund until ${dateStr}`;
  });
}
