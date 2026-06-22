import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

// Contract tests for the E2E_OTP_BYPASS guard (security-relevant: these
// routes gate the unpaid-booking phone verification). The bypass must be
// an explicit opt-in, double-locked against Vercel production.

vi.mock("@/lib/rate-limit", () => ({
  rateLimit: vi.fn().mockResolvedValue({ success: true }),
  // Real env-driven behavior — the bypass contract tests toggle these vars.
  isE2ERateLimitBypass: () =>
    process.env.E2E_OTP_BYPASS === "true" && process.env.VERCEL_ENV !== "production",
}));

vi.mock("@/lib/supabase/admin", () => ({
  createAdminClient: () => ({
    from: () => ({
      update: () => ({ eq: () => ({ select: () => Promise.resolve({ data: [{ id: "g1" }] }) }) }),
      insert: () => Promise.resolve({ error: null }),
    }),
  }),
}));

const OLD_ENV = { ...process.env };

function makeRequest(body: Record<string, unknown>) {
  return new Request("http://localhost/api/verify/phone/x", {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-forwarded-for": "1.2.3.4" },
    body: JSON.stringify(body),
  });
}

beforeEach(() => {
  vi.resetModules();
  delete process.env.TWILIO_ACCOUNT_SID;
  delete process.env.TWILIO_AUTH_TOKEN;
  delete process.env.TWILIO_VERIFY_SERVICE_SID;
  delete process.env.E2E_OTP_BYPASS;
  delete process.env.VERCEL_ENV;
});

afterEach(() => {
  process.env = { ...OLD_ENV };
});

describe("phone OTP routes — E2E_OTP_BYPASS contract", () => {
  it("send: 503 when Twilio unconfigured and bypass not set", async () => {
    const { POST } = await import("../send/route");
    const res = await POST(makeRequest({ phone: "+39 333 1234567" }) as never);
    expect(res.status).toBe(503);
  });

  it("send: dev_mode success when bypass set outside production", async () => {
    process.env.E2E_OTP_BYPASS = "true";
    const { POST } = await import("../send/route");
    const res = await POST(makeRequest({ phone: "+39 333 1234567" }) as never);
    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({ success: true, dev_mode: true });
  });

  it("send: bypass is dead on Vercel production even when set", async () => {
    process.env.E2E_OTP_BYPASS = "true";
    process.env.VERCEL_ENV = "production";
    const { POST } = await import("../send/route");
    const res = await POST(makeRequest({ phone: "+39 333 1234567" }) as never);
    expect(res.status).toBe(503);
  });

  it("check: accepts 000000 only with the bypass active", async () => {
    process.env.E2E_OTP_BYPASS = "true";
    const { POST } = await import("../check/route");
    const res = await POST(
      makeRequest({ phone: "+39 333 1234567", code: "000000", email: "x@y.it" }) as never,
    );
    expect(res.status).toBe(200);
  });

  it("check: rejects 000000 without the bypass (503 — verification unavailable)", async () => {
    const { POST } = await import("../check/route");
    const res = await POST(
      makeRequest({ phone: "+39 333 1234567", code: "000000", email: "x@y.it" }) as never,
    );
    expect(res.status).toBe(503);
  });
});
