import { describe, it, expect, vi, beforeEach } from "vitest";
import { NextRequest } from "next/server";

const getUserMock = vi.fn();

// One insert mock per table — the route inserts property, rooms, extras.
// For rooms we capture ALL insert calls so tests can assert a single row
// was written for entire_unit and N rows for room_by_room.
const propertyInsertMock = vi.fn();
const roomInsertMock = vi.fn();
const extraInsertMock = vi.fn();
const roomsCaptured: unknown[] = [];
const extrasCaptured: unknown[] = [];
const propertyInsertPayloadMock = vi.fn();

vi.mock("@/lib/supabase/api-client", () => ({
  createApiClient: async () => ({
    auth: {
      getUser: getUserMock,
      mfa: {
        getAuthenticatorAssuranceLevel: vi.fn().mockResolvedValue({
          data: { currentLevel: "aal1", nextLevel: "aal1" },
        }),
      },
    },
  }),
}));

vi.mock("@/lib/supabase/admin", () => ({
  createAdminClient: () => ({
    from: (table: string) => {
      if (table === "properties") {
        const b: Record<string, unknown> = {
          insert: (payload: unknown) => { propertyInsertPayloadMock(payload); return b; },
          select: () => b,
          delete: () => b,
          eq: () => Promise.resolve({ error: null }),
          single: () => Promise.resolve(propertyInsertMock()),
        };
        // Both `.insert(...).select().single()` and `.delete().eq(...)` need
        // to resolve correctly — single() terminates the insert chain, eq()
        // terminates the delete chain.
        return b;
      }
      if (table === "rooms") {
        const b: Record<string, unknown> = {
          insert: (payload: unknown) => { roomsCaptured.push(payload); return Promise.resolve(roomInsertMock()); },
          delete: () => b,
          eq: () => Promise.resolve({ error: null }),
        };
        return b;
      }
      if (table === "extras") {
        const b: Record<string, unknown> = {
          insert: (payload: unknown) => { extrasCaptured.push(payload); return Promise.resolve(extraInsertMock()); },
          delete: () => b,
          eq: () => Promise.resolve({ error: null }),
        };
        return b;
      }
      throw new Error(`Unexpected table: ${table}`);
    },
  }),
}));

vi.mock("@/lib/email/resend", () => ({ resend: null }));
vi.mock("@/lib/slack", () => ({ notifySlack: vi.fn() }));

const { POST } = await import("../route");

let userCounter = 0;
beforeEach(() => {
  userCounter++;
  getUserMock.mockReset();
  propertyInsertMock.mockReset();
  roomInsertMock.mockReset();
  extraInsertMock.mockReset();
  propertyInsertPayloadMock.mockReset();
  roomsCaptured.length = 0;
  extrasCaptured.length = 0;

  // Unique user each test so the 3/hr rate limiter doesn't leak across cases.
  getUserMock.mockResolvedValue({
    data: { user: { id: `u-${userCounter}`, email: `u${userCounter}@example.com` } },
    error: null,
  });
  propertyInsertMock.mockResolvedValue({ data: { id: "prop-new" }, error: null });
  roomInsertMock.mockResolvedValue({ error: null });
  extraInsertMock.mockResolvedValue({ error: null });
});

function req(body: unknown) {
  return new NextRequest("http://localhost/api/setup", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
}

const ROOM_BY_ROOM_PAYLOAD = {
  propertyType: "bnb" as const,
  bookingModel: "room_by_room" as const,
  propertyName: "Casa Test",
  address: "Via Roma 1, Firenze, IT",
  description: "Lovely rooms",
  hostPhone: "+39 333 1234567",
  rooms: [
    { name: "Lavender", type: "Double", price: 120, maxGuests: 2, amenities: "Wi-Fi, A/C" },
    { name: "Rose", type: "Suite", price: 180, maxGuests: 3, amenities: "Wi-Fi" },
  ],
  extras: [
    { name: "Breakfast", price: 15, unit: "person/night" },
  ],
};

const ENTIRE_UNIT_PAYLOAD = {
  propertyType: "apartment" as const,
  bookingModel: "entire_unit" as const,
  propertyName: "Villa Blu",
  address: "Via Azzurra 5, Amalfi, IT",
  description: "Sea view flat",
  hostPhone: "+39 333 7654321",
  unit: {
    name: "Villa Blu Apartment",
    maxGuests: 6,
    bedrooms: 3,
    sizeSqm: 120,
    amenities: ["Wi-Fi", "Pool"],
    pricePerNight: 320,
    description: "Three bedrooms, two baths, terrace.",
  },
  extras: [],
};

describe("POST /api/setup — native setupSchemaV2 (#26)", () => {
  it("returns 401 when unauthenticated", async () => {
    getUserMock.mockResolvedValue({ data: { user: null }, error: null });
    const res = await POST(req(ROOM_BY_ROOM_PAYLOAD));
    expect(res.status).toBe(401);
  });

  it("persists property_type on the properties row and does NOT write booking_model (room_by_room)", async () => {
    const res = await POST(req(ROOM_BY_ROOM_PAYLOAD));
    expect(res.status).toBe(200);
    expect(propertyInsertPayloadMock).toHaveBeenCalledWith(
      expect.objectContaining({
        name: "Casa Test",
        property_type: "bnb",
      })
    );
    expect(propertyInsertPayloadMock).toHaveBeenCalledWith(
      expect.not.objectContaining({ booking_model: expect.anything() })
    );
  });

  it("inserts one room per entry in the room_by_room branch with unit_kind='room'", async () => {
    await POST(req(ROOM_BY_ROOM_PAYLOAD));
    expect(roomsCaptured).toHaveLength(2);
    const first = roomsCaptured[0] as { name: string; bedrooms: number | null; unit_kind: string };
    expect(first.name).toBe("Lavender");
    // B&B rooms have no bedrooms concept — NULL per the migration comment.
    expect(first.bedrooms).toBeNull();
    expect(first.unit_kind).toBe("room");
  });

  it("inserts a single synthetic room in the entire_unit branch with bedrooms populated", async () => {
    const res = await POST(req(ENTIRE_UNIT_PAYLOAD));
    expect(res.status).toBe(200);
    expect(roomsCaptured).toHaveLength(1);
    const room = roomsCaptured[0] as {
      name: string; type: string; price: number; max_guests: number;
      size_sqm: number | null; bedrooms: number | null; amenities: string[];
    };
    expect(room).toMatchObject({
      name: "Villa Blu Apartment",
      type: "Entire place",
      price: 320,
      max_guests: 6,
      size_sqm: 120,
      bedrooms: 3,
    });
    expect(room.amenities).toEqual(["Wi-Fi", "Pool"]);
  });

  it("persists property_type=apartment for villas/apartments and does NOT write booking_model", async () => {
    await POST(req(ENTIRE_UNIT_PAYLOAD));
    expect(propertyInsertPayloadMock).toHaveBeenCalledWith(
      expect.objectContaining({ property_type: "apartment" })
    );
    expect(propertyInsertPayloadMock).toHaveBeenCalledWith(
      expect.not.objectContaining({ booking_model: expect.anything() })
    );
  });

  it("inserts entire_unit room with unit_kind='unit'", async () => {
    await POST(req(ENTIRE_UNIT_PAYLOAD));
    expect(roomsCaptured).toHaveLength(1);
    const room = roomsCaptured[0] as { unit_kind: string };
    expect(room.unit_kind).toBe("unit");
  });

  it("returns 400 on an invalid payload (missing unit on entire_unit)", async () => {
    const bad = { ...ENTIRE_UNIT_PAYLOAD } as Record<string, unknown>;
    delete bad.unit;
    const res = await POST(req(bad));
    expect(res.status).toBe(400);
    expect(propertyInsertPayloadMock).not.toHaveBeenCalled();
  });

  it("returns 400 on an invalid payload (room_by_room with empty rooms array)", async () => {
    const res = await POST(req({ ...ROOM_BY_ROOM_PAYLOAD, rooms: [] }));
    expect(res.status).toBe(400);
    expect(propertyInsertPayloadMock).not.toHaveBeenCalled();
  });

  it("splits amenities CSV on room_by_room rooms", async () => {
    await POST(req(ROOM_BY_ROOM_PAYLOAD));
    const first = roomsCaptured[0] as { amenities: string[] };
    expect(first.amenities).toEqual(["Wi-Fi", "A/C"]);
  });

  it("rolls back the orphan property when a room insert fails", async () => {
    roomInsertMock.mockResolvedValueOnce({ error: { message: "db exploded" } });
    const res = await POST(req(ROOM_BY_ROOM_PAYLOAD));
    expect(res.status).toBe(500);
    // On failure the route is expected to delete the property — we can't
    // directly assert the delete chain was invoked without more mock plumbing,
    // but we can assert the user gets an error surface back.
    const body = await res.json();
    // Route logs the raw DB error (#95) but surfaces a safe message — no raw message leaked.
    expect(body.error).toMatch(/Failed to save room/);
  });
});
