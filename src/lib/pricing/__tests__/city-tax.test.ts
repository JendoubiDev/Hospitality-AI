import { describe, it, expect } from "vitest";
import { readCityTaxConfig, calcCityTax, type CityTaxConfig } from "../city-tax";

const CFG: CityTaxConfig = { enabled: true, adult_rate: 4.3, child_rate: 0, collect: "online" };

describe("readCityTaxConfig", () => {
  it("parses a valid settings blob", () => {
    expect(readCityTaxConfig({ city_tax: { enabled: true, adult_rate: "4.30", child_rate: 0, collect: "onsite" } }))
      .toEqual({ enabled: true, adult_rate: 4.3, child_rate: 0, collect: "onsite" });
  });
  it("returns null when missing, disabled, or malformed", () => {
    expect(readCityTaxConfig({})).toBeNull();
    expect(readCityTaxConfig({ city_tax: { enabled: false, adult_rate: 4.3, child_rate: 0, collect: "online" } })).toBeNull();
    expect(readCityTaxConfig({ city_tax: { enabled: true, adult_rate: "abc", child_rate: 0, collect: "online" } })).toBeNull();
    expect(readCityTaxConfig({ city_tax: { enabled: true, adult_rate: 4.3, child_rate: 0, collect: "weird" } })).toBeNull();
    expect(readCityTaxConfig(null)).toBeNull();
  });
  it("rejects negative rates", () => {
    expect(readCityTaxConfig({ city_tax: { enabled: true, adult_rate: -1, child_rate: 0, collect: "online" } })).toBeNull();
  });
});

describe("calcCityTax", () => {
  it("adult_rate × adults × nights", () => {
    expect(calcCityTax(CFG, { adults: 2, children: 0 }, 3)).toBe(25.8);
  });
  it("children at child_rate (default exempt)", () => {
    expect(calcCityTax(CFG, { adults: 2, children: 2 }, 3)).toBe(25.8);
    expect(calcCityTax({ ...CFG, child_rate: 2 }, { adults: 2, children: 2 }, 3)).toBe(37.8);
  });
  it("rounds to 2 decimals", () => {
    expect(calcCityTax({ ...CFG, adult_rate: 1.111 }, { adults: 3, children: 0 }, 3)).toBe(10);
  });
  it("zero for zero nights or zero party", () => {
    expect(calcCityTax(CFG, { adults: 0, children: 0 }, 3)).toBe(0);
    expect(calcCityTax(CFG, { adults: 2, children: 0 }, 0)).toBe(0);
  });
});
