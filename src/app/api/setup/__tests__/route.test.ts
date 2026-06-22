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
// Owned-properties rows the route reads for plan inheritance + cap. Default []
// = brand-new user (no existing property). Tests override for existing hosts.
const ownedPropsMock = vi.fn<() => Array<{ settings: Record<string, unknown> }>>();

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
        // Chainable + thenable: the owned-props read ends in .order() (resolves
        // the rows), the insert ends in .single(), and the rollback awaits
        // .delete().eq() directly (uses `then`).
        const b: Record<string, unknown> = {
          insert: (payload: unknown) => { propertyInsertPayloadMock(payload); return b; },
          select: () => b,
          delete: () => b,
          eq: () => b,
          order: () => Promise.resolve({ data: ownedPropsMock() }),
          single: () => Promise.resolve(propertyInsertMock()),
          then: (resolve: (v: unknown) => void) => resolve({ error: null }),
        };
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
  ownedPropsMock.mockReset();
  ownedPropsMock.mockReturnValue([]); // default: brand-new user, no existing property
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

// V3 flat units array — one room-kind entry, one unit-kind entry.
const V3_MIXED_PAYLOAD = {
  propertyType: "bnb" as const,
  propertyName: "Casa Test",
  address: "Via Roma 1, Firenze, IT",
  description: "Lovely property",
  hostPhone: "+39 333 1234567",
  units: [
    { name: "Lavender", unitKind: "room" as const, type: "Double", price: 120, maxGuests: 2, amenities: "Wi-Fi, A/C" },
    { name: "Garden Suite", unitKind: "unit" as const, bedrooms: 2, bathrooms: 1, price: 280, maxGuests: 4, sizeSqm: 80, amenities: "Wi-Fi, Pool" },
  ],
  extras: [
    { name: "Breakfast", price: 15, unit: "person/night" },
  ],
};

const V3_ROOM_ONLY_PAYLOAD = {
  propertyType: "bnb" as const,
  propertyName: "Casa Test",
  address: "Via Roma 1, Firenze, IT",
  description: "Lovely rooms",
  hostPhone: "+39 333 1234567",
  units: [
    { name: "Lavender", unitKind: "room" as const, type: "Double", price: 120, maxGuests: 2, amenities: "Wi-Fi, A/C" },
    { name: "Rose", unitKind: "room" as const, type: "Suite", price: 180, maxGuests: 3, amenities: "Wi-Fi" },
  ],
  extras: [
    { name: "Breakfast", price: 15, unit: "person/night" },
  ],
};

const V3_UNIT_ONLY_PAYLOAD = {
  propertyType: "apartment" as const,
  propertyName: "Villa Blu",
  address: "Via Azzurra 5, Amalfi, IT",
  description: "Sea view flat",
  hostPhone: "+39 333 7654321",
  units: [
    {
      name: "Villa Blu Apartment",
      unitKind: "unit" as const,
      bedrooms: 3,
      bathrooms: 2,
      sizeSqm: 120,
      amenities: "Wi-Fi, Pool",
      price: 320,
      maxGuests: 6,
      description: "Three bedrooms, two baths, terrace.",
    },
  ],
  extras: [],
};

describe("POST /api/setup — setupSchemaV3 flat units array", () => {
  it("returns 401 when unauthenticated", async () => {
    getUserMock.mockResolvedValue({ data: { user: null }, error: null });
    const res = await POST(req(V3_ROOM_ONLY_PAYLOAD));
    expect(res.status).toBe(401);
  });

  it("persists property_type on the properties row and does NOT write booking_model (room-kind units)", async () => {
    const res = await POST(req(V3_ROOM_ONLY_PAYLOAD));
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

  it("inserts one row per unit entry with matching unit_kind", async () => {
    await POST(req(V3_MIXED_PAYLOAD));
    expect(roomsCaptured).toHaveLength(2);
    const first = roomsCaptured[0] as { name: string; unit_kind: string; bedrooms: number | null; bathrooms: number | null };
    const second = roomsCaptured[1] as { name: string; unit_kind: string; bedrooms: number | null; bathrooms: number | null };
    expect(first.name).toBe("Lavender");
    expect(first.unit_kind).toBe("room");
    // room-kind: bedrooms + bathrooms must be null
    expect(first.bedrooms).toBeNull();
    expect(first.bathrooms).toBeNull();
    expect(second.name).toBe("Garden Suite");
    expect(second.unit_kind).toBe("unit");
    // unit-kind: bedrooms + bathrooms must be persisted
    expect(second.bedrooms).toBe(2);
    expect(second.bathrooms).toBe(1);
  });

  it("unit-kind row gets type 'Entire place' when type omitted", async () => {
    await POST(req(V3_UNIT_ONLY_PAYLOAD));
    expect(roomsCaptured).toHaveLength(1);
    const row = roomsCaptured[0] as { type: string };
    expect(row.type).toBe("Entire place");
  });

  it("room-kind row defaults type to 'Double' when omitted", async () => {
    const payload = {
      ...V3_ROOM_ONLY_PAYLOAD,
      units: [{ name: "Studio", unitKind: "room" as const, price: 90 }],
    };
    await POST(req(payload));
    const row = roomsCaptured[0] as { type: string };
    expect(row.type).toBe("Double");
  });

  it("room-kind row keeps provided type value", async () => {
    await POST(req(V3_ROOM_ONLY_PAYLOAD));
    const suite = roomsCaptured[1] as { type: string };
    expect(suite.type).toBe("Suite");
  });

  it("persists property_type=apartment for unit-only setup and does NOT write booking_model", async () => {
    await POST(req(V3_UNIT_ONLY_PAYLOAD));
    expect(propertyInsertPayloadMock).toHaveBeenCalledWith(
      expect.objectContaining({ property_type: "apartment" })
    );
    expect(propertyInsertPayloadMock).toHaveBeenCalledWith(
      expect.not.objectContaining({ booking_model: expect.anything() })
    );
  });

  it("persists bedrooms and bathrooms only on unit-kind rows", async () => {
    await POST(req(V3_UNIT_ONLY_PAYLOAD));
    const row = roomsCaptured[0] as { bedrooms: number | null; bathrooms: number | null; size_sqm: number | null; max_guests: number };
    expect(row.bedrooms).toBe(3);
    expect(row.bathrooms).toBe(2);
    expect(row.size_sqm).toBe(120);
    expect(row.max_guests).toBe(6);
  });

  it("accepts bathrooms=0 (non-negative validation)", async () => {
    const payload = {
      ...V3_UNIT_ONLY_PAYLOAD,
      units: [{ ...V3_UNIT_ONLY_PAYLOAD.units[0], bathrooms: 0 }],
    };
    const res = await POST(req(payload));
    expect(res.status).toBe(200);
    const row = roomsCaptured[0] as { bathrooms: number | null };
    expect(row.bathrooms).toBe(0);
  });

  it("returns 400 on units: []", async () => {
    const res = await POST(req({ ...V3_ROOM_ONLY_PAYLOAD, units: [] }));
    expect(res.status).toBe(400);
    expect(propertyInsertPayloadMock).not.toHaveBeenCalled();
  });

  it("returns 400 when units field is missing", async () => {
    const bad = { ...V3_ROOM_ONLY_PAYLOAD } as Record<string, unknown>;
    delete bad.units;
    const res = await POST(req(bad));
    expect(res.status).toBe(400);
    expect(propertyInsertPayloadMock).not.toHaveBeenCalled();
  });

  it("splits amenities CSV on room-kind rows", async () => {
    await POST(req(V3_ROOM_ONLY_PAYLOAD));
    const first = roomsCaptured[0] as { amenities: string[] };
    expect(first.amenities).toEqual(["Wi-Fi", "A/C"]);
  });

  it("splits amenities CSV on unit-kind rows", async () => {
    await POST(req(V3_UNIT_ONLY_PAYLOAD));
    const row = roomsCaptured[0] as { amenities: string[] };
    expect(row.amenities).toEqual(["Wi-Fi", "Pool"]);
  });

  it("rolls back the orphan property when a room insert fails", async () => {
    roomInsertMock.mockResolvedValueOnce({ error: { message: "db exploded" } });
    const res = await POST(req(V3_ROOM_ONLY_PAYLOAD));
    expect(res.status).toBe(500);
    const body = await res.json();
    expect(body.error).toMatch(/Failed to save/);
  });

  // ── Plan inheritance + per-plan property cap ──────────────────────────────

  it("first property (no existing): no plan key, allowed through", async () => {
    ownedPropsMock.mockReturnValue([]);
    const res = await POST(req(V3_ROOM_ONLY_PAYLOAD));
    expect(res.status).toBe(200);
    const payload = propertyInsertPayloadMock.mock.calls[0][0] as { settings: Record<string, unknown> };
    expect(payload.settings.plan).toBeUndefined();
  });

  it("additional property inherits the account plan from the oldest property", async () => {
    ownedPropsMock.mockReturnValue([{ settings: { plan: "business" } }]);
    const res = await POST(req(V3_ROOM_ONLY_PAYLOAD));
    expect(res.status).toBe(200);
    const payload = propertyInsertPayloadMock.mock.calls[0][0] as { settings: Record<string, unknown> };
    expect(payload.settings.plan).toBe("business");
  });

  it("blocks with 403 when the plan property cap is reached", async () => {
    // business caps at 3 properties; host already owns 3 → 4th is rejected.
    ownedPropsMock.mockReturnValue([
      { settings: { plan: "business" } },
      { settings: { plan: "business" } },
      { settings: { plan: "business" } },
    ]);
    const res = await POST(req(V3_ROOM_ONLY_PAYLOAD));
    expect(res.status).toBe(403);
    expect(propertyInsertPayloadMock).not.toHaveBeenCalled();
  });

  it("free host (1 existing) is blocked from a 2nd property", async () => {
    ownedPropsMock.mockReturnValue([{ settings: {} }]); // no plan → free, cap 1
    const res = await POST(req(V3_ROOM_ONLY_PAYLOAD));
    expect(res.status).toBe(403);
  });
});
