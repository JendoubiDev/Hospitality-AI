import { describe, expect, it, afterEach, vi } from "vitest";
import { NextRequest } from "next/server";
import { requireCronAuth } from "@/lib/cron-auth";

const ORIGINAL_SECRET = process.env.CRON_SECRET;

function req(headers: Record<string, string>) {
  return new NextRequest("http://localhost/api/cron/test", { headers });
}

afterEach(() => {
  vi.unstubAllEnvs();
  if (ORIGINAL_SECRET === undefined) delete process.env.CRON_SECRET;
  else process.env.CRON_SECRET = ORIGINAL_SECRET;
});

describe("requireCronAuth", () => {
  it("rejects requests when CRON_SECRET is missing", () => {
    vi.stubEnv("NODE_ENV", "development");
    vi.stubEnv("CRON_SECRET", "");
    const result = requireCronAuth(req({ authorization: "Bearer undefined" }));
    expect(result?.status).toBe(401);
  });

  it("allows secret-only cron calls outside production", () => {
    vi.stubEnv("NODE_ENV", "development");
    vi.stubEnv("CRON_SECRET", "secret");
    const result = requireCronAuth(req({ authorization: "Bearer secret" }));
    expect(result).toBeNull();
  });

  it("requires x-vercel-cron in production", () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("CRON_SECRET", "secret");
    const result = requireCronAuth(req({ authorization: "Bearer secret" }));
    expect(result?.status).toBe(401);
  });

  it("allows production calls with both secret and Vercel cron header", () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("CRON_SECRET", "secret");
    const result = requireCronAuth(
      req({ authorization: "Bearer secret", "x-vercel-cron": "1" })
    );
    expect(result).toBeNull();
  });
});
