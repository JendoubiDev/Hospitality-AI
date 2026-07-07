/* eslint-disable @typescript-eslint/no-explicit-any */
import { describe, expect, it, vi } from "vitest";
import { loadOwnerBillingBasis } from "../primary-country";

function adminMock(props: { id: string; country: string | null; created_at: string }[], roomCount: number) {
  return {
    from: (table: string) => ({
      select: () => ({
        // properties query: select().eq().is().order()
        eq: () => ({
          is: () => ({
            order: () => Promise.resolve({ data: props }),
          }),
        }),
        // rooms count: select().in()  (no active filter)
        in: () => Promise.resolve({ count: roomCount }),
      }),
    }),
  } as any;
}

describe("loadOwnerBillingBasis", () => {
  it("returns counts + currency from the earliest-created property", async () => {
    const admin = adminMock(
      [
        { id: "p1", country: "CH", created_at: "2026-01-01" },
        { id: "p2", country: "IT", created_at: "2026-02-01" },
      ],
      7,
    );
    const r = await loadOwnerBillingBasis(admin, "owner1");
    expect(r.properties).toBe(2);
    expect(r.units).toBe(7);
    expect(r.currency).toBe("chf"); // primary (earliest) is CH
  });

  it("defaults to 1 property / 0 units / eur when the owner has none", async () => {
    const admin = adminMock([], 0);
    const r = await loadOwnerBillingBasis(admin, "owner1");
    expect(r).toEqual({ properties: 1, units: 0, currency: "eur" });
  });
});
