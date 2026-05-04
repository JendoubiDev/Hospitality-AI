import { describe, expect, it, vi, beforeEach } from "vitest";

const documentFetchMock = vi.fn();
const propertyFetchMock = vi.fn();

vi.mock("@/lib/supabase/admin", () => ({
  createAdminClient: () => ({
    from: (table: string) => {
      if (table === "guest_documents") {
        const builder: Record<string, unknown> = {
          select: () => builder,
          eq: () => builder,
          order: () => builder,
          limit: () => builder,
          maybeSingle: () => Promise.resolve(documentFetchMock()),
        };
        return builder;
      }
      if (table === "properties") {
        const builder: Record<string, unknown> = {
          select: () => builder,
          eq: () => builder,
          maybeSingle: () => Promise.resolve(propertyFetchMock()),
        };
        return builder;
      }
      throw new Error(`Unexpected table: ${table}`);
    },
  }),
}));

const { GET } = await import("../route");

function ctx(token = "tok_123") {
  return { params: Promise.resolve({ token }) };
}

function validDoc(overrides: Record<string, unknown> = {}) {
  return {
    expires_at: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
    verified_at: null,
    guests: { language: "it" },
    bookings: { rooms: { property_id: "prop-1" } },
    ...overrides,
  };
}

beforeEach(() => {
  documentFetchMock.mockReset();
  propertyFetchMock.mockReset();
  propertyFetchMock.mockResolvedValue({
    data: { name: "Casa Test", settings: { houseRules: "No smoking\nQuiet hours" } },
    error: null,
  });
});

describe("GET /api/verify/[token]/context", () => {
  it("returns 404 for an unknown verification token", async () => {
    documentFetchMock.mockResolvedValue({ data: null, error: null });

    const res = await GET(new Request("http://localhost"), ctx());

    expect(res.status).toBe(404);
    expect(await res.json()).toEqual({ error: "Invalid or expired link" });
  });

  it("returns 410 before the guest fills the form when the token is expired", async () => {
    documentFetchMock.mockResolvedValue({
      data: validDoc({ expires_at: new Date(Date.now() - 1000).toISOString() }),
      error: null,
    });

    const res = await GET(new Request("http://localhost"), ctx());

    expect(res.status).toBe(410);
    expect(await res.json()).toEqual({ error: "Link expired" });
  });

  it("returns 409 for an already verified document", async () => {
    documentFetchMock.mockResolvedValue({
      data: validDoc({ verified_at: new Date().toISOString() }),
      error: null,
    });

    const res = await GET(new Request("http://localhost"), ctx());

    expect(res.status).toBe(409);
    expect(await res.json()).toEqual({ error: "Already verified" });
  });

  it("returns locale and property house rules for a valid token", async () => {
    documentFetchMock.mockResolvedValue({ data: validDoc(), error: null });

    const res = await GET(new Request("http://localhost"), ctx());

    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({
      locale: "it",
      propertyName: "Casa Test",
      houseRules: ["No smoking", "Quiet hours"],
    });
  });
});
