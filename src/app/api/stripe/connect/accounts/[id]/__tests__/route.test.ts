import { describe, it, expect, vi, beforeEach } from "vitest";
import { NextRequest } from "next/server";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/database.types";

vi.mock("@/lib/supabase/auth-guard", () => ({ requireAuth: vi.fn() }));
vi.mock("@/lib/supabase/admin", () => ({ createAdminClient: vi.fn() }));

import { DELETE } from "../route";
import { requireAuth } from "@/lib/supabase/auth-guard";
import { createAdminClient } from "@/lib/supabase/admin";

beforeEach(() => vi.clearAllMocks());

// Thenable builder: chain methods return `this`; awaiting the builder resolves
// the property-detach / soft-delete updates, while maybeSingle() serves the
// ownership lookup.
function adminMock(account: Record<string, unknown> | null) {
  const builder: Record<string, unknown> = {
    select: vi.fn(() => builder),
    eq: vi.fn(() => builder),
    or: vi.fn(() => builder),
    update: vi.fn(() => builder),
    maybeSingle: vi.fn().mockResolvedValue({ data: account, error: null }),
    then: (resolve: (v: unknown) => void) => resolve({ data: [{ id: "p1" }], error: null }),
  };
  return { from: vi.fn(() => builder) } as unknown as SupabaseClient<Database>;
}

function req() {
  return new NextRequest("http://localhost/api/stripe/connect/accounts/acc1", { method: "DELETE" });
}

describe("DELETE /api/stripe/connect/accounts/[id]", () => {
  it("soft-deletes + detaches an owned account", async () => {
    vi.mocked(requireAuth).mockResolvedValue({ user: { id: "u1" } } as unknown as Awaited<ReturnType<typeof requireAuth>>);
    vi.mocked(createAdminClient).mockReturnValue(
      adminMock({ id: "acc1", owner_user_id: "u1", stripe_account_id: "acct_x", deleted_at: null }),
    );
    const res = await DELETE(req(), { params: Promise.resolve({ id: "acc1" }) });
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ok: true, detachedProperties: 1 });
  });

  it("returns 403 for an account owned by someone else", async () => {
    vi.mocked(requireAuth).mockResolvedValue({ user: { id: "u1" } } as unknown as Awaited<ReturnType<typeof requireAuth>>);
    vi.mocked(createAdminClient).mockReturnValue(
      adminMock({ id: "acc1", owner_user_id: "u2", stripe_account_id: "acct_x", deleted_at: null }),
    );
    const res = await DELETE(req(), { params: Promise.resolve({ id: "acc1" }) });
    expect(res.status).toBe(403);
  });

  it("returns 404 when the account does not exist", async () => {
    vi.mocked(requireAuth).mockResolvedValue({ user: { id: "u1" } } as unknown as Awaited<ReturnType<typeof requireAuth>>);
    vi.mocked(createAdminClient).mockReturnValue(adminMock(null));
    const res = await DELETE(req(), { params: Promise.resolve({ id: "acc1" }) });
    expect(res.status).toBe(404);
  });
});
