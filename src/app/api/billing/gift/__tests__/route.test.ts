import { describe, it, expect, vi, beforeEach } from "vitest";
import { NextRequest, NextResponse } from "next/server";

const requireAuthMock = vi.fn();
const rateLimitMock = vi.fn();
const giftCodeSelectMock = vi.fn();
const redeemRpcMock = vi.fn();
const redemptionDeleteMock = vi.fn();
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
    // H-3: redemption is now an atomic RPC, not app-level select-count + insert.
    rpc: (fn: string, params: Record<string, unknown>) => Promise.resolve(redeemRpcMock(fn, params)),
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
          // Rollback path: delete the redemption if applying the plan fails.
          delete: () => ({
            eq: () => ({
              eq: () => Promise.resolve(redemptionDeleteMock()),
            }),
          }),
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
  redeemRpcMock.mockReset();
  redemptionDeleteMock.mockReset();
  propertySelectMock.mockReset();
  propertyUpdateMock.mockReset();

  requireAuthMock.mockResolvedValue({ error: null, user: { id: "owner_1" } });
  rateLimitMock.mockResolvedValue({ success: true });
  giftCodeSelectMock.mockResolvedValue({
    data: { code: "PILOT2026", plan: "business", expires_at: null, max_uses: null },
    error: null,
  });
  // RPC succeeds by default; specific tests override for already-redeemed/limit.
  redeemRpcMock.mockResolvedValue({ data: { success: true }, error: null });
  redemptionDeleteMock.mockResolvedValue({ error: null });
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
    redeemRpcMock.mockResolvedValue({ data: { error: "already_redeemed" }, error: null });

    const res = await POST(req({ code: "PILOT2026" }));

    expect(res.status).toBe(409);
    expect(await res.json()).toEqual({ error: "Code already redeemed" });
  });

  it("returns 410 when the gift code reached its usage limit", async () => {
    redeemRpcMock.mockResolvedValue({ data: { error: "limit_reached" }, error: null });

    const res = await POST(req({ code: "PILOT2026" }));

    expect(res.status).toBe(410);
  });

  it("rolls back the redemption when no owned properties (code not burned)", async () => {
    propertySelectMock.mockResolvedValue({ data: [], error: null });

    const res = await POST(req({ code: "PILOT2026" }));

    expect(res.status).toBe(404);
    expect(redemptionDeleteMock).toHaveBeenCalled();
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
    // Redemption now happens atomically inside the RPC (trimmed + upper-cased code).
    expect(redeemRpcMock).toHaveBeenCalledWith("redeem_gift_code", {
      p_code: "PILOT2026",
      p_user_id: "owner_1",
    });
  });
});
