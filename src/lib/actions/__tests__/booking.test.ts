import { describe, it, expect, vi, beforeEach } from "vitest";

const getPropertyByRoomIdMock = vi.fn();
const findOrCreateGuestMock = vi.fn();
const createBookingMock = vi.fn();
const adminFromMock = vi.fn();
// Captured stay-terms acceptance writer so tests can assert on the upsert call.
let rentalAgreementsUpsertMock: ReturnType<typeof vi.fn<(...args: unknown[]) => unknown>>;

vi.mock("@/lib/supabase/get-property-id", () => ({
  getPropertyByRoomId: (roomId: string) => getPropertyByRoomIdMock(roomId),
}));

vi.mock("@/lib/data/guests", () => ({
  findOrCreateGuest: (data: unknown) => findOrCreateGuestMock(data),
}));

vi.mock("@/lib/data/bookings", () => ({
  createBooking: (data: unknown) => createBookingMock(data),
}));

vi.mock("@/lib/email/booking-confirmation", () => ({
  sendBookingConfirmation: vi.fn().mockResolvedValue(undefined),
}));

vi.mock("@/lib/email-verification", () => ({
  createEmailVerification: vi.fn().mockResolvedValue("tok_123"),
}));

// compose-terms + templates are NOT mocked — submitBooking now records a
// real stay-terms snapshot (the old generate-pdf / DEFAULT_TEMPLATES path is
// gone), so the tests exercise the genuine composeStayTerms output.

// Admin client is used for price recalculation + the submit_booking RPC.
vi.mock("@/lib/supabase/admin", () => ({
  createAdminClient: () => ({
    from: (table: string) => adminFromMock(table),
    rpc: (_fn: string, _args: unknown) =>
      Promise.resolve({ data: { booking_id: "booking-1", booking_ref: "CG-XXX" }, error: null }),
  }),
}));

const { submitBooking } = await import("../booking");

const BASE_REQUEST = {
  room_id: "550e8400-e29b-41d4-a716-446655440000",
  check_in: "2026-05-10",
  check_out: "2026-05-14",
  guest: { name: "Mario Test", email: "mario@example.com", phone: "" },
  extras: [],
  total: 480,
  payMethod: "card" as string,
};

function propertyWith(overrides: Record<string, unknown> = {}) {
  return {
    id: "prop-1",
    name: "Villa Test",
    address: "Firenze, IT",
    settings: {},
    stripe_charges_enabled: false,
    stripe_payouts_enabled: false,
    stripe_onboarding_status: "not_started",
    stripe_account_id: null,
    ...overrides,
  };
}

beforeEach(() => {
  getPropertyByRoomIdMock.mockReset();
  findOrCreateGuestMock.mockReset();
  createBookingMock.mockReset();
  adminFromMock.mockReset();

  // Chainable builders the data-access paths in submitBooking touch after
  // the guard. We keep them no-op so the happy-path tests can flow through.
  const rooms = { select: () => rooms, eq: () => rooms, single: () => Promise.resolve({ data: { price: 120 } }) };
  const extras = { select: () => extras, in: () => Promise.resolve({ data: [] }) };
  const bookings = { update: () => bookings, eq: () => Promise.resolve({ error: null }) };
  const roomsForEmail = {
    select: () => roomsForEmail,
    eq: () => roomsForEmail,
    single: () => Promise.resolve({ data: { name: "Camera Rossa", emoji: "🌹" } }),
  };
  rentalAgreementsUpsertMock = vi.fn().mockResolvedValue({ error: null });
  const rentalAgreements = { upsert: (...args: unknown[]) => rentalAgreementsUpsertMock(...args) };
  adminFromMock.mockImplementation((table: string) => {
    if (table === "rooms") {
      return {
        select: (cols: string) => (cols?.includes("name") ? roomsForEmail : rooms),
        eq: () => rooms,
        single: () => Promise.resolve({ data: { price: 120 } }),
      };
    }
    if (table === "extras") return extras;
    if (table === "bookings") return bookings;
    if (table === "rental_agreements") return rentalAgreements;
    return { select: () => ({}), eq: () => ({}) };
  });

  findOrCreateGuestMock.mockResolvedValue({ id: "guest-1", email_verified: true });
  // createBookingMock kept for assertions that confirm it's NOT called (payment-channel gate tests)
  createBookingMock.mockResolvedValue({ id: "booking-1", booking_ref: "CG-XXX" });
});

describe("submitBooking — payment-channel gate (#48)", () => {
  it("refuses when property has no payment channel enabled", async () => {
    getPropertyByRoomIdMock.mockResolvedValue(propertyWith({ stripe_charges_enabled: false }));

    await expect(submitBooking(BASE_REQUEST)).rejects.toThrow(
      /not accepting online bookings yet/i
    );
    expect(createBookingMock).not.toHaveBeenCalled();
    expect(findOrCreateGuestMock).not.toHaveBeenCalled();
  });

  it("refuses card payment when Stripe charges aren't enabled but pay-at-property is", async () => {
    getPropertyByRoomIdMock.mockResolvedValue(
      propertyWith({
        stripe_charges_enabled: false,
        settings: { allow_pay_at_property: true },
      })
    );

    await expect(submitBooking({ ...BASE_REQUEST, payMethod: "card" })).rejects.toThrow(
      /Online card payment isn't available/i
    );
    expect(createBookingMock).not.toHaveBeenCalled();
  });

  it("allows pay-at-property method when allow_pay_at_property is true", async () => {
    getPropertyByRoomIdMock.mockResolvedValue(
      propertyWith({
        stripe_charges_enabled: false,
        settings: { allow_pay_at_property: true },
      })
    );

    const res = await submitBooking({ ...BASE_REQUEST, payMethod: "at_property" });
    expect(res.bookingId).toBe("booking-1");
  });

  it("allows bank_transfer when bank transfer is enabled", async () => {
    getPropertyByRoomIdMock.mockResolvedValue(
      propertyWith({
        stripe_charges_enabled: false,
        settings: { bank_transfer: { enabled: true, iban: "IT00X...", account_holder: "Host" } },
      })
    );

    const res = await submitBooking({ ...BASE_REQUEST, payMethod: "bank_transfer" });
    expect(res.bookingId).toBe("booking-1");
  });

  it("allows card payment when Connect is completed", async () => {
    getPropertyByRoomIdMock.mockResolvedValue(
      propertyWith({ stripe_charges_enabled: true, stripe_onboarding_status: "completed" })
    );

    const res = await submitBooking(BASE_REQUEST);
    expect(res.bookingId).toBe("booking-1");
  });

  it("throws a clean error when the room doesn't map to any property", async () => {
    getPropertyByRoomIdMock.mockResolvedValue(null);

    await expect(submitBooking(BASE_REQUEST)).rejects.toThrow(
      /Unable to find the property/i
    );
    expect(findOrCreateGuestMock).not.toHaveBeenCalled();
  });
});

describe("submitBooking — stay-terms acceptance", () => {
  it("records an accepted rental_agreements row when terms_accepted is true", async () => {
    getPropertyByRoomIdMock.mockResolvedValue(
      propertyWith({ stripe_charges_enabled: true, stripe_onboarding_status: "completed" })
    );

    await submitBooking({ ...BASE_REQUEST, terms_accepted: true });

    expect(rentalAgreementsUpsertMock).toHaveBeenCalledWith(
      expect.objectContaining({
        status: "accepted",
        accepted_method: "widget",
        pdf_url: null,
        template_snapshot: expect.stringContaining("STAY TERMS"),
      }),
      expect.anything()
    );
  });

  it("still resolves with a bookingRef when the acceptance write rejects", async () => {
    getPropertyByRoomIdMock.mockResolvedValue(
      propertyWith({ stripe_charges_enabled: true, stripe_onboarding_status: "completed" })
    );
    rentalAgreementsUpsertMock.mockRejectedValue(new Error("db down"));

    const res = await submitBooking({ ...BASE_REQUEST, terms_accepted: true });
    expect(res.bookingRef).toBe("CG-XXX");
  });
});
