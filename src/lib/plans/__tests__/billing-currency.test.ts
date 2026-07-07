import { describe, expect, it } from "vitest";
import { resolveBillingCurrency } from "../billing-currency";

describe("resolveBillingCurrency", () => {
  it("Switzerland → chf", () => {
    expect(resolveBillingCurrency("CH")).toBe("chf");
  });
  it("EU / everything else → eur", () => {
    expect(resolveBillingCurrency("IT")).toBe("eur");
    expect(resolveBillingCurrency("DE")).toBe("eur");
    expect(resolveBillingCurrency(null)).toBe("eur");
    expect(resolveBillingCurrency(undefined)).toBe("eur");
    expect(resolveBillingCurrency("")).toBe("eur");
  });
  it("is case-insensitive", () => {
    expect(resolveBillingCurrency("ch")).toBe("chf");
  });
});
