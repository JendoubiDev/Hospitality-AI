import { describe, it, expect, vi, beforeEach } from "vitest";
import { NextRequest } from "next/server";

const getUserMock = vi.fn();
const getPropertyMock = vi.fn();
const generateTextMock = vi.fn();

vi.mock("@supabase/ssr", () => ({
  createServerClient: () => ({
    auth: { getUser: getUserMock },
  }),
}));

vi.mock("next/headers", () => ({
  cookies: async () => ({ getAll: () => [], set: () => {} }),
}));

vi.mock("@/lib/supabase/get-property-id", () => ({
  getProperty: () => getPropertyMock(),
}));

vi.mock("@ai-sdk/anthropic", () => ({
  anthropic: (model: string) => ({ model }),
}));

vi.mock("ai", () => ({
  generateText: (args: unknown) => generateTextMock(args),
}));

const { POST } = await import("../route");

function req(body: unknown) {
  return new NextRequest("http://localhost/api/ai-generate", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
}

let testCounter = 0;
beforeEach(() => {
  getUserMock.mockReset();
  getPropertyMock.mockReset();
  generateTextMock.mockReset();
  // Unique user id per test — the route has an in-memory per-user rate
  // limit (5/min) that otherwise leaks across the suite and fails the
  // sixth+ test with 429.
  testCounter++;
  getUserMock.mockResolvedValue({ data: { user: { id: `u-${testCounter}` } }, error: null });
  generateTextMock.mockResolvedValue({ text: "Generated description goes here." });
});

describe("POST /api/ai-generate — context alias handling (#53)", () => {
  it("accepts the FE payload shape { name, address } and passes both into the prompt", async () => {
    getPropertyMock.mockRejectedValue(new Error("Property not found for this user. Please complete account setup."));
    const res = await POST(
      req({
        type: "description",
        context: { name: "Villa QA Test", address: "Firenze, IT" },
      })
    );
    expect(res.status).toBe(200);
    const callArg = generateTextMock.mock.calls[0]?.[0] as { prompt: string };
    expect(callArg.prompt).toContain('"Villa QA Test"');
    expect(callArg.prompt).toContain('"Firenze, IT"');
    expect(callArg.prompt).not.toContain("Your Property");
    expect(callArg.prompt).not.toContain("heart of Europe");
  });

  it("still accepts the old { propertyName, propertyAddress } keys", async () => {
    getPropertyMock.mockRejectedValue(new Error("Property not found for this user. Please complete account setup."));
    await POST(
      req({
        type: "description",
        context: { propertyName: "Old Caller", propertyAddress: "Roma, IT" },
      })
    );
    const callArg = generateTextMock.mock.calls[0]?.[0] as { prompt: string };
    expect(callArg.prompt).toContain('"Old Caller"');
    expect(callArg.prompt).toContain('"Roma, IT"');
  });

  it("prefers context values over the DB property values when both are present", async () => {
    getPropertyMock.mockResolvedValue({
      id: "p1",
      name: "DB Name (stale)",
      address: "DB Address (stale)",
      settings: { plan: "pro" },
      plan: "pro",
    });
    await POST(
      req({
        type: "description",
        context: { name: "Fresh Name From Wizard", address: "Fresh Address" },
      })
    );
    const callArg = generateTextMock.mock.calls[0]?.[0] as { prompt: string };
    expect(callArg.prompt).toContain("Fresh Name From Wizard");
    expect(callArg.prompt).not.toContain("DB Name (stale)");
  });

  it("falls back to DB values when context doesn't supply them", async () => {
    getPropertyMock.mockResolvedValue({
      id: "p1",
      name: "Villa From DB",
      address: "Via From DB, Firenze",
      settings: { plan: "pro" },
      plan: "pro",
    });
    await POST(req({ type: "description", context: {} }));
    const callArg = generateTextMock.mock.calls[0]?.[0] as { prompt: string };
    expect(callArg.prompt).toContain("Villa From DB");
    expect(callArg.prompt).toContain("Via From DB, Firenze");
  });

  it("returns 400 for `description` when neither context nor DB yields a name", async () => {
    getPropertyMock.mockRejectedValue(new Error("Property not found for this user. Please complete account setup."));
    const res = await POST(req({ type: "description", context: {} }));
    expect(res.status).toBe(400);
    const body = await res.json();
    expect(body.error).toMatch(/name and address are required/i);
    expect(generateTextMock).not.toHaveBeenCalled();
  });

  it("never emits the literal 'Your Property' in the prompt (#53 regression guard)", async () => {
    getPropertyMock.mockRejectedValue(new Error("Property not found for this user. Please complete account setup."));
    await POST(
      req({
        type: "description",
        context: { name: "Some Place", address: "Somewhere" },
      })
    );
    const callArg = generateTextMock.mock.calls[0]?.[0] as { prompt: string };
    expect(callArg.prompt).not.toContain("Your Property");
  });

  it("returns 401 when unauthenticated", async () => {
    getUserMock.mockResolvedValue({ data: { user: null }, error: null });
    const res = await POST(req({ type: "description", context: { name: "X", address: "Y" } }));
    expect(res.status).toBe(401);
  });
});
