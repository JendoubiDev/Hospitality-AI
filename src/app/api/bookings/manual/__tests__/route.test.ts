import { describe, it, expect, vi, beforeEach } from "vitest";
import { NextRequest } from "next/server";

const getUserMock = vi.fn();
const getOwnedPropertyIdsMock = vi.fn();

// Per-table resolvers. Each terminal call (.maybeSingle/.single/.limit) pulls
// from these. We also distinguish insert-vs-update on guests, and
// insert-vs-lookup on bookings, via flags set inside the builder.
const roomFetchMock = vi.fn();
const bookingOverlapMock = vi.fn();
const guestLookupMock = vi.fn();
const guestInsertMock = vi.fn();
const guestUpdateMock = vi.fn();
const propertySettingsMock = vi.fn();
const bookingInsertMock = vi.fn();
// #309 — extras integrity guard: the property's valid extra ids, + a spy that
// captures the booking insert payload so we can assert extras are persisted.
const extrasValidateMock = vi.fn();
const bookingInsertSpy = vi.fn();

vi.mock("@/lib/supabase/api-client", () => ({
  createApiClient: async () => ({
    auth: { getUser: getUserMock },
  }),
}));

vi.mock("@/lib/supabase/get-property-id", () => ({
  getOwnedPropertyIds: () => getOwnedPropertyIdsMock(),
}));

vi.mock("@/lib/supabase/admin", () => ({
  createAdminClient: () => ({
    from: (table: string) => {
      if (table === "rooms") {
        const b: Record<string, unknown> = {
          select: () => b, eq: () => b,
          maybeSingle: () => Promise.resolve(roomFetchMock()),
        };
        return b;
      }
      if (table === "bookings") {
        let isInsert = false;
        const b: Record<string, unknown> = {
          select: () => b,
          insert: (row: unknown) => { isInsert = true; bookingInsertSpy(row); return b; },
          eq: () => b,
          in: () => b,
          lt: () => b,
          gt: () => b,
          limit: () => Promise.resolve(bookingOverlapMock()),
          single: () => Promise.resolve(bookingInsertMock()),
          then: (onFulfilled: (r: unknown) => unknown) =>
            Promise.resolve(isInsert ? bookingInsertMock() : bookingOverlapMock()).then(onFulfilled),
        };
        return b;
      }
      if (table === "guests") {
        let mode: "lookup" | "insert" | "update" = "lookup";
        const b: Record<string, unknown> = {
          select: () => b,
          insert: () => { mode = "insert"; return b; },
          update: () => { mode = "update"; return b; },
          eq: () => b,
          maybeSingle: () => Promise.resolve(guestLookupMock()),
          single: () => Promise.resolve(guestInsertMock()),
          then: (onFulfilled: (r: unknown) => unknown) =>
            Promise.resolve(mode === "update" ? guestUpdateMock() : mode === "insert" ? guestInsertMock() : guestLookupMock()).then(onFulfilled),
        };
        return b;
      }
      if (table === "properties") {
        const b: Record<string, unknown> = {
          select: () => b, eq: () => b,
          maybeSingle: () => Promise.resolve(propertySettingsMock()),
        };
        return b;
      }
      if (table === "extras") {
        const b: Record<string, unknown> = {
          select: () => b, eq: () => b,
          in: () => Promise.resolve(extrasValidateMock()),
        };
        return b;
      }
      throw new Error(`Unexpected table: ${table}`);
    },
  }),
}));

vi.mock("@/lib/cancellation-policy", () => ({
  readPolicy: () => ({ kind: "flexible" }),
}));

const { POST } = await import("../route");

const PROPERTY_ID = "550e8400-e29b-41d4-a716-446655440000";
const OTHER_PROPERTY = "660f8400-e29b-41d4-a716-446655440001";
const ROOM_ID = "770f8400-e29b-41d4-a716-446655440002";

function req(body: unknown) {
  return new NextRequest("http://localhost/api/bookings/manual", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
}

const validBody = {
  room_id: ROOM_ID,
  check_in: "2026-05-10",
  check_out: "2026-05-14",
  guest_name: "Mario Test",
  guest_email: "mario@example.com",
  total: 480,
};

beforeEach(() => {
  getUserMock.mockReset();
  getOwnedPropertyIdsMock.mockReset();
  roomFetchMock.mockReset();
  bookingOverlapMock.mockReset();
  guestLookupMock.mockReset();
  guestInsertMock.mockReset();
  guestUpdateMock.mockReset();
  propertySettingsMock.mockReset();
  bookingInsertMock.mockReset();
  extrasValidateMock.mockReset();
  bookingInsertSpy.mockReset();

  // Defaults for the happy path — each test overrides only what differs.
  getUserMock.mockResolvedValue({ data: { user: { id: "owner" } }, error: null });
  getOwnedPropertyIdsMock.mockResolvedValue([PROPERTY_ID]);
  roomFetchMock.mockResolvedValue({ data: { property_id: PROPERTY_ID }, error: null });
  bookingOverlapMock.mockResolvedValue({ data: [], error: null });
  guestLookupMock.mockResolvedValue({ data: null, error: null });
  guestUpdateMock.mockResolvedValue({ error: null });
  propertySettingsMock.mockResolvedValue({ data: { settings: {} }, error: null });
  extrasValidateMock.mockResolvedValue({ data: [], error: null });
});

describe("POST /api/bookings/manual", () => {
  it("returns 401 when unauthenticated", async () => {
    getUserMock.mockResolvedValue({ data: { user: null }, error: null });
    const res = await POST(req(validBody));
    expect(res.status).toBe(401);
  });

  it("returns 400 with friendly 'Please select a room' when room_id is missing", async () => {
    const res = await POST(req({ ...validBody, room_id: "" }));
    expect(res.status).toBe(400);
    expect(await res.json()).toEqual({ error: "Please select a room" });
    expect(roomFetchMock).not.toHaveBeenCalled();
  });

  it("returns 400 with friendly message when room_id is not a UUID", async () => {
    const res = await POST(req({ ...validBody, room_id: "not-a-uuid" }));
    expect(res.status).toBe(400);
    expect(await res.json()).toEqual({ error: "Please select a room" });
  });

  it("returns 403 when the caller has no property", async () => {
    getOwnedPropertyIdsMock.mockResolvedValue([]);
    const res = await POST(req(validBody));
    expect(res.status).toBe(403);
  });

  it("returns 404 when the room does not exist", async () => {
    roomFetchMock.mockResolvedValue({ data: null, error: null });
    const res = await POST(req(validBody));
    expect(res.status).toBe(404);
  });

  it("returns 403 when the room belongs to another property (IDOR guard)", async () => {
    roomFetchMock.mockResolvedValue({ data: { property_id: OTHER_PROPERTY }, error: null });
    const res = await POST(req(validBody));
    expect(res.status).toBe(403);
    expect(guestLookupMock).not.toHaveBeenCalled();
    expect(bookingInsertMock).not.toHaveBeenCalled();
  });

  it("returns 409 when the room is already booked for the dates", async () => {
    bookingOverlapMock.mockResolvedValue({ data: [{ id: "existing" }], error: null });
    const res = await POST(req(validBody));
    expect(res.status).toBe(409);
    expect(guestLookupMock).not.toHaveBeenCalled();
  });

  it("creates a new guest when no row matches the email (fresh account path)", async () => {
    guestLookupMock.mockResolvedValue({ data: null, error: null });
    guestInsertMock.mockResolvedValue({ data: { id: "new-guest-id" }, error: null });
    bookingInsertMock.mockResolvedValue({ data: { id: "booking-1", booking_ref: "CG-ABCD1234" }, error: null });

    const res = await POST(req(validBody));
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.id).toBe("booking-1");
  });

  it("reuses existing guest and increments visits_count", async () => {
    guestLookupMock.mockResolvedValue({ data: { id: "existing-guest", visits_count: 2 }, error: null });
    bookingInsertMock.mockResolvedValue({ data: { id: "booking-2", booking_ref: "CG-ZZZZ0000" }, error: null });

    const res = await POST(req(validBody));
    expect(res.status).toBe(200);
    expect(guestUpdateMock).toHaveBeenCalled();
    expect(guestInsertMock).not.toHaveBeenCalledWith(); // not a fresh insert
  });

  it("logs DB errors server-side without leaking details to the client (the #47+#95 regression guard)", async () => {
    guestLookupMock.mockResolvedValue({ data: null, error: null });
    guestInsertMock.mockResolvedValueOnce({
      data: null,
      error: { message: "new row violates row-level security policy for table \"guests\"" },
    });
    const errSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    const res = await POST(req(validBody));
    expect(res.status).toBe(500);
    const body = await res.json();
    // dbErrorResponse (#95) maps DB errors to safe generic messages — no RLS detail leaked.
    expect(body.error).toBe("Internal server error");
    // The full DB error is still logged server-side.
    expect(errSpy).toHaveBeenCalled();
    errSpy.mockRestore();
  });

  // #309 — extras integrity guard (the security-critical cross-property check)
  const EXTRA_ID = "880f8400-e29b-41d4-a716-446655440003";

  it("returns 400 when an extra does not belong to the room's property", async () => {
    // The guard query returns NO matching extras for this property → rejected.
    extrasValidateMock.mockResolvedValue({ data: [], error: null });
    const res = await POST(req({
      ...validBody,
      extras: [{ id: EXTRA_ID, name: "Breakfast", price: 30 }],
    }));
    expect(res.status).toBe(400);
    expect((await res.json()).error).toMatch(/do not belong/i);
    expect(bookingInsertSpy).not.toHaveBeenCalled();
  });

  it("persists valid extras on the booking", async () => {
    extrasValidateMock.mockResolvedValue({ data: [{ id: EXTRA_ID }], error: null });
    guestLookupMock.mockResolvedValue({ data: null, error: null });
    guestInsertMock.mockResolvedValue({ data: { id: "g1" }, error: null });
    bookingInsertMock.mockResolvedValue({ data: { id: "booking-x", booking_ref: "CG-XX" }, error: null });

    const extras = [{ id: EXTRA_ID, name: "Breakfast", price: 30 }];
    const res = await POST(req({ ...validBody, extras }));
    expect(res.status).toBe(200);
    expect(bookingInsertSpy).toHaveBeenCalledWith(expect.objectContaining({ extras }));
  });
});
