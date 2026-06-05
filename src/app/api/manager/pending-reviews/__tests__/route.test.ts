import { describe, expect, it, vi, beforeEach } from "vitest";

const requireAuthMock = vi.fn();
const getOwnedPropertyIdsMock = vi.fn();
const rateLimitMock = vi.fn();

const fromMock = vi.fn();

vi.mock("@/lib/supabase/auth-guard", () => ({
  requireAuth: (...args: unknown[]) => requireAuthMock(...args),
}));
vi.mock("@/lib/supabase/get-property-id", () => ({
  getOwnedPropertyIds: (...args: unknown[]) => getOwnedPropertyIdsMock(...args),
}));
vi.mock("@/lib/rate-limit", () => ({
  rateLimit: (...args: unknown[]) => rateLimitMock(...args),
}));
vi.mock("@/lib/supabase/admin", () => ({
  createAdminClient: () => ({ from: (table: string) => fromMock(table) }),
}));

import { GET } from "../route";

function makeRequest(): import("next/server").NextRequest {
  return {
    headers: { get: () => "127.0.0.1" },
  } as unknown as import("next/server").NextRequest;
}

function buildQueryChain(rows: unknown[]) {
  // The route's chain ends with .limit(MAX_ITEMS), which is awaited.
  // We need every method except `limit` to return `proxy`, and `limit` to
  // return a thenable that resolves to `{ data, error: null }`.
  const result = { data: rows, error: null };
  const limitFn = () => ({
    then: (
      resolve: (v: { data: unknown[]; error: null }) => void,
      _reject?: (e: unknown) => void,
    ) => Promise.resolve(result).then(resolve, _reject),
    catch: (reject: (e: unknown) => void) => Promise.resolve(result).catch(reject),
    finally: (fn: () => void) => Promise.resolve(result).finally(fn),
  });

  const proxy: Record<string, unknown> = new Proxy({} as Record<string, unknown>, {
    get(_target, prop: string) {
      if (prop === "limit") return limitFn;
      return () => proxy;
    },
  });
  return proxy;
}

beforeEach(() => {
  requireAuthMock.mockReset().mockResolvedValue({ user: { id: "host-1" }, error: null });
  getOwnedPropertyIdsMock.mockReset().mockResolvedValue(["prop-1"]);
  rateLimitMock.mockReset().mockResolvedValue({ success: true });
  fromMock.mockReset();
});

describe("GET /api/manager/pending-reviews", () => {
  it("returns 401 when auth fails", async () => {
    requireAuthMock.mockResolvedValueOnce({
      error: new Response(null, { status: 401 }),
    });
    const res = await GET(makeRequest());
    expect(res.status).toBe(401);
  });

  it("returns 429 when rate-limited", async () => {
    rateLimitMock.mockResolvedValueOnce({ success: false });
    const res = await GET(makeRequest());
    expect(res.status).toBe(429);
  });

  it("returns empty items when host owns no properties", async () => {
    getOwnedPropertyIdsMock.mockResolvedValueOnce([]);
    const res = await GET(makeRequest());
    const body = await res.json();
    expect(res.status).toBe(200);
    expect(body.items).toEqual([]);
  });

  it("maps DB rows into the response shape", async () => {
    // Freeze the clock so check_in (now + 3 days) and the route's `today` are
    // computed from the same instant — deterministic daysUntilCheckIn=3
    // regardless of when/where the suite runs. Only Date is faked so awaits work.
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-06-05T12:00:00Z"));
    fromMock.mockImplementation(() =>
      buildQueryChain([
        {
          id: "g-1",
          first_name: "Giuseppe",
          last_name: "Galati",
          full_name: "Giuseppe Galati",
          is_minor: false,
          face_match_score: 0.68,
          liveness_verdict: "review",
          ai_verification_status: "manual_review",
          bookings: {
            id: "b-1",
            booking_ref: "CG-X3F9",
            check_in: new Date(Date.now() + 3 * 86_400_000).toISOString().slice(0, 10),
            rooms: { property_id: "prop-1", properties: { name: "Casa Galati" } },
          },
        },
      ]),
    );

    const res = await GET(makeRequest());
    const body = await res.json();
    vi.useRealTimers();
    expect(res.status).toBe(200);
    expect(body.items).toHaveLength(1);
    expect(body.items[0]).toMatchObject({
      bookingId: "b-1",
      bookingRef: "CG-X3F9",
      guestId: "g-1",
      guestName: "Giuseppe Galati",
      propertyName: "Casa Galati",
      faceMatchScore: 0.68,
      livenessVerdict: "review",
      aiVerificationStatus: "manual_review",
      isMinor: false,
    });
    expect(body.items[0].daysUntilCheckIn).toBe(3);
  });

  it("falls back to full_name when first/last are null", async () => {
    fromMock.mockImplementation(() =>
      buildQueryChain([
        {
          id: "g-2",
          first_name: null,
          last_name: null,
          full_name: "Adulto 2",
          is_minor: false,
          face_match_score: 0.5,
          liveness_verdict: null,
          ai_verification_status: "pending",
          bookings: {
            id: "b-2",
            booking_ref: "CG-Y4G0",
            check_in: new Date().toISOString().slice(0, 10),
            rooms: { property_id: "prop-1", properties: { name: "Casa Galati" } },
          },
        },
      ]),
    );

    const res = await GET(makeRequest());
    const body = await res.json();
    expect(body.items[0].guestName).toBe("Adulto 2");
  });
});
