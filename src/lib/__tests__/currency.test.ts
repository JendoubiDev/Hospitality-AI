import { describe, it, expect } from "vitest";
import { formatMoney, currencySymbol, normalizeCurrency } from "../currency";

describe("normalizeCurrency", () => {
  it("maps chf/CHF to CHF", () => {
    expect(normalizeCurrency("chf")).toBe("CHF");
    expect(normalizeCurrency("CHF")).toBe("CHF");
  });
  it("defaults everything else to EUR", () => {
    expect(normalizeCurrency("eur")).toBe("EUR");
    expect(normalizeCurrency(null)).toBe("EUR");
    expect(normalizeCurrency(undefined)).toBe("EUR");
    expect(normalizeCurrency("usd")).toBe("EUR");
  });
});

describe("currencySymbol", () => {
  it("returns € for EUR and CHF for CHF", () => {
    expect(currencySymbol("EUR")).toBe("€");
    expect(currencySymbol("CHF")).toBe("CHF ");
  });
});

describe("formatMoney", () => {
  it("formats EUR compact symbol-first (no forced decimals)", () => {
    expect(formatMoney(435, "EUR")).toBe("€435");
    expect(formatMoney(435.5, "EUR")).toBe("€435.50");
  });
  it("formats CHF Swiss-style with apostrophe grouping and 2 decimals", () => {
    expect(formatMoney(1250, "CHF")).toBe("CHF 1'250.00");
    expect(formatMoney(4.3, "CHF")).toBe("CHF 4.30");
  });
  it("forces 2 decimals for EUR when decimals: 2", () => {
    expect(formatMoney(435, "EUR", { decimals: 2 })).toBe("€435.00");
  });
  it("groups EUR thousands", () => {
    expect(formatMoney(1250, "EUR")).toBe("€1,250");
  });
  it("guards non-finite amounts", () => {
    expect(formatMoney(NaN, "EUR")).toBe("€—");
    expect(formatMoney(Infinity, "CHF")).toBe("CHF —");
  });
  it("renders negatives with the documented symbol-first layout", () => {
    expect(formatMoney(-50, "EUR")).toBe("€-50");
    expect(formatMoney(-50, "CHF")).toBe("CHF -50.00");
  });
});
