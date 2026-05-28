/**
 * Unit tests for the Didit passive liveness client.
 *
 * Didit Verification API:
 *   POST https://verification.didit.me/v3/passive-liveness/
 *   Auth: x-api-key header (NOT OAuth2)
 *   Request: multipart/form-data, field: user_image (binary)
 *   Response: { liveness: { status: "Approved"|"Declined", score: 0-100, ... } }
 *
 * Mocks global fetch — no real HTTP calls made.
 * Score is normalised: Didit 0-100 → 0-1 in LivenessResult.
 */

import { describe, expect, it, vi, beforeEach, afterEach } from "vitest";

const originalEnv = { ...process.env };

beforeEach(() => {
  vi.resetModules();
  vi.stubGlobal("fetch", vi.fn());
  process.env.DIDIT_API_KEY = "test-api-key";
  process.env.DIDIT_LIVENESS_PASS_THRESHOLD = "0.70";
  process.env.DIDIT_LIVENESS_FAIL_THRESHOLD = "0.40";
});

afterEach(() => {
  vi.unstubAllGlobals();
  process.env = { ...originalEnv };
});

const SELFIE = "data:image/jpeg;base64,/9j/4AAQSkZJRg==";

/** Build a single successful fetch response with the Didit liveness shape. */
function mockFetchOk(score: number, status: "Approved" | "Declined" = "Approved") {
  vi.mocked(fetch).mockResolvedValueOnce({
    ok: true,
    status: 200,
    json: async () => ({ liveness: { score, status } }),
    text: async () => "",
  } as Response);
}

function mockFetchError(httpStatus = 422) {
  vi.mocked(fetch).mockResolvedValueOnce({
    ok: false,
    status: httpStatus,
    json: async () => ({}),
    text: async () => "error",
  } as Response);
}

describe("checkLiveness", () => {
  it("returns pass when score >= PASS_THRESHOLD and status Approved", async () => {
    mockFetchOk(85, "Approved"); // 85/100 = 0.85 normalised
    const { checkLiveness } = await import("../liveness-didit");
    const result = await checkLiveness(SELFIE);
    expect(result.verdict).toBe("pass");
    expect(result.score).toBeCloseTo(0.85);
  });

  it("returns fail when score <= FAIL_THRESHOLD", async () => {
    mockFetchOk(20, "Declined"); // 20/100 = 0.20
    const { checkLiveness } = await import("../liveness-didit");
    const result = await checkLiveness(SELFIE);
    expect(result.verdict).toBe("fail");
    expect(result.score).toBeCloseTo(0.20);
  });

  it("returns fail when status is Declined even if score is mid-range", async () => {
    mockFetchOk(50, "Declined");
    const { checkLiveness } = await import("../liveness-didit");
    const result = await checkLiveness(SELFIE);
    expect(result.verdict).toBe("fail");
  });

  it("returns review when score is between thresholds and status not Declined", async () => {
    mockFetchOk(55, "Approved"); // 0.55 — between 0.40 and 0.70
    const { checkLiveness } = await import("../liveness-didit");
    const result = await checkLiveness(SELFIE);
    expect(result.verdict).toBe("review");
    expect(result.score).toBeCloseTo(0.55);
  });

  it("normalises Didit 0-100 score to 0-1 range", async () => {
    mockFetchOk(100, "Approved");
    const { checkLiveness } = await import("../liveness-didit");
    const result = await checkLiveness(SELFIE);
    expect(result.score).toBe(1.0);
  });

  it("soft-fails with review verdict on Didit API error (4xx/5xx)", async () => {
    mockFetchError(422);
    const { checkLiveness } = await import("../liveness-didit");
    const result = await checkLiveness(SELFIE);
    expect(result.verdict).toBe("review");
    expect(result.score).toBe(0);
  });

  it("soft-fails with review verdict on network error (fetch throws)", async () => {
    const networkErr = new TypeError("fetch failed");
    Object.assign(networkErr, { cause: new Error("getaddrinfo ENOTFOUND verification.didit.me") });
    vi.mocked(fetch).mockRejectedValueOnce(networkErr);
    const { checkLiveness } = await import("../liveness-didit");
    const result = await checkLiveness(SELFIE);
    expect(result.verdict).toBe("review");
    expect(result.score).toBe(0);
  });

  it("returns review and skips API when DIDIT_API_KEY missing", async () => {
    delete process.env.DIDIT_API_KEY;
    const { checkLiveness } = await import("../liveness-didit");
    const result = await checkLiveness(SELFIE);
    expect(result.verdict).toBe("review");
    expect(fetch).not.toHaveBeenCalled();
  });

  it("sends request to correct Didit liveness URL with x-api-key header", async () => {
    mockFetchOk(80, "Approved");
    const { checkLiveness } = await import("../liveness-didit");
    await checkLiveness(SELFIE);
    const [url, opts] = vi.mocked(fetch).mock.calls[0] as [string, RequestInit];
    expect(url).toBe("https://verification.didit.me/v3/passive-liveness/");
    expect((opts.headers as Record<string, string>)["x-api-key"]).toBe("test-api-key");
  });

  it("sends multipart/form-data body (not JSON)", async () => {
    mockFetchOk(80, "Approved");
    const { checkLiveness } = await import("../liveness-didit");
    await checkLiveness(SELFIE);
    const [, opts] = vi.mocked(fetch).mock.calls[0] as [string, RequestInit];
    expect(opts.body).toBeInstanceOf(FormData);
    // Explicit Content-Type header must NOT be set — browser/Node sets boundary automatically
    expect((opts.headers as Record<string, string>)["Content-Type"]).toBeUndefined();
  });

  it("DIDIT_LIVENESS_URL env var overrides the default endpoint", async () => {
    process.env.DIDIT_LIVENESS_URL = "https://sandbox.didit.me/v3/passive-liveness/";
    mockFetchOk(75, "Approved");
    const { checkLiveness } = await import("../liveness-didit");
    await checkLiveness(SELFIE);
    const [url] = vi.mocked(fetch).mock.calls[0] as [string, RequestInit];
    expect(url).toBe("https://sandbox.didit.me/v3/passive-liveness/");
  });

  it("exposes raw API response on success", async () => {
    const raw = { liveness: { score: 90, status: "Approved", warnings: [] } };
    vi.mocked(fetch).mockResolvedValueOnce({
      ok: true, status: 200,
      json: async () => raw, text: async () => "",
    } as Response);
    const { checkLiveness } = await import("../liveness-didit");
    const result = await checkLiveness(SELFIE);
    expect(result.raw).toEqual(raw);
  });
});
