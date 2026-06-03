import { describe, it, expect, vi, beforeEach } from "vitest";
import { NextRequest } from "next/server";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/database.types";

vi.mock("@/lib/supabase/auth-guard", () => ({ requireAuth: vi.fn() }));
vi.mock("@/lib/supabase/admin", () => ({ createAdminClient: vi.fn() }));

import { POST } from "../route";
import { requireAuth } from "@/lib/supabase/auth-guard";
import { createAdminClient } from "@/lib/supabase/admin";

beforeEach(() => vi.clearAllMocks());

type PropRow = { id: string; owner_user_id: string };
type AcctRow = {
  id: string;
  owner_user_id: string;
  deleted_at: string | null;
  stripe_account_id?: string;
};

function makeAdmin({
  propOwner = "u1",
  acct = { id: "a1", owner_user_id: "u1", deleted_at: null } as AcctRow,
}: { propOwner?: string; acct?: AcctRow } = {}): SupabaseClient<Database> {
  const property: PropRow = { id: "p1", owner_user_id: propOwner };
  return {
    from: vi.fn().mockImplementation((table: string) => {
      if (table === "properties") {
        return {
          select: vi.fn().mockReturnThis(),
          eq: vi.fn().mockReturnThis(),
          maybeSingle: vi.fn().mockResolvedValue({ data: property, error: null }),
          update: vi.fn().mockReturnValue({
            eq: vi.fn().mockResolvedValue({ data: null, error: null }),
          }),
        };
      }
      if (table === "stripe_connect_accounts") {
        return {
          select: vi.fn().mockReturnThis(),
          eq: vi.fn().mockReturnThis(),
          maybeSingle: vi.fn().mockResolvedValue({ data: acct, error: null }),
        };
      }
      return {};
    }),
  } as unknown as SupabaseClient<Database>;
}

function call(body: unknown, params = { id: "p1" }) {
  const req = new NextRequest("http://localhost/api/stripe/connect/properties/p1/attach", {
    method: "POST",
    body: JSON.stringify(body),
  });
  return POST(req, { params: Promise.resolve(params) });
}

describe("POST /stripe/connect/properties/:id/attach", () => {
  it("attaches an owned account to an owned property", async () => {
    vi.mocked(requireAuth).mockResolvedValue({
      user: { id: "u1" },
    } as unknown as Awaited<ReturnType<typeof requireAuth>>);
    vi.mocked(createAdminClient).mockReturnValue(makeAdmin());
    const res = await call({ accountId: "00000000-0000-4000-8000-000000000001" });
    expect(res.status).toBe(200);
  });

  it("returns 403 when property is owned by a different user", async () => {
    vi.mocked(requireAuth).mockResolvedValue({
      user: { id: "u1" },
    } as unknown as Awaited<ReturnType<typeof requireAuth>>);
    vi.mocked(createAdminClient).mockReturnValue(makeAdmin({ propOwner: "u2" }));
    const res = await call({ accountId: "00000000-0000-4000-8000-000000000001" });
    expect(res.status).toBe(403);
  });

  it("returns 403 when account is owned by a different user", async () => {
    vi.mocked(requireAuth).mockResolvedValue({
      user: { id: "u1" },
    } as unknown as Awaited<ReturnType<typeof requireAuth>>);
    vi.mocked(createAdminClient).mockReturnValue(
      makeAdmin({ acct: { id: "a1", owner_user_id: "u2", deleted_at: null } })
    );
    const res = await call({ accountId: "00000000-0000-4000-8000-000000000001" });
    expect(res.status).toBe(403);
  });

  it("returns 422 when account is soft-deleted", async () => {
    vi.mocked(requireAuth).mockResolvedValue({
      user: { id: "u1" },
    } as unknown as Awaited<ReturnType<typeof requireAuth>>);
    vi.mocked(createAdminClient).mockReturnValue(
      makeAdmin({
        acct: { id: "a1", owner_user_id: "u1", deleted_at: "2026-01-01T00:00:00Z" },
      })
    );
    const res = await call({ accountId: "00000000-0000-4000-8000-000000000001" });
    expect(res.status).toBe(422);
  });

  it("returns 400 on invalid body", async () => {
    vi.mocked(requireAuth).mockResolvedValue({
      user: { id: "u1" },
    } as unknown as Awaited<ReturnType<typeof requireAuth>>);
    vi.mocked(createAdminClient).mockReturnValue(makeAdmin());
    const res = await call({ accountId: "not-a-uuid" });
    expect(res.status).toBe(400);
  });
});
