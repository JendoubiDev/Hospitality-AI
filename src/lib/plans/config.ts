export type Plan = "free" | "pro" | "business" | "enterprise";

export type Feature =
  | "unlimited_rooms"
  | "unlimited_properties"
  | "ai_replies"
  | "ai_translation"
  | "ai_concierge"
  | "ai_dynamic_pricing"
  | "ai_listing"
  | "task_management"
  | "smart_lock"
  | "digital_guide"
  | "whatsapp"
  | "ota_sync"
  | "pnl_analytics"
  | "loyalty_automation"
  | "custom_branding"
  | "priority_support"
  | "dedicated_support"
  | "team_management"
  | "csv_export"
  | "api_access"
  | "white_label"
  | "sso_saml"
  | "audit_trail"
  | "sla_guarantee"
  | "multi_property"
  | "id_pre_booking"
  | "automated_checkin";  // PR 073 — auto-send access info, compliance export, binary switcher

export const PLAN_LIMITS: Record<Plan, { maxRooms: number; maxProperties: number; maxBookingsPerMonth: number; maxExtras: number }> = {
  free: { maxRooms: 3, maxProperties: 1, maxBookingsPerMonth: 10, maxExtras: 2 },
  pro: { maxRooms: 15, maxProperties: 1, maxBookingsPerMonth: Infinity, maxExtras: Infinity },
  business: { maxRooms: 50, maxProperties: 3, maxBookingsPerMonth: Infinity, maxExtras: Infinity },
  enterprise: { maxRooms: Infinity, maxProperties: Infinity, maxBookingsPerMonth: Infinity, maxExtras: Infinity },
};

export const PLAN_FEATURES: Record<Plan, Feature[]> = {
  free: [
    "csv_export",
    "digital_guide",
  ],
  pro: [
    "csv_export",
    "unlimited_rooms",
    "ai_replies",
    "ai_translation",
    "ai_listing",
    "task_management",
    "smart_lock",
    "digital_guide",
    "whatsapp",
    "priority_support",
    "team_management",
    "custom_branding",
    "id_pre_booking",
    "automated_checkin",
  ],
  business: [
    "csv_export",
    "unlimited_rooms",
    "ai_replies",
    "ai_translation",
    "ai_listing",
    "ai_concierge",
    "ai_dynamic_pricing",
    "task_management",
    "smart_lock",
    "digital_guide",
    "whatsapp",
    "ota_sync",
    "pnl_analytics",
    "loyalty_automation",
    "custom_branding",
    "priority_support",
    "dedicated_support",
    "team_management",
    "multi_property",
    "id_pre_booking",
    "automated_checkin",
  ],
  enterprise: [
    "csv_export",
    "unlimited_rooms",
    "unlimited_properties",
    "ai_replies",
    "ai_translation",
    "ai_listing",
    "ai_concierge",
    "ai_dynamic_pricing",
    "task_management",
    "smart_lock",
    "digital_guide",
    "whatsapp",
    "ota_sync",
    "pnl_analytics",
    "loyalty_automation",
    "custom_branding",
    "priority_support",
    "dedicated_support",
    "team_management",
    "api_access",
    "white_label",
    "sso_saml",
    "audit_trail",
    "sla_guarantee",
    "multi_property",
    "id_pre_booking",
    "automated_checkin",
  ],
};

export const PLAN_LABELS: Record<Plan, string> = {
  free: "Free",
  pro: "Pro",
  business: "Business",
  enterprise: "Enterprise",
};

export const PLAN_PRICES: Record<Plan, number> = {
  free: 0,
  pro: 49,
  business: 149,
  enterprise: -1, // Contact us — custom pricing
};

export function hasFeature(plan: Plan, feature: Feature): boolean {
  return PLAN_FEATURES[plan].includes(feature);
}

export function canAddRoom(plan: Plan, currentRoomCount: number): boolean {
  return currentRoomCount < PLAN_LIMITS[plan].maxRooms;
}

/** Returns the minimum plan required for a feature */
export function requiredPlan(feature: Feature): Plan {
  if (PLAN_FEATURES.free.includes(feature)) return "free";
  if (PLAN_FEATURES.pro.includes(feature)) return "pro";
  if (PLAN_FEATURES.business.includes(feature)) return "business";
  return "enterprise";
}

export type BillingModel = "legacy" | "per_unit";

export interface PlanConfig {
  features: Feature[];
  limits: { maxRooms: number; maxProperties: number; maxBookingsPerMonth: number; maxExtras: number };
}

// per_unit Pro limits: the self-service ceiling (Enterprise above these).
export const PER_UNIT_PRO_LIMITS = {
  maxRooms: 30,
  maxProperties: 5,
  maxBookingsPerMonth: Infinity,
  maxExtras: Infinity,
} as const;

/**
 * Effective feature/limit config for a property, given its billing model.
 * `per_unit` Pro = everything (the business feature set — no paywall) + the
 * 5-property / 30-unit ceiling. Every other (plan, billingModel) pair returns
 * today's static config unchanged — this is what keeps the engine dormant.
 */
export function effectivePlanConfig(plan: Plan, billingModel: BillingModel): PlanConfig {
  if (plan === "pro" && billingModel === "per_unit") {
    return { features: PLAN_FEATURES.business, limits: { ...PER_UNIT_PRO_LIMITS } };
  }
  return { features: PLAN_FEATURES[plan], limits: PLAN_LIMITS[plan] };
}
