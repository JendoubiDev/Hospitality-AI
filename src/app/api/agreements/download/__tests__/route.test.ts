import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

let ownedPropertyIds: string[] = ["prop_1"];
let agreement: { pdf_url: string } | null = { pdf_url: "agreements/prop_1/book_1.pdf" };
const eqCalls: Array<[string, unknown]> = [];
const inCalls: Array<[string, unknown]> = [];

vi.mock("@/lib/supabase/auth-guard", () => ({
  requireAuth: () =>
    Promise.resolve({
      error: null,
      user: { id: "user_1" },
      supabase: {},
    }),
}));

vi.mock("@/lib/supabase/get-property-id", () => ({
  getOwnedPropertyIds: () => Promise.resolve(ownedPropertyIds),
}));

vi.mock("@/lib/supabase/admin", () => ({
  createAdminClient: () => ({
    from: (table: string) => {
      if (table !== "rental_agreements") throw new Error(`Unexpected table ${table}`);
      const builder: Record<string, unknown> = {
        select: () => builder,
        eq: (column: string, value: unknown) => {
          eqCalls.push([column, value]);
          return builder;
        },
        in: (column: string, value: unknown) => {
          inCalls.push([column, value]);
          return builder;
        },
        single: () => Promise.resolve({ data: agreement, error: agreement ? null : { message: "not found" } }),
      };
      return builder;
    },
    storage: {
      from: () => ({
        createSignedUrl: () =>
          Promise.resolve({ data: { signedUrl: "https://signed.example/agreement.pdf" }, error: null }),
      }),
    },
  }),
}));

const { GET } = await import("../route");

function req() {
  return new NextRequest("http://localhost/api/agreements/download?bookingId=book_1");
}

beforeEach(() => {
  ownedPropertyIds = ["prop_1", "prop_2"];
  agreement = { pdf_url: "agreements/prop_1/book_1.pdf" };
  eqCalls.length = 0;
  inCalls.length = 0;
});

describe("GET /api/agreements/download", () => {
  it("scopes the agreement lookup to every owned property before signing the PDF URL", async () => {
    const res = await GET(req());

    expect(res.status).toBe(307);
    expect(eqCalls).toContainEqual(["booking_id", "book_1"]);
    expect(inCalls).toContainEqual(["bookings.rooms.property_id", ["prop_1", "prop_2"]]);
  });

  it("does not sign a PDF URL when the agreement is outside the caller's owned properties", async () => {
    agreement = null;

    const res = await GET(req());

    expect(res.status).toBe(404);
  });

  it("returns 404 when the user owns no properties", async () => {
    ownedPropertyIds = [];

    const res = await GET(req());

    expect(res.status).toBe(404);
  });
});
