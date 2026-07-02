import { describe, it, expect, vi, beforeEach } from "vitest";
import { NextRequest } from "next/server";

let signatureValid = true;
let feedRow: { id: string } | null = { id: "feed-1" };
let importOk = true;

vi.mock("@/lib/queue/qstash", () => ({
  verifyQStash: () => Promise.resolve(signatureValid),
}));
vi.mock("@/lib/ical/import-feed", () => ({
  importFeed: () => Promise.resolve(importOk ? { ok: true } : { ok: false, error: "boom" }),
}));
vi.mock("@/lib/supabase/admin", () => ({
  createAdminClient: () => ({
    from: () => ({
      select: () => ({
        eq: () => ({ eq: () => ({ eq: () => ({ maybeSingle: () => Promise.resolve({ data: feedRow }) }) }) }),
      }),
    }),
  }),
}));

const { POST } = await import("../route");

function req(body: unknown) {
  return new NextRequest("http://localhost/api/queue/ical-import", {
    method: "POST",
    headers: { "content-type": "application/json", "upstash-signature": "sig" },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });
}

beforeEach(() => {
  signatureValid = true;
  feedRow = { id: "feed-1" };
  importOk = true;
});

describe("POST /api/queue/ical-import (E-1 worker)", () => {
  it("401s an invalid/missing QStash signature", async () => {
    signatureValid = false;
    const res = await POST(req({ feedId: "feed-1" }));
    expect(res.status).toBe(401);
  });

  it("400s when feedId is missing", async () => {
    const res = await POST(req({}));
    expect(res.status).toBe(400);
  });

  it("acks (200) when the feed no longer exists — no pointless retry", async () => {
    feedRow = null;
    const res = await POST(req({ feedId: "gone" }));
    expect(res.status).toBe(200);
    expect((await res.json()).skipped).toBeTruthy();
  });

  it("200s on a successful import", async () => {
    const res = await POST(req({ feedId: "feed-1" }));
    expect(res.status).toBe(200);
    expect((await res.json()).ok).toBe(true);
  });

  it("500s on import failure so QStash retries → DLQ", async () => {
    importOk = false;
    const res = await POST(req({ feedId: "feed-1" }));
    expect(res.status).toBe(500);
  });
});
