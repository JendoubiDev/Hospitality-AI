/**
 * Fail-open behaviour: when Upstash throws (network outage, bad creds,
 * deleted DB), the rate limiter must NOT lock everyone out. It falls
 * back to the in-memory limiter and reports the error to Sentry so ops
 * gets paged in real time.
 *
 * These tests use vi.mock so the rate-limit module's import of
 * @upstash/ratelimit + @upstash/redis is replaced before the module
 * runs. Env vars set ahead of the dynamic import flip `getRedis()` to
 * return a client (otherwise the public API takes the in-memory path
 * directly and the catch block is never reached).
 */

import { describe, expect, it, vi, beforeEach } from "vitest";

const { captureMock, limitMock, existsMock, incrMock } = vi.hoisted(() => ({
  captureMock: vi.fn(),
  limitMock: vi.fn(),
  existsMock: vi.fn(),
  incrMock: vi.fn(),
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
    exists = existsMock;
    incr = incrMock;
    pexpire = vi.fn().mockResolvedValue("OK");
    psetex = vi.fn().mockResolvedValue("OK");
    del = vi.fn().mockResolvedValue(1);
  },
}));

process.env.UPSTASH_REDIS_REST_URL = "https://mock.upstash.io";
process.env.UPSTASH_REDIS_REST_TOKEN = "mock-token";

const { rateLimit, isLockedOut, recordFailureAndMaybeLock } = await import("../rate-limit");

describe("rate-limit fail-open on Upstash errors", () => {
  beforeEach(() => {
    captureMock.mockClear();
    limitMock.mockReset();
    existsMock.mockReset();
    incrMock.mockReset();
  });

  it("rateLimit falls back to in-memory when Upstash throws", async () => {
    limitMock.mockRejectedValueOnce(new Error("ECONNRESET"));
    const result = await rateLimit("failopen-key-" + Date.now(), 5, 60_000);
    // In-memory path returns success on a fresh key
    expect(result.success).toBe(true);
    expect(captureMock).toHaveBeenCalledTimes(1);
    const [err, ctx] = captureMock.mock.calls[0];
    expect(err.message).toBe("ECONNRESET");
    expect(ctx.tags.path).toBe("upstashLimit");
  });

  it("rateLimit still respects in-memory limit after fail-open", async () => {
    limitMock.mockRejectedValue(new Error("upstash 503"));
    const key = "failopen-repeat-" + Date.now();
    // First request: success, remaining 0
    const r1 = await rateLimit(key, 1, 60_000);
    expect(r1.success).toBe(true);
    // Second request on same key (limit 1): blocked by in-memory
    const r2 = await rateLimit(key, 1, 60_000);
    expect(r2.success).toBe(false);
  });

  it("isLockedOut returns false when Upstash throws (don't lock everyone out)", async () => {
    existsMock.mockRejectedValueOnce(new Error("network timeout"));
    const result = await isLockedOut("lockedout-" + Date.now());
    expect(result).toBe(false);
    expect(captureMock).toHaveBeenCalledTimes(1);
    expect(captureMock.mock.calls[0][1].tags.path).toBe("isLockedOut");
  });

  it("recordFailureAndMaybeLock returns false (no lock) when Upstash throws", async () => {
    incrMock.mockRejectedValueOnce(new Error("auth failed"));
    const locked = await recordFailureAndMaybeLock("rec-" + Date.now(), 5, 60_000, 600_000);
    expect(locked).toBe(false);
    expect(captureMock).toHaveBeenCalledTimes(1);
    expect(captureMock.mock.calls[0][1].tags.path).toBe("recordFailureAndMaybeLock");
  });
});
