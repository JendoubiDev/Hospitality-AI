import { describe, it, expect, vi, beforeEach } from "vitest";
import { NextRequest } from "next/server";

const rpcMock = vi.fn();

vi.mock("@/lib/supabase/admin", () => ({
  createAdminClient: () => ({ rpc: rpcMock }),
}));

// Import after mocks are registered
const { POST } = await import("../route");

function req(body: unknown, ip = "1.2.3.4") {
  return new NextRequest("http://localhost/api/auth/check-email", {
    method: "POST",
    headers: { "content-type": "application/json", "x-forwarded-for": ip },
    body: JSON.stringify(body),
  });
}

beforeEach(() => {
  rpcMock.mockReset();
});

describe("POST /api/auth/check-email", () => {
  it("returns { exists:false } when RPC reports not found", async () => {
    rpcMock.mockResolvedValueOnce({ data: { exists: false }, error: null });
    const res = await POST(req({ email: `nobody-${Date.now()}@example.com` }));
    expect(await res.json()).toEqual({ exists: false });
  });

  it("returns { exists:true, authMethod:'otp' } for otp accounts", async () => {
    rpcMock.mockResolvedValueOnce({
      data: { exists: true, authMethod: "otp" },
      error: null,
    });
    const res = await POST(req({ email: `otp-${Date.now()}@example.com` }));
    expect(await res.json()).toEqual({ exists: true, authMethod: "otp" });
  });

  it("returns { exists:true, authMethod:'google' } for google-only accounts", async () => {
    rpcMock.mockResolvedValueOnce({
      data: { exists: true, authMethod: "google" },
      error: null,
    });
    const res = await POST(req({ email: `google-${Date.now()}@example.com` }));
    expect(await res.json()).toEqual({ exists: true, authMethod: "google" });
  });

  it("returns uniform { exists:false } on bad input (no enumeration leak)", async () => {
    const res = await POST(req({ email: "not-an-email" }));
    expect(await res.json()).toEqual({ exists: false });
    expect(rpcMock).not.toHaveBeenCalled();
  });

  it("returns uniform { exists:false } on RPC error (no error leak)", async () => {
    rpcMock.mockResolvedValueOnce({ data: null, error: { message: "boom" } });
    const res = await POST(req({ email: `err-${Date.now()}@example.com` }));
    expect(await res.json()).toEqual({ exists: false });
  });

  it("bounds enumeration: per-email bucket returns { exists:false } after the ceiling", async () => {
    rpcMock.mockResolvedValue({ data: { exists: true, authMethod: "otp" }, error: null });
    // Use unique IP per call to bypass the per-IP bucket; hold email constant.
    // Ceiling is CHECK_EMAIL_EMAIL_LIMIT_PER_HOUR (default 30) — loosened from
    // 5 in #42 because real users mistyping their email tripped it and ended
    // up routed to /login/name as if new.
    const email = `burst-${Date.now()}@example.com`;
    for (let i = 0; i < 30; i++) {
      const r = await POST(req({ email }, `10.0.0.${i}`));
      expect(await r.json()).toEqual({ exists: true, authMethod: "otp" });
    }
    const blocked = await POST(req({ email }, "10.0.0.99"));
    expect(await blocked.json()).toEqual({ exists: false });
  });
});
