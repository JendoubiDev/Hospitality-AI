import { describe, it, expect, vi, beforeEach } from "vitest";

const getPropertyByRoomIdMock = vi.fn();
const findOrCreateGuestMock = vi.fn();
const isTwilioVerifyConfiguredMock = vi.fn(() => true);
const createBookingMock = vi.fn();
const adminFromMock = vi.fn();
// Captured stay-terms acceptance writer so tests can assert on the upsert call.
let rentalAgreementsUpsertMock: ReturnType<typeof vi.fn<(...args: unknown[]) => unknown>>;
// Conditional-OTP case-split heal: rows the canonical-row SELECT resolves to
// (default empty), and the captured heal UPDATE call.
let guestsHealRows: Array<{ id: string }> = [];
let guestsHealUpdateMock: ReturnType<typeof vi.fn<(...args: unknown[]) => unknown>>;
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

vi.mock("@/lib/twilio", () => ({
  isTwilioVerifyConfigured: () => isTwilioVerifyConfiguredMock(),
}));

// compose-terms + templates are NOT mocked — submitBooking now records a
// real stay-terms snapshot (the old generate-pdf / DEFAULT_TEMPLATES path is
// gone), so the tests exercise the genuine composeStayTerms output.

// Captured submit_booking RPC call so tests can assert on p_total + the
// city-tax snapshot params.
const rpcMock = vi.fn((_fn: string, _args: unknown) =>
  Promise.resolve({ data: { booking_id: "booking-1", booking_ref: "CG-XXX" }, error: null })
);

// Admin client is used for price recalculation + the submit_booking RPC.
vi.mock("@/lib/supabase/admin", () => ({
  createAdminClient: () => ({
    from: (table: string) => adminFromMock(table),
    rpc: (fn: string, args: unknown) => rpcMock(fn, args),
  }),
}));

const { submitBooking } = await import("../booking");
const { createEmailVerification } = await import("@/lib/email-verification");
// Captured email-verification mock so tests can assert the fallback cascade.
const createEmailVerificationMock = vi.mocked(createEmailVerification);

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
  rpcMock.mockClear();
  isTwilioVerifyConfiguredMock.mockReturnValue(true);
  guestsHealRows = [];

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

  // guests table — touched by the conditional-OTP case-split heal:
  //   SELECT id WHERE email=<lower> AND phone_verified=true LIMIT 1  (read)
  //   UPDATE phone_verified WHERE id=<guest.id>                       (heal write)
  // `guestsHealRows` is what the canonical-row SELECT resolves to; default
  // empty so the existing reject tests still throw (they now hit this query
  // before rejecting). Per-test override sets it to a non-empty array to
  // exercise the heal path. `guestsHealUpdateMock` captures the heal UPDATE.
  guestsHealUpdateMock = vi.fn().mockResolvedValue({ error: null });
  const guestsUpdateChain = {
    update: (...args: unknown[]) => {
      guestsHealUpdateMock(...args);
      return guestsUpdateChain;
    },
    eq: () => Promise.resolve({ error: null }),
  };
  const guestsSelectChain = {
    select: () => guestsSelectChain,
    eq: () => guestsSelectChain,
    limit: () => Promise.resolve({ data: guestsHealRows }),
  };
  const guests = {
    select: (...a: unknown[]) => guestsSelectChain.select(...(a as [])),
    update: (...a: unknown[]) => guestsUpdateChain.update(...a),
  };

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
    if (table === "guests") return guests;
    return { select: () => ({}), eq: () => ({}) };
  });

  findOrCreateGuestMock.mockResolvedValue({ id: "guest-1", email_verified: true });
  createEmailVerificationMock.mockClear();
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

  it("rejects pay_option='at_property' when the property has Stripe on but pay-at-property off", async () => {
    // Tampered/legacy client: combined gate passes (canCharge), but the host
    // never enabled pay-at-property — the per-channel gate must reject.
    getPropertyByRoomIdMock.mockResolvedValue(
      propertyWith({ stripe_charges_enabled: true, settings: {} })
    );

    await expect(
      submitBooking({ ...BASE_REQUEST, pay_option: "at_property" })
    ).rejects.toThrow(/pay-at-property isn't available/i);
  });

  it("rejects pay_option='bank_transfer' when bank transfer is off", async () => {
    getPropertyByRoomIdMock.mockResolvedValue(
      propertyWith({ stripe_charges_enabled: true, settings: {} })
    );

    await expect(
      submitBooking({ ...BASE_REQUEST, pay_option: "bank_transfer" })
    ).rejects.toThrow(/bank transfer isn't available/i);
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

describe("submitBooking — unpaid-booking phone-verification gate", () => {
  // Property with pay-at-property enabled (no Stripe needed)
  function propPayAtProperty() {
    return propertyWith({
      stripe_charges_enabled: false,
      settings: { allow_pay_at_property: true },
    });
  }

  // Property with bank transfer enabled
  function propBankTransfer() {
    return propertyWith({
      stripe_charges_enabled: false,
      settings: { bank_transfer: { enabled: true, iban: "IT00X...", account_holder: "Host" } },
    });
  }

  it("rejects pay_option=at_property from an unverified guest when Twilio is configured", async () => {
    getPropertyByRoomIdMock.mockResolvedValue(propPayAtProperty());
    findOrCreateGuestMock.mockResolvedValue({ id: "guest-1", email_verified: true, phone_verified: false });

    await expect(
      submitBooking({ ...BASE_REQUEST, payMethod: "at_property", pay_option: "at_property" })
    ).rejects.toThrow(/phone verification/i);
  });

  it("rejects pay_option=bank_transfer from an unverified guest when Twilio is configured", async () => {
    getPropertyByRoomIdMock.mockResolvedValue(propBankTransfer());
    findOrCreateGuestMock.mockResolvedValue({ id: "guest-1", email_verified: true, phone_verified: false });

    await expect(
      submitBooking({ ...BASE_REQUEST, payMethod: "bank_transfer", pay_option: "bank_transfer" })
    ).rejects.toThrow(/phone verification/i);
  });

  it("allows unpaid booking when the canonical lowercased row is verified (case-split heal)", async () => {
    getPropertyByRoomIdMock.mockResolvedValue(propPayAtProperty());
    // findOrCreateGuest matched the as-typed (mixed-case) email → unverified
    // row, but the canonical lowercased row passed OTP and is verified.
    findOrCreateGuestMock.mockResolvedValue({ id: "guest-1", email_verified: true, phone_verified: false });
    guestsHealRows = [{ id: "g-low" }];

    const res = await submitBooking({ ...BASE_REQUEST, payMethod: "at_property", pay_option: "at_property" });
    expect(res.bookingRef).toBe("CG-XXX");
    // The booking's guest row was healed to phone_verified=true.
    expect(guestsHealUpdateMock).toHaveBeenCalledWith(
      expect.objectContaining({ phone_verified: true })
    );
  });

  it("rejects when no canonical verified row exists", async () => {
    getPropertyByRoomIdMock.mockResolvedValue(propPayAtProperty());
    findOrCreateGuestMock.mockResolvedValue({ id: "guest-1", email_verified: true, phone_verified: false });
    guestsHealRows = []; // no verified row found under either email casing

    await expect(
      submitBooking({ ...BASE_REQUEST, payMethod: "at_property", pay_option: "at_property" })
    ).rejects.toThrow(/phone verification/i);
    expect(guestsHealUpdateMock).not.toHaveBeenCalled();
  });

  it("allows unpaid booking from a phone_verified guest", async () => {
    getPropertyByRoomIdMock.mockResolvedValue(propPayAtProperty());
    findOrCreateGuestMock.mockResolvedValue({ id: "guest-1", email_verified: true, phone_verified: true });

    const res = await submitBooking({ ...BASE_REQUEST, payMethod: "at_property", pay_option: "at_property" });
    expect(res.bookingRef).toBe("CG-XXX");
  });

  it("allows unpaid booking when Twilio is unconfigured (email-verification cascade applies)", async () => {
    isTwilioVerifyConfiguredMock.mockReturnValue(false);
    getPropertyByRoomIdMock.mockResolvedValue(propPayAtProperty());
    findOrCreateGuestMock.mockResolvedValue({ id: "guest-1", email_verified: false, phone_verified: false });

    const res = await submitBooking({ ...BASE_REQUEST, payMethod: "at_property", pay_option: "at_property" });
    expect(res.bookingRef).toBe("CG-XXX");
    expect(createEmailVerificationMock).toHaveBeenCalledWith("booking-1", "guest-1");
  });

  it("allows unpaid booking when otp_unavailable=true (Twilio outage fallback)", async () => {
    getPropertyByRoomIdMock.mockResolvedValue(propPayAtProperty());
    findOrCreateGuestMock.mockResolvedValue({ id: "guest-1", email_verified: false, phone_verified: false });

    const res = await submitBooking({
      ...BASE_REQUEST,
      payMethod: "at_property",
      pay_option: "at_property",
      otp_unavailable: true,
    });
    expect(res.bookingRef).toBe("CG-XXX");
    expect(createEmailVerificationMock).toHaveBeenCalledWith("booking-1", "guest-1");
  });

  it("allows pay_option=now for an unverified guest (Stripe SCA applies, no OTP gate)", async () => {
    getPropertyByRoomIdMock.mockResolvedValue(
      propertyWith({ stripe_charges_enabled: true, stripe_onboarding_status: "completed" })
    );
    findOrCreateGuestMock.mockResolvedValue({ id: "guest-1", email_verified: true, phone_verified: false });

    const res = await submitBooking({ ...BASE_REQUEST, pay_option: "now" });
    expect(res.bookingRef).toBe("CG-XXX");
  });
});

describe("submitBooking — city tax (Kurtaxe / tassa di soggiorno)", () => {
  // 3 nights × 2 adults × 4.30 = 25.80 tax. Base room is price 120 × 3 = 360.
  // BASE_REQUEST is 4 nights; override to 3 here so the math matches the plan.
  const THREE_NIGHTS = { check_in: "2026-05-10", check_out: "2026-05-13" };
  const CITY_TAX = { enabled: true, adult_rate: 4.3, child_rate: 0, collect: "online" as const };

  function rpcArgs() {
    // First (and only) RPC call is submit_booking.
    return rpcMock.mock.calls[0][1] as Record<string, unknown>;
  }

  it("online: folds the tax into p_total and snapshots amount + collect", async () => {
    getPropertyByRoomIdMock.mockResolvedValue(
      propertyWith({
        stripe_charges_enabled: true,
        stripe_onboarding_status: "completed",
        settings: { city_tax: { ...CITY_TAX, collect: "online" } },
      })
    );

    await submitBooking({ ...BASE_REQUEST, ...THREE_NIGHTS, adults: 2, children: 0 });

    const args = rpcArgs();
    expect(args.p_total).toBe(385.8); // 360 base + 25.80 tax
    expect(args.p_city_tax_amount).toBe(25.8);
    expect(args.p_city_tax_collect).toBe("online");
  });

  it("onsite: leaves p_total unchanged but still snapshots the tax", async () => {
    getPropertyByRoomIdMock.mockResolvedValue(
      propertyWith({
        stripe_charges_enabled: true,
        stripe_onboarding_status: "completed",
        settings: { city_tax: { ...CITY_TAX, collect: "onsite" } },
      })
    );

    await submitBooking({ ...BASE_REQUEST, ...THREE_NIGHTS, adults: 2, children: 0 });

    const args = rpcArgs();
    expect(args.p_total).toBe(360); // base only — tax due at arrival
    expect(args.p_city_tax_amount).toBe(25.8);
    expect(args.p_city_tax_collect).toBe("onsite");
  });

  it("no config: leaves p_total unchanged and snapshots null", async () => {
    getPropertyByRoomIdMock.mockResolvedValue(
      propertyWith({ stripe_charges_enabled: true, stripe_onboarding_status: "completed" })
    );

    await submitBooking({ ...BASE_REQUEST, ...THREE_NIGHTS, adults: 2, children: 0 });

    const args = rpcArgs();
    expect(args.p_total).toBe(360);
    expect(args.p_city_tax_amount).toBeNull();
    expect(args.p_city_tax_collect).toBeNull();
  });
});
