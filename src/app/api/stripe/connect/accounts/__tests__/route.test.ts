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
