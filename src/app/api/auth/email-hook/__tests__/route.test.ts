import { describe, expect, it, beforeEach, vi } from "vitest";
import { createHmac, randomBytes } from "crypto";
import type { NextRequest } from "next/server";

// Mock Resend before importing the route — the route reads the env var at
// module load and we don't want a real network call from a unit test.
// vi.mock hoists above top-level code, so we must use vi.hoisted to share
// the mock fn between the factory and the assertions (otherwise the factory
// captures `undefined` at hoist time and tests can't observe the calls).
const { sendMock } = vi.hoisted(() => ({
  sendMock: vi.fn().mockResolvedValue({ data: { id: "test" }, error: null }),
}));
vi.mock("resend", () => ({
  // Arrow-function mockImplementation can't be used with `new`. A class with
  // the right shape works for both `new Resend()` and accessing `.emails.send`.
  Resend: class MockResend {
    emails = { send: sendMock };
  },
}));
vi.mock("@sentry/nextjs", () => ({ captureException: vi.fn() }));

// Generate a real secret + use a known timestamp around "now" so signature
// verification succeeds. The route checks the timestamp is within 5 min.
const SECRET_BYTES = randomBytes(32);
const SECRET = `whsec_${SECRET_BYTES.toString("base64")}`;
process.env.SEND_EMAIL_HOOK_SECRET = SECRET;
process.env.RESEND_API_KEY = "re_test";

// Now safe to import
const { POST } = await import("../route");

function signed(payload: object, opts: { staleTs?: number; badSig?: boolean } = {}) {
  const body = JSON.stringify(payload);
  const id = "msg_test_" + Math.random().toString(36).slice(2);
  const ts = String(opts.staleTs ?? Math.floor(Date.now() / 1000));
  const signed_content = `${id}.${ts}.${body}`;
  const sig = createHmac("sha256", SECRET_BYTES).update(signed_content).digest("base64");
  const signature = opts.badSig ? "v1,WRONG" : `v1,${sig}`;
  return new Request("http://localhost/api/auth/email-hook", {
    method: "POST",
    headers: {
      "webhook-id": id,
      "webhook-timestamp": ts,
      "webhook-signature": signature,
      "content-type": "application/json",
    },
    body,
  });
}

const VALID_PAYLOAD = {
  user: {
    id: "u_1",
    email: "test@example.com",
    user_metadata: { locale: "it" },
  },
  email_data: {
    token: "384917",
    token_hash: "abc",
    email_action_type: "magiclink",
    redirect_to: "https://bedly.io",
  },
};

describe("POST /api/auth/email-hook", () => {
  beforeEach(() => sendMock.mockClear());

  it("rejects requests with no signature headers", async () => {
    const req = new Request("http://localhost/", {
      method: "POST",
      body: JSON.stringify(VALID_PAYLOAD),
    });
    const res = await POST(req as unknown as NextRequest);
    expect(res.status).toBe(401);
    expect(sendMock).not.toHaveBeenCalled();
  });

  it("rejects requests with a tampered signature", async () => {
    const req = signed(VALID_PAYLOAD, { badSig: true });
    const res = await POST(req as unknown as NextRequest);
    expect(res.status).toBe(401);
    expect(sendMock).not.toHaveBeenCalled();
  });

  it("rejects stale timestamps (>5 min) to prevent replay", async () => {
    const tenMinAgo = Math.floor(Date.now() / 1000) - 600;
    const req = signed(VALID_PAYLOAD, { staleTs: tenMinAgo });
    const res = await POST(req as unknown as NextRequest);
    expect(res.status).toBe(401);
  });

  it("rejects malformed payloads (missing email_data)", async () => {
    const req = signed({ user: VALID_PAYLOAD.user });
    const res = await POST(req as unknown as NextRequest);
    expect(res.status).toBe(400);
    expect(sendMock).not.toHaveBeenCalled();
  });

  it("sends the email via Resend on a valid request", async () => {
    const req = signed(VALID_PAYLOAD);
    const res = await POST(req as unknown as NextRequest);
    expect(res.status).toBe(200);
    expect(sendMock).toHaveBeenCalledTimes(1);
    const call = sendMock.mock.calls[0][0];
    expect(call.to).toBe("test@example.com");
    expect(call.subject).toContain("384917");
    expect(call.subject).toContain("Il tuo codice Bedly"); // IT from user_metadata.locale
    expect(call.html).toContain("384917");
  });

  it("falls back to English when locale is missing in user_metadata", async () => {
    const payload = {
      ...VALID_PAYLOAD,
      user: { ...VALID_PAYLOAD.user, user_metadata: {} },
    };
    const req = signed(payload);
    const res = await POST(req as unknown as NextRequest);
    expect(res.status).toBe(200);
    const call = sendMock.mock.calls[0][0];
    expect(call.subject).toContain("Your Bedly code");
  });

  it("routes 'recovery' action type to the recovery template", async () => {
    const payload = {
      ...VALID_PAYLOAD,
      email_data: { ...VALID_PAYLOAD.email_data, email_action_type: "recovery" },
    };
    const req = signed(payload);
    await POST(req as unknown as NextRequest);
    const call = sendMock.mock.calls[0][0];
    expect(call.subject).toContain("Reimposta la password"); // IT recovery
  });
});
