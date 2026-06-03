import { describe, it, expect, vi, beforeEach } from "vitest";
import { NextRequest } from "next/server";

// Shared mocks the test can reprogram per-case
const getUserMock = vi.fn();
const getAalMock = vi.fn();
const propsQueryMock = vi.fn();
const teamQueryMock = vi.fn();

vi.mock("@supabase/ssr", () => ({
  createServerClient: () => ({
    auth: {
      getUser: getUserMock,
      mfa: { getAuthenticatorAssuranceLevel: getAalMock },
    },
    from: (table: string) => {
      const resolver = table === "properties" ? propsQueryMock : teamQueryMock;
      // Thenable query builder: .select().eq()[.eq()] then await
      const builder = {
        select: () => builder,
        eq: () => builder,
        then: (onFulfilled: (r: unknown) => unknown) =>
          Promise.resolve(resolver()).then(onFulfilled),
      };
      return builder;
    },
  }),
}));

const { proxy: middleware } = await import("../proxy");

function req(pathname: string, cookie = "") {
  return new NextRequest(`http://localhost${pathname}`, {
    method: "GET",
    headers: cookie ? { cookie } : {},
  });
}

beforeEach(() => {
  getUserMock.mockReset();
  getAalMock.mockReset();
  propsQueryMock.mockReset();
  teamQueryMock.mockReset();
  getAalMock.mockResolvedValue({ data: { currentLevel: "aal1", nextLevel: "aal1" } });
});

describe("middleware /manager/* no-property gate (A5)", () => {
  it("sets CSP without unsafe-eval", async () => {
    getUserMock.mockResolvedValue({ data: { user: null } });
    const res = await middleware(req("/login"));
    const csp = res.headers.get("content-security-policy") || "";
    expect(csp).toContain("'unsafe-inline'");
    expect(csp).not.toContain("'unsafe-eval'");
  });

  it("redirects unauthed users to /login (existing behaviour)", async () => {
    getUserMock.mockResolvedValue({ data: { user: null } });
    const res = await middleware(req("/manager/home"));
    expect(res.status).toBe(307);
    expect(res.headers.get("location")).toContain("/login");
  });

  it("redirects authed user with no property to /setup", async () => {
    getUserMock.mockResolvedValue({ data: { user: { id: "u1" } } });
    propsQueryMock.mockResolvedValue({ count: 0 });
    teamQueryMock.mockResolvedValue({ count: 0 });

    const res = await middleware(req("/manager/home"));
    expect(res.status).toBe(307);
    expect(res.headers.get("location")).toContain("/setup");
  });

  it("passes through when bedly_has_prop cookie is set (hot path, no DB query)", async () => {
    getUserMock.mockResolvedValue({ data: { user: { id: "u2" } } });

    const res = await middleware(req("/manager/home", "bedly_has_prop=1"));
    expect(res.status).toBe(200);
    expect(propsQueryMock).not.toHaveBeenCalled();
    expect(teamQueryMock).not.toHaveBeenCalled();
  });

  it("passes through when user is a team-member (no owned property)", async () => {
    getUserMock.mockResolvedValue({ data: { user: { id: "u3" } } });
    propsQueryMock.mockResolvedValue({ count: 0 });
    teamQueryMock.mockResolvedValue({ count: 1 });

    const res = await middleware(req("/manager/home"));
    expect(res.status).toBe(200);
  });

  it("passes through when user owns a property", async () => {
    getUserMock.mockResolvedValue({ data: { user: { id: "u4" } } });
    propsQueryMock.mockResolvedValue({ count: 1 });
    teamQueryMock.mockResolvedValue({ count: 0 });

    const res = await middleware(req("/manager/home"));
    expect(res.status).toBe(200);
    // Cookie should be set on the hot-path cache for subsequent requests
    const setCookie = res.headers.get("set-cookie") || "";
    expect(setCookie).toContain("bedly_has_prop=1");
  });
});
