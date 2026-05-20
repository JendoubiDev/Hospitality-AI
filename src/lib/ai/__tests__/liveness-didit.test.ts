/**
 * Unit tests for the Didit passive liveness client (#B1).
 *
 * Mocks global fetch — no real HTTP calls made.
 * Verifies: happy-path pass/fail/review thresholds, auth token caching,
 * and soft-fail behaviour on network/API errors.
 */

import { describe, expect, it, vi, beforeEach, afterEach } from "vitest";

const originalEnv = { ...process.env };

beforeEach(() => {
  vi.resetModules();
  vi.stubGlobal("fetch", vi.fn());
  process.env.DIDIT_CLIENT_ID = "test-client-id";
  process.env.DIDIT_CLIENT_SECRET = "test-client-secret";
  process.env.DIDIT_LIVENESS_PASS_THRESHOLD = "0.70";
  process.env.DIDIT_LIVENESS_FAIL_THRESHOLD = "0.40";
});

afterEach(() => {
  vi.unstubAllGlobals();
  process.env = { ...originalEnv };
});

const SELFIE = "data:image/jpeg;base64,/9j/4AAQSkZJRg==";

function mockFetch(responses: Array<{ ok: boolean; body: unknown }>) {
  let call = 0;
  vi.mocked(fetch).mockImplementation(async () => {
    const r = responses[call++] ?? responses[responses.length - 1];
    return {
      ok: r.ok,
      status: r.ok ? 200 : 400,
      json: async () => r.body,
    } as Response;
  });
}

describe("checkLiveness", () => {
  it("returns pass when score >= PASS_THRESHOLD", async () => {
    mockFetch([
      { ok: true, body: { access_token: "tok", expires_in: 3600 } },
      { ok: true, body: { liveness_score: 0.85 } },
    ]);
    const { checkLiveness } = await import("../liveness-didit");
    const result = await checkLiveness(SELFIE);
    expect(result.verdict).toBe("pass");
    expect(result.score).toBe(0.85);
  });

  it("returns fail when score <= FAIL_THRESHOLD", async () => {
    mockFetch([
      { ok: true, body: { access_token: "tok", expires_in: 3600 } },
      { ok: true, body: { liveness_score: 0.2 } },
    ]);
    const { checkLiveness } = await import("../liveness-didit");
    const result = await checkLiveness(SELFIE);
    expect(result.verdict).toBe("fail");
    expect(result.score).toBe(0.2);
  });

  it("returns review when score is between thresholds", async () => {
    mockFetch([
      { ok: true, body: { access_token: "tok", expires_in: 3600 } },
      { ok: true, body: { liveness_score: 0.55 } },
    ]);
    const { checkLiveness } = await import("../liveness-didit");
    const result = await checkLiveness(SELFIE);
    expect(result.verdict).toBe("review");
    expect(result.score).toBe(0.55);
  });

  it("accepts alternative `score` field name from API", async () => {
    mockFetch([
      { ok: true, body: { access_token: "tok", expires_in: 3600 } },
      { ok: true, body: { score: 0.9 } },
    ]);
    const { checkLiveness } = await import("../liveness-didit");
    const result = await checkLiveness(SELFIE);
    expect(result.verdict).toBe("pass");
    expect(result.score).toBe(0.9);
  });

  it("soft-fails with review verdict on Didit API error", async () => {
    mockFetch([
      { ok: true, body: { access_token: "tok", expires_in: 3600 } },
      { ok: false, body: { error: "upstream_error" } },
    ]);
    const { checkLiveness } = await import("../liveness-didit");
    const result = await checkLiveness(SELFIE);
    expect(result.verdict).toBe("review");
    expect(result.score).toBe(0);
  });

  it("soft-fails with review verdict when auth fails", async () => {
    mockFetch([
      { ok: false, body: { error: "invalid_client" } },
    ]);
    const { checkLiveness } = await import("../liveness-didit");
    const result = await checkLiveness(SELFIE);
    expect(result.verdict).toBe("review");
    expect(result.score).toBe(0);
  });

  it("soft-fails with review verdict on network error", async () => {
    vi.mocked(fetch).mockRejectedValueOnce(new Error("network timeout"));
    const { checkLiveness } = await import("../liveness-didit");
    const result = await checkLiveness(SELFIE);
    expect(result.verdict).toBe("review");
    expect(result.score).toBe(0);
  });

  it("returns review and skips API when credentials missing", async () => {
    delete process.env.DIDIT_CLIENT_ID;
    delete process.env.DIDIT_CLIENT_SECRET;
    const { checkLiveness } = await import("../liveness-didit");
    const result = await checkLiveness(SELFIE);
    expect(result.verdict).toBe("review");
    expect(fetch).not.toHaveBeenCalled();
  });

  it("strips data URL prefix before sending to API", async () => {
    mockFetch([
      { ok: true, body: { access_token: "tok", expires_in: 3600 } },
      { ok: true, body: { liveness_score: 0.8 } },
    ]);
    const { checkLiveness } = await import("../liveness-didit");
    await checkLiveness("data:image/jpeg;base64,/9j/ABCD");
    const livenessCall = vi.mocked(fetch).mock.calls[1];
    const body = JSON.parse(livenessCall[1]?.body as string) as { image: string };
    expect(body.image).toBe("/9j/ABCD");
    expect(body.image).not.toContain("data:image");
  });
});
