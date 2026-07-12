import { describe, it, expect, vi, beforeEach } from "vitest";
import { NextRequest } from "next/server";

// The party-size fields were validated by Zod but never forwarded by the
// route to submitBooking — submitBooking fell back to `adults ?? 2`, making
// single rooms (max_guests=1) unbookable and pricing ignore the real party.
// This test pins the route → submitBooking plumbing.

const submitBookingMock = vi.fn();
vi.mock("@/lib/actions/booking", () => ({
  submitBooking: (data: unknown) => submitBookingMock(data),
}));

vi.mock("@/lib/rate-limit", () => ({
  rateLimit: vi.fn().mockResolvedValue({ success: true }),
  // Real env-driven behavior — the bypass contract tests toggle these vars.
  isE2ERateLimitBypass: () =>
    process.env.E2E_OTP_BYPASS === "true" && process.env.VERCEL_ENV !== "production",
}));

vi.mock("@/lib/supabase/get-property-id", () => ({
  getPropertyByRoomId: vi.fn().mockResolvedValue(null),
}));

vi.mock("@/lib/plans/server", () => ({
  requireLimitForProperty: vi.fn().mockResolvedValue(null),
}));

vi.mock("@/lib/audit-log", () => ({ auditLog: vi.fn() }));
vi.mock("@/lib/slack", () => ({ notifySlack: vi.fn(), notifySlackForHost: vi.fn() }));

const { POST } = await import("../route");
const { getPropertyByRoomId } = await import("@/lib/supabase/get-property-id");
const { requireLimitForProperty } = await import("@/lib/plans/server");
const { notifySlackForHost } = await import("@/lib/slack");
const getPropertyByRoomIdMock = vi.mocked(getPropertyByRoomId);
const requireLimitForPropertyMock = vi.mocked(requireLimitForProperty);
const notifySlackForHostMock = vi.mocked(notifySlackForHost);

function makeRequest(body: Record<string, unknown>) {
  return new NextRequest("http://localhost/api/bookings", {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-forwarded-for": "1.2.3.4" },
    body: JSON.stringify(body),
  });
}

// Dates must stay in the future or the route 400s on past-check-in validation
// before reaching the code under test (hardcoded dates broke the suite the
// day after they lapsed).
const futureDate = (daysFromNow: number) =>
  new Date(Date.now() + daysFromNow * 86_400_000).toISOString().slice(0, 10);

const BASE_BODY = {
  room_id: "550e8400-e29b-41d4-a716-446655440000",
  check_in: futureDate(30),
  check_out: futureDate(32),
  guest: { name: "Mario Test", email: "mario@example.com", phone: "+39 333 1234567" },
  extras: [],
  total: 200,
};

beforeEach(() => {
  submitBookingMock.mockReset();
  submitBookingMock.mockResolvedValue({ bookingId: "b-1", bookingRef: "CG-1" });
});

describe("POST /api/bookings — party-size forwarding (#85)", () => {
  it("forwards adults, children and children_under_age_count to submitBooking", async () => {
    const res = await POST(
      makeRequest({ ...BASE_BODY, adults: 1, children: 2, children_under_age_count: 1 }),
    );
    expect(res.status).toBe(200);
    expect(submitBookingMock).toHaveBeenCalledWith(
      expect.objectContaining({ adults: 1, children: 2, children_under_age_count: 1 }),
    );
  });

  it("defaults to 2 adults / 0 children when the client omits them", async () => {
    const res = await POST(makeRequest(BASE_BODY));
    expect(res.status).toBe(200);
    expect(submitBookingMock).toHaveBeenCalledWith(
      expect.objectContaining({ adults: 2, children: 0, children_under_age_count: 0 }),
    );
  });

  it("forwards pay_option and otp_unavailable (conditional-OTP gate inputs)", async () => {
    await POST(makeRequest({ ...BASE_BODY, adults: 1, pay_option: "at_property", otp_unavailable: true }));
    expect(submitBookingMock).toHaveBeenCalledWith(
      expect.objectContaining({ pay_option: "at_property", otp_unavailable: true }),
    );
  });
});

describe("POST /api/bookings — plan-limit message is not leaked to guests (#319)", () => {
  it("returns a generic message + alerts the host instead of the host-framed limit copy", async () => {
    const { NextResponse } = await import("next/server");
    getPropertyByRoomIdMock.mockResolvedValueOnce({
      id: "prop-1",
      name: "Casa Free",
      owner_user_id: "owner-1",
    } as never);
    // The host-framed 429 requireLimitForProperty produces today.
    requireLimitForPropertyMock.mockResolvedValueOnce(
      NextResponse.json(
        { error: "Monthly booking limit reached. Your Free plan allows up to 10 bookings per month. Upgrade to accept more bookings." },
        { status: 429 },
      ) as never,
    );
    notifySlackForHostMock.mockClear();

    const res = await POST(makeRequest(BASE_BODY));
    expect(res.status).toBe(429);
    const body = await res.json();
    // Guest must NOT see the host's plan tier or an "upgrade" CTA.
    expect(body.error).not.toMatch(/Free plan|Upgrade|booking limit/i);
    expect(body.error).toMatch(/contact the host/i);
    // The host IS alerted so they don't silently lose the booking.
    expect(notifySlackForHostMock).toHaveBeenCalledWith(
      expect.objectContaining({ ownerId: "owner-1", propertyId: "prop-1" }),
      expect.stringMatching(/turned away|limit/i),
      "error",
    );
    // submitBooking never runs when the limit gate fires.
    expect(submitBookingMock).not.toHaveBeenCalled();
  });
});
