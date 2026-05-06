import { describe, it, expect, vi, beforeEach } from "vitest";
import { NextRequest, NextResponse } from "next/server";

const requireAuthMock = vi.fn();
const propertySelectMock = vi.fn();
const propertyUpdateMock = vi.fn();

vi.mock("@/lib/supabase/auth-guard", () => ({
  requireAuth: () => requireAuthMock(),
}));

vi.mock("@/lib/supabase/admin", () => ({
  createAdminClient: () => ({
    from: (table: string) => {
      if (table !== "properties") throw new Error(`Unexpected table: ${table}`);
      return {
        select: () => ({
          eq: () => ({
            returns: () => Promise.resolve(propertySelectMock()),
          }),
        }),
        update: (payload: Record<string, unknown>) => ({
          eq: (_ownerColumn: string, propertyId: string) => ({
            eq: (_idColumn: string, ownerId: string) =>
              Promise.resolve(propertyUpdateMock(payload, propertyId, ownerId)),
          }),
        }),
      };
    },
  }),
}));

const { POST } = await import("../route");

function req(body: unknown) {
  return new NextRequest("http://localhost/api/billing/gift", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
}

beforeEach(() => {
  requireAuthMock.mockReset();
  propertySelectMock.mockReset();
  propertyUpdateMock.mockReset();
  requireAuthMock.mockResolvedValue({
    error: null,
    user: { id: "owner_1" },
  });
  propertyUpdateMock.mockResolvedValue({ error: null });
});

describe("POST /api/billing/gift", () => {
  it("returns 401 when unauthenticated", async () => {
    requireAuthMock.mockResolvedValue({
      error: NextResponse.json({ error: "Unauthorized" }, { status: 401 }),
      user: null,
    });

    const res = await POST(req({ code: "PILOT2026" }));

    expect(res.status).toBe(401);
    expect(propertySelectMock).not.toHaveBeenCalled();
  });

  it("rejects invalid gift codes", async () => {
    const res = await POST(req({ code: "NOPE" }));

    expect(res.status).toBe(400);
    expect(await res.json()).toEqual({ error: "Invalid or expired gift code" });
    expect(propertySelectMock).not.toHaveBeenCalled();
  });

  it("returns 404 when the authenticated user owns no properties", async () => {
    propertySelectMock.mockResolvedValue({ data: [], error: null });

    const res = await POST(req({ code: "PILOT2026" }));

    expect(res.status).toBe(404);
    expect(await res.json()).toEqual({ error: "No owned properties found" });
    expect(propertyUpdateMock).not.toHaveBeenCalled();
  });

  it("upgrades all owned properties and preserves existing settings", async () => {
    propertySelectMock.mockResolvedValue({
      data: [
        { id: "prop_1", settings: { locale: "it", plan: "free" } },
        { id: "prop_2", settings: { booking_model: "request" } },
      ],
      error: null,
    });

    const res = await POST(req({ code: " pilot2026 " }));

    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({
      success: true,
      plan: "business",
      upgradedProperties: 2,
    });
    expect(propertyUpdateMock).toHaveBeenCalledWith(
      {
        plan: "business",
        settings: { locale: "it", plan: "business" },
      },
      "prop_1",
      "owner_1"
    );
    expect(propertyUpdateMock).toHaveBeenCalledWith(
      {
        plan: "business",
        settings: { booking_model: "request", plan: "business" },
      },
      "prop_2",
      "owner_1"
    );
  });

  it("treats repeat redemption as idempotent", async () => {
    propertySelectMock.mockResolvedValue({
      data: [{ id: "prop_1", settings: { plan: "business" } }],
      error: null,
    });

    const res = await POST(req({ code: "PILOT2026" }));

    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({
      success: true,
      plan: "business",
      upgradedProperties: 1,
    });
  });
});
