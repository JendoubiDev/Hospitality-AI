import { describe, it, expect, vi, beforeEach } from "vitest";
import { NextRequest } from "next/server";

// #314: pending-method mirrors the submitBooking conditional-OTP gate — a
// direct API caller can omit pay_option to skip the gate at booking creation,
// then label the booking unpaid here. This route now requires the guest's
// phone to be verified (unless Twilio is unavailable, matching the gate's
// fallback) before setting an on_arrival / bank_transfer method.

const isTwilioVerifyConfiguredMock = vi.fn(() => true);
vi.mock("@/lib/twilio", () => ({
  isTwilioVerifyConfigured: () => isTwilioVerifyConfiguredMock(),
}));

vi.mock("@/lib/rate-limit", () => ({
  rateLimit: vi.fn().mockResolvedValue({ success: true }),
  isE2ERateLimitBypass: () => false,
}));

vi.mock("@/lib/email/bank-transfer", () => ({ sendBankTransferInstructions: vi.fn() }));
vi.mock("@/lib/bank-transfer", () => ({
  readBankTransfer: () => ({ enabled: false, deadline_days: 3 }),
}));

// Chainable admin client. The booking row's guest is configurable per test.
let bookingRow: Record<string, unknown> | null;
const updateEqMock = vi.fn().mockResolvedValue({ error: null });
vi.mock("@/lib/supabase/admin", () => ({
  createAdminClient: () => ({
    from: (table: string) => {
      if (table === "bookings") {
        return {
          select: () => ({
            eq: () => ({ eq: () => ({ single: () => Promise.resolve({ data: bookingRow }) }) }),
          }),
          update: () => ({ eq: (...a: unknown[]) => updateEqMock(...a) }),
        };
      }
      // properties lookup
      return { select: () => ({ eq: () => ({ single: () => Promise.resolve({ data: { name: "P", settings: {}, currency: "EUR" } }) }) }) };
    },
  }),
}));

const { POST } = await import("../route");

function req(body: unknown) {
  return new NextRequest("http://localhost/api/bookings/pending-method", {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-forwarded-for": "1.2.3.4" },
    body: JSON.stringify(body),
  });
}

function booking(guest: Record<string, unknown>) {
  return {
    id: "b1", booking_ref: "CS-1", total: 100, check_in: "2026-09-01",
    status: "pending", guests: guest, rooms: { property_id: "p1" },
  };
}

beforeEach(() => {
  isTwilioVerifyConfiguredMock.mockReturnValue(true);
  updateEqMock.mockClear();
});

describe("POST /api/bookings/pending-method — phone-verification gate (#314)", () => {
  it("rejects an unpaid method for an unverified guest when Twilio is configured", async () => {
    bookingRow = booking({ name: "Mario", email: "m@x.it", phone_verified: false });
    const res = await POST(req({ ref: "CS-1", method: "on_arrival" }));
    expect(res.status).toBe(403);
    expect((await res.json()).error).toMatch(/phone verification/i);
    expect(updateEqMock).not.toHaveBeenCalled();
  });

  it("allows an unpaid method for a phone-verified guest", async () => {
    bookingRow = booking({ name: "Mario", email: "m@x.it", phone_verified: true });
    const res = await POST(req({ ref: "CS-1", method: "on_arrival" }));
    expect(res.status).toBe(200);
    expect(updateEqMock).toHaveBeenCalled();
  });

  it("allows an unpaid method when Twilio is unavailable (outage fallback)", async () => {
    isTwilioVerifyConfiguredMock.mockReturnValue(false);
    bookingRow = booking({ name: "Mario", email: "m@x.it", phone_verified: false });
    const res = await POST(req({ ref: "CS-1", method: "bank_transfer" }));
    expect(res.status).toBe(200);
    expect(updateEqMock).toHaveBeenCalled();
  });
});
