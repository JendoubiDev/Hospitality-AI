import { describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { NextResponse } from "next/server";

const getUser = vi.fn();

vi.mock("@/lib/supabase/auth-guard", () => ({
  requireAuth: async () => ({
    error: null,
    supabase: { auth: { getUser } },
    user: { id: "u1" },
  }),
}));

vi.mock("@/lib/supabase/admin", () => ({
  createAdminClient: () => ({
    from: () => ({
      select: () => ({
        eq: () => ({
          eq: () => ({
            maybeSingle: () => Promise.resolve({ data: { id: "550e8400-e29b-41d4-a716-446655440000", name: "Casa Galati" } }),
          }),
        }),
      }),
    }),
  }),
}));

const { POST } = await import("../switch/route");

function req(body: unknown) {
  return new NextRequest("http://localhost/api/properties/switch", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
}

describe("POST /api/properties/switch", () => {
  it("clears the cookie when property_id is null", async () => {
    getUser.mockResolvedValue({ data: { user: { id: "u1" } } });
    const res = await POST(req({ property_id: null }));
    expect(res.status).toBe(200);
    const setCookie = res.headers.get("set-cookie") ?? "";
    expect(setCookie).toMatch(/bedly-active-property=/);
    expect(setCookie).toMatch(/Max-Age=0/);
  });

  it("sets the cookie when property_id is a UUID", async () => {
    getUser.mockResolvedValue({ data: { user: { id: "u1" } } });
    const res = await POST(req({ property_id: "550e8400-e29b-41d4-a716-446655440000" }));
    expect(res.status).toBe(200);
    const setCookie = res.headers.get("set-cookie") ?? "";
    expect(setCookie).toContain("bedly-active-property=550e8400");
  });

  it("returns 400 for invalid property_id format (not null, not UUID)", async () => {
    getUser.mockResolvedValue({ data: { user: { id: "u1" } } });
    const res = await POST(req({ property_id: "garbage" }));
    expect(res.status).toBe(400);
  });
});
