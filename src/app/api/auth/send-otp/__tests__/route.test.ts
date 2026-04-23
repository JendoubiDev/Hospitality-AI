import { describe, it, expect, vi, beforeEach } from "vitest";
import { NextRequest } from "next/server";

const rpcMock = vi.fn();
const signInWithOtpMock = vi.fn();

vi.mock("@/lib/supabase/admin", () => ({
  createAdminClient: () => ({ rpc: rpcMock }),
}));

vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({
    auth: { signInWithOtp: signInWithOtpMock },
  }),
}));

const { POST } = await import("../route");

function req(body: unknown, ip = "5.6.7.8") {
  return new NextRequest("http://localhost/api/auth/send-otp", {
    method: "POST",
    headers: { "content-type": "application/json", "x-forwarded-for": ip },
    body: JSON.stringify(body),
  });
}

beforeEach(() => {
  rpcMock.mockReset();
  signInWithOtpMock.mockReset();
});

describe("POST /api/auth/send-otp", () => {
  it("dispatches OTP for new or returning otp users", async () => {
    rpcMock.mockResolvedValueOnce({ data: { exists: false }, error: null });
    signInWithOtpMock.mockResolvedValueOnce({ error: null });
    const res = await POST(req({ email: `new-${Date.now()}@example.com` }));
    expect(await res.json()).toEqual({ success: true, otpSent: true });
    expect(signInWithOtpMock).toHaveBeenCalledOnce();
  });

  it("refuses OTP for google-only accounts with a reason", async () => {
    rpcMock.mockResolvedValueOnce({
      data: { exists: true, authMethod: "google" },
      error: null,
    });
    const res = await POST(req({ email: `g-${Date.now()}@example.com` }));
    expect(await res.json()).toEqual({
      success: true,
      otpSent: false,
      reason: "google_only_account",
    });
    expect(signInWithOtpMock).not.toHaveBeenCalled();
  });

  it("maps Supabase send failure to reason:rate_limited", async () => {
    rpcMock.mockResolvedValueOnce({ data: { exists: false }, error: null });
    signInWithOtpMock.mockResolvedValueOnce({
      error: { message: "rate limit exceeded", status: 429 },
    });
    const res = await POST(req({ email: `rl-${Date.now()}@example.com` }));
    expect(await res.json()).toEqual({
      success: true,
      otpSent: false,
      reason: "rate_limited",
    });
  });

  it("returns reason:rate_limited after 15 requests for same email", async () => {
    rpcMock.mockResolvedValue({ data: { exists: false }, error: null });
    signInWithOtpMock.mockResolvedValue({ error: null });
    const email = `burst-${Date.now()}@example.com`;
    // Spread across IPs so the per-IP ceiling (30) doesn't trip first —
    // we're targeting the per-email ceiling (15, OTP_EMAIL_LIMIT default).
    for (let i = 0; i < 15; i++) {
      await POST(req({ email }, `10.1.0.${i}`));
    }
    const blocked = await POST(req({ email }, "10.1.0.99"));
    expect(await blocked.json()).toEqual({
      success: true,
      otpSent: false,
      reason: "rate_limited",
    });
  });

  it("rejects malformed input with 400", async () => {
    const res = await POST(req({ email: "nope" }));
    expect(res.status).toBe(400);
  });
});
