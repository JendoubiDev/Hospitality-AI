import { describe, it, expect, vi, beforeEach } from "vitest";
import { NextRequest } from "next/server";

const getRoomsMock = vi.fn().mockResolvedValue([{ id: "r1" }]);
const getAvailableRoomsMock = vi.fn().mockResolvedValue([{ id: "r1" }]);

vi.mock("@/lib/data/rooms", () => ({
  getRooms: (...a: unknown[]) => getRoomsMock(...a),
  getAvailableRooms: (...a: unknown[]) => getAvailableRoomsMock(...a),
}));
vi.mock("@/lib/supabase/auth-guard", () => ({ requireAuth: vi.fn() }));
vi.mock("@/lib/supabase/get-property-id", () => ({ getScopedPropertyIds: vi.fn() }));
vi.mock("@/lib/supabase/admin", () => ({ createAdminClient: vi.fn() }));

const { GET } = await import("../route");
const req = (qs: string) => new NextRequest(`http://localhost/api/rooms${qs}`);

beforeEach(() => {
  getRoomsMock.mockClear();
  getAvailableRoomsMock.mockClear();
});

describe("GET /api/rooms — D-8 caching", () => {
  it("CDN-caches the no-dates public catalog (getRooms)", async () => {
    const res = await GET(req("?propertyId=p1"));
    expect(res.status).toBe(200);
    expect(res.headers.get("Cache-Control")).toBe("public, s-maxage=60, stale-while-revalidate=300");
    expect(getRoomsMock).toHaveBeenCalledWith("p1");
  });

  it("does NOT cache the availability branch (dates present — shifts with bookings)", async () => {
    const res = await GET(req("?propertyId=p1&checkIn=2026-07-10&checkOut=2026-07-12"));
    expect(res.status).toBe(200);
    expect(res.headers.get("Cache-Control")).toBeNull();
    expect(getAvailableRoomsMock).toHaveBeenCalled();
    expect(getRoomsMock).not.toHaveBeenCalled();
  });

  it("400s the public branch without a propertyId", async () => {
    const res = await GET(req(""));
    expect(res.status).toBe(400);
  });
});
