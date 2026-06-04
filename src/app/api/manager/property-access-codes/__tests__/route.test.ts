import { describe, it, expect, vi, beforeEach } from "vitest";
import { NextRequest } from "next/server";

// Valid v4 UUIDs (Zod v4 validates version + variant bits)
const PROP = "11111111-1111-4111-8111-111111111111";
const ROOM_A = "22222222-2222-4222-8222-222222222222";
const ROOM_B = "33333333-3333-4333-8333-333333333333";

// ── hoisted mocks ─────────────────────────────────────────────────────────────
const { requireAuth, getOwned } = vi.hoisted(() => ({
  requireAuth: vi.fn(),
  getOwned: vi.fn(),
}));

vi.mock("@/lib/supabase/auth-guard", () => ({ requireAuth }));
vi.mock("@/lib/supabase/get-property-id", () => ({ getOwnedPropertyIds: getOwned }));

const propertyUpdates: Record<string, unknown>[] = [];
const roomUpdates: Array<{ id: string; patch: Record<string, unknown> }> = [];

vi.mock("@/lib/supabase/admin", () => ({
  createAdminClient: () => ({
    from: (t: string) => ({
      update: (patch: Record<string, unknown>) => ({
        eq: (_c: string, id: string) => {
          if (t === "properties") propertyUpdates.push(patch);
          else roomUpdates.push({ id, patch });
          return Promise.resolve({ error: null });
        },
      }),
    }),
  }),
}));

import { POST } from "../route";

function req(body: unknown) {
  return new NextRequest("http://localhost/api/manager/property-access-codes", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

beforeEach(() => {
  vi.clearAllMocks();
  propertyUpdates.length = 0;
  roomUpdates.length = 0;
});

describe("POST /api/manager/property-access-codes", () => {
  it("403 when caller does not own the property", async () => {
    requireAuth.mockResolvedValue({ user: { id: "u1" }, error: null });
    getOwned.mockResolvedValue(["other-prop"]);
    const res = await POST(
      req({
        propertyId: PROP,
        mode: "shared",
        shared: { code: "1", instructions: "" },
        units: [],
      }),
    );
    expect(res.status).toBe(403);
  });

  it("shared mode writes property + clears rooms", async () => {
    requireAuth.mockResolvedValue({ user: { id: "u1" }, error: null });
    getOwned.mockResolvedValue([PROP]);
    const res = await POST(
      req({
        propertyId: PROP,
        mode: "shared",
        shared: { code: "9999", instructions: "main" },
        units: [
          { roomId: ROOM_A, code: "x", instructions: "" },
          { roomId: ROOM_B, code: "", instructions: "" },
        ],
      }),
    );
    expect(res.status).toBe(200);
    expect(propertyUpdates[0]).toMatchObject({
      access_info: { code: "9999", instructions: "main" },
    });
    expect(roomUpdates.map((r) => r.patch.access_info)).toEqual([null, null]);
  });

  it("per_unit writes null property + per-room values", async () => {
    requireAuth.mockResolvedValue({ user: { id: "u1" }, error: null });
    getOwned.mockResolvedValue([PROP]);
    const res = await POST(
      req({
        propertyId: PROP,
        mode: "per_unit",
        shared: { code: "", instructions: "" },
        units: [{ roomId: ROOM_A, code: "1111", instructions: "door" }],
      }),
    );
    expect(res.status).toBe(200);
    expect(propertyUpdates[0]).toMatchObject({ access_info: null });
    expect(roomUpdates[0].patch.access_info).toEqual({ code: "1111", instructions: "door" });
  });
});
