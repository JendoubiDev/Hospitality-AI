import { describe, expect, it, vi, beforeEach } from "vitest";
import { NextRequest } from "next/server";

let callerPropertyId = "prop_1";
let bookingPropertyId = "prop_1";

vi.mock("@/lib/rate-limit", () => ({
  rateLimit: vi.fn().mockResolvedValue({ success: true, remaining: 29 }),
}));

vi.mock("@/lib/stripe", () => ({
  getStripe: () => ({
    checkout: {
      sessions: {
        retrieve: () =>
          Promise.resolve({
            payment_status: "paid",
            amount_total: 10000,
            payment_intent: "pi_1",
            metadata: { payment_kind: "full" },
            payment_method_types: ["card"],
          }),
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
        const builder: Record<string, unknown> = {
          select: () => builder,
          eq: () => builder,
          limit: () => builder,
          maybeSingle: () =>
            Promise.resolve({ data: { id: "pay_1", status: "completed" }, error: null }),
          then: (onFulfilled: (r: unknown) => unknown) =>
            Promise.resolve({ data: [], error: null }).then(onFulfilled),
        };
        return builder;
      }
      if (table !== "bookings") throw new Error(`Unexpected table ${table}`);
      const builder: Record<string, unknown> = {
        select: () => builder,
        eq: () => builder,
        single: () =>
          Promise.resolve({
            data: {
              id: "book_1",
              status: "confirmed",
              paid: 100,
              total: 100,
              booking_ref: "CS-ABC123",
              stripe_checkout_session_id: "cs_1",
              stripe_account_id: null,
              stripe_payment_intent_id: "pi_1",
              rooms: { property_id: bookingPropertyId },
            },
            error: null,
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
});
