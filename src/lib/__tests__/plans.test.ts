import { describe, it, expect } from "vitest";
import {
  hasFeature,
  canAddRoom,
  requiredPlan,
  PLAN_LIMITS,
  PLAN_PRICES,
  PLAN_LABELS,
} from "../plans/config";

describe("PLAN_LIMITS", () => {
  it("free plan allows 3 rooms", () => {
    expect(PLAN_LIMITS.free.maxRooms).toBe(3);
  });

  it("pro plan allows 15 rooms", () => {
    expect(PLAN_LIMITS.pro.maxRooms).toBe(15);
  });

  it("business plan allows 50 rooms", () => {
    expect(PLAN_LIMITS.business.maxRooms).toBe(50);
  });

  it("enterprise plan allows unlimited rooms", () => {
    expect(PLAN_LIMITS.enterprise.maxRooms).toBe(Infinity);
  });

  it("free plan has 10 bookings/month limit", () => {
    expect(PLAN_LIMITS.free.maxBookingsPerMonth).toBe(10);
  });

  it("pro plan has unlimited bookings", () => {
    expect(PLAN_LIMITS.pro.maxBookingsPerMonth).toBe(Infinity);
  });

  it("business plan allows 3 properties", () => {
    expect(PLAN_LIMITS.business.maxProperties).toBe(3);
  });
});

describe("PLAN_PRICES", () => {
  it("free is €0", () => {
    expect(PLAN_PRICES.free).toBe(0);
  });

  it("pro is €49", () => {
    expect(PLAN_PRICES.pro).toBe(49);
  });

  it("business is €149", () => {
    expect(PLAN_PRICES.business).toBe(149);
  });

  it("enterprise is contact us", () => {
    expect(PLAN_PRICES.enterprise).toBe(-1);
  });
});

describe("hasFeature", () => {
  it("free has csv_export", () => {
    expect(hasFeature("free", "csv_export")).toBe(true);
  });

  it("free does not have ai_replies", () => {
    expect(hasFeature("free", "ai_replies")).toBe(false);
  });

  it("pro has ai_replies", () => {
    expect(hasFeature("pro", "ai_replies")).toBe(true);
  });

  it("free does not have ai_listing", () => {
    expect(hasFeature("free", "ai_listing")).toBe(false);
  });

  it("pro has ai_listing", () => {
    expect(hasFeature("pro", "ai_listing")).toBe(true);
  });

  it("pro does not have unlimited_properties", () => {
    expect(hasFeature("pro", "unlimited_properties")).toBe(false);
  });

  it("business has ai_concierge and multi_property", () => {
    expect(hasFeature("business", "ai_concierge")).toBe(true);
    expect(hasFeature("business", "multi_property")).toBe(true);
    expect(hasFeature("business", "custom_branding")).toBe(true);
  });

  it("business does not have enterprise features", () => {
    expect(hasFeature("business", "api_access")).toBe(false);
    expect(hasFeature("business", "white_label")).toBe(false);
    expect(hasFeature("business", "sso_saml")).toBe(false);
  });

  it("enterprise has everything", () => {
    expect(hasFeature("enterprise", "unlimited_properties")).toBe(true);
    expect(hasFeature("enterprise", "api_access")).toBe(true);
    expect(hasFeature("enterprise", "white_label")).toBe(true);
    expect(hasFeature("enterprise", "sso_saml")).toBe(true);
    expect(hasFeature("enterprise", "audit_trail")).toBe(true);
    expect(hasFeature("enterprise", "sla_guarantee")).toBe(true);
  });
});

describe("canAddRoom", () => {
  it("free can add when 0 rooms", () => {
    expect(canAddRoom("free", 0)).toBe(true);
  });

  it("free cannot add when 3 rooms", () => {
    expect(canAddRoom("free", 3)).toBe(false);
  });

  it("pro can add when 14 rooms", () => {
    expect(canAddRoom("pro", 14)).toBe(true);
  });

  it("pro cannot add when 15 rooms", () => {
    expect(canAddRoom("pro", 15)).toBe(false);
  });

  it("business can add when 49 rooms", () => {
    expect(canAddRoom("business", 49)).toBe(true);
  });

  it("enterprise can always add rooms", () => {
    expect(canAddRoom("enterprise", 1000)).toBe(true);
  });
});

describe("requiredPlan", () => {
  it("csv_export requires free", () => {
    expect(requiredPlan("csv_export")).toBe("free");
  });

  it("ai_replies requires pro", () => {
    expect(requiredPlan("ai_replies")).toBe("pro");
  });

  it("ai_concierge requires business", () => {
    expect(requiredPlan("ai_concierge")).toBe("business");
  });

  it("api_access requires enterprise", () => {
    expect(requiredPlan("api_access")).toBe("enterprise");
  });
});

describe("PLAN_LABELS", () => {
  it("has labels for all plans", () => {
    expect(PLAN_LABELS.free).toBe("Free");
    expect(PLAN_LABELS.pro).toBe("Pro");
    expect(PLAN_LABELS.business).toBe("Business");
    expect(PLAN_LABELS.enterprise).toBe("Enterprise");
  });
});
