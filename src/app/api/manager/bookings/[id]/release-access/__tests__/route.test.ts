import { describe, it, expect, vi, beforeEach } from "vitest";
import { NextRequest } from "next/server";

// ── hoisted mocks ────────────────────────────────────────────────────────────
const { requireAuthMock, releaseAccessMock, getOwnedPropertyIdsMock } = vi.hoisted(() => ({
  requireAuthMock: vi.fn(),
  releaseAccessMock: vi.fn(),
  getOwnedPropertyIdsMock: vi.fn(),
}));

vi.mock("@/lib/supabase/auth-guard", () => ({
  requireAuth: requireAuthMock,
}));
vi.mock("@/lib/checkin/release-access", () => ({
  releaseAccessCodeIfReady: releaseAccessMock,
}));
vi.mock("@/lib/supabase/get-property-id", () => ({
  getOwnedPropertyIds: getOwnedPropertyIdsMock,
}));

// Admin client mock — captures inserts per table
const insertedRows: Record<string, unknown[]> = {};
const mockAdmin = {
  from(table: string) {
    return {
      insert(row: unknown) {
        if (!insertedRows[table]) insertedRows[table] = [];
        insertedRows[table].push(row);
        return Promise.resolve({ error: null }); // { error }
      },
      select(cols: string) {
        return {
          eq(_col: string, _val: unknown) {
            return {
              maybeSingle() {
                // Return a booking with property_id accessible via join
                if (table === "bookings") {
                  return Promise.resolve({
                    data: {
                      id: "bk1",
                      rooms: { property_id: "prop1", properties: { id: "prop1" } },
                    },
                    error: null,
                  });
                }
                return Promise.resolve({ data: null, error: null });
              },
            };
          },
        };
      },
    };
  },
};

vi.mock("@/lib/supabase/admin", () => ({
  createAdminClient: () => mockAdmin,
}));

// ── import route AFTER mocks ──────────────────────────────────────────────────
import { POST } from "../route";

// ── helpers ──────────────────────────────────────────────────────────────────
function makeRequest(body: unknown) {
  return new NextRequest("http://localhost/api/manager/bookings/bk1/release-access", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

const fakeParams = Promise.resolve({ id: "bk1" });

beforeEach(() => {
  vi.clearAllMocks();
  Object.keys(insertedRows).forEach((k) => delete insertedRows[k]);
  requireAuthMock.mockResolvedValue({ user: { id: "user1" }, error: null });
  releaseAccessMock.mockResolvedValue({ released: true, reason: undefined });
  // Default: user1 owns prop1
  getOwnedPropertyIdsMock.mockResolvedValue(["prop1"]);
});

// ── tests ─────────────────────────────────────────────────────────────────────
describe("POST /api/manager/bookings/[id]/release-access", () => {
  it("returns 400 when reason is missing", async () => {
    const res = await POST(makeRequest({}), { params: fakeParams });
    expect(res.status).toBe(400);
    const body = await res.json();
    expect(body.error).toBeTruthy();
  });

  it("returns 400 when reason is too short (< 3 chars)", async () => {
    const res = await POST(makeRequest({ reason: "ab" }), { params: fakeParams });
    expect(res.status).toBe(400);
  });

  it("returns 200, inserts compliance_submissions + audit_logs when release succeeds", async () => {
    // Default mock: released: true
    const res = await POST(makeRequest({ reason: "Host checked passports in person" }), { params: fakeParams });
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.released).toBe(true);

    // releaseAccessCodeIfReady called BEFORE inserts, with bypassCompliance: true
    expect(releaseAccessMock).toHaveBeenCalledWith(
      "bk1",
      expect.anything(),
      { bypassCompliance: true },
    );

    // compliance_submissions row IS written (released: true)
    const csRows = insertedRows["compliance_submissions"] ?? [];
    expect(csRows.length).toBeGreaterThanOrEqual(1);
    const csRow = csRows[csRows.length - 1] as Record<string, unknown>;
    expect(csRow.authority).toBe("manual_override");
    expect(csRow.success).toBe(true);
    expect(csRow.booking_id).toBe("bk1");

    // audit_logs row always written
    const alRows = insertedRows["audit_logs"] ?? [];
    expect(alRows.length).toBeGreaterThanOrEqual(1);
    const alRow = alRows[0] as Record<string, unknown>;
    expect(alRow.action).toBe("compliance.manual_override");
    expect(alRow.user_id).toBe("user1");
    expect((alRow.metadata as Record<string, unknown>).released).toBe(true);
  });

  it("returns 200 with released:false + warning when release returns no_guest_email, NO compliance row written", async () => {
    releaseAccessMock.mockResolvedValue({ released: false, reason: "no_guest_email" });
    const res = await POST(makeRequest({ reason: "Manual check done" }), { params: fakeParams });
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.released).toBe(false);
    expect(body.warning).toBe("no_guest_email");

    // compliance_submissions must NOT be written when released: false
    expect(insertedRows["compliance_submissions"] ?? []).toHaveLength(0);

    // audit_logs IS written regardless
    const alRows = insertedRows["audit_logs"] ?? [];
    expect(alRows.length).toBeGreaterThanOrEqual(1);
    const alRow = alRows[0] as Record<string, unknown>;
    expect((alRow.metadata as Record<string, unknown>).released).toBe(false);
    expect((alRow.metadata as Record<string, unknown>).release_reason).toBe("no_guest_email");
  });

  it("returns 403 and performs NO side effects when user does not own the booking's property (IDOR guard)", async () => {
    // user1 owns a different property — not prop1
    getOwnedPropertyIdsMock.mockResolvedValue(["other-prop"]);

    const res = await POST(makeRequest({ reason: "Host checked passports in person" }), { params: fakeParams });
    expect(res.status).toBe(403);
    const body = await res.json();
    expect(body.error).toBe("Forbidden");

    // No compliance_submissions or audit_logs rows must be written
    expect(insertedRows["compliance_submissions"] ?? []).toHaveLength(0);
    expect(insertedRows["audit_logs"] ?? []).toHaveLength(0);

    // releaseAccessCodeIfReady must NOT be called
    expect(releaseAccessMock).not.toHaveBeenCalled();
  });
});
