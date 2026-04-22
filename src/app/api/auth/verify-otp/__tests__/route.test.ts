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
  it("flags isNewUser when created_at === last_sign_in_at and stamps fullName", async () => {
    const now = new Date().toISOString();
    verifyOtpMock.mockResolvedValueOnce({
      data: {
        user: {
          id: "u1",
          created_at: now,
          last_sign_in_at: now,
          user_metadata: {},
        },
      },
      error: null,
    });

    const res = await POST(
      req({ email: `new-${Date.now()}@example.com`, code: "123456", fullName: "Alice" })
    );
    expect(await res.json()).toEqual({ success: true, userId: "u1", isNewUser: true });
    expect(updateUserByIdMock).toHaveBeenCalledWith("u1", {
      user_metadata: { full_name: "Alice" },
    });
  });

  it("flags isNewUser:false for returning users and does not overwrite metadata", async () => {
    verifyOtpMock.mockResolvedValueOnce({
      data: {
        user: {
          id: "u2",
          created_at: "2024-01-01T00:00:00Z",
          last_sign_in_at: "2026-04-22T00:00:00Z",
          user_metadata: { full_name: "Original" },
        },
      },
      error: null,
    });

    const res = await POST(
      req({ email: `ret-${Date.now()}@example.com`, code: "123456", fullName: "Newer Name" })
    );
    expect(await res.json()).toEqual({ success: true, userId: "u2", isNewUser: false });
    expect(updateUserByIdMock).not.toHaveBeenCalled();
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

  it("sends welcome email on first verify", async () => {
    const now = new Date().toISOString();
    const email = `welcome-${Date.now()}@example.com`;
    verifyOtpMock.mockResolvedValueOnce({
      data: {
        user: {
          id: "u3",
          email,
          created_at: now,
          last_sign_in_at: now,
          user_metadata: {},
        },
      },
      error: null,
    });

    await POST(req({ email, code: "123456", fullName: "Bob" }));
    expect(sendWelcomeEmailMock).toHaveBeenCalledWith({ email, fullName: "Bob" });
  });

  it("does not send welcome email for returning users", async () => {
    verifyOtpMock.mockResolvedValueOnce({
      data: {
        user: {
          id: "u4",
          email: "returning@example.com",
          created_at: "2024-01-01T00:00:00Z",
          last_sign_in_at: "2026-04-22T00:00:00Z",
          user_metadata: { full_name: "Existing" },
        },
      },
      error: null,
    });

    await POST(req({ email: `ret2-${Date.now()}@example.com`, code: "123456" }));
    expect(sendWelcomeEmailMock).not.toHaveBeenCalled();
  });

  it("treats user as returning when full_name already in metadata, even if timestamps match", async () => {
    const now = new Date().toISOString();
    verifyOtpMock.mockResolvedValueOnce({
      data: {
        user: {
          id: "u5",
          email: "nameset@example.com",
          created_at: now,
          last_sign_in_at: now,
          user_metadata: { full_name: "Already Set" },
        },
      },
      error: null,
    });

    const res = await POST(req({ email: `ns-${Date.now()}@example.com`, code: "123456" }));
    expect(await res.json()).toEqual({ success: true, userId: "u5", isNewUser: false });
    expect(updateUserByIdMock).not.toHaveBeenCalled();
    expect(sendWelcomeEmailMock).not.toHaveBeenCalled();
  });

  it("does not fail the sign-in when welcome email throws", async () => {
    const now = new Date().toISOString();
    sendWelcomeEmailMock.mockRejectedValueOnce(new Error("Resend down"));
    verifyOtpMock.mockResolvedValueOnce({
      data: {
        user: {
          id: "u6",
          email: "resend-fail@example.com",
          created_at: now,
          last_sign_in_at: now,
          user_metadata: {},
        },
      },
      error: null,
    });

    const res = await POST(
      req({ email: `rf-${Date.now()}@example.com`, code: "123456", fullName: "Carol" })
    );
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.success).toBe(true);
    expect(body.isNewUser).toBe(true);
  });

  it("rate-limits after 10 attempts for same email", async () => {
    verifyOtpMock.mockResolvedValue({
      data: { user: null },
      error: { message: "invalid" },
    });
    const email = `burst-${Date.now()}@example.com`;
    for (let i = 0; i < 10; i++) {
      await POST(req({ email, code: "000000" }, `10.2.0.${i}`));
    }
    const blocked = await POST(req({ email, code: "000000" }, "10.2.0.99"));
    expect(blocked.status).toBe(429);
  });
});
