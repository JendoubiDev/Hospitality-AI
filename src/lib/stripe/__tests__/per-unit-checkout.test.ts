/* eslint-disable @typescript-eslint/no-explicit-any */
import { describe, expect, it, vi } from "vitest";
import { buildPerUnitLineItems } from "../per-unit-checkout";

const stripe = {
  products: { list: vi.fn(async () => ({ data: [] })), create: vi.fn(async () => ({ id: "prod_0" })) },
  prices: {
    list: vi.fn(async () => ({ data: [] })),
    create: vi.fn(async (a: any) => ({ id: `price_${a.metadata.bedly_price_kind}_${a.recurring.interval}`, ...a })),
  },
} as any;

describe("buildPerUnitLineItems", () => {
  it("maps counts to Stripe line_items with quantities", async () => {
    const r = await buildPerUnitLineItems(stripe, { properties: 2, units: 10, interval: "month", currency: "eur" });
    expect(r.requiresEnterprise).toBe(false);
    expect(r.lineItems).toEqual([
      { price: "price_base_first_property_month", quantity: 1 },
      { price: "price_additional_property_month", quantity: 1 },
      { price: "price_per_unit_month", quantity: 10 },
    ]);
  });

  it("signals enterprise above the ceiling (no line items)", async () => {
    const r = await buildPerUnitLineItems(stripe, { properties: 6, units: 3, interval: "month", currency: "eur" });
    expect(r.requiresEnterprise).toBe(true);
    expect(r.lineItems).toEqual([]);
  });
});
