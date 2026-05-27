import { describe, it, expect, vi, beforeEach } from "vitest";

// vi.mock calls are hoisted — factories must not reference outer variables
vi.mock("next/headers", () => ({
  cookies: vi.fn(),
}));

vi.mock("../admin", () => ({
  createAdminClient: vi.fn().mockReturnValue({
    from: vi.fn().mockReturnThis(),
    select: vi.fn().mockReturnThis(),
    eq: vi.fn().mockReturnThis(),
    order: vi.fn().mockReturnThis(),
    limit: vi.fn().mockReturnThis(),
    maybeSingle: vi.fn().mockResolvedValue({ data: null }),
  }),
}));

vi.mock("@/lib/sentry-context", () => ({
  setHostContext: vi.fn(),
}));

vi.mock("@supabase/ssr", () => ({
  createServerClient: vi.fn().mockReturnValue({
    auth: { getUser: vi.fn().mockResolvedValue({ data: { user: null } }) },
  }),
}));

import { getScopedPropertyIds } from "../get-property-id";
import { cookies } from "next/headers";

const mockCookies = vi.mocked(cookies);

function setCookie(value: string | undefined) {
  mockCookies.mockResolvedValue({
    get: (name: string) => {
      if (name === "bedly-active-property" && value !== undefined) {
        return { name, value };
      }
      return undefined;
    },
    getAll: vi.fn().mockReturnValue([]),
  } as unknown as Awaited<ReturnType<typeof cookies>>);
}

const IDS = ["id-1", "id-2", "id-3"];

describe("getScopedPropertyIds", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    setCookie(undefined);
  });

  it("returns [] when user has 0 owned properties (no cookie)", async () => {
    const result = await getScopedPropertyIds("user-1", []);
    expect(result).toEqual([]);
  });

  it("returns all 3 owned ids when no cookie is set", async () => {
    const result = await getScopedPropertyIds("user-1", IDS);
    expect(result).toEqual(IDS);
  });

  it("returns [cookie] when cookie matches a valid owned id", async () => {
    setCookie("id-2");
    const result = await getScopedPropertyIds("user-1", IDS);
    expect(result).toEqual(["id-2"]);
  });

  it("returns all owned when cookie holds a stale/unowned UUID", async () => {
    setCookie("stale-uuid-not-owned");
    const result = await getScopedPropertyIds("user-1", IDS);
    expect(result).toEqual(IDS);
  });

  it("returns all owned when cookie is empty string", async () => {
    setCookie("");
    const result = await getScopedPropertyIds("user-1", IDS);
    expect(result).toEqual(IDS);
  });
});
