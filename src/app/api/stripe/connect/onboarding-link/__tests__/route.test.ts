import { describe, it, expect, vi, beforeEach } from "vitest";
import { NextRequest } from "next/server";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/database.types";

vi.mock("@/lib/supabase/auth-guard", () => ({ requireAuth: vi.fn() }));
vi.mock("@/lib/supabase/admin", () => ({ createAdminClient: vi.fn() }));
vi.mock("@/lib/stripe", () => ({ getStripe: vi.fn() }));

import { POST } from "../route";
import { requireAuth } from "@/lib/supabase/auth-guard";
import { createAdminClient } from "@/lib/supabase/admin";
import { getStripe } from "@/lib/stripe";

beforeEach(() => vi.clearAllMocks());

type AcctRow = {
  id: string;
  owner_user_id: string;
  stripe_account_id: string;
  deleted_at: string | null;
};

function adminWithAcct(acct: AcctRow | null): SupabaseClient<Database> {
  return {
    from: vi.fn().mockReturnValue({
      select: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      maybeSingle: vi.fn().mockResolvedValue({ data: acct, error: null }),
    }),
  } as unknown as SupabaseClient<Database>;
}

function stripeWithLink(): ReturnType<typeof getStripe> {
  return {
    accountLinks: {
      create: vi.fn().mockResolvedValue({
        url: "https://connect.stripe.com/setup/test-link",
        expires_at: Math.floor(Date.now() / 1000) + 300,
      }),
    },
  } as unknown as ReturnType<typeof getStripe>;
}

const VALID_BODY = {
  accountId: "00000000-0000-4000-8000-000000000001",
  returnUrl: "https://staging.bedly.io/manager/settings/payouts?completed=1",
  refreshUrl: "https://staging.bedly.io/manager/settings/payouts?refresh=1",
};

function req(body: unknown) {
  return new NextRequest("http://localhost/api/stripe/connect/onboarding-link", {
    method: "POST",
    body: JSON.stringify(body),
  });
}

describe("POST /api/stripe/connect/onboarding-link", () => {
  it("returns a Stripe Account Link URL for an owned, active account", async () => {
    vi.mocked(getStripe).mockReturnValue(stripeWithLink());
    vi.mocked(requireAuth).mockResolvedValue({
      user: { id: "u1" },
    } as unknown as Awaited<ReturnType<typeof requireAuth>>);
    vi.mocked(createAdminClient).mockReturnValue(
      adminWithAcct({
        id: VALID_BODY.accountId,
        owner_user_id: "u1",
        stripe_account_id: "acct_test_1",
        deleted_at: null,
      })
    );
    const res = await POST(req(VALID_BODY));
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.url).toContain("connect.stripe.com");
  });

  it("returns 400 when accountId is missing", async () => {
    // Schema now requires accountId. The legacy propertyId field is gone
    // — providing only it (or nothing) trips the Zod parser before any
    // route logic runs.
    vi.mocked(getStripe).mockReturnValue(stripeWithLink());
    vi.mocked(requireAuth).mockResolvedValue({
      user: { id: "u1" },
    } as unknown as Awaited<ReturnType<typeof requireAuth>>);
    vi.mocked(createAdminClient).mockReturnValue(adminWithAcct(null));
    const res = await POST(
      req({
        returnUrl: VALID_BODY.returnUrl,
        refreshUrl: VALID_BODY.refreshUrl,
      })
    );
    expect(res.status).toBe(400);
  });

  it("returns 403 when account is owned by a different user", async () => {
    vi.mocked(getStripe).mockReturnValue(stripeWithLink());
    vi.mocked(requireAuth).mockResolvedValue({
      user: { id: "u1" },
    } as unknown as Awaited<ReturnType<typeof requireAuth>>);
    vi.mocked(createAdminClient).mockReturnValue(
      adminWithAcct({
        id: VALID_BODY.accountId,
        owner_user_id: "u2",
        stripe_account_id: "acct_test_other",
        deleted_at: null,
      })
    );
    const res = await POST(req(VALID_BODY));
    expect(res.status).toBe(403);
  });

  it("returns 422 when account is soft-deleted", async () => {
    vi.mocked(getStripe).mockReturnValue(stripeWithLink());
    vi.mocked(requireAuth).mockResolvedValue({
      user: { id: "u1" },
    } as unknown as Awaited<ReturnType<typeof requireAuth>>);
    vi.mocked(createAdminClient).mockReturnValue(
      adminWithAcct({
        id: VALID_BODY.accountId,
        owner_user_id: "u1",
        stripe_account_id: "acct_deleted",
        deleted_at: "2026-01-01T00:00:00Z",
      })
    );
    const res = await POST(req(VALID_BODY));
    expect(res.status).toBe(422);
  });

  it("returns 400 when return/refresh URL is outside allowed origins", async () => {
    vi.mocked(getStripe).mockReturnValue(stripeWithLink());
    vi.mocked(requireAuth).mockResolvedValue({
      user: { id: "u1" },
    } as unknown as Awaited<ReturnType<typeof requireAuth>>);
    vi.mocked(createAdminClient).mockReturnValue(
      adminWithAcct({
        id: VALID_BODY.accountId,
        owner_user_id: "u1",
        stripe_account_id: "acct_x",
        deleted_at: null,
      })
    );
    const res = await POST(
      req({ ...VALID_BODY, returnUrl: "https://evil.example.com/cb" })
    );
    expect(res.status).toBe(400);
  });

  it("returns 503 when Stripe is not configured", async () => {
    vi.mocked(getStripe).mockReturnValue(null);
    const res = await POST(req(VALID_BODY));
    expect(res.status).toBe(503);
  });
});
