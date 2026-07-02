import { describe, it, expect, vi, beforeEach } from "vitest";

let dbError: { message: string } | null = null;
let dbThrows = false;

vi.mock("@/lib/supabase/admin", () => ({
  createAdminClient: () => ({
    from: () => ({
      select: () => {
        if (dbThrows) return Promise.reject(new Error("connection refused"));
        return Promise.resolve({ error: dbError });
      },
    }),
  }),
}));

const { GET } = await import("../route");

beforeEach(() => {
  dbError = null;
  dbThrows = false;
});

describe("GET /api/readiness (E-3 deep probe)", () => {
  it("200 ready when the DB round-trip succeeds", async () => {
    const res = await GET();
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.status).toBe("ready");
    expect(body.checks.database).toBe("ok");
  });

  it("503 not_ready when the DB query returns an error", async () => {
    dbError = { message: "permission denied" };
    const res = await GET();
    expect(res.status).toBe(503);
    const body = await res.json();
    expect(body.status).toBe("not_ready");
    expect(body.checks.database).toBe("error");
  });

  it("503 not_ready when the DB connection throws", async () => {
    dbThrows = true;
    const res = await GET();
    expect(res.status).toBe(503);
    expect((await res.json()).checks.database).toBe("error");
  });
});
