/* eslint-disable @typescript-eslint/no-explicit-any */
import { describe, expect, it, vi } from "vitest";
import { PER_UNIT_CATALOG, findOrCreatePerUnitPrices } from "../plans";

function makeStripeMock() {
  const products = { data: [] as any[] };
  const prices = { data: [] as any[] };
  return {
    products: {
      list: vi.fn(async () => products),
      create: vi.fn(async (args: any) => {
        const p = { id: `prod_${products.data.length}`, ...args };
        products.data.push(p);
        return p;
      }),
    },
    prices: {
      list: vi.fn(async () => prices),
      create: vi.fn(async (args: any) => {
        const p = { id: `price_${prices.data.length}`, ...args };
        prices.data.push(p);
        return p;
      }),
    },
  } as any;
}

describe("findOrCreatePerUnitPrices", () => {
  it("mints the three recurring prices with correct amounts (monthly EUR)", async () => {
    const stripe = makeStripeMock();
    const r = await findOrCreatePerUnitPrices(stripe, { interval: "month", currency: "eur" });
    expect(r.base_first_property.unit_amount).toBe(1900);
    expect(r.additional_property.unit_amount).toBe(1000);
    expect(r.per_unit.unit_amount).toBe(800);
    expect(r.base_first_property.recurring?.interval).toBe("month");
    expect(r.base_first_property.currency).toBe("eur");
  });

  it("annual amounts are ×10 the monthly", async () => {
    const stripe = makeStripeMock();
    const r = await findOrCreatePerUnitPrices(stripe, { interval: "year", currency: "eur" });
    expect(r.base_first_property.unit_amount).toBe(19000);
    expect(r.per_unit.unit_amount).toBe(8000);
    expect(r.base_first_property.recurring?.interval).toBe("year");
  });

  it("is idempotent — a second call creates no new prices", async () => {
    const stripe = makeStripeMock();
    await findOrCreatePerUnitPrices(stripe, { interval: "month", currency: "eur" });
    const createsAfterFirst = stripe.prices.create.mock.calls.length;
    await findOrCreatePerUnitPrices(stripe, { interval: "month", currency: "eur" });
    expect(stripe.prices.create.mock.calls.length).toBe(createsAfterFirst);
    expect(stripe.products.create.mock.calls.length).toBe(1);
  });

  it("CHF uses the same numbers, different currency", async () => {
    const stripe = makeStripeMock();
    const r = await findOrCreatePerUnitPrices(stripe, { interval: "month", currency: "chf" });
    expect(r.per_unit.unit_amount).toBe(800);
    expect(r.per_unit.currency).toBe("chf");
  });

  it("PER_UNIT_CATALOG matches the revenue model", () => {
    expect(PER_UNIT_CATALOG.base_first_property.month).toBe(1900);
    expect(PER_UNIT_CATALOG.additional_property.month).toBe(1000);
    expect(PER_UNIT_CATALOG.per_unit.month).toBe(800);
  });
});
