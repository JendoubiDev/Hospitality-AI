import { describe, expect, it, vi, beforeEach } from "vitest";
import { NextRequest } from "next/server";

const sessionCreateMock = vi.fn();

vi.mock("@/lib/rate-limit", () => ({
  rateLimit: vi.fn().mockResolvedValue({ success: true, remaining: 9 }),
}));

vi.mock("@/lib/stripe", () => ({
  getStripe: () => ({
    checkout: { sessions: { create: sessionCreateMock } },
  }),
}));

vi.mock("@/lib/supabase/admin", () => ({
  createAdminClient: () => ({
    from: (table: string) => {
      if (table !== "bookings") throw new Error(`Unexpected table ${table}`);
      const builder: Record<string, unknown> = {
        select: () => builder,
        eq: () => builder,
        single: () =>
          Promise.resolve({
            data: {
              id: "book_1",
              room_id: "room_1",
              check_in: "2026-06-01",
              check_out: "2026-06-03",
              extras: [],
              payment_policy_snapshot: null,
              stripe_checkout_session_id: "cs_existing",
              adults: 2,
              children: 0,
              children_under_age_count: 0,
              rooms: {
                name: "Room",
                price: 100,
                property_id: "prop_1",
                base_guests: 2,
                extra_adult_fee: null,
                child_fee: null,
                child_free_under_age: null,
              },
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
  return new NextRequest("http://localhost/api/stripe/checkout", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      bookingRef: "CS-ABC123",
      guestEmail: "guest@example.com",
    }),
  });
}

beforeEach(() => {
  sessionCreateMock.mockReset();
});

describe("POST /api/stripe/checkout", () => {
  it("rejects duplicate checkout-session creation for a booking", async () => {
    const res = await POST(req());

    expect(res.status).toBe(409);
    expect(await res.json()).toEqual({
      error: "Checkout session already exists for this booking",
    });
    expect(sessionCreateMock).not.toHaveBeenCalled();
  });
});
