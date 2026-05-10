import { describe, expect, it, beforeEach, vi } from "vitest";
import { createHmac } from "crypto";
import type { NextRequest } from "next/server";

const { notifyMock } = vi.hoisted(() => ({ notifyMock: vi.fn() }));
vi.mock("@/lib/slack", () => ({ notifySlack: notifyMock }));

process.env.SENTRY_WEBHOOK_SECRET = "test-secret";
process.env.SENTRY_WEBHOOK_MIN_LEVEL_PRIORITY = "3";

const { POST } = await import("../route");

function signed(payload: object, opts: { badSig?: boolean } = {}) {
  const body = JSON.stringify(payload);
  const sig = createHmac("sha256", "test-secret").update(body, "utf8").digest("hex");
  return new Request("http://localhost/api/sentry/webhook", {
    method: "POST",
    headers: {
      "sentry-hook-signature": opts.badSig ? "deadbeef".repeat(8) : sig,
      "content-type": "application/json",
    },
    body,
  });
}

const ERROR_PAYLOAD = {
  action: "created",
  data: {
    issue: {
      id: "1",
      title: "TypeError: undefined is not a function",
      level: "error",
      permalink: "https://bedly.sentry.io/issues/1/",
      project: { slug: "javascript-nextjs", name: "javascript-nextjs" },
    },
    event: { environment: "production" },
  },
};

describe("POST /api/sentry/webhook", () => {
  beforeEach(() => notifyMock.mockClear());

  it("rejects requests with no signature", async () => {
    const req = new Request("http://localhost/", { method: "POST", body: JSON.stringify(ERROR_PAYLOAD) });
    const res = await POST(req as unknown as NextRequest);
    expect(res.status).toBe(401);
    expect(notifyMock).not.toHaveBeenCalled();
  });

  it("rejects tampered signatures (constant-time compare)", async () => {
    const req = signed(ERROR_PAYLOAD, { badSig: true });
    const res = await POST(req as unknown as NextRequest);
    expect(res.status).toBe(401);
    expect(notifyMock).not.toHaveBeenCalled();
  });

  it("forwards error-level issues to Slack with env + project + title + link", async () => {
    const req = signed(ERROR_PAYLOAD);
    const res = await POST(req as unknown as NextRequest);
    expect(res.status).toBe(200);
    expect(notifyMock).toHaveBeenCalledTimes(1);
    const [msg, type] = notifyMock.mock.calls[0];
    expect(type).toBe("error");
    expect(msg).toContain("[production/javascript-nextjs]");
    expect(msg).toContain("TypeError: undefined is not a function");
    expect(msg).toContain("https://bedly.sentry.io/issues/1/");
  });

  it("drops warning-level issues (below SENTRY_WEBHOOK_MIN_LEVEL_PRIORITY=3)", async () => {
    const payload = {
      ...ERROR_PAYLOAD,
      data: { ...ERROR_PAYLOAD.data, issue: { ...ERROR_PAYLOAD.data!.issue!, level: "warning" } },
    };
    const req = signed(payload);
    const res = await POST(req as unknown as NextRequest);
    expect(res.status).toBe(200);
    expect(notifyMock).not.toHaveBeenCalled();
  });

  it("forwards fatal-level issues (above threshold)", async () => {
    const payload = {
      ...ERROR_PAYLOAD,
      data: { ...ERROR_PAYLOAD.data, issue: { ...ERROR_PAYLOAD.data!.issue!, level: "fatal" } },
    };
    const req = signed(payload);
    const res = await POST(req as unknown as NextRequest);
    expect(res.status).toBe(200);
    expect(notifyMock).toHaveBeenCalledTimes(1);
  });

  it("skips actions other than created/triggered (resolved, assigned, etc.)", async () => {
    const payload = { ...ERROR_PAYLOAD, action: "resolved" };
    const req = signed(payload);
    const res = await POST(req as unknown as NextRequest);
    expect(res.status).toBe(200);
    expect(notifyMock).not.toHaveBeenCalled();
  });
});
