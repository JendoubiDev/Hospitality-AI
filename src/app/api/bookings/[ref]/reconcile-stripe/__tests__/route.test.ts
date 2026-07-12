import { describe, expect, it, vi, beforeEach } from "vitest";
import { NextRequest } from "next/server";

let callerPropertyId = "prop_1";
let bookingPropertyId = "prop_1";

// Mutable per-test fixtures for the Stripe checkout session.
let sessionFixture = {
  payment_status: "paid",
  amount_total: 10000,
  payment_intent: "pi_1",
  metadata: { payment_kind: "full" } as { payment_kind: string },
  payment_method_types: ["card"],
};

// Mutable per-test fixture for the booking row.
let bookingFixture = {
  id: "book_1",
  status: "confirmed",
  paid: 100,
  total: 100,
  booking_ref: "CS-ABC123",
  stripe_checkout_session_id: "cs_1",
  stripe_account_id: null as string | null,
  stripe_payment_intent_id: "pi_1" as string | null,
  rooms: { property_id: bookingPropertyId },
};

// C·N-2: controls whether the existingPiRow lookup (by stripe_id + kind)
// finds a row already recorded for this payment intent.
let depositPiAlreadyRecorded = true;
const paymentsUpdateMock = vi.fn().mockResolvedValue({ error: null });
const paymentsInsertMock = vi.fn().mockResolvedValue({ error: null });
const bookingsUpdateMock = vi.fn().mockResolvedValue({ error: null });

vi.mock("@/lib/rate-limit", () => ({
  rateLimit: vi.fn().mockResolvedValue({ success: true, remaining: 29 }),
}));

vi.mock("@/lib/stripe", () => ({
  getStripe: () => ({
    checkout: {
      sessions: {
        retrieve: () => Promise.resolve({ ...sessionFixture }),
      },
    },
    paymentIntents: {
      retrieve: () => Promise.resolve({ payment_method: "pm_1" }),
    },
    refunds: {
      list: () => Promise.resolve({ data: [] }),
    },
  }),
}));

vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({
    auth: {
      getUser: () => Promise.resolve({ data: { user: { id: "user_1" } } }),
    },
  }),
}));

vi.mock("@/lib/supabase/get-property-id", () => ({
  // PR switched the route from getPropertyId() (single) to
  // getOwnedPropertyIds() (multi). Mock needs to return an array now so
  // the ownership check `ownedIds.includes(room.property_id)` resolves
  // truthy for the test's `prop_1` fixture.
  getPropertyId: () => Promise.resolve(callerPropertyId),
  getOwnedPropertyIds: () => Promise.resolve([callerPropertyId]),
}));

vi.mock("@/lib/supabase/admin", () => ({
  createAdminClient: () => ({
    from: (table: string) => {
      if (table === "payments") {
        // Builder tracks the .eq() filters applied so maybeSingle() can
        // answer differently for the existingPiRow lookup (by stripe_id) vs
        // the scheduled-row lookup (by status) vs the refund-rows lookup.
        function makeBuilder(filters: Record<string, unknown>): Record<string, unknown> {
          const builder: Record<string, unknown> = {
            select: () => builder,
            eq: (col: string, val: unknown) => makeBuilder({ ...filters, [col]: val }),
            limit: () => builder,
            maybeSingle: () => {
              if (filters.stripe_id) {
                return Promise.resolve({
                  data: depositPiAlreadyRecorded ? { id: "pay_1", status: "completed" } : null,
                  error: null,
                });
              }
              if (filters.status === "scheduled") {
                return Promise.resolve({ data: null, error: null });
              }
              return Promise.resolve({ data: null, error: null });
            },
            then: (onFulfilled: (r: unknown) => unknown) =>
              Promise.resolve({ data: [], error: null }).then(onFulfilled),
            update: (payload: Record<string, unknown>) => ({
              eq: () => paymentsUpdateMock(payload),
            }),
            insert: (payload: Record<string, unknown>) => paymentsInsertMock(payload),
          };
          return builder;
        }
        return makeBuilder({});
      }
      if (table !== "bookings") throw new Error(`Unexpected table ${table}`);
      const builder: Record<string, unknown> = {
        select: () => builder,
        eq: () => builder,
        single: () => Promise.resolve({ data: { ...bookingFixture }, error: null }),
        update: (payload: Record<string, unknown>) => ({
          eq: () => bookingsUpdateMock(payload),
        }),
      };
      return builder;
    },
  }),
}));

const { POST } = await import("../route");

function req() {
  return new NextRequest("http://localhost/api/bookings/CS-ABC123/reconcile-stripe", {
    method: "POST",
    headers: { "content-type": "application/json", "x-forwarded-for": "1.1.1.1" },
    body: "{}",
  });
}

beforeEach(() => {
  callerPropertyId = "prop_1";
  bookingPropertyId = "prop_1";
  depositPiAlreadyRecorded = true;
  paymentsUpdateMock.mockClear();
  paymentsInsertMock.mockClear();
  bookingsUpdateMock.mockClear();
  sessionFixture = {
    payment_status: "paid",
    amount_total: 10000,
    payment_intent: "pi_1",
    metadata: { payment_kind: "full" },
    payment_method_types: ["card"],
  };
  bookingFixture = {
    id: "book_1",
    status: "confirmed",
    paid: 100,
    total: 100,
    booking_ref: "CS-ABC123",
    stripe_checkout_session_id: "cs_1",
    stripe_account_id: null,
    stripe_payment_intent_id: "pi_1",
    rooms: { property_id: bookingPropertyId },
  };
});

describe("POST /api/bookings/[ref]/reconcile-stripe", () => {
  it("rejects authenticated callers from another tenant", async () => {
    callerPropertyId = "prop_other";
    const res = await POST(req(), { params: Promise.resolve({ ref: "CS-ABC123" }) });
    expect(res.status).toBe(403);
  });

  it("permits authenticated callers with access to the booking property", async () => {
    const res = await POST(req(), { params: Promise.resolve({ ref: "CS-ABC123" }) });
    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({
      reconciled: false,
      status: "confirmed",
      paid: 100,
    });
  });

  it("C·N-2: credits the deposit session amount on first confirmation (webhook lost, reconcile runs first)", async () => {
    // Deposit checkout succeeded but the webhook never landed: booking.paid
    // is still 0 and no payments row exists yet for this PI.
    sessionFixture = {
      payment_status: "paid",
      amount_total: 5000, // 50.00
      payment_intent: "pi_1",
      metadata: { payment_kind: "deposit" },
      payment_method_types: ["card"],
    };
    bookingFixture = {
      ...bookingFixture,
      status: "pending",
      paid: 0,
      stripe_payment_intent_id: null,
    };
    depositPiAlreadyRecorded = false;

    const res = await POST(req(), { params: Promise.resolve({ ref: "CS-ABC123" }) });
    expect(res.status).toBe(200);
    const body = await res.json();
    // Before the fix this stayed 0 (booking.paid - totalRefunded, with prior
    // paid still 0). It must now reflect the session total.
    expect(body.paid).toBe(50);
    expect(bookingsUpdateMock).toHaveBeenCalledWith(
      expect.objectContaining({ paid: 50, status: "confirmed" })
    );
  });

  it("#463: treats a 23505 on the fresh payment insert as benign (webhook won the race)", async () => {
    sessionFixture = {
      payment_status: "paid",
      amount_total: 5000,
      payment_intent: "pi_1",
      metadata: { payment_kind: "deposit" },
      payment_method_types: ["card"],
    };
    bookingFixture = {
      ...bookingFixture,
      status: "pending",
      paid: 0,
      stripe_payment_intent_id: null,
    };
    depositPiAlreadyRecorded = false;
    paymentsInsertMock.mockResolvedValueOnce({ error: { code: "23505", message: "duplicate key" } });
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});

    const res = await POST(req(), { params: Promise.resolve({ ref: "CS-ABC123" }) });
    expect(res.status).toBe(200);
    expect(paymentsInsertMock).toHaveBeenCalled();
    // Unique violation = the concurrent webhook already recorded this PI — not an error.
    expect(errorSpy).not.toHaveBeenCalledWith(
      "[reconcile-stripe] payment insert failed:",
      expect.anything()
    );
    errorSpy.mockRestore();
  });

  it("#463: logs (but does not fail) a non-23505 payment insert error", async () => {
    sessionFixture = {
      payment_status: "paid",
      amount_total: 5000,
      payment_intent: "pi_1",
      metadata: { payment_kind: "deposit" },
      payment_method_types: ["card"],
    };
    bookingFixture = {
      ...bookingFixture,
      status: "pending",
      paid: 0,
      stripe_payment_intent_id: null,
    };
    depositPiAlreadyRecorded = false;
    paymentsInsertMock.mockResolvedValueOnce({ error: { code: "42501", message: "permission denied" } });
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});

    const res = await POST(req(), { params: Promise.resolve({ ref: "CS-ABC123" }) });
    expect(res.status).toBe(200);
    expect(errorSpy).toHaveBeenCalledWith(
      "[reconcile-stripe] payment insert failed:",
      expect.objectContaining({ code: "42501" })
    );
    errorSpy.mockRestore();
  });

  it("C·N-2: does not re-credit a deposit already recorded for this PI (refund-only math still applies)", async () => {
    sessionFixture = {
      payment_status: "paid",
      amount_total: 5000,
      payment_intent: "pi_1",
      metadata: { payment_kind: "deposit" },
      payment_method_types: ["card"],
    };
    bookingFixture = {
      ...bookingFixture,
      status: "confirmed",
      paid: 50,
      stripe_payment_intent_id: "pi_1",
    };
    depositPiAlreadyRecorded = true;

    const res = await POST(req(), { params: Promise.resolve({ ref: "CS-ABC123" }) });
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.paid).toBe(50);
    // Already in the correct state — no spurious re-write.
    expect(bookingsUpdateMock).not.toHaveBeenCalled();
  });
});
