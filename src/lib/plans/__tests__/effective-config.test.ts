import { describe, expect, it } from "vitest";
import { effectivePlanConfig, PLAN_FEATURES, PLAN_LIMITS } from "../config";

describe("effectivePlanConfig", () => {
  it("legacy pro is byte-for-byte today's pro config", () => {
    const c = effectivePlanConfig("pro", "legacy");
    expect(c.features).toEqual(PLAN_FEATURES.pro);
    expect(c.limits).toEqual(PLAN_LIMITS.pro);
  });

  it("per_unit pro unlocks the full (business) feature set", () => {
    const c = effectivePlanConfig("pro", "per_unit");
    expect(c.features).toEqual(PLAN_FEATURES.business);
    expect(c.features).toContain("ai_concierge");
    expect(c.features).toContain("multi_property");
  });

  it("per_unit pro limits are 5 properties / 30 units, unlimited bookings", () => {
    const c = effectivePlanConfig("pro", "per_unit");
    expect(c.limits.maxProperties).toBe(5);
    expect(c.limits.maxRooms).toBe(30);
    expect(c.limits.maxBookingsPerMonth).toBe(Infinity);
  });

  it("free is unchanged regardless of billing_model (dormancy fence)", () => {
    expect(effectivePlanConfig("free", "legacy")).toEqual({
      features: PLAN_FEATURES.free,
      limits: PLAN_LIMITS.free,
    });
    expect(effectivePlanConfig("free", "per_unit")).toEqual({
      features: PLAN_FEATURES.free,
      limits: PLAN_LIMITS.free,
    });
  });

  it("only pro+per_unit takes the branch; business/enterprise fall through", () => {
    expect(effectivePlanConfig("business", "per_unit").limits).toEqual(PLAN_LIMITS.business);
    expect(effectivePlanConfig("enterprise", "per_unit").features).toEqual(PLAN_FEATURES.enterprise);
  });
});
