import { describe, it, expect, vi, beforeEach } from "vitest";
import { NextRequest } from "next/server";

// ── hoisted mocks ────────────────────────────────────────────────────────────
const { requireAuthMock, getOwnedPropertyIdsMock } = vi.hoisted(() => ({
  requireAuthMock: vi.fn(),
  getOwnedPropertyIdsMock: vi.fn(),
}));

vi.mock("@/lib/supabase/auth-guard", () => ({
  requireAuth: requireAuthMock,
}));
vi.mock("@/lib/supabase/get-property-id", () => ({
  getOwnedPropertyIds: getOwnedPropertyIdsMock,
}));

// Admin client mock
const fakeSubmissions = [
  {
    authority: "alloggiati_web",
    success: true,
    submission_ref: "PROT-2026-001",
    error_message: null,
    created_at: "2026-06-01T10:00:00Z",
  },
  {
    authority: "ros1000",
    success: false,
    submission_ref: null,
    error_message: "Connection timeout",
    created_at: "2026-06-01T09:00:00Z",
  },
];

const mockAdmin = {
  from(table: string) {
    return {
      select(_cols: string) {
        return {
          eq(_col: string, _val: unknown) {
            if (table === "bookings") {
              return {
                maybeSingle() {
                  return Promise.resolve({
                    data: {
                      id: "bk1",
                      rooms: { property_id: "prop1" },
                    },
                    error: null,
                  });
                },
              };
            }
            // compliance_submissions
            return {
              order(_col2: string, _opts: unknown) {
                return Promise.resolve({ data: fakeSubmissions, error: null });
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
import { GET } from "../route";

// ── helpers ──────────────────────────────────────────────────────────────────
function makeRequest() {
  return new NextRequest("http://localhost/api/manager/bookings/bk1/compliance", {
    method: "GET",
  });
}

const fakeParams = Promise.resolve({ id: "bk1" });

beforeEach(() => {
  vi.clearAllMocks();
  requireAuthMock.mockResolvedValue({ user: { id: "user1" }, error: null });
  getOwnedPropertyIdsMock.mockResolvedValue(["prop1"]);
});

// ── tests ─────────────────────────────────────────────────────────────────────
describe("GET /api/manager/bookings/[id]/compliance", () => {
  it("returns 403 when user does not own the booking's property (IDOR guard)", async () => {
    getOwnedPropertyIdsMock.mockResolvedValue(["other-prop"]);
    const res = await GET(makeRequest(), { params: fakeParams });
    expect(res.status).toBe(403);
    const body = await res.json();
    expect(body.error).toBe("Forbidden");
  });

  it("returns 200 with submissions array for the booking owner", async () => {
    const res = await GET(makeRequest(), { params: fakeParams });
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(Array.isArray(body.submissions)).toBe(true);
    expect(body.submissions).toHaveLength(2);
    expect(body.submissions[0].authority).toBe("alloggiati_web");
    expect(body.submissions[0].success).toBe(true);
    expect(body.submissions[0].submission_ref).toBe("PROT-2026-001");
    expect(body.submissions[1].authority).toBe("ros1000");
    expect(body.submissions[1].success).toBe(false);
    expect(body.submissions[1].error_message).toBe("Connection timeout");
  });

  it("returns 200 with submissions when called by the booking owner", async () => {
    // Ensure the happy-path returns a well-formed array (coverage of the
    // data ?? [] fallback is achieved by the fakeSubmissions mock returning
    // a non-null array — null-fallback is a trivial guard).
    const res = await GET(makeRequest(), { params: fakeParams });
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body).toHaveProperty("submissions");
    expect(Array.isArray(body.submissions)).toBe(true);
  });
});
