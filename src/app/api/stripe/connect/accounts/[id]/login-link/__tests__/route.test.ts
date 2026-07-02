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

function adminMock(account: Record<string, unknown> | null) {
  const builder = {
    select: vi.fn().mockReturnThis(),
    eq: vi.fn().mockReturnThis(),
    maybeSingle: vi.fn().mockResolvedValue({ data: account, error: null }),
  };
  return { from: vi.fn(() => builder) } as unknown as SupabaseClient<Database>;
}

const createLoginLink = vi.fn().mockResolvedValue({ url: "https://connect.stripe.com/express/abc" });

function setStripe() {
  vi.mocked(getStripe).mockReturnValue({ accounts: { createLoginLink } } as unknown as ReturnType<typeof getStripe>);
}
function auth(id = "u1") {
  vi.mocked(requireAuth).mockResolvedValue({ user: { id } } as unknown as Awaited<ReturnType<typeof requireAuth>>);
}
function req() {
  return new NextRequest("http://localhost/api/stripe/connect/accounts/acc1/login-link", { method: "POST" });
}

describe("POST /api/stripe/connect/accounts/[id]/login-link", () => {
  it("returns a login link for a completed owned account", async () => {
    setStripe(); auth();
    vi.mocked(createAdminClient).mockReturnValue(
      adminMock({ id: "acc1", owner_user_id: "u1", stripe_account_id: "acct_x", charges_enabled: true, deleted_at: null }),
    );
    const res = await POST(req(), { params: Promise.resolve({ id: "acc1" }) });
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ url: "https://connect.stripe.com/express/abc" });
    expect(createLoginLink).toHaveBeenCalledWith("acct_x");
  });

  it("returns 409 when onboarding is incomplete", async () => {
    setStripe(); auth();
    vi.mocked(createAdminClient).mockReturnValue(
      adminMock({ id: "acc1", owner_user_id: "u1", stripe_account_id: "acct_x", charges_enabled: false, deleted_at: null }),
    );
    const res = await POST(req(), { params: Promise.resolve({ id: "acc1" }) });
    expect(res.status).toBe(409);
    expect(createLoginLink).not.toHaveBeenCalled();
  });

  it("returns 403 for an account owned by someone else", async () => {
    setStripe(); auth("u1");
    vi.mocked(createAdminClient).mockReturnValue(
      adminMock({ id: "acc1", owner_user_id: "u2", stripe_account_id: "acct_x", charges_enabled: true, deleted_at: null }),
    );
    const res = await POST(req(), { params: Promise.resolve({ id: "acc1" }) });
    expect(res.status).toBe(403);
  });
});
