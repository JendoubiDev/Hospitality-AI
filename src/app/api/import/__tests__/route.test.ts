import { describe, it, expect, vi, beforeEach } from "vitest";
import { NextRequest } from "next/server";

// Configurable state
let existingGuest: { id: string } | null = null;
let ownedLink: { id: string } | null = null;
const guestUpdates: Array<{ id: unknown }> = [];
const guestInserts: Array<Record<string, unknown>> = [];

vi.mock("@/lib/rate-limit", () => ({ rateLimit: () => Promise.resolve({ success: true }) }));
vi.mock("@/lib/supabase/auth-guard", () => ({
  requireAuth: () => Promise.resolve({ user: { id: "owner-1" }, error: null }),
}));
vi.mock("@/lib/supabase/get-property-id", () => ({
  getPropertyId: () => Promise.resolve("prop-1"),
  getOwnedPropertyIds: () => Promise.resolve(["prop-1"]),
}));
vi.mock("@/lib/supabase/admin", () => ({
  createAdminClient: () => ({
    from: (table: string) => {
      if (table === "guests") {
        return {
          select: () => ({ eq: () => ({ maybeSingle: () => Promise.resolve({ data: existingGuest }) }) }),
          update: () => ({ eq: (_c: string, id: unknown) => { guestUpdates.push({ id }); return Promise.resolve({ error: null }); } }),
          insert: (row: Record<string, unknown>) => { guestInserts.push(row); return Promise.resolve({ error: null }); },
        };
      }
      if (table === "bookings") {
        return {
          select: () => ({ eq: () => ({ in: () => ({ limit: () => ({ maybeSingle: () => Promise.resolve({ data: ownedLink }) }) }) }) }),
        };
      }
      return {};
    },
  }),
}));

const { POST } = await import("../route");

function req(rows: Array<Record<string, string>>) {
  return new NextRequest("http://localhost/api/import", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      type: "guests",
      rows,
      mapping: { name: "name", email: "email", phone: "phone", language: "language", notes: "notes" },
    }),
  });
}

beforeEach(() => {
  existingGuest = null;
  ownedLink = null;
  guestUpdates.length = 0;
  guestInserts.length = 0;
});

describe("POST /api/import guests (B-4 tenant scope)", () => {
  it("inserts a brand-new guest (email not present)", async () => {
    existingGuest = null;
    const res = await POST(req([{ name: "Ada", email: "ada@x.io" }]));
    const body = await res.json();
    expect(body.imported).toBe(1);
    expect(guestInserts).toHaveLength(1);
    expect(guestUpdates).toHaveLength(0);
  });

  it("updates an existing guest that IS linked to the importing owner", async () => {
    existingGuest = { id: "g1" };
    ownedLink = { id: "b1" }; // has a booking at an owned property
    const res = await POST(req([{ name: "Ada New", email: "ada@x.io" }]));
    const body = await res.json();
    expect(body.updated).toBe(1);
    expect(guestUpdates).toEqual([{ id: "g1" }]);
  });

  it("does NOT overwrite an existing guest that is NOT the owner's (cross-tenant)", async () => {
    existingGuest = { id: "g1" };
    ownedLink = null; // no booking at any owned property → belongs to another account
    const res = await POST(req([{ name: "Hijack", email: "victim@x.io" }]));
    const body = await res.json();
    expect(body.skipped).toBe(1);
    expect(body.updated).toBe(0);
    expect(guestUpdates).toHaveLength(0); // the row was left untouched
  });
});
