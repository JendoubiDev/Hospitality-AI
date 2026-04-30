import { describe, it, expect, vi, beforeEach } from "vitest";

// ── Mocks ────────────────────────────────────────────────────────────────────

vi.mock("@/lib/supabase/get-property-id", () => ({
  getProperty: vi.fn(),
}));

// Shared mock for createAdminClient — tests reprogram `mockFrom` per-case.
const mockFrom = vi.fn();
vi.mock("@/lib/supabase/admin", () => ({
  createAdminClient: () => ({ from: mockFrom }),
}));

import { getProperty } from "@/lib/supabase/get-property-id";
import {
  requireFeature,
  requireFeatureForProperty,
  requireLimitForProperty,
} from "@/lib/plans/server";

// ── requireFeature ────────────────────────────────────────────────────────────

describe("requireFeature", () => {
  beforeEach(() => { vi.mocked(getProperty).mockReset(); mockFrom.mockReset(); });

  it("returns null for a plan that includes the feature", async () => {
    vi.mocked(getProperty).mockResolvedValue({
      id: "prop-1",
      name: "Test",
      address: "Italy",
      plan: "pro",
      settings: { plan: "pro" },
    });
    expect(await requireFeature("ai_replies")).toBeNull();
  });

  it("returns 403 for a plan that lacks the feature", async () => {
    vi.mocked(getProperty).mockResolvedValue({
      id: "prop-1",
      name: "Test",
      address: "Italy",
      plan: "free",
      settings: { plan: "free" },
    });
    const res = await requireFeature("ai_replies");
    expect(res?.status).toBe(403);
    const body = await res!.json();
    expect(body.requiredPlan).toBe("pro");
    expect(typeof body.error).toBe("string");
  });

  it("returns null when property not found (setup phase)", async () => {
    vi.mocked(getProperty).mockRejectedValue(
      new Error("Property not found for this user. Please complete account setup.")
    );
    expect(await requireFeature("ai_replies")).toBeNull();
  });

  it("rethrows non-setup errors", async () => {
    vi.mocked(getProperty).mockRejectedValue(new Error("Database error"));
    await expect(requireFeature("ai_replies")).rejects.toThrow("Database error");
  });

  it("returns null for business plan with ai_concierge (Business+ feature)", async () => {
    vi.mocked(getProperty).mockResolvedValue({
      id: "prop-1",
      name: "Test",
      address: "Italy",
      plan: "business",
      settings: { plan: "business" },
    });
    expect(await requireFeature("ai_concierge")).toBeNull();
  });

  it("returns 403 for pro plan lacking ai_concierge (Business+ feature)", async () => {
    vi.mocked(getProperty).mockResolvedValue({
      id: "prop-1",
      name: "Test",
      address: "Italy",
      plan: "pro",
      settings: { plan: "pro" },
    });
    const res = await requireFeature("ai_concierge");
    expect(res?.status).toBe(403);
    const body = await res!.json();
    expect(body.requiredPlan).toBe("business");
  });

  it("defaults to free plan when settings.plan is not set", async () => {
    vi.mocked(getProperty).mockResolvedValue({
      id: "prop-1",
      name: "Test",
      address: "Italy",
      plan: "free",
      settings: {},
    });
    const res = await requireFeature("ai_replies");
    expect(res?.status).toBe(403);
  });
});

// ── requireFeatureForProperty ─────────────────────────────────────────────────

describe("requireFeatureForProperty", () => {
  beforeEach(() => { mockFrom.mockReset(); });

  function mockPlanQuery(plan: string) {
    mockFrom.mockReturnValue({
      select: vi.fn().mockReturnValue({
        eq: vi.fn().mockReturnValue({
          single: vi.fn().mockResolvedValue({ data: { settings: { plan } } }),
        }),
      }),
    });
  }

  it("returns 403 for free plan lacking ai_concierge", async () => {
    mockPlanQuery("free");
    const res = await requireFeatureForProperty("prop-1", "ai_concierge");
    expect(res?.status).toBe(403);
    const body = await res!.json();
    expect(body.requiredPlan).toBe("business");
  });

  it("returns null for business plan with ai_concierge", async () => {
    mockPlanQuery("business");
    expect(await requireFeatureForProperty("prop-1", "ai_concierge")).toBeNull();
  });
});

// ── requireLimitForProperty - rooms ──────────────────────────────────────────

describe("requireLimitForProperty - rooms", () => {
  beforeEach(() => { mockFrom.mockReset(); });

  function mockAdminForRooms(plan: string, roomCount: number) {
    mockFrom.mockImplementation((table: string) => {
      if (table === "properties") {
        return {
          select: vi.fn().mockReturnValue({
            eq: vi.fn().mockReturnValue({
              single: vi.fn().mockResolvedValue({ data: { settings: { plan } } }),
            }),
          }),
        };
      }
      // rooms table
      return {
        select: vi.fn().mockReturnValue({
          eq: vi.fn().mockResolvedValue({ count: roomCount }),
        }),
      };
    });
  }

  it("returns null when under the free plan room limit (2 of 3)", async () => {
    mockAdminForRooms("free", 2);
    expect(await requireLimitForProperty("prop-1", "rooms")).toBeNull();
  });

  it("returns 429 when at the free plan room limit (3 of 3)", async () => {
    mockAdminForRooms("free", 3);
    const res = await requireLimitForProperty("prop-1", "rooms");
    expect(res?.status).toBe(429);
    const body = await res!.json();
    expect(body.limit).toBe(3);
  });

  it("returns null for enterprise plan (Infinity rooms) without querying count", async () => {
    // enterprise has maxRooms: Infinity — the count query should never run
    mockFrom.mockImplementation((table: string) => {
      if (table === "properties") {
        return {
          select: vi.fn().mockReturnValue({
            eq: vi.fn().mockReturnValue({
              single: vi.fn().mockResolvedValue({ data: { settings: { plan: "enterprise" } } }),
            }),
          }),
        };
      }
      // Fail loudly if rooms table is queried (should not happen)
      throw new Error("rooms count query should not be called for enterprise");
    });
    expect(await requireLimitForProperty("prop-1", "rooms")).toBeNull();
  });
});

// ── requireLimitForProperty - extras ─────────────────────────────────────────

describe("requireLimitForProperty - extras", () => {
  beforeEach(() => { mockFrom.mockReset(); });

  function mockAdminForExtras(plan: string, extrasCount: number) {
    mockFrom.mockImplementation((table: string) => {
      if (table === "properties") {
        return {
          select: vi.fn().mockReturnValue({
            eq: vi.fn().mockReturnValue({
              single: vi.fn().mockResolvedValue({ data: { settings: { plan } } }),
            }),
          }),
        };
      }
      return {
        select: vi.fn().mockReturnValue({
          eq: vi.fn().mockResolvedValue({ count: extrasCount }),
        }),
      };
    });
  }

  it("returns null when under the free plan extras limit (1 of 2)", async () => {
    mockAdminForExtras("free", 1);
    expect(await requireLimitForProperty("prop-1", "extras")).toBeNull();
  });

  it("returns 429 when at the free plan extras limit (2 of 2)", async () => {
    mockAdminForExtras("free", 2);
    const res = await requireLimitForProperty("prop-1", "extras");
    expect(res?.status).toBe(429);
    const body = await res!.json();
    expect(body.limit).toBe(2);
  });

  it("returns null for pro plan (Infinity extras)", async () => {
    mockFrom.mockImplementation((table: string) => {
      if (table === "properties") {
        return {
          select: vi.fn().mockReturnValue({
            eq: vi.fn().mockReturnValue({
              single: vi.fn().mockResolvedValue({ data: { settings: { plan: "pro" } } }),
            }),
          }),
        };
      }
      throw new Error("extras count query should not be called for pro");
    });
    expect(await requireLimitForProperty("prop-1", "extras")).toBeNull();
  });
});
