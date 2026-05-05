import { describe, it, expect, vi, beforeEach } from "vitest";
import { NextRequest } from "next/server";

const verifyOtpMock = vi.fn();
const updateUserByIdMock = vi.fn();
const sendWelcomeEmailMock = vi.fn();

vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({
    auth: { verifyOtp: verifyOtpMock },
  }),
}));

vi.mock("@/lib/supabase/admin", () => ({
  createAdminClient: () => ({
    auth: { admin: { updateUserById: updateUserByIdMock } },
  }),
}));

vi.mock("@/lib/email/welcome", () => ({
  sendWelcomeEmail: sendWelcomeEmailMock,
}));

const { POST } = await import("../route");

function req(body: unknown, ip = "9.9.9.9") {
  return new NextRequest("http://localhost/api/auth/verify-otp", {
    method: "POST",
    headers: { "content-type": "application/json", "x-forwarded-for": ip },
    body: JSON.stringify(body),
  });
}

beforeEach(() => {
  verifyOtpMock.mockReset();
  updateUserByIdMock.mockReset();
  updateUserByIdMock.mockResolvedValue({ data: null, error: null });
  sendWelcomeEmailMock.mockReset();
  sendWelcomeEmailMock.mockResolvedValue(undefined);
});

describe("POST /api/auth/verify-otp", () => {
  it("flags isNewUser when app_metadata.welcomed_at is absent and sends the welcome email", async () => {
    const email = `new-${Date.now()}@example.com`;
    verifyOtpMock.mockResolvedValueOnce({
      data: {
        user: {
          id: "u1",
          email,
          // send-otp already stamps full_name at signup; timestamps are old.
          created_at: "2026-04-22T20:00:00Z",
          last_sign_in_at: "2026-04-22T20:05:00Z",
          user_metadata: { full_name: "Alice" },
          app_metadata: {},
        },
      },
      error: null,
    });

    const res = await POST(req({ email, code: "123456", fullName: "Alice" }));
    expect(await res.json()).toEqual({ success: true, userId: "u1", isNewUser: true });
    expect(sendWelcomeEmailMock).toHaveBeenCalledWith({ email, fullName: "Alice" });
    expect(updateUserByIdMock).toHaveBeenCalledWith("u1", {
      app_metadata: expect.objectContaining({ welcomed_at: expect.any(String) }),
    });
  });

  it("flags isNewUser:false for users already welcomed and skips the email", async () => {
    verifyOtpMock.mockResolvedValueOnce({
      data: {
        user: {
          id: "u2",
          email: "returning@example.com",
          user_metadata: { full_name: "Original" },
          app_metadata: { welcomed_at: "2026-04-20T10:00:00Z" },
        },
      },
      error: null,
    });

    const res = await POST(req({ email: `ret-${Date.now()}@example.com`, code: "123456" }));
    expect(await res.json()).toEqual({ success: true, userId: "u2", isNewUser: false });
    expect(sendWelcomeEmailMock).not.toHaveBeenCalled();
    expect(updateUserByIdMock).not.toHaveBeenCalled();
  });

  it("does not stamp welcomed_at when Resend throws — leaves the flag for next-verify retry", async () => {
    const email = "resend-fail@example.com";
    sendWelcomeEmailMock.mockRejectedValueOnce(new Error("Resend down"));
    verifyOtpMock.mockResolvedValueOnce({
      data: {
        user: {
          id: "u3",
          email,
          user_metadata: { full_name: "Carol" },
          app_metadata: {},
        },
      },
      error: null,
    });

    const res = await POST(req({ email: `rf-${Date.now()}@example.com`, code: "123456", fullName: "Carol" }));
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body).toEqual({ success: true, userId: "u3", isNewUser: true });
    // Nothing stamped — next verify will retry the welcome email.
    expect(updateUserByIdMock).not.toHaveBeenCalled();
  });

  it("back-fills full_name for pre-v2 users missing metadata, then sends welcome", async () => {
    const email = `backfill-${Date.now()}@example.com`;
    verifyOtpMock.mockResolvedValueOnce({
      data: {
        user: {
          id: "u4",
          email,
          user_metadata: {},
          app_metadata: {},
        },
      },
      error: null,
    });

    const res = await POST(req({ email, code: "123456", fullName: "Dana" }));
    expect(await res.json()).toEqual({ success: true, userId: "u4", isNewUser: true });
    // Two admin updates: full_name back-fill, then welcomed_at stamp.
    expect(updateUserByIdMock).toHaveBeenCalledWith("u4", {
      user_metadata: { full_name: "Dana" },
    });
    expect(updateUserByIdMock).toHaveBeenCalledWith("u4", {
      app_metadata: expect.objectContaining({ welcomed_at: expect.any(String) }),
    });
    expect(sendWelcomeEmailMock).toHaveBeenCalledWith({ email, fullName: "Dana" });
  });

  it("returns 400 on invalid or expired code", async () => {
    verifyOtpMock.mockResolvedValueOnce({
      data: { user: null },
      error: { message: "Token has expired or is invalid" },
    });
    const res = await POST(req({ email: `bad-${Date.now()}@example.com`, code: "000000" }));
    expect(res.status).toBe(400);
  });

  it("rejects non-6-digit codes with 400 without hitting Supabase", async () => {
    const res = await POST(req({ email: `x-${Date.now()}@example.com`, code: "12345" }));
    expect(res.status).toBe(400);
    expect(verifyOtpMock).not.toHaveBeenCalled();
  });

  it("rate-limits the 6th hourly attempt for same email", async () => {
    verifyOtpMock.mockResolvedValue({
      data: { user: null },
      error: { message: "invalid" },
    });
    const email = `burst-${Date.now()}@example.com`;
    for (let i = 0; i < 5; i++) {
      await POST(req({ email, code: "000000" }, `10.2.0.${i}`));
    }
    const blocked = await POST(req({ email, code: "000000" }, "10.2.0.99"));
    expect(blocked.status).toBe(429);
  });

  it("locks an email for 15 minutes after 3 failed verifications", async () => {
    verifyOtpMock.mockResolvedValue({
      data: { user: null },
      error: { message: "invalid" },
    });
    const email = `lock-${Date.now()}@example.com`;

    expect((await POST(req({ email, code: "000000" }, "10.3.0.1"))).status).toBe(400);
    expect((await POST(req({ email, code: "000000" }, "10.3.0.2"))).status).toBe(400);
    const locked = await POST(req({ email, code: "000000" }, "10.3.0.3"));
    expect(locked.status).toBe(429);

    verifyOtpMock.mockClear();
    const stillLocked = await POST(req({ email, code: "123456" }, "10.3.0.4"));
    expect(stillLocked.status).toBe(429);
    expect(verifyOtpMock).not.toHaveBeenCalled();
  });
});
