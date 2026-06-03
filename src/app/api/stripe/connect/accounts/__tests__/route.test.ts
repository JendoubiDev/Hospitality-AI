import { describe, it, expect, vi, beforeEach } from "vitest";
import { NextRequest } from "next/server";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/database.types";

vi.mock("@/lib/supabase/auth-guard", () => ({
  requireAuth: vi.fn(),
}));
vi.mock("@/lib/supabase/admin", () => ({
  createAdminClient: vi.fn(),
}));

import { GET } from "../route";
import { requireAuth } from "@/lib/supabase/auth-guard";
import { createAdminClient } from "@/lib/supabase/admin";

beforeEach(() => vi.clearAllMocks());

type AccountRow = Database["public"]["Tables"]["stripe_connect_accounts"]["Row"];

function adminWithAccounts(accounts: Partial<AccountRow>[]): SupabaseClient<Database> {
  return {
    from: vi.fn().mockReturnValue({
      select: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      is: vi.fn().mockReturnThis(),
      order: vi.fn().mockResolvedValue({ data: accounts, error: null }),
    }),
  } as unknown as SupabaseClient<Database>;
}

describe("GET /api/stripe/connect/accounts", () => {
  it("returns the host's non-deleted accounts", async () => {
    vi.mocked(requireAuth).mockResolvedValue({
      user: { id: "u1" },
    } as unknown as Awaited<ReturnType<typeof requireAuth>>);
    vi.mocked(createAdminClient).mockReturnValue(
      adminWithAccounts([
        { id: "a1", stripe_account_id: "acct_1", label: "Personal" },
      ])
    );

    const res = await GET(new NextRequest("http://localhost/api/stripe/connect/accounts"));
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.accounts).toHaveLength(1);
    expect(body.accounts[0].id).toBe("a1");
  });

  it("returns 401 when unauthenticated", async () => {
    vi.mocked(requireAuth).mockResolvedValue({
      error: new Response("Unauthorized", { status: 401 }),
    } as unknown as Awaited<ReturnType<typeof requireAuth>>);
    const res = await GET(new NextRequest("http://localhost/api/stripe/connect/accounts"));
    expect(res.status).toBe(401);
  });
});

import { POST } from "../route";
import { getStripe } from "@/lib/stripe";

vi.mock("@/lib/stripe", () => ({ getStripe: vi.fn() }));

describe("POST /api/stripe/connect/accounts", () => {
  beforeEach(() => vi.clearAllMocks());

  it("creates a new Stripe Express account and persists it", async () => {
    vi.mocked(requireAuth).mockResolvedValue({
      user: { id: "u1" },
    } as unknown as Awaited<ReturnType<typeof requireAuth>>);

    const singleMock = vi.fn().mockResolvedValue({
      data: { id: "a-uuid", stripe_account_id: "acct_new" },
      error: null,
    });
    const selectMock = vi.fn().mockReturnValue({ single: singleMock });
    const insertMock = vi.fn().mockReturnValue({ select: selectMock });
    vi.mocked(createAdminClient).mockReturnValue({
      from: vi.fn().mockReturnValue({ insert: insertMock }),
    } as unknown as SupabaseClient<Database>);

    const stripeMock = {
      accounts: {
        create: vi.fn().mockResolvedValue({
          id: "acct_new",
          country: "IT",
          business_type: "individual",
          charges_enabled: false,
          payouts_enabled: false,
          details_submitted: false,
          requirements: { disabled_reason: null, currently_due: [], past_due: [] },
        }),
      },
    };
    vi.mocked(getStripe).mockReturnValue(
      stripeMock as unknown as ReturnType<typeof getStripe>
    );

    const req = new NextRequest("http://localhost/api/stripe/connect/accounts", {
      method: "POST",
      body: JSON.stringify({ country: "IT", label: "Personal" }),
    });
    const res = await POST(req);
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.accountId).toBe("acct_new");
    expect(stripeMock.accounts.create).toHaveBeenCalledWith(
      expect.objectContaining({
        type: "express",
        country: "IT",
        business_type: "individual",
      })
    );
    expect(insertMock).toHaveBeenCalled();
  });

  it("returns 503 when Stripe is not configured", async () => {
    vi.mocked(requireAuth).mockResolvedValue({
      user: { id: "u1" },
    } as unknown as Awaited<ReturnType<typeof requireAuth>>);
    vi.mocked(getStripe).mockReturnValue(null);
    const req = new NextRequest("http://localhost/api/stripe/connect/accounts", {
      method: "POST",
      body: JSON.stringify({}),
    });
    const res = await POST(req);
    expect(res.status).toBe(503);
  });

  it("returns 400 on invalid country code", async () => {
    vi.mocked(requireAuth).mockResolvedValue({
      user: { id: "u1" },
    } as unknown as Awaited<ReturnType<typeof requireAuth>>);
    vi.mocked(getStripe).mockReturnValue({
      accounts: { create: vi.fn() },
    } as unknown as ReturnType<typeof getStripe>);
    const req = new NextRequest("http://localhost/api/stripe/connect/accounts", {
      method: "POST",
      body: JSON.stringify({ country: "italy" }),
    });
    const res = await POST(req);
    expect(res.status).toBe(400);
  });
});
