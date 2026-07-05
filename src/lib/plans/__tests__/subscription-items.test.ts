import { describe, expect, it } from "vitest";
import { composeSubscriptionItems } from "../subscription-items";

describe("composeSubscriptionItems", () => {
  it("single property, 3 units → base + per_unit(3), no additional-property line", () => {
    const r = composeSubscriptionItems({ properties: 1, units: 3 });
    expect(r.requiresEnterprise).toBe(false);
    expect(r.monthly).toBe(43); // 19 + 3×8, mirrors computePrice
    expect(r.items).toEqual([
      { priceKind: "base_first_property", quantity: 1 },
      { priceKind: "per_unit", quantity: 3 },
    ]);
  });

  it("2 properties, 10 units → base + additional_property(1) + per_unit(10)", () => {
    const r = composeSubscriptionItems({ properties: 2, units: 10 });
    expect(r.monthly).toBe(109); // 19 + 10 + 10×8
    expect(r.items).toEqual([
      { priceKind: "base_first_property", quantity: 1 },
      { priceKind: "additional_property", quantity: 1 },
      { priceKind: "per_unit", quantity: 10 },
    ]);
  });

  it("omits per_unit line when units is 0", () => {
    const r = composeSubscriptionItems({ properties: 1, units: 0 });
    expect(r.items).toEqual([{ priceKind: "base_first_property", quantity: 1 }]);
  });

  it("above the ceiling → requiresEnterprise, no items", () => {
    const r = composeSubscriptionItems({ properties: 6, units: 3 });
    expect(r.requiresEnterprise).toBe(true);
    expect(r.items).toEqual([]);
  });

  it("clamps and floors bad input (0 properties, negative units)", () => {
    const r = composeSubscriptionItems({ properties: 0, units: -5 });
    expect(r.items).toEqual([{ priceKind: "base_first_property", quantity: 1 }]);
    expect(r.monthly).toBe(19);
  });
});
