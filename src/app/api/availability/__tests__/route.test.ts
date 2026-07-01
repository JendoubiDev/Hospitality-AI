import { describe, it, expect, vi, beforeEach } from "vitest";
import { NextRequest } from "next/server";

let rateLimitOk = true;
vi.mock("@/lib/rate-limit", () => ({
  rateLimit: () => Promise.resolve({ success: rateLimitOk }),
}));
vi.mock("@/lib/supabase/admin", () => ({
  createAdminClient: () => ({
    from: () => ({
      select: () => ({ eq: () => ({ eq: () => Promise.resolve({ data: [], error: null }) }) }),
    }),
  }),
}));

const { GET } = await import("../route");
const VALID_UUID = "11111111-2222-3333-4444-555555555555";

function req(qs: string) {
  return new NextRequest(`http://localhost/api/availability${qs}`);
}

beforeEach(() => {
  rateLimitOk = true;
});

describe("GET /api/availability (B-3)", () => {
  it("429s when the per-IP rate limit is exceeded", async () => {
    rateLimitOk = false;
    const res = await GET(req(`?propertyId=${VALID_UUID}`));
    expect(res.status).toBe(429);
  });

  it("400s when propertyId is missing", async () => {
    const res = await GET(req(""));
    expect(res.status).toBe(400);
  });

  it("400s when propertyId is not a UUID (no DB cast error)", async () => {
    const res = await GET(req("?propertyId=not-a-uuid"));
    expect(res.status).toBe(400);
  });

  it("proceeds for a valid UUID", async () => {
    const res = await GET(req(`?propertyId=${VALID_UUID}`));
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body).toMatchObject({ unavailable: [], days: [] });
  });
});
