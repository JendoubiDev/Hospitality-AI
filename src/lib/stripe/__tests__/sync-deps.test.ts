/* eslint-disable @typescript-eslint/no-explicit-any */
import { describe, expect, it, vi } from "vitest";
import { buildSyncDeps } from "../sync-deps";

function admin(props: any[], subId: string | null, roomCount = 3) {
  return {
    from: (t: string) => ({
      select: (_c?: string, _o?: any) => ({
        eq: () => ({
          is: () => ({ then: (r: any) => r({ data: props }) }),   // properties list (awaited)
          in: () => Promise.resolve({ count: roomCount }),         // rooms count
          eq: () => ({
            is: () => ({
              limit: () => Promise.resolve({ data: subId ? [{ settings: { stripe_subscription_id: subId } }] : [] }),
            }),
          }),
        }),
      }),
    }),
  } as any;
}

describe("buildSyncDeps.loadPerUnitSub", () => {
  it("returns null when no per_unit property exists", async () => {
    const a = admin([{ id: "p1", billing_model: "legacy" }], null);
    const stripe = { subscriptions: { retrieve: vi.fn() } } as any;
    const deps = buildSyncDeps(a, stripe, "owner1");
    expect(await deps.loadPerUnitSub()).toBeNull();
  });

  it("returns sub id + interval/currency from the existing sub's price", async () => {
    const a = admin([{ id: "p1", billing_model: "per_unit" }], "sub_1");
    const stripe = {
      subscriptions: {
        retrieve: vi.fn(async () => ({
          id: "sub_1",
          items: { data: [{ price: { recurring: { interval: "year" }, currency: "chf" } }] },
        })),
      },
    } as any;
    const deps = buildSyncDeps(a, stripe, "owner1");
    expect(await deps.loadPerUnitSub()).toEqual({ subscriptionId: "sub_1", interval: "year", currency: "chf" });
  });
});
