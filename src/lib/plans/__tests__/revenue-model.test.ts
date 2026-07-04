import { describe, it, expect } from "vitest";
import { computePrice, isEnterpriseScale, REVENUE_MODEL } from "../revenue-model";

describe("computePrice — base + per-unit revenue model", () => {
  it("matches the spec worked examples", () => {
    expect(computePrice({ properties: 1, units: 3 }).monthly).toBe(43);   // B&B, 3 rooms
    expect(computePrice({ properties: 1, units: 8 }).monthly).toBe(83);   // boutique, 8 rooms
    expect(computePrice({ properties: 1, units: 15 }).monthly).toBe(139); // residence, 15 units
    // NB: the design-doc table shows "€111" for this row — that's an arithmetic
    // typo; 19 + 10 + 10×8 = 109. The formula (authoritative) yields 109.
    expect(computePrice({ properties: 2, units: 10 }).monthly).toBe(109);
    expect(computePrice({ properties: 3, units: 30 }).monthly).toBe(279); // 3 props, 30 units
  });

  it("exposes the breakdown", () => {
    const r = computePrice({ properties: 3, units: 30 });
    expect(r.breakdown).toEqual({ base: 19, additionalProperties: 20, unitsTotal: 240 });
  });

  it("bills annual as 10 months (~17% off)", () => {
    const r = computePrice({ properties: 1, units: 8 });
    expect(r.annual).toBe(r.monthly * REVENUE_MODEL.annualMonthsCharged);
    expect(r.annual).toBe(830);
  });

  it("uses the same numbers for CHF (geo-labelled)", () => {
    const eur = computePrice({ properties: 1, units: 8, currency: "EUR" });
    const chf = computePrice({ properties: 1, units: 8, currency: "CHF" });
    expect(chf.monthly).toBe(eur.monthly);
    expect(chf.currency).toBe("CHF");
  });

  it("flags Enterprise strictly ABOVE the ceiling, not at it", () => {
    expect(computePrice({ properties: 5, units: 30 }).requiresEnterprise).toBe(false); // at ceiling
    expect(computePrice({ properties: 6, units: 1 }).requiresEnterprise).toBe(true);   // >5 properties
    expect(computePrice({ properties: 1, units: 31 }).requiresEnterprise).toBe(true);  // >30 units
    expect(isEnterpriseScale(3, 30)).toBe(false);
    expect(isEnterpriseScale(1, 31)).toBe(true);
  });

  it("clamps to at least one property and non-negative units", () => {
    expect(computePrice({ properties: 0, units: 0 }).monthly).toBe(19); // 1 property, 0 units
    expect(computePrice({ properties: -3, units: -5 }).monthly).toBe(19);
  });
});
