import { describe, it, expect, vi, beforeEach } from "vitest";
import { NextRequest } from "next/server";

// ── hoisted mocks ────────────────────────────────────────────────────────────
const { requireAuthMock, getOwnedPropertyIdsMock, testAlloggiatiSubmissionMock } = vi.hoisted(() => ({
  requireAuthMock: vi.fn(),
  getOwnedPropertyIdsMock: vi.fn(),
  testAlloggiatiSubmissionMock: vi.fn(),
}));

vi.mock("@/lib/supabase/auth-guard", () => ({
  requireAuth: requireAuthMock,
}));
vi.mock("@/lib/supabase/get-property-id", () => ({
  getOwnedPropertyIds: getOwnedPropertyIdsMock,
}));
vi.mock("@/lib/compliance/alloggiati-api", () => ({
  testAlloggiatiSubmission: testAlloggiatiSubmissionMock,
}));

type FakeProp = { alloggiati_ws_user: string | null; alloggiati_ws_password: string | null; alloggiati_ws_key: string | null };

// Property with Alloggiati credentials configured
const fakePropertyWithCreds: FakeProp = {
  alloggiati_ws_user: "user",
  alloggiati_ws_password: "pass",
  alloggiati_ws_key: "key",
};

const fakePropertyNoCreds: FakeProp = {
  alloggiati_ws_user: null,
  alloggiati_ws_password: null,
  alloggiati_ws_key: null,
};

let currentProperty: FakeProp = fakePropertyWithCreds;

const mockAdmin = {
  from(_table: string) {
    return {
      select(_cols: string) {
        return {
          eq(_col: string, _val: unknown) {
            return {
              maybeSingle() {
                return Promise.resolve({
                  data: {
                    id: "bk1",
                    rooms: { property_id: "prop1", properties: currentProperty },
                  },
                  error: null,
                });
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
function makeRequest() {
  return new NextRequest(
    "http://localhost/api/manager/bookings/bk1/compliance-test",
    { method: "POST" },
  );
}

const fakeParams = Promise.resolve({ id: "bk1" });

beforeEach(() => {
  vi.clearAllMocks();
  currentProperty = fakePropertyWithCreds;
  requireAuthMock.mockResolvedValue({ user: { id: "user1" }, error: null });
  getOwnedPropertyIdsMock.mockResolvedValue(["prop1"]);
  testAlloggiatiSubmissionMock.mockResolvedValue({ ok: true, rowErrors: [] });
});

// ── tests ─────────────────────────────────────────────────────────────────────
describe("POST /api/manager/bookings/[id]/compliance-test", () => {
  it("returns 403 when user does not own the booking's property (IDOR guard)", async () => {
    getOwnedPropertyIdsMock.mockResolvedValue(["other-prop"]);
    const res = await POST(makeRequest(), { params: fakeParams });
    expect(res.status).toBe(403);
    const body = await res.json();
    expect(body.error).toBe("Forbidden");
  });

  it("returns 400 when Alloggiati credentials are not configured", async () => {
    currentProperty = fakePropertyNoCreds;
    const res = await POST(makeRequest(), { params: fakeParams });
    expect(res.status).toBe(400);
    const body = await res.json();
    expect(body.error).toBe("Credenziali Alloggiati non configurate");
  });

  it("returns 200 with ok:true and empty rowErrors on successful validation", async () => {
    const res = await POST(makeRequest(), { params: fakeParams });
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.ok).toBe(true);
    expect(body.rowErrors).toEqual([]);
    expect(testAlloggiatiSubmissionMock).toHaveBeenCalledWith(
      "bk1",
      "user",
      "pass",
      "key",
      mockAdmin,
    );
  });

  it("returns 200 with ok:false and rowErrors when validation fails", async () => {
    testAlloggiatiSubmissionMock.mockResolvedValue({
      ok: false,
      rowErrors: ["Codice comune mancante", "Data nascita non valida"],
    });
    const res = await POST(makeRequest(), { params: fakeParams });
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.ok).toBe(false);
    expect(body.rowErrors).toHaveLength(2);
    expect(body.rowErrors[0]).toBe("Codice comune mancante");
  });

  it("returns 200 with ok:false and error message when testAlloggiatiSubmission throws internally", async () => {
    testAlloggiatiSubmissionMock.mockResolvedValue({
      ok: false,
      rowErrors: [],
      error: "GeneraToken failed: Auth error",
    });
    const res = await POST(makeRequest(), { params: fakeParams });
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.ok).toBe(false);
    expect(body.error).toMatch(/GeneraToken failed/);
  });
});
