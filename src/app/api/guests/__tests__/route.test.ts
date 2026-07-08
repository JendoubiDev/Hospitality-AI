import { describe, it, expect, vi, beforeEach } from "vitest";

const rpcMock = vi.fn();

vi.mock("@/lib/supabase/auth-guard", () => ({
  requireAuth: () => Promise.resolve({ user: { id: "owner-1" }, error: null }),
}));
vi.mock("@/lib/supabase/get-property-id", () => ({
  resolveScopedPropertyIds: (_userId: string, explicitId: string | null) => {
    const scopedIds = ["prop-1", "prop-2"];
    return Promise.resolve(explicitId && scopedIds.includes(explicitId) ? [explicitId] : scopedIds);
  },
}));
vi.mock("@/lib/supabase/admin", () => ({
  createAdminClient: () => ({ rpc: (fn: string, args: unknown) => rpcMock(fn, args) }),
}));

const { GET } = await import("../route");

function req(url = "http://localhost/api/guests?page=1&limit=20") {
  return { nextUrl: new URL(url) } as unknown as import("next/server").NextRequest;
}

beforeEach(() => rpcMock.mockReset());

describe("GET /api/guests (D-4 server-side RPC)", () => {
  it("returns the RPC's total + enriched page", async () => {
    rpcMock.mockResolvedValue({
      data: {
        total: 42,
        data: [
          { id: "g1", name: "Ada", property_names: ["Villa A"], primary_property_id: "prop-1" },
          { id: "g2", name: "Bo", property_names: null, primary_property_id: null },
        ],
      },
      error: null,
    });
    const res = await GET(req());
    const body = await res.json();
    expect(rpcMock).toHaveBeenCalledWith("get_manager_guests", {
      p_property_ids: ["prop-1", "prop-2"],
      p_limit: 20,
      p_offset: 0,
    });
    expect(body.total).toBe(42);
    expect(body.data).toHaveLength(2);
    expect(body.data[0]).toMatchObject({ id: "g1", property_names: ["Villa A"], primary_property_id: "prop-1" });
    // null property_names is normalized to []
    expect(body.data[1].property_names).toEqual([]);
  });

  it("honors an explicit ?property_id within scope (narrows p_property_ids)", async () => {
    rpcMock.mockResolvedValue({ data: { total: 0, data: [] }, error: null });
    await GET(req("http://localhost/api/guests?property_id=prop-2"));
    expect(rpcMock).toHaveBeenCalledWith(
      "get_manager_guests",
      expect.objectContaining({ p_property_ids: ["prop-2"] })
    );
  });

  it("passes pagination offset through", async () => {
    rpcMock.mockResolvedValue({ data: { total: 0, data: [] }, error: null });
    await GET(req("http://localhost/api/guests?page=3&limit=10"));
    expect(rpcMock).toHaveBeenCalledWith(
      "get_manager_guests",
      expect.objectContaining({ p_limit: 10, p_offset: 20 })
    );
  });
});
