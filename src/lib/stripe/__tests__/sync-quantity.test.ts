/* eslint-disable @typescript-eslint/no-explicit-any */
import { describe, expect, it, vi } from "vitest";
import { syncSubscriptionQuantity } from "../sync-quantity";

describe("syncSubscriptionQuantity", () => {
  it("no-ops when the owner has no per_unit subscription", async () => {
    const stripe = { subscriptions: { retrieve: vi.fn(), update: vi.fn() } } as any;
    const r = await syncSubscriptionQuantity("owner1", stripe, {
      countProperties: async () => 1,
      countUnits: async () => 3,
      loadPerUnitSub: async () => null,
    });
    expect(r.synced).toBe(false);
    expect(stripe.subscriptions.update).not.toHaveBeenCalled();
  });

  it("updates item quantities for a per_unit subscription", async () => {
    const stripe = {
      products: { list: vi.fn(async () => ({ data: [{ id: "prod_0", metadata: { bedly_product: "pro_per_unit" } }] })), create: vi.fn() },
      prices: {
        list: vi.fn(async () => ({ data: [
          { id: "price_base", metadata: { bedly_price_kind: "base_first_property" }, unit_amount: 1900, currency: "eur", recurring: { interval: "month" } },
          { id: "price_unit", metadata: { bedly_price_kind: "per_unit" }, unit_amount: 800, currency: "eur", recurring: { interval: "month" } },
          { id: "price_addl", metadata: { bedly_price_kind: "additional_property" }, unit_amount: 1000, currency: "eur", recurring: { interval: "month" } },
        ] })),
        create: vi.fn(),
      },
      subscriptions: {
        retrieve: vi.fn(async () => ({
          id: "sub_1",
          items: {
            data: [
              { id: "si_base", price: { metadata: { bedly_price_kind: "base_first_property" } } },
              { id: "si_unit", price: { metadata: { bedly_price_kind: "per_unit" } } },
            ],
          },
        })),
        update: vi.fn(async () => ({})),
      },
    } as any;

    const r = await syncSubscriptionQuantity("owner1", stripe, {
      countProperties: async () => 1,
      countUnits: async () => 5,
      loadPerUnitSub: async () => ({ subscriptionId: "sub_1", interval: "month", currency: "eur" }),
    });

    expect(r.synced).toBe(true);
    expect(stripe.subscriptions.update).toHaveBeenCalledWith(
      "sub_1",
      expect.objectContaining({
        items: expect.arrayContaining([
          { id: "si_base", quantity: 1 },
          { id: "si_unit", quantity: 5 },
        ]),
        proration_behavior: "create_prorations",
      }),
    );
  });
});
