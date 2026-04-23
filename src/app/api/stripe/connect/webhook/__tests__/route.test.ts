import { describe, it, expect, vi, beforeEach } from "vitest";
import { NextRequest } from "next/server";

const constructEventMock = vi.fn();
const webhookLogFetchMock = vi.fn();
const webhookLogInsertMock = vi.fn();
const webhookLogUpdateMock = vi.fn();
const propertyUpdateMock = vi.fn();

vi.mock("@/lib/stripe", () => ({
  getStripe: () => ({
    webhooks: { constructEvent: constructEventMock },
  }),
}));

vi.mock("@/lib/supabase/admin", () => ({
  createAdminClient: () => ({
    from: (table: string) => {
      if (table === "stripe_webhook_logs") {
        const builder: Record<string, unknown> = {
          select: () => builder,
          insert: () => { webhookLogInsertMock(); return Promise.resolve({ error: null }); },
          update: () => builder,
          eq: () => builder,
          maybeSingle: () => Promise.resolve(webhookLogFetchMock()),
          then: (onFulfilled: (r: unknown) => unknown) =>
            Promise.resolve(webhookLogUpdateMock()).then(onFulfilled),
        };
        return builder;
      }
      if (table === "properties") {
        const builder: Record<string, unknown> = {
          update: () => builder,
          eq: () => Promise.resolve(propertyUpdateMock()),
          then: (onFulfilled: (r: unknown) => unknown) =>
            Promise.resolve(propertyUpdateMock()).then(onFulfilled),
        };
        return builder;
      }
      throw new Error(`Unexpected table: ${table}`);
    },
  }),
}));

const { POST } = await import("../route");

const ORIGINAL_ENV = process.env.STRIPE_CONNECT_WEBHOOK_SECRET;

function req(body: string, signature = "sig-ok") {
  return new NextRequest("http://localhost/api/stripe/connect/webhook", {
    method: "POST",
    headers: { "stripe-signature": signature, "content-type": "application/json" },
    body,
  });
}

beforeEach(() => {
  constructEventMock.mockReset();
  webhookLogFetchMock.mockReset();
  webhookLogInsertMock.mockReset();
  webhookLogUpdateMock.mockReset();
  propertyUpdateMock.mockReset();
  process.env.STRIPE_CONNECT_WEBHOOK_SECRET = "whsec_test";
  webhookLogFetchMock.mockResolvedValue({ data: null });
  webhookLogUpdateMock.mockResolvedValue({ error: null });
  propertyUpdateMock.mockResolvedValue({ error: null, count: 1 });
});

afterEach(() => {
  if (ORIGINAL_ENV === undefined) delete process.env.STRIPE_CONNECT_WEBHOOK_SECRET;
  else process.env.STRIPE_CONNECT_WEBHOOK_SECRET = ORIGINAL_ENV;
});

// vitest's `afterEach` needs the import
import { afterEach } from "vitest";

describe("POST /api/stripe/connect/webhook", () => {
  it("returns 400 without a signature header", async () => {
    const r = new NextRequest("http://localhost/api/stripe/connect/webhook", {
      method: "POST",
      body: "{}",
    });
    const res = await POST(r);
    expect(res.status).toBe(400);
  });

  it("returns 400 on invalid signature", async () => {
    constructEventMock.mockImplementation(() => {
      throw new Error("No signatures found matching the expected signature for payload.");
    });
    const res = await POST(req("{}"));
    expect(res.status).toBe(400);
  });

  it("short-circuits on already-successful events (idempotency)", async () => {
    constructEventMock.mockReturnValue({
      id: "evt_dup",
      type: "account.updated",
      data: {
        object: {
          id: "acct_1",
          charges_enabled: true,
          payouts_enabled: true,
          details_submitted: true,
        },
      },
    });
    webhookLogFetchMock.mockResolvedValue({ data: { id: "log_1", status: "success" } });

    const res = await POST(req("{}"));
    const body = await res.json();
    expect(body).toEqual({ received: true, deduplicated: true });
    expect(propertyUpdateMock).not.toHaveBeenCalled();
  });

  it("persists derived status for account.updated — completed when both flags are true", async () => {
    constructEventMock.mockReturnValue({
      id: "evt_1",
      type: "account.updated",
      data: {
        object: {
          id: "acct_1",
          charges_enabled: true,
          payouts_enabled: true,
          details_submitted: true,
        },
      },
    });

    const res = await POST(req("{}"));
    expect(res.status).toBe(200);
    expect(propertyUpdateMock).toHaveBeenCalled();
  });

  it("persists requires_action when details submitted but charges still disabled", async () => {
    constructEventMock.mockReturnValue({
      id: "evt_2",
      type: "account.updated",
      data: {
        object: {
          id: "acct_2",
          charges_enabled: false,
          payouts_enabled: false,
          details_submitted: true,
          requirements: { currently_due: ["external_account"], past_due: [] },
        },
      },
    });

    const res = await POST(req("{}"));
    expect(res.status).toBe(200);
  });

  it("logs a warning when no property row matches the stripe_account_id but still returns 200", async () => {
    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});
    constructEventMock.mockReturnValue({
      id: "evt_orphan",
      type: "account.updated",
      data: {
        object: {
          id: "acct_unknown",
          charges_enabled: true,
          payouts_enabled: true,
          details_submitted: true,
        },
      },
    });
    propertyUpdateMock.mockResolvedValue({ error: null, count: 0 });

    const res = await POST(req("{}"));
    expect(res.status).toBe(200);
    expect(warnSpy).toHaveBeenCalled();
    warnSpy.mockRestore();
  });

  it("returns 500 on a malformed account.updated payload", async () => {
    const errSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    constructEventMock.mockReturnValue({
      id: "evt_bad",
      type: "account.updated",
      data: { object: { id: "acct_bad" /* missing charges_enabled etc */ } },
    });

    const res = await POST(req("{}"));
    expect(res.status).toBe(500);
    expect(propertyUpdateMock).not.toHaveBeenCalled();
    errSpy.mockRestore();
  });

  it("silently no-ops unknown event types", async () => {
    constructEventMock.mockReturnValue({
      id: "evt_unknown",
      type: "capability.updated",
      data: { object: {} },
    });
    const res = await POST(req("{}"));
    expect(res.status).toBe(200);
    expect(propertyUpdateMock).not.toHaveBeenCalled();
  });
});
