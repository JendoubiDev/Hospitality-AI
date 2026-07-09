/**
 * B-5 (Round 2 audit): unlike the general-purpose `rateLimit`, an
 * auth-sensitive path (OTP verification) must fail CLOSED when Upstash is
 * configured but unreachable — falling back to per-instance in-memory
 * counting is equivalent to no brute-force protection across Vercel's fleet.
 *
 * Mirrors src/lib/__tests__/rate-limit-failopen.test.ts's mocking setup.
 */

import { describe, expect, it, vi, beforeEach } from "vitest";

const { captureMock, limitMock } = vi.hoisted(() => ({
  captureMock: vi.fn(),
  limitMock: vi.fn(),
}));

vi.mock("@sentry/nextjs", () => ({ captureException: captureMock }));

vi.mock("@upstash/ratelimit", () => ({
  Ratelimit: class MockRatelimit {
    limit = limitMock;
    static slidingWindow = vi.fn(() => "sw");
  },
}));

vi.mock("@upstash/redis", () => ({
  Redis: class MockRedis {
    exists = vi.fn();
    incr = vi.fn();
    pexpire = vi.fn().mockResolvedValue("OK");
    psetex = vi.fn().mockResolvedValue("OK");
    del = vi.fn().mockResolvedValue(1);
  },
}));

process.env.UPSTASH_REDIS_REST_URL = "https://mock.upstash.io";
process.env.UPSTASH_REDIS_REST_TOKEN = "mock-token";

const { rateLimitFailClosed } = await import("../rate-limit");

describe("rateLimitFailClosed fails CLOSED on Upstash errors", () => {
  beforeEach(() => {
    captureMock.mockClear();
    limitMock.mockReset();
  });

  it("denies the request when Upstash throws, instead of falling back to in-memory", async () => {
    limitMock.mockRejectedValueOnce(new Error("ECONNRESET"));
    const result = await rateLimitFailClosed("failclosed-key-" + Date.now(), 5, 60_000);
    expect(result).toEqual({ success: false, remaining: 0 });
    expect(captureMock).toHaveBeenCalledTimes(1);
    const [err, ctx] = captureMock.mock.calls[0];
    expect(err.message).toBe("ECONNRESET");
    expect(ctx.tags.path).toBe("upstashLimitFailClosed");
  });

  it("keeps denying on every subsequent call while the outage persists", async () => {
    limitMock.mockRejectedValue(new Error("upstash 503"));
    const key = "failclosed-repeat-" + Date.now();
    const r1 = await rateLimitFailClosed(key, 5, 60_000);
    const r2 = await rateLimitFailClosed(key, 5, 60_000);
    expect(r1.success).toBe(false);
    expect(r2.success).toBe(false);
  });

  it("behaves normally (allows) when Upstash responds successfully", async () => {
    limitMock.mockResolvedValueOnce({ success: true, remaining: 4 });
    const result = await rateLimitFailClosed("failclosed-ok-" + Date.now(), 5, 60_000);
    expect(result).toEqual({ success: true, remaining: 4 });
    expect(captureMock).not.toHaveBeenCalled();
  });
});
