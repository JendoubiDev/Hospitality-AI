import { describe, expect, it, vi, beforeEach } from "vitest";
import type Stripe from "stripe";
import type { createAdminClient } from "@/lib/supabase/admin";

// First unit harness for processCheckoutSession (issue #93 gap) — focused on
// the payments-row write paths: the C·N-3 pre-check and the #463 23505 ack.

vi.mock("next/server", () => ({
  // after() side-effects (receipt email) are out of scope — don't run them.
  after: vi.fn(),
}));
vi.mock("@/lib/slack", () => ({
  notifySlack: vi.fn(),
  notifySlackForHost: vi.fn(),
}));
vi.mock("@/lib/email/payment-receipt", () => ({
  sendPaymentReceipt: vi.fn(),
}));
vi.mock("@/lib/push/notify-host", () => ({
  notifyHostNewBooking: vi.fn(),
  notifyHostPaymentReceived: vi.fn(),
}));

const { processCheckoutSession } = await import("../process-checkout-session");

// ─── Mutable per-test fixtures ───
let piAlreadyRecorded = false; // C·N-3 pre-check lookup (payments by stripe_id)
let scheduledRowExists = false; // scheduled-payment lookup (payments by status)
const paymentsInsertMock = vi.fn().mockResolvedValue({ error: null });
const paymentsUpdateMock = vi.fn().mockResolvedValue({ error: null });

function makeSupabase() {
  const bookingRow = {
    id: "book_1",
    room_id: "room_1",
    check_in: "2026-08-01",
    check_out: "2026-08-05",
    paid: 0,
  };
  return {
    from: (table: string) => {
      if (table === "bookings") {
        const builder: Record<string, unknown> = {
          select: () => builder,
          eq: () => builder,
          neq: () => builder,
          lt: () => builder,
          gt: () => builder,
          single: () => Promise.resolve({ data: { ...bookingRow }, error: null }),
          // The C-16 overlap query is awaited without .single() — thenable, no overlaps.
          then: (onFulfilled: (r: unknown) => unknown) =>
            Promise.resolve({ data: [], error: null }).then(onFulfilled),
          update: () => ({ eq: () => Promise.resolve({ error: null }) }),
        };
        return builder;
      }
      if (table === "payments") {
        function makeBuilder(filters: Record<string, unknown>): Record<string, unknown> {
          const builder: Record<string, unknown> = {
            select: () => builder,
            eq: (col: string, val: unknown) => makeBuilder({ ...filters, [col]: val }),
            limit: () => builder,
            maybeSingle: () => {
              if (filters.stripe_id) {
                return Promise.resolve({
                  data: piAlreadyRecorded ? { id: "pay_1" } : null,
                  error: null,
                });
              }
              if (filters.status === "scheduled") {
                return Promise.resolve({
                  data: scheduledRowExists ? { id: "pay_sched" } : null,
                  error: null,
                });
              }
              return Promise.resolve({ data: null, error: null });
            },
            update: (payload: Record<string, unknown>) => ({
              eq: () => paymentsUpdateMock(payload),
            }),
            insert: (payload: Record<string, unknown>) => paymentsInsertMock(payload),
          };
          return builder;
        }
        return makeBuilder({});
      }
      if (table === "properties") {
        const builder: Record<string, unknown> = {
          select: () => builder,
          eq: () => builder,
          single: () => Promise.resolve({ data: null, error: null }),
        };
        return builder;
      }
      throw new Error(`Unexpected table ${table}`);
    },
  } as unknown as ReturnType<typeof createAdminClient>;
}

const stripeMock = {
  paymentIntents: {
    retrieve: vi.fn().mockResolvedValue({ payment_method: "pm_1" }),
  },
} as unknown as Stripe;

function makeSession(overrides: Partial<Stripe.Checkout.Session> = {}) {
  return {
    id: "cs_1",
    payment_intent: "pi_1",
    amount_total: 10000,
    customer: null,
    payment_method_types: ["card"],
    metadata: { booking_ref: "CS-ABC123", payment_kind: "full" },
    ...overrides,
  } as unknown as Stripe.Checkout.Session;
}

beforeEach(() => {
  piAlreadyRecorded = false;
  scheduledRowExists = false;
  paymentsInsertMock.mockClear();
  paymentsInsertMock.mockResolvedValue({ error: null });
  paymentsUpdateMock.mockClear();
});

describe("processCheckoutSession — payments write paths", () => {
  it("inserts a fresh completed payment row when nothing is recorded yet", async () => {
    await processCheckoutSession(makeSession(), stripeMock, makeSupabase(), {});
    expect(paymentsInsertMock).toHaveBeenCalledWith(
      expect.objectContaining({
        booking_id: "book_1",
        stripe_id: "pi_1",
        status: "completed",
        kind: "full",
      })
    );
  });

  it("C·N-3: skips the payment write entirely when the PI is already recorded", async () => {
    piAlreadyRecorded = true;
    await processCheckoutSession(makeSession(), stripeMock, makeSupabase(), {});
    expect(paymentsInsertMock).not.toHaveBeenCalled();
    expect(paymentsUpdateMock).not.toHaveBeenCalled();
  });

  it("promotes a scheduled row instead of inserting when one exists", async () => {
    scheduledRowExists = true;
    await processCheckoutSession(makeSession(), stripeMock, makeSupabase(), {});
    expect(paymentsUpdateMock).toHaveBeenCalledWith(
      expect.objectContaining({ status: "completed", stripe_id: "pi_1" })
    );
    expect(paymentsInsertMock).not.toHaveBeenCalled();
  });

  it("#463: acks (does not throw) when the fresh insert hits the stripe_id unique index", async () => {
    paymentsInsertMock.mockResolvedValue({ error: { code: "23505", message: "duplicate key" } });
    await expect(
      processCheckoutSession(makeSession(), stripeMock, makeSupabase(), {})
    ).resolves.toBeUndefined();
    // Exactly one attempt — a 23505 must not trigger the withRetry loop
    // (redelivery/retry would hit the same conflict forever).
    expect(paymentsInsertMock).toHaveBeenCalledTimes(1);
  });

  it("still throws (→ webhook 500 → Stripe redelivery) on a non-23505 insert error", async () => {
    paymentsInsertMock.mockResolvedValue({ error: { code: "42501", message: "permission denied" } });
    await expect(
      processCheckoutSession(makeSession(), stripeMock, makeSupabase(), {})
    ).rejects.toMatchObject({ code: "42501" });
    // withRetry exhausts its 3 attempts before surfacing the error.
    expect(paymentsInsertMock).toHaveBeenCalledTimes(3);
  });
});
