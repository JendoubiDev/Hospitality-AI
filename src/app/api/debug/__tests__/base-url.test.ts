import { describe, it, expect, vi, afterEach } from "vitest";

describe("GET /api/debug/base-url", () => {
  const OLD = { ...process.env };
  afterEach(() => {
    process.env = { ...OLD };
    vi.resetModules();
  });

  it("404s on production", async () => {
    process.env.VERCEL_ENV = "production";
    const { GET } = await import("../base-url/route");
    const res = await GET(
      new Request("http://x/api/debug/base-url", {
        headers: { "x-smoke-secret": "s" },
      }) as never
    );
    expect(res.status).toBe(404);
  });

  it("401s without the secret header", async () => {
    process.env.VERCEL_ENV = "preview";
    process.env.SMOKE_SECRET = "s3cret";
    const { GET } = await import("../base-url/route");
    const res = await GET(
      new Request("http://x/api/debug/base-url") as never
    );
    expect(res.status).toBe(401);
  });

  it("echoes NEXT_PUBLIC_SITE_URL with the secret on preview", async () => {
    process.env.VERCEL_ENV = "preview";
    process.env.SMOKE_SECRET = "s3cret";
    process.env.NEXT_PUBLIC_SITE_URL = "https://staging.bedly.io";
    const { GET } = await import("../base-url/route");
    const res = await GET(
      new Request("http://x/api/debug/base-url", {
        headers: { "x-smoke-secret": "s3cret" },
      }) as never
    );
    expect(await res.json()).toEqual({ base_url: "https://staging.bedly.io" });
  });
});
