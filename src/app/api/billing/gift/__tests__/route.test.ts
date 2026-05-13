import { describe, it, expect, vi, beforeEach } from "vitest";
import { NextRequest, NextResponse } from "next/server";

const requireAuthMock = vi.fn();
const rateLimitMock = vi.fn();
const giftCodeSelectMock = vi.fn();
const redemptionSelectMock = vi.fn();
const redemptionCountMock = vi.fn();
const redemptionInsertMock = vi.fn();
const propertySelectMock = vi.fn();
const propertyUpdateMock = vi.fn();

vi.mock("@/lib/supabase/auth-guard", () => ({
  requireAuth: () => requireAuthMock(),
}));
vi.mock("@/lib/rate-limit", () => ({
  rateLimit: (...args: unknown[]) => rateLimitMock(...args),
}));

vi.mock("@/lib/supabase/admin", () => ({
  createAdminClient: () => ({
    from: (table: string) => {
      if (table === "gift_codes") {
        return {
          select: () => ({
            eq: () => ({
              maybeSingle: () => Promise.resolve(giftCodeSelectMock()),
            }),
          }),
        };
      }
      if (table === "gift_code_redemptions") {
        return {
          select: (cols: string, opts?: { count?: string; head?: boolean }) => {
            if (opts?.count) {
              return {
                eq: () => ({
                  eq: () => Promise.resolve(redemptionCountMock()),
                }),
              };
            }
            return {
              eq: () => ({
                eq: () => ({
                  maybeSingle: () => Promise.resolve(redemptionSelectMock()),
                }),
              }),
            };
          },
          insert: (payload: unknown) => Promise.resolve(redemptionInsertMock(payload)),
        };
      }
      if (table === "properties") {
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
      }
      throw new Error(`Unexpected table: ${table}`);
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
  rateLimitMock.mockReset();
  giftCodeSelectMock.mockReset();
  redemptionSelectMock.mockReset();
  redemptionCountMock.mockReset();
  redemptionInsertMock.mockReset();
  propertySelectMock.mockReset();
  propertyUpdateMock.mockReset();

  requireAuthMock.mockResolvedValue({ error: null, user: { id: "owner_1" } });
  rateLimitMock.mockResolvedValue({ success: true });
  giftCodeSelectMock.mockResolvedValue({
    data: { code: "PILOT2026", plan: "business", expires_at: null, max_uses: null },
    error: null,
  });
  redemptionSelectMock.mockResolvedValue({ data: null, error: null });
  redemptionCountMock.mockResolvedValue({ count: 0, error: null });
  redemptionInsertMock.mockResolvedValue({ error: null });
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
    expect(giftCodeSelectMock).not.toHaveBeenCalled();
  });

  it("returns 429 when rate limit exceeded", async () => {
    rateLimitMock.mockResolvedValue({ success: false });

    const res = await POST(req({ code: "PILOT2026" }));

    expect(res.status).toBe(429);
  });

  it("rejects invalid gift codes", async () => {
    giftCodeSelectMock.mockResolvedValue({ data: null, error: null });

    const res = await POST(req({ code: "NOPE" }));

    expect(res.status).toBe(400);
    expect(await res.json()).toEqual({ error: "Invalid or expired gift code" });
    expect(propertySelectMock).not.toHaveBeenCalled();
  });

  it("returns 410 for expired codes", async () => {
    giftCodeSelectMock.mockResolvedValue({
      data: { code: "OLD", plan: "pro", expires_at: "2020-01-01T00:00:00Z", max_uses: null },
      error: null,
    });

    const res = await POST(req({ code: "OLD" }));

    expect(res.status).toBe(410);
    expect(await res.json()).toEqual({ error: "Gift code has expired" });
  });

  it("returns 409 when code already redeemed by this user", async () => {
    redemptionSelectMock.mockResolvedValue({ data: { id: "redemption_1" }, error: null });

    const res = await POST(req({ code: "PILOT2026" }));

    expect(res.status).toBe(409);
    expect(await res.json()).toEqual({ error: "Code already redeemed" });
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
      { plan: "business", settings: { locale: "it", plan: "business" } },
      "prop_1",
      "owner_1",
    );
    expect(propertyUpdateMock).toHaveBeenCalledWith(
      { plan: "business", settings: { booking_model: "request", plan: "business" } },
      "prop_2",
      "owner_1",
    );
    expect(redemptionInsertMock).toHaveBeenCalledWith({ code: "PILOT2026", user_id: "owner_1" });
  });
});
