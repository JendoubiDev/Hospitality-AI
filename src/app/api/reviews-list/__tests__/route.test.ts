import { describe, it, expect, vi } from "vitest";

// #310 Phase 0: the list route must scope by reviews.property_id directly (not the
// booking → rooms inner-join path), so booking-less Google reviews are included.

const ROWS = [
  { id: "r1", source: "google", property_id: "p1", reviewer_name: "Anna B." },
  { id: "r2", source: "bedly", property_id: "p1", bookings: { booking_ref: "ABC123" } },
];

const orderMock = vi.fn().mockResolvedValue({ data: ROWS, error: null });
const eqMock = vi.fn().mockReturnValue({ order: orderMock });
const selectMock = vi.fn().mockReturnValue({ eq: eqMock });
const fromMock = vi.fn().mockReturnValue({ select: selectMock });

vi.mock("@/lib/supabase/auth-guard", () => ({
  requireAuth: vi.fn().mockResolvedValue({ supabase: { from: fromMock }, error: null }),
}));
vi.mock("@/lib/supabase/get-property-id", () => ({
  getPropertyId: vi.fn().mockResolvedValue("p1"),
}));

const { GET } = await import("../route");

describe("GET /api/reviews-list — property_id-direct scoping (#310)", () => {
  it("scopes by reviews.property_id (includes booking-less google reviews)", async () => {
    const res = await GET();

    expect(fromMock).toHaveBeenCalledWith("reviews");
    // The key assertion: scoping is the direct property_id, not bookings.rooms.property_id.
    expect(eqMock).toHaveBeenCalledWith("property_id", "p1");
    expect(eqMock).not.toHaveBeenCalledWith("bookings.rooms.property_id", "p1");

    const body = await res.json();
    expect(body).toHaveLength(2);
    // A booking-less Google review is returned.
    expect(body[0]).toMatchObject({ source: "google", property_id: "p1" });
  });
});
