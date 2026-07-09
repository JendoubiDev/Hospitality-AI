import { describe, it, expect, vi, beforeEach } from "vitest";
import { NextRequest } from "next/server";

// A chainable, thenable query recorder: every builder method records its call
// and returns `this`; awaiting it resolves to a fixed { data, count, error }.
let calls: Array<{ m: string; args: unknown[] }>;
function makeQuery() {
  const q: Record<string, unknown> = {};
  const methods = ["select", "in", "is", "not", "lte", "gte", "order", "range", "limit"];
  for (const m of methods) {
    q[m] = (...args: unknown[]) => { calls.push({ m, args }); return q; };
  }
  (q as { then: unknown }).then = (resolve: (v: unknown) => void) =>
    resolve({ data: [], count: 0, error: null });
  return q;
}

vi.mock("@/lib/supabase/auth-guard", () => ({ requireAuth: () => Promise.resolve({ error: null, user: { id: "u1" } }) }));
vi.mock("@/lib/supabase/get-property-id", () => ({ resolveScopedPropertyIds: () => Promise.resolve(["p1"]) }));
vi.mock("@/lib/supabase/admin", () => ({ createAdminClient: () => ({ from: () => makeQuery() }) }));

const { GET } = await import("../route");
const req = (qs: string) => new NextRequest(`http://localhost/api/bookings-list${qs}`);
const called = (m: string) => calls.some((c) => c.m === m);

beforeEach(() => { calls = []; });

describe("GET /api/bookings-list — D-10 date window", () => {
  it("with from+to: applies the overlap filter, orders by check_in, caps, and does NOT paginate", async () => {
    const res = await GET(req("?from=2026-07-01&to=2026-07-31"));
    expect(res.status).toBe(200);
    expect(calls.some((c) => c.m === "lte" && c.args[0] === "check_in" && c.args[1] === "2026-07-31")).toBe(true);
    expect(calls.some((c) => c.m === "gte" && c.args[0] === "check_out" && c.args[1] === "2026-07-01")).toBe(true);
    expect(calls.some((c) => c.m === "order" && c.args[0] === "check_in")).toBe(true);
    expect(called("limit")).toBe(true);
    expect(called("range")).toBe(false);
  });

  it("without from/to: keeps the paginated recency behaviour (range, no date filter)", async () => {
    const res = await GET(req("?limit=20"));
    expect(res.status).toBe(200);
    expect(called("range")).toBe(true);
    expect(calls.some((c) => c.m === "lte" && c.args[0] === "check_in")).toBe(false);
  });

  it("rejects a malformed from/to with 400", async () => {
    expect((await GET(req("?from=07-2026&to=2026-07-31"))).status).toBe(400);
  });
});
