import { describe, it, expect, vi, beforeEach } from "vitest";
import { NextRequest } from "next/server";

const getUserMock = vi.fn();
const propertyFetchMock = vi.fn();
const propertyUpdateMock = vi.fn();
const accountsCreateMock = vi.fn();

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
      let isUpdate = false;
      const builder: Record<string, unknown> = {
        select: () => builder,
        update: () => { isUpdate = true; return builder; },
        eq: () => builder,
        maybeSingle: () => Promise.resolve(propertyFetchMock()),
        then: (onFulfilled: (r: unknown) => unknown) =>
          Promise.resolve(isUpdate ? propertyUpdateMock() : propertyFetchMock()).then(onFulfilled),
      };
      return builder;
    },
  }),
}));

vi.mock("@/lib/stripe", () => ({
  getStripe: () => ({
    accounts: { create: accountsCreateMock },
  }),
}));

const { POST } = await import("../route");

const PROPERTY_ID = "550e8400-e29b-41d4-a716-446655440000";

function req(body: unknown) {
  return new NextRequest("http://localhost/api/stripe/connect/create-account", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
}

beforeEach(() => {
  getUserMock.mockReset();
  propertyFetchMock.mockReset();
  propertyUpdateMock.mockReset();
  accountsCreateMock.mockReset();
  propertyUpdateMock.mockResolvedValue({ error: null });
});

describe("POST /api/stripe/connect/create-account", () => {
  it("returns 401 when unauthenticated", async () => {
    getUserMock.mockResolvedValue({ data: { user: null }, error: null });
    const res = await POST(req({ propertyId: PROPERTY_ID }));
    expect(res.status).toBe(401);
    expect(accountsCreateMock).not.toHaveBeenCalled();
  });

  it("returns 400 when propertyId is missing or malformed", async () => {
    getUserMock.mockResolvedValue({ data: { user: { id: "u1" } }, error: null });
    const res = await POST(req({ propertyId: "not-a-uuid" }));
    expect(res.status).toBe(400);
  });

  it("returns 404 when property does not exist", async () => {
    getUserMock.mockResolvedValue({ data: { user: { id: "owner" } }, error: null });
    propertyFetchMock.mockResolvedValue({ data: null, error: null });
    const res = await POST(req({ propertyId: PROPERTY_ID }));
    expect(res.status).toBe(404);
  });

  it("returns 403 for non-owner", async () => {
    getUserMock.mockResolvedValue({ data: { user: { id: "intruder" } }, error: null });
    propertyFetchMock.mockResolvedValue({
      data: { id: PROPERTY_ID, owner_user_id: "owner", address: "", stripe_account_id: null, stripe_onboarding_status: "not_started" },
      error: null,
    });
    const res = await POST(req({ propertyId: PROPERTY_ID }));
    expect(res.status).toBe(403);
    expect(accountsCreateMock).not.toHaveBeenCalled();
  });

  it("returns existing account without calling Stripe (idempotency)", async () => {
    getUserMock.mockResolvedValue({ data: { user: { id: "owner" } }, error: null });
    propertyFetchMock.mockResolvedValue({
      data: {
        id: PROPERTY_ID,
        owner_user_id: "owner",
        address: "Zurich, CH",
        stripe_account_id: "acct_existing",
        stripe_onboarding_status: "pending",
      },
      error: null,
    });
    const res = await POST(req({ propertyId: PROPERTY_ID }));
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({
      accountId: "acct_existing",
      onboardingStatus: "pending",
    });
    expect(accountsCreateMock).not.toHaveBeenCalled();
  });

  it("creates a new Express account with the derived country + persists id/status", async () => {
    getUserMock.mockResolvedValue({ data: { user: { id: "owner" } }, error: null });
    propertyFetchMock.mockResolvedValue({
      data: {
        id: PROPERTY_ID,
        owner_user_id: "owner",
        address: "Via Roma 1, 50123 Firenze, Italy",
        stripe_account_id: null,
        stripe_onboarding_status: "not_started",
      },
      error: null,
    });
    accountsCreateMock.mockResolvedValue({
      id: "acct_new",
      charges_enabled: false,
      payouts_enabled: false,
      details_submitted: false,
      requirements: { currently_due: [], past_due: [], disabled_reason: null },
    });

    const res = await POST(req({ propertyId: PROPERTY_ID }));
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({
      accountId: "acct_new",
      onboardingStatus: "pending",
    });
    expect(accountsCreateMock).toHaveBeenCalledWith(
      expect.objectContaining({
        type: "express",
        country: "IT",
        metadata: expect.objectContaining({
          property_id: PROPERTY_ID,
          owner_user_id: "owner",
        }),
      })
    );
    expect(propertyUpdateMock).toHaveBeenCalled();
  });

  it("defaults to CH when the address doesn't yield a country", async () => {
    getUserMock.mockResolvedValue({ data: { user: { id: "owner" } }, error: null });
    propertyFetchMock.mockResolvedValue({
      data: {
        id: PROPERTY_ID,
        owner_user_id: "owner",
        address: null,
        stripe_account_id: null,
        stripe_onboarding_status: "not_started",
      },
      error: null,
    });
    accountsCreateMock.mockResolvedValue({
      id: "acct_ch",
      charges_enabled: false,
      payouts_enabled: false,
      details_submitted: false,
      requirements: { currently_due: [], past_due: [], disabled_reason: null },
    });

    const res = await POST(req({ propertyId: PROPERTY_ID }));
    expect(res.status).toBe(200);
    expect(accountsCreateMock).toHaveBeenCalledWith(
      expect.objectContaining({ country: "CH" })
    );
  });

  it("returns an actionable error when the Stripe platform profile is incomplete", async () => {
    getUserMock.mockResolvedValue({ data: { user: { id: "owner" } }, error: null });
    propertyFetchMock.mockResolvedValue({
      data: {
        id: PROPERTY_ID,
        owner_user_id: "owner",
        address: "Zurich, CH",
        stripe_account_id: null,
        stripe_onboarding_status: "not_started",
      },
      error: null,
    });
    accountsCreateMock.mockRejectedValue({
      message:
        "You must complete your platform profile to use Connect and create live connected accounts.",
      requestId: "req_platform_profile",
    });

    const res = await POST(req({ propertyId: PROPERTY_ID }));

    expect(res.status).toBe(424);
    expect(await res.json()).toEqual({
      error:
        "Bedly's Stripe Connect platform profile is incomplete. Complete the Stripe Connect platform questionnaire before live owner onboarding can start.",
      code: "stripe_platform_profile_incomplete",
      requestId: "req_platform_profile",
    });
    expect(propertyUpdateMock).not.toHaveBeenCalled();
  });

  it("surfaces a 500 when Stripe's create call throws", async () => {
    getUserMock.mockResolvedValue({ data: { user: { id: "owner" } }, error: null });
    propertyFetchMock.mockResolvedValue({
      data: {
        id: PROPERTY_ID,
        owner_user_id: "owner",
        address: "Zurich, CH",
        stripe_account_id: null,
        stripe_onboarding_status: "not_started",
      },
      error: null,
    });
    accountsCreateMock.mockRejectedValue(new Error("Stripe is down"));

    const res = await POST(req({ propertyId: PROPERTY_ID }));
    expect(res.status).toBe(500);
    expect(propertyUpdateMock).not.toHaveBeenCalled();
  });
});
