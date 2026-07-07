/* eslint-disable @typescript-eslint/no-explicit-any */
import { describe, expect, it, vi, beforeEach } from "vitest";

vi.mock("@/lib/stripe", () => ({ getStripe: () => ({ subscriptions: { retrieve: vi.fn(), update: vi.fn() } }) }));
vi.mock("@/lib/supabase/admin", () => ({ createAdminClient: () => ({}) }));
const syncMock = vi.fn(async () => ({ synced: false }));
vi.mock("@/lib/stripe/sync-quantity", () => ({ syncSubscriptionQuantity: (...a: any[]) => (syncMock as any)(...a) }));
vi.mock("@/lib/stripe/sync-deps", () => ({ buildSyncDeps: () => ({}) }));

import { syncAfterMutation } from "../sync-after-mutation";

describe("syncAfterMutation", () => {
  beforeEach(() => { vi.stubEnv("NEW_BILLING_ENABLED", "true"); syncMock.mockClear(); });

  it("never throws even if sync rejects (mutation must not roll back)", async () => {
    syncMock.mockRejectedValueOnce(new Error("stripe down"));
    await expect(syncAfterMutation("owner1")).resolves.toBeUndefined();
  });

  it("is inert when the flag is off (no sync call)", async () => {
    vi.stubEnv("NEW_BILLING_ENABLED", "");
    await syncAfterMutation("owner1");
    expect(syncMock).not.toHaveBeenCalled();
  });

  it("calls sync when the flag is on", async () => {
    await syncAfterMutation("owner1");
    expect(syncMock).toHaveBeenCalledTimes(1);
  });
});
