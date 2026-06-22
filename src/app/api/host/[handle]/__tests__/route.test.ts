import { beforeEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({
  profileResult: { data: null as unknown, error: null as unknown },
  propertiesResult: { data: [] as unknown, error: null as unknown },
  roomsResult: { data: [] as unknown, error: null as unknown },
}));

vi.mock("@/lib/supabase/admin", () => ({
  createAdminClient: () => ({
    from: (table: string) => {
      const builder = {
        select: () => builder,
        eq: () => builder,
        in: () => builder,
        order: () => Promise.resolve(state.propertiesResult),
        maybeSingle: () => Promise.resolve(state.profileResult),
      };
      if (table === "rooms") {
        return {
          select: () => ({
            in: () => ({
              eq: () => Promise.resolve(state.roomsResult),
            }),
          }),
        };
      }
      if (table === "properties" || table === "host_profiles") return builder;
      throw new Error(`Unexpected table: ${table}`);
    },
  }),
}));

const { GET } = await import("../route");

function context(handle = "casa-galati") {
  return { params: Promise.resolve({ handle }) };
}

beforeEach(() => {
  state.profileResult = { data: { user_id: "owner", handle: "casa-galati" }, error: null };
  state.propertiesResult = { data: [], error: null };
  state.roomsResult = { data: [], error: null };
});

describe("GET /api/host/[handle]", () => {
  it("returns 404 for an unknown handle", async () => {
    state.profileResult = { data: null, error: null };

    const res = await GET(new Request("http://localhost/api/host/missing"), context("missing"));

    expect(res.status).toBe(404);
    expect(await res.json()).toEqual({ error: "Not found" });
  });

  it("returns 404 when the handle exists but owns zero properties", async () => {
    state.propertiesResult = { data: [], error: null };

    const res = await GET(new Request("http://localhost/api/host/casa-galati"), context());

    expect(res.status).toBe(404);
    expect(await res.json()).toEqual({ error: "Not found" });
  });

  it("returns 200 with no cards when owned properties have no active rooms yet", async () => {
    state.propertiesResult = {
      data: [
        {
          id: "prop-1",
          name: "Casa Galati",
          address: "Firenze",
          photos: [],
          connect_account: { charges_enabled: true },
        },
      ],
      error: null,
    };
    state.roomsResult = { data: [], error: null };

    const res = await GET(new Request("http://localhost/api/host/casa-galati"), context());

    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({
      host: { handle: "casa-galati" },
      properties: [],
    });
  });

  it("returns a sanitized card for an owned property with an active room", async () => {
    state.propertiesResult = {
      data: [
        {
          id: "prop-1",
          name: "Casa Galati",
          address: "Firenze",
          photos: ["property.jpg"],
          connect_account: { charges_enabled: true },
        },
      ],
      error: null,
    };
    state.roomsResult = {
      data: [
        {
          property_id: "prop-1",
          price: 140,
          max_guests: 4,
          bedrooms: 2,
          photos: ["room.jpg"],
          active: true,
          unit_kind: "room",
        },
      ],
      error: null,
    };

    const res = await GET(new Request("http://localhost/api/host/casa-galati"), context());

    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({
      host: { handle: "casa-galati" },
      properties: [
        {
          id: "prop-1",
          name: "Casa Galati",
          address: "Firenze",
          heroPhoto: "property.jpg",
          minPricePerNight: 140,
          maxGuests: 4,
          bedrooms: 1,  // unit_kind=room → counts as 1 bedroom
          bookable: true,
        },
      ],
    });
  });

  it("aggregates capacity additively for all-rooms property", async () => {
    state.propertiesResult = {
      data: [
        {
          id: "prop-1",
          name: "Casa Galati",
          address: "Firenze",
          photos: [],
          connect_account: { charges_enabled: true },
        },
      ],
      error: null,
    };
    state.roomsResult = {
      data: [
        { property_id: "prop-1", price: 100, max_guests: 2, bedrooms: 1, photos: [], active: true, unit_kind: "room" },
        { property_id: "prop-1", price: 120, max_guests: 3, bedrooms: 1, photos: [], active: true, unit_kind: "room" },
      ],
      error: null,
    };

    const res = await GET(new Request("http://localhost/api/host/casa-galati"), context());
    const body = await res.json();
    const card = body.properties[0];

    // maxGuests = sum(max_guests) = 2 + 3 = 5
    // bedrooms = room count = 2 (each room counts as 1)
    expect(card.maxGuests).toBe(5);
    expect(card.bedrooms).toBe(2);
  });

  it("uses unit bedrooms when unit_kind=unit", async () => {
    state.propertiesResult = {
      data: [
        {
          id: "prop-1",
          name: "Villa Toscana",
          address: "Siena",
          photos: [],
          connect_account: { charges_enabled: true },
        },
      ],
      error: null,
    };
    state.roomsResult = {
      data: [
        { property_id: "prop-1", price: 300, max_guests: 6, bedrooms: 3, photos: [], active: true, unit_kind: "unit" },
      ],
      error: null,
    };

    const res = await GET(new Request("http://localhost/api/host/casa-galati"), context());
    const card = (await res.json()).properties[0];

    // maxGuests = 6, bedrooms = 3 (from unit's own bedroom count)
    expect(card.maxGuests).toBe(6);
    expect(card.bedrooms).toBe(3);
  });

  it("handles mixed rooms + unit: bedrooms = room count + unit bedrooms", async () => {
    state.propertiesResult = {
      data: [
        {
          id: "prop-1",
          name: "Mixed Property",
          address: "Firenze",
          photos: [],
          connect_account: { charges_enabled: true },
        },
      ],
      error: null,
    };
    state.roomsResult = {
      data: [
        { property_id: "prop-1", price: 100, max_guests: 2, bedrooms: 1, photos: [], active: true, unit_kind: "room" },
        { property_id: "prop-1", price: 110, max_guests: 2, bedrooms: 1, photos: [], active: true, unit_kind: "room" },
        { property_id: "prop-1", price: 200, max_guests: 4, bedrooms: 2, photos: [], active: true, unit_kind: "unit" },
      ],
      error: null,
    };

    const res = await GET(new Request("http://localhost/api/host/casa-galati"), context());
    const card = (await res.json()).properties[0];

    // maxGuests = 2 + 2 + 4 = 8
    // bedrooms = 1 + 1 + 2 = 4
    expect(card.maxGuests).toBe(8);
    expect(card.bedrooms).toBe(4);
  });

  it("returns 500 when the host lookup fails", async () => {
    state.profileResult = { data: null, error: { message: "db down" } };

    const res = await GET(new Request("http://localhost/api/host/casa-galati"), context());

    expect(res.status).toBe(500);
  });
});
