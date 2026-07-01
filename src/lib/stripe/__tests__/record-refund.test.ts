import { describe, it, expect } from "vitest";
import { recordRefund, sumRecordedRefunds } from "../record-refund";

function makeAdmin(opts: { insertError?: { code: string } | null; rows?: Array<{ amount: number }> }) {
  const inserts: Array<Record<string, unknown>> = [];
  const admin = {
    inserts,
    from() {
      return {
        insert: (row: Record<string, unknown>) => {
          inserts.push(row);
          return Promise.resolve({ error: opts.insertError ?? null });
        },
        select() {
          const chain: Record<string, unknown> = {};
          chain.eq = () => chain;
          // terminal: second .eq resolves the query
          chain.eq = () => ({
            eq: () => Promise.resolve({ data: opts.rows ?? [], error: null }),
          });
          return chain;
        },
      };
    },
  };
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return admin as any;
}

describe("recordRefund (C-5)", () => {
  it("inserts a negative kind='refund' row keyed by the refund id", async () => {
    const admin = makeAdmin({});
    await recordRefund(admin, { bookingId: "b1", refundId: "re_1", amount: 30 });
    expect(admin.inserts[0]).toMatchObject({
      booking_id: "b1",
      amount: -30,
      stripe_id: "re_1",
      kind: "refund",
      status: "completed",
    });
  });

  it("always stores a negative amount even if a positive is passed", async () => {
    const admin = makeAdmin({});
    await recordRefund(admin, { bookingId: "b1", refundId: "re_2", amount: 50 });
    expect(admin.inserts[0].amount).toBe(-50);
  });

  it("swallows a 23505 unique violation (idempotent replay)", async () => {
    const admin = makeAdmin({ insertError: { code: "23505" } });
    await expect(
      recordRefund(admin, { bookingId: "b1", refundId: "re_dup", amount: 10 })
    ).resolves.toBeUndefined();
  });
});

describe("sumRecordedRefunds (C-5)", () => {
  it("sums the absolute value of recorded refund rows", async () => {
    const admin = makeAdmin({ rows: [{ amount: -30 }, { amount: -20 }] });
    expect(await sumRecordedRefunds(admin, "b1")).toBe(50);
  });

  it("returns 0 when there are no refund rows", async () => {
    const admin = makeAdmin({ rows: [] });
    expect(await sumRecordedRefunds(admin, "b1")).toBe(0);
  });
});
