export type Plan = "free" | "pro" | "business";

export type Feature =
  | "unlimited_rooms"
  | "unlimited_properties"
  | "ai_replies"
  | "ai_translation"
  | "ai_concierge"
  | "ai_dynamic_pricing"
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
  | "csv_export";

export const PLAN_LIMITS: Record<Plan, { maxRooms: number; maxProperties: number; maxBookingsPerMonth: number; maxExtras: number }> = {
  free: { maxRooms: 1, maxProperties: 1, maxBookingsPerMonth: 10, maxExtras: 2 },
  pro: { maxRooms: 5, maxProperties: 1, maxBookingsPerMonth: Infinity, maxExtras: Infinity },
  business: { maxRooms: 10, maxProperties: Infinity, maxBookingsPerMonth: Infinity, maxExtras: Infinity },
};

export const PLAN_FEATURES: Record<Plan, Feature[]> = {
  free: [
    "csv_export",
  ],
  pro: [
    "csv_export",
    "unlimited_rooms",
    "ai_replies",
    "ai_translation",
    "task_management",
    "smart_lock",
    "digital_guide",
    "whatsapp",
    "priority_support",
    "team_management",
  ],
  business: [
    "csv_export",
    "unlimited_rooms",
    "unlimited_properties",
    "ai_replies",
    "ai_translation",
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
  ],
};

export const PLAN_LABELS: Record<Plan, string> = {
  free: "Free",
  pro: "Pro",
  business: "Business",
};

export const PLAN_PRICES: Record<Plan, number> = {
  free: 0,
  pro: 29,
  business: 59,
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
  return "business";
}
