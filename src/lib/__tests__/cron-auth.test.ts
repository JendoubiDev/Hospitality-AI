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

  // A valid Bearer secret is sufficient in production — this is Vercel's
  // documented + only cron-auth mechanism. The old code ALSO demanded
  // `x-vercel-cron === "1"`, a header Vercel never sends (it sends
  // `x-vercel-cron-schedule`), which 401'd every prod cron since #148.
  it("allows production calls with a valid Bearer secret (no phantom header needed)", () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("CRON_SECRET", "secret");
    const result = requireCronAuth(req({ authorization: "Bearer secret" }));
    expect(result).toBeNull();
  });

  it("still passes when Vercel's real cron schedule header is present", () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("CRON_SECRET", "secret");
    const result = requireCronAuth(
      req({ authorization: "Bearer secret", "x-vercel-cron-schedule": "*/30 * * * *" })
    );
    expect(result).toBeNull();
  });

  it("rejects production calls with a wrong Bearer secret", () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("CRON_SECRET", "secret");
    const result = requireCronAuth(req({ authorization: "Bearer wrong" }));
    expect(result?.status).toBe(401);
  });
});
