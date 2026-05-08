import { describe, it, expect, vi, beforeEach } from "vitest";
import { NextRequest } from "next/server";

const getUserMock = vi.fn();
const propertyFetchMock = vi.fn();
const accountLinksCreateMock = vi.fn();

vi.mock("@/lib/supabase/api-client", () => ({
  createApiClient: async () => ({
    auth: {
      getUser: getUserMock,
      mfa: {
        getAuthenticatorAssuranceLevel: vi.fn().mockResolvedValue({
          data: { currentLevel: "aal1", nextLevel: "aal1" },
        }),
      },
    },
  }),
}));

vi.mock("@/lib/supabase/admin", () => ({
  createAdminClient: () => ({
    from: (table: string) => {
      if (table !== "properties") throw new Error(`Unexpected table: ${table}`);
      const builder: Record<string, unknown> = {
        select: () => builder,
        eq: () => builder,
        maybeSingle: () => Promise.resolve(propertyFetchMock()),
      };
      return builder;
    },
  }),
}));

vi.mock("@/lib/stripe", () => ({
  getStripe: () => ({
    accountLinks: { create: accountLinksCreateMock },
  }),
}));

const { POST } = await import("../route");

const PROPERTY_ID = "550e8400-e29b-41d4-a716-446655440000";
const VALID_URLS = {
  returnUrl: "https://bedly.io/manager/settings/payouts?done=1",
  refreshUrl: "https://bedly.io/manager/settings/payouts?refresh=1",
};

function req(body: unknown) {
  return new NextRequest("http://localhost/api/stripe/connect/onboarding-link", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
}

beforeEach(() => {
  getUserMock.mockReset();
  propertyFetchMock.mockReset();
  accountLinksCreateMock.mockReset();
});

describe("POST /api/stripe/connect/onboarding-link", () => {
  it("returns 401 when unauthenticated", async () => {
    getUserMock.mockResolvedValue({ data: { user: null }, error: null });
    const res = await POST(req({ propertyId: PROPERTY_ID, ...VALID_URLS }));
    expect(res.status).toBe(401);
  });

  it("returns 400 when returnUrl is off-origin", async () => {
    getUserMock.mockResolvedValue({ data: { user: { id: "owner" } }, error: null });
    const res = await POST(
      req({ propertyId: PROPERTY_ID, ...VALID_URLS, returnUrl: "https://evil.example.com/steal" })
    );
    expect(res.status).toBe(400);
    expect(propertyFetchMock).not.toHaveBeenCalled();
  });

  it("returns 404 when property does not exist", async () => {
    getUserMock.mockResolvedValue({ data: { user: { id: "owner" } }, error: null });
    propertyFetchMock.mockResolvedValue({ data: null, error: null });
    const res = await POST(req({ propertyId: PROPERTY_ID, ...VALID_URLS }));
    expect(res.status).toBe(404);
  });

  it("returns 403 for non-owner", async () => {
    getUserMock.mockResolvedValue({ data: { user: { id: "intruder" } }, error: null });
    propertyFetchMock.mockResolvedValue({
      data: { id: PROPERTY_ID, owner_user_id: "owner", stripe_account_id: "acct_x" },
      error: null,
    });
    const res = await POST(req({ propertyId: PROPERTY_ID, ...VALID_URLS }));
    expect(res.status).toBe(403);
    expect(accountLinksCreateMock).not.toHaveBeenCalled();
  });

  it("returns 409 when the property has no Connect account yet", async () => {
    getUserMock.mockResolvedValue({ data: { user: { id: "owner" } }, error: null });
    propertyFetchMock.mockResolvedValue({
      data: { id: PROPERTY_ID, owner_user_id: "owner", stripe_account_id: null },
      error: null,
    });
    const res = await POST(req({ propertyId: PROPERTY_ID, ...VALID_URLS }));
    expect(res.status).toBe(409);
    expect(accountLinksCreateMock).not.toHaveBeenCalled();
  });

  it("returns the Account Link URL + expiry on success", async () => {
    getUserMock.mockResolvedValue({ data: { user: { id: "owner" } }, error: null });
    propertyFetchMock.mockResolvedValue({
      data: { id: PROPERTY_ID, owner_user_id: "owner", stripe_account_id: "acct_ok" },
      error: null,
    });
    const expiresAtSec = Math.floor(Date.now() / 1000) + 600;
    accountLinksCreateMock.mockResolvedValue({
      url: "https://connect.stripe.com/setup/s/abc123",
      expires_at: expiresAtSec,
    });

    const res = await POST(req({ propertyId: PROPERTY_ID, ...VALID_URLS }));
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.url).toBe("https://connect.stripe.com/setup/s/abc123");
    expect(new Date(body.expiresAt).getTime()).toBe(expiresAtSec * 1000);
    expect(accountLinksCreateMock).toHaveBeenCalledWith({
      account: "acct_ok",
      type: "account_onboarding",
      refresh_url: VALID_URLS.refreshUrl,
      return_url: VALID_URLS.returnUrl,
    });
  });
});
