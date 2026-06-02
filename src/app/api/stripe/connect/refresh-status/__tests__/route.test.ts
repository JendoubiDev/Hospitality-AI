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
  country: string;
  business_type: string | null;
  deleted_at: string | null;
};

function admin({
  acct = {
    id: "00000000-0000-4000-8000-000000000001",
    owner_user_id: "u1",
    stripe_account_id: "acct_1",
    country: "IT",
    business_type: "individual",
    deleted_at: null,
  } as AcctRow | null,
  updateErr = null as { message: string } | null,
}: { acct?: AcctRow | null; updateErr?: { message: string } | null } = {}): SupabaseClient<Database> {
  return {
    from: vi.fn().mockReturnValue({
      select: vi.fn().mockReturnThis(),
      eq: vi.fn().mockImplementation(() => ({
        maybeSingle: vi.fn().mockResolvedValue({ data: acct, error: null }),
        // .eq() chained on .update() returns a thenable resolving to error
      })),
      update: vi.fn().mockReturnValue({
        eq: vi.fn().mockResolvedValue({ data: null, error: updateErr }),
      }),
      maybeSingle: vi.fn().mockResolvedValue({ data: acct, error: null }),
    }),
  } as unknown as SupabaseClient<Database>;
}

function stripeWithRetrieve() {
  return {
    accounts: {
      retrieve: vi.fn().mockResolvedValue({
        id: "acct_1",
        country: "IT",
        business_type: "individual",
        charges_enabled: true,
        payouts_enabled: true,
        details_submitted: true,
        requirements: { disabled_reason: null, currently_due: [], past_due: [] },
      }),
    },
  } as unknown as ReturnType<typeof getStripe>;
}

const VALID_BODY = { accountId: "00000000-0000-4000-8000-000000000001" };

function req(body: unknown) {
  return new NextRequest("http://localhost/api/stripe/connect/refresh-status", {
    method: "POST",
    body: JSON.stringify(body),
  });
}

describe("POST /api/stripe/connect/refresh-status", () => {
  it("retrieves account from Stripe and updates the row", async () => {
    vi.mocked(getStripe).mockReturnValue(stripeWithRetrieve());
    vi.mocked(requireAuth).mockResolvedValue({
      user: { id: "u1" },
    } as unknown as Awaited<ReturnType<typeof requireAuth>>);
    vi.mocked(createAdminClient).mockReturnValue(admin());
    const res = await POST(req(VALID_BODY));
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.chargesEnabled).toBe(true);
    expect(body.payoutsEnabled).toBe(true);
  });

  it("returns 403 when account is owned by a different user", async () => {
    vi.mocked(getStripe).mockReturnValue(stripeWithRetrieve());
    vi.mocked(requireAuth).mockResolvedValue({
      user: { id: "u1" },
    } as unknown as Awaited<ReturnType<typeof requireAuth>>);
    vi.mocked(createAdminClient).mockReturnValue(
      admin({
        acct: {
          id: VALID_BODY.accountId,
          owner_user_id: "u2",
          stripe_account_id: "acct_other",
          country: "IT",
          business_type: "individual",
          deleted_at: null,
        },
      })
    );
    const res = await POST(req(VALID_BODY));
    expect(res.status).toBe(403);
  });

  it("returns 400 on invalid body", async () => {
    vi.mocked(getStripe).mockReturnValue(stripeWithRetrieve());
    vi.mocked(requireAuth).mockResolvedValue({
      user: { id: "u1" },
    } as unknown as Awaited<ReturnType<typeof requireAuth>>);
    vi.mocked(createAdminClient).mockReturnValue(admin());
    const res = await POST(req({ accountId: "not-a-uuid" }));
    expect(res.status).toBe(400);
  });

  it("returns 503 when Stripe is not configured", async () => {
    vi.mocked(getStripe).mockReturnValue(null);
    const res = await POST(req(VALID_BODY));
    expect(res.status).toBe(503);
  });
});
