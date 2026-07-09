import { describe, it, expect, vi, beforeEach } from "vitest";
import { NextRequest } from "next/server";

// B-5 (Round 2 audit): this route used to call generateText()/anthropic()
// directly, bypassing the shared provider manager (no retry/timeout/usage
// logging/fallback wiring the rest of the AI features get). Verify it now
// routes through aiProviderManager instead.

const generateTextMock = vi.fn();
vi.mock("@/lib/ai/provider-manager", () => ({
  aiProviderManager: { generateText: (...args: unknown[]) => generateTextMock(...args) },
}));

vi.mock("@/lib/rate-limit", () => ({ rateLimit: vi.fn().mockResolvedValue({ success: true, remaining: 19 }) }));
vi.mock("@/lib/plans/server", () => ({ requireFeature: vi.fn().mockResolvedValue(null) }));
vi.mock("@/lib/supabase/get-property-id", () => ({
  getProperty: vi.fn().mockResolvedValue({ id: "prop-1" }),
}));

function makeSupabase() {
  return {
    from: (table: string) => ({
      select: () => ({
        eq: () => ({
          eq: () => ({ order: () => Promise.resolve({ data: [] }) }),
          single: () =>
            table === "properties"
              ? Promise.resolve({
                  data: { id: "prop-1", name: "Casa Test", address: "Via Roma 1", description: "", photos: [], settings: {} },
                  error: null,
                })
              : Promise.resolve({ data: null, error: null }),
        }),
      }),
    }),
  };
}

vi.mock("@/lib/supabase/auth-guard", () => ({
  requireAuth: vi.fn().mockResolvedValue({
    error: null,
    user: { id: "user-1" },
    supabase: makeSupabase(),
  }),
}));

const { POST } = await import("../route");

function req(body: unknown) {
  return new NextRequest("http://localhost/api/listing-generator", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
}

beforeEach(() => {
  generateTextMock.mockReset();
  generateTextMock.mockResolvedValue({ text: '```json\n{"title":"Nice room","description":"Cozy"}\n```' });
});

describe("POST /api/listing-generator", () => {
  it("routes generation through aiProviderManager, not a direct AI SDK call", async () => {
    const res = await POST(req({ platform: "airbnb" }));
    expect(res.status).toBe(200);
    expect(generateTextMock).toHaveBeenCalledWith(
      expect.objectContaining({
        feature: "listing-generator",
        userId: "user-1",
        propertyId: "prop-1",
      })
    );
  });

  it("returns the parsed listing content", async () => {
    const res = await POST(req({ platform: "booking" }));
    const body = await res.json();
    expect(body).toMatchObject({ platform: "booking", title: "Nice room", description: "Cozy" });
  });

  it("400s on an invalid platform", async () => {
    const res = await POST(req({ platform: "vrbo" }));
    expect(res.status).toBe(400);
    expect(generateTextMock).not.toHaveBeenCalled();
  });
});
