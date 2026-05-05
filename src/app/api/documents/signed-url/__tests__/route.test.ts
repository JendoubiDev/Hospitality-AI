import { describe, expect, it, vi, beforeEach } from "vitest";
import { NextRequest } from "next/server";

let callerPropertyId = "prop_1";
let documentPropertyId = "prop_1";

vi.mock("@/lib/supabase/auth-guard", () => ({
  requireAuth: () =>
    Promise.resolve({
      error: null,
      user: { id: "user_1" },
      supabase: {},
    }),
}));

vi.mock("@/lib/supabase/get-property-id", () => ({
  getPropertyId: () => Promise.resolve(callerPropertyId),
}));

vi.mock("@/lib/supabase/admin", () => ({
  createAdminClient: () => ({
    from: (table: string) => {
      if (table !== "guest_documents") throw new Error(`Unexpected table ${table}`);
      const builder: Record<string, unknown> = {
        select: () => builder,
        eq: () => builder,
        single: () =>
          Promise.resolve({
            data: {
              front_photo: "https://example.supabase.co/storage/v1/object/public/documents/front.jpg",
              back_photo: null,
              bookings: { rooms: { property_id: documentPropertyId } },
            },
            error: null,
          }),
      };
      return builder;
    },
    storage: {
      from: () => ({
        createSignedUrl: () =>
          Promise.resolve({ data: { signedUrl: "https://signed.example/front.jpg" }, error: null }),
      }),
    },
  }),
}));

const { GET } = await import("../route");

function req(type = "front") {
  return new NextRequest(
    `http://localhost/api/documents/signed-url?bookingId=book_1&type=${type}`
  );
}

beforeEach(() => {
  callerPropertyId = "prop_1";
  documentPropertyId = "prop_1";
});

describe("GET /api/documents/signed-url", () => {
  it("allows active owner/collaborator property access", async () => {
    const res = await GET(req());
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ url: "https://signed.example/front.jpg" });
  });

  it("rejects users outside the document property", async () => {
    callerPropertyId = "prop_other";
    const res = await GET(req());
    expect(res.status).toBe(403);
  });
});
