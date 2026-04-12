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
  it("free plan allows 1 room", () => {
    expect(PLAN_LIMITS.free.maxRooms).toBe(1);
  });

  it("pro plan allows 5 rooms", () => {
    expect(PLAN_LIMITS.pro.maxRooms).toBe(5);
  });

  it("business plan allows 10 rooms", () => {
    expect(PLAN_LIMITS.business.maxRooms).toBe(10);
  });

  it("free plan has 10 bookings/month limit", () => {
    expect(PLAN_LIMITS.free.maxBookingsPerMonth).toBe(10);
  });

  it("pro plan has unlimited bookings", () => {
    expect(PLAN_LIMITS.pro.maxBookingsPerMonth).toBe(Infinity);
  });
});

describe("PLAN_PRICES", () => {
  it("free is €0", () => {
    expect(PLAN_PRICES.free).toBe(0);
  });

  it("pro is €29", () => {
    expect(PLAN_PRICES.pro).toBe(29);
  });

  it("business is €59", () => {
    expect(PLAN_PRICES.business).toBe(59);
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

  it("pro does not have unlimited_properties", () => {
    expect(hasFeature("pro", "unlimited_properties")).toBe(false);
  });

  it("business has everything", () => {
    expect(hasFeature("business", "unlimited_properties")).toBe(true);
    expect(hasFeature("business", "ai_concierge")).toBe(true);
    expect(hasFeature("business", "custom_branding")).toBe(true);
  });
});

describe("canAddRoom", () => {
  it("free can add when 0 rooms", () => {
    expect(canAddRoom("free", 0)).toBe(true);
  });

  it("free cannot add when 1 room", () => {
    expect(canAddRoom("free", 1)).toBe(false);
  });

  it("pro can add when 4 rooms", () => {
    expect(canAddRoom("pro", 4)).toBe(true);
  });

  it("pro cannot add when 5 rooms", () => {
    expect(canAddRoom("pro", 5)).toBe(false);
  });

  it("business can add when 9 rooms", () => {
    expect(canAddRoom("business", 9)).toBe(true);
  });
});

describe("requiredPlan", () => {
  it("csv_export requires free", () => {
    expect(requiredPlan("csv_export")).toBe("free");
  });

  it("ai_replies requires pro", () => {
    expect(requiredPlan("ai_replies")).toBe("pro");
  });

  it("unlimited_properties requires business", () => {
    expect(requiredPlan("unlimited_properties")).toBe("business");
  });
});

describe("PLAN_LABELS", () => {
  it("has labels for all plans", () => {
    expect(PLAN_LABELS.free).toBe("Free");
    expect(PLAN_LABELS.pro).toBe("Pro");
    expect(PLAN_LABELS.business).toBe("Business");
  });
});
