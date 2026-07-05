import { describe, expect, it, vi, beforeEach } from "vitest";

const rows: Record<string, { plan: string; billing_model: string; settings: unknown }> = {};
vi.mock("@/lib/supabase/admin", () => ({
  createAdminClient: () => ({
    from: () => ({
      select: () => ({
        eq: () => ({
          single: async () => ({ data: rows["p1"] ?? null }),
        }),
      }),
    }),
  }),
}));
vi.mock("@/lib/supabase/get-property-id", () => ({ getProperty: vi.fn() }));

import { requireFeatureForProperty } from "../server";

describe("requireFeatureForProperty honours billing_model", () => {
  beforeEach(() => { for (const k of Object.keys(rows)) delete rows[k]; });

  it("legacy pro is DENIED ai_concierge (unchanged behaviour)", async () => {
    rows["p1"] = { plan: "pro", billing_model: "legacy", settings: null };
    const res = await requireFeatureForProperty("p1", "ai_concierge");
    expect(res?.status).toBe(403);
  });

  it("per_unit pro is ALLOWED ai_concierge (full feature set)", async () => {
    rows["p1"] = { plan: "pro", billing_model: "per_unit", settings: null };
    const res = await requireFeatureForProperty("p1", "ai_concierge");
    expect(res).toBeNull();
  });
});
