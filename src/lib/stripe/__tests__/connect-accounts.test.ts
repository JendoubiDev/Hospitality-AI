import { describe, it, expect, vi } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/database.types";
import { loadHostAccounts, requireAccountOwnership } from "../connect-accounts";

type AccountRow = Database["public"]["Tables"]["stripe_connect_accounts"]["Row"];

function mockAdmin(accounts: Partial<AccountRow>[]): SupabaseClient<Database> {
  return {
    from: vi.fn().mockReturnValue({
      select: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      is: vi.fn().mockReturnThis(),
      order: vi.fn().mockResolvedValue({ data: accounts, error: null }),
      maybeSingle: vi.fn().mockResolvedValue({ data: accounts[0] ?? null, error: null }),
    }),
  } as unknown as SupabaseClient<Database>;
}

describe("loadHostAccounts", () => {
  it("returns host's non-deleted accounts ordered by created_at", async () => {
    const accounts = [
      { id: "a1", owner_user_id: "u1", stripe_account_id: "acct_1", deleted_at: null },
    ];
    const admin = mockAdmin(accounts);
    const result = await loadHostAccounts(admin, "u1");
    expect(result).toEqual(accounts);
    expect(admin.from).toHaveBeenCalledWith("stripe_connect_accounts");
  });
});

describe("requireAccountOwnership", () => {
  it("returns the account when caller owns it", async () => {
    const admin = mockAdmin([{ id: "a1", owner_user_id: "u1", deleted_at: null }]);
    const result = await requireAccountOwnership(admin, "a1", "u1");
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.account.id).toBe("a1");
  });

  it("returns forbidden when caller does not own it", async () => {
    const admin = mockAdmin([{ id: "a1", owner_user_id: "u2", deleted_at: null }]);
    const result = await requireAccountOwnership(admin, "a1", "u1");
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.code).toBe("forbidden");
  });

  it("returns soft_deleted when account has deleted_at set", async () => {
    const admin = mockAdmin([
      { id: "a1", owner_user_id: "u1", deleted_at: "2026-01-01T00:00:00Z" },
    ]);
    const result = await requireAccountOwnership(admin, "a1", "u1");
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.code).toBe("soft_deleted");
  });
});
