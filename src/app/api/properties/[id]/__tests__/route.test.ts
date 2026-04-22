import { describe, it, expect, vi, beforeEach } from "vitest";
import { NextRequest } from "next/server";

const getUserMock = vi.fn();

// Per-table resolvers. Each returns a thenable query builder that the route
// code chains (.select/.eq/.maybeSingle/.single/.in/.limit). The terminal
// resolver (maybeSingle/single/limit) returns `{ data, error }`.
const propertyFetchMock = vi.fn(); // .from("properties").select(...).eq("id", ...).maybeSingle()
const propertyUpdateMock = vi.fn(); // .from("properties").update(...).eq("id", ...).select().single()
const bookingsQueryMock = vi.fn(); // .from("bookings").select(...).eq(...).in(...).limit(...)

vi.mock("@/lib/supabase/api-client", () => ({
  createApiClient: async () => ({
    auth: { getUser: getUserMock },
  }),
}));

vi.mock("@/lib/supabase/admin", () => ({
  createAdminClient: () => ({
    from: (table: string) => {
      if (table === "properties") {
        // Two chains hit this table: fetch (select→eq→maybeSingle) and
        // update (update→eq→select→single). Return a builder that tracks
        // whether `.update` was called and routes to the correct resolver.
        let isUpdate = false;
        const builder: Record<string, unknown> = {
          select: () => builder,
          update: () => { isUpdate = true; return builder; },
          eq: () => builder,
          maybeSingle: () => Promise.resolve(propertyFetchMock()),
          single: () => Promise.resolve(propertyUpdateMock()),
          then: (onFulfilled: (r: unknown) => unknown) =>
            Promise.resolve(isUpdate ? propertyUpdateMock() : propertyFetchMock()).then(onFulfilled),
        };
        return builder;
      }
      if (table === "bookings") {
        const builder: Record<string, unknown> = {
          select: () => builder,
          eq: () => builder,
          in: () => builder,
          limit: () => Promise.resolve(bookingsQueryMock()),
          then: (onFulfilled: (r: unknown) => unknown) =>
            Promise.resolve(bookingsQueryMock()).then(onFulfilled),
        };
        return builder;
      }
      throw new Error(`Unexpected table: ${table}`);
    },
  }),
}));

const { PATCH } = await import("../route");

const PROPERTY_ID = "11111111-2222-3333-4444-555555555555";

function req(body: unknown, id = PROPERTY_ID) {
  return {
    nextRequest: new NextRequest(`http://localhost/api/properties/${id}`, {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
    }),
    params: Promise.resolve({ id }),
  };
}

beforeEach(() => {
  getUserMock.mockReset();
  propertyFetchMock.mockReset();
  propertyUpdateMock.mockReset();
  bookingsQueryMock.mockReset();
});

describe("PATCH /api/properties/[id]", () => {
  it("returns 401 when unauthenticated", async () => {
    getUserMock.mockResolvedValue({ data: { user: null }, error: null });
    const { nextRequest, params } = req({ propertyType: "apartment" });
    const res = await PATCH(nextRequest, { params });
    expect(res.status).toBe(401);
  });

  it("returns 400 on malformed UUID in path", async () => {
    getUserMock.mockResolvedValue({ data: { user: { id: "u1" } }, error: null });
    const { nextRequest, params } = req({ propertyType: "apartment" }, "not-a-uuid");
    const res = await PATCH(nextRequest, { params });
    expect(res.status).toBe(400);
  });

  it("returns 400 when neither field is provided", async () => {
    getUserMock.mockResolvedValue({ data: { user: { id: "u1" } }, error: null });
    const { nextRequest, params } = req({});
    const res = await PATCH(nextRequest, { params });
    expect(res.status).toBe(400);
  });

  it("returns 404 when the property does not exist", async () => {
    getUserMock.mockResolvedValue({ data: { user: { id: "u1" } }, error: null });
    propertyFetchMock.mockResolvedValue({ data: null, error: null });
    const { nextRequest, params } = req({ propertyType: "villa" });
    const res = await PATCH(nextRequest, { params });
    expect(res.status).toBe(404);
  });

  it("returns 403 when the caller is not the property owner", async () => {
    getUserMock.mockResolvedValue({ data: { user: { id: "intruder" } }, error: null });
    propertyFetchMock.mockResolvedValue({
      data: { id: PROPERTY_ID, owner_user_id: "owner", property_type: "bnb", booking_model: "room_by_room" },
      error: null,
    });
    const { nextRequest, params } = req({ propertyType: "villa" });
    const res = await PATCH(nextRequest, { params });
    expect(res.status).toBe(403);
  });

  it("updates property_type alone without querying bookings", async () => {
    getUserMock.mockResolvedValue({ data: { user: { id: "owner" } }, error: null });
    propertyFetchMock.mockResolvedValue({
      data: { id: PROPERTY_ID, owner_user_id: "owner", property_type: "bnb", booking_model: "room_by_room" },
      error: null,
    });
    propertyUpdateMock.mockResolvedValue({
      data: { id: PROPERTY_ID, property_type: "villa", booking_model: "room_by_room" },
      error: null,
    });
    const { nextRequest, params } = req({ propertyType: "villa" });
    const res = await PATCH(nextRequest, { params });
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({
      id: PROPERTY_ID,
      property_type: "villa",
      booking_model: "room_by_room",
    });
    expect(bookingsQueryMock).not.toHaveBeenCalled();
  });

  it("skips the booking-guard when booking_model is unchanged", async () => {
    getUserMock.mockResolvedValue({ data: { user: { id: "owner" } }, error: null });
    propertyFetchMock.mockResolvedValue({
      data: { id: PROPERTY_ID, owner_user_id: "owner", property_type: "bnb", booking_model: "room_by_room" },
      error: null,
    });
    propertyUpdateMock.mockResolvedValue({
      data: { id: PROPERTY_ID, property_type: "bnb", booking_model: "room_by_room" },
      error: null,
    });
    const { nextRequest, params } = req({ bookingModel: "room_by_room" });
    const res = await PATCH(nextRequest, { params });
    expect(res.status).toBe(200);
    expect(bookingsQueryMock).not.toHaveBeenCalled();
  });

  it("returns 409 when booking_model changes and active bookings exist", async () => {
    getUserMock.mockResolvedValue({ data: { user: { id: "owner" } }, error: null });
    propertyFetchMock.mockResolvedValue({
      data: { id: PROPERTY_ID, owner_user_id: "owner", property_type: "bnb", booking_model: "room_by_room" },
      error: null,
    });
    bookingsQueryMock.mockResolvedValue({
      data: [{ id: "b1", rooms: { property_id: PROPERTY_ID } }],
      error: null,
    });
    const { nextRequest, params } = req({ bookingModel: "entire_unit" });
    const res = await PATCH(nextRequest, { params });
    expect(res.status).toBe(409);
    expect(propertyUpdateMock).not.toHaveBeenCalled();
  });

  it("allows booking_model change when there are no active bookings", async () => {
    getUserMock.mockResolvedValue({ data: { user: { id: "owner" } }, error: null });
    propertyFetchMock.mockResolvedValue({
      data: { id: PROPERTY_ID, owner_user_id: "owner", property_type: "apartment", booking_model: "room_by_room" },
      error: null,
    });
    bookingsQueryMock.mockResolvedValue({ data: [], error: null });
    propertyUpdateMock.mockResolvedValue({
      data: { id: PROPERTY_ID, property_type: "apartment", booking_model: "entire_unit" },
      error: null,
    });
    const { nextRequest, params } = req({ bookingModel: "entire_unit" });
    const res = await PATCH(nextRequest, { params });
    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({ booking_model: "entire_unit" });
  });

  it("rejects unknown property_type values at the schema layer", async () => {
    getUserMock.mockResolvedValue({ data: { user: { id: "owner" } }, error: null });
    const { nextRequest, params } = req({ propertyType: "castle" });
    const res = await PATCH(nextRequest, { params });
    expect(res.status).toBe(400);
    expect(propertyFetchMock).not.toHaveBeenCalled();
  });
});
