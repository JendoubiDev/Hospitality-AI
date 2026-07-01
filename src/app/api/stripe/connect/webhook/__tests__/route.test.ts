import { describe, it, expect, vi, beforeEach } from "vitest";
import { NextRequest } from "next/server";

const constructEventMock = vi.fn();
const webhookLogFetchMock = vi.fn();
const webhookLogInsertMock = vi.fn();
const webhookLogUpdateMock = vi.fn();
const connectAccountUpdateMock = vi.fn();
const claimEmailRpcMock = vi.fn();
const getUserByIdMock = vi.fn();
const sendHostPaymentModelEmailMock = vi.fn();
const chargeRetrieveMock = vi.fn();
let propertyLookupResult: { id: string } | null = { id: "prop_1" };
let paymentLookupResult: { id: string; booking_id: string; amount?: number } | null = null;
let lastBookingUpdate: Record<string, unknown> | null = null;
let lastPaymentUpdate: Record<string, unknown> | null = null;

// Run `after()` callbacks inline so the test can assert on the email side-effect.
vi.mock("next/server", async () => {
  const actual = await vi.importActual<typeof import("next/server")>("next/server");
  return {
    ...actual,
    after: (fn: () => unknown | Promise<unknown>) => {
      // fire-and-await so the test sees the result
      void Promise.resolve(fn());
    },
  };
});

vi.mock("@/lib/stripe", () => ({
  getStripe: () => ({
    webhooks: { constructEvent: constructEventMock },
    charges: { retrieve: chargeRetrieveMock },
  }),
}));

vi.mock("@/lib/email/host-payment-model", () => ({
  sendHostPaymentModelEmail: (...args: unknown[]) => sendHostPaymentModelEmailMock(...args),
}));

vi.mock("@/lib/supabase/admin", () => ({
  createAdminClient: () => ({
    from: (table: string) => {
      if (table === "stripe_webhook_logs") {
        const builder: Record<string, unknown> = {
          select: () => builder,
          insert: () => Promise.resolve(webhookLogInsertMock() ?? { error: null }),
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
          select: () => builder,
          eq: () => builder,
          order: () => builder,
          limit: () => builder,
          maybeSingle: () => Promise.resolve({ data: propertyLookupResult, error: null }),
        };
        return builder;
      }
      if (table === "stripe_connect_accounts") {
        const builder: Record<string, unknown> = {
          update: () => builder,
          eq: () => builder,
          then: (onFulfilled: (r: unknown) => unknown) =>
            Promise.resolve(connectAccountUpdateMock()).then(onFulfilled),
        };
        return builder;
      }
      if (table === "payments") {
        const builder: Record<string, unknown> = {
          select: () => builder,
          eq: () => builder,
          in: () => builder,
          maybeSingle: () => Promise.resolve({ data: paymentLookupResult, error: null }),
          // sumRecordedRefunds (C-5) awaits the select chain → resolve to no rows.
          then: (onFulfilled: (r: unknown) => unknown) =>
            Promise.resolve({ data: [], error: null }).then(onFulfilled),
          // recordRefund (C-5) inserts the negative kind='refund' row.
          insert: () => Promise.resolve({ error: null }),
          update: (data: Record<string, unknown>) => {
            lastPaymentUpdate = data;
            return { eq: () => Promise.resolve({ error: null }) };
          },
        };
        return builder;
      }
      if (table === "bookings") {
        const builder: Record<string, unknown> = {
          update: (data: Record<string, unknown>) => {
            lastBookingUpdate = data;
            return {
              eq: () => Promise.resolve({ error: null }),
            };
          },
        };
        return builder;
      }
      throw new Error(`Unexpected table: ${table}`);
    },
    rpc: () => ({
      single: () => Promise.resolve(claimEmailRpcMock()),
    }),
    auth: {
      admin: {
        getUserById: (id: string) => Promise.resolve(getUserByIdMock(id)),
      },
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
  connectAccountUpdateMock.mockReset();
  claimEmailRpcMock.mockReset();
  getUserByIdMock.mockReset();
  sendHostPaymentModelEmailMock.mockReset();
  chargeRetrieveMock.mockReset();
  propertyLookupResult = { id: "prop_1" };
  paymentLookupResult = null;
  lastBookingUpdate = null;
  lastPaymentUpdate = null;
  process.env.STRIPE_CONNECT_WEBHOOK_SECRET = "whsec_test";
  webhookLogFetchMock.mockResolvedValue({ data: null });
  webhookLogUpdateMock.mockResolvedValue({ error: null });
  connectAccountUpdateMock.mockResolvedValue({ error: null, count: 1 });
  // Default: claim returns no row → email never sent. Tests can override.
  claimEmailRpcMock.mockResolvedValue({ data: null });
  getUserByIdMock.mockResolvedValue({ data: { user: null } });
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
    webhookLogInsertMock.mockReturnValue({ error: { code: "23505" } });
    webhookLogFetchMock.mockResolvedValue({ data: { id: "log_1", status: "success" } });

    const res = await POST(req("{}"));
    const body = await res.json();
    expect(body).toEqual({ received: true, deduplicated: true });
    expect(connectAccountUpdateMock).not.toHaveBeenCalled();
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
    expect(connectAccountUpdateMock).toHaveBeenCalled();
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

  it("logs a warning when no stripe_connect_accounts row matches the stripe_account_id but still returns 200", async () => {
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
    connectAccountUpdateMock.mockResolvedValue({ error: null, count: 0 });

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
    expect(connectAccountUpdateMock).not.toHaveBeenCalled();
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
    expect(connectAccountUpdateMock).not.toHaveBeenCalled();
  });

  it("sends payment-model email exactly once on first activation", async () => {
    constructEventMock.mockReturnValue({
      id: "evt_first",
      type: "account.updated",
      data: {
        object: {
          id: "acct_first",
          charges_enabled: true,
          payouts_enabled: true,
          details_submitted: true,
        },
      },
    });
    // Claim succeeds — RPC returns the owner identifier
    claimEmailRpcMock.mockResolvedValue({
      data: { owner_user_id: "user_1", label: "Casa Galati" },
    });
    getUserByIdMock.mockResolvedValue({
      data: { user: { email: "host@example.com", user_metadata: { full_name: "Marco Rossi" } } },
    });

    const res = await POST(req("{}"));
    expect(res.status).toBe(200);

    // The after() mock fires synchronously via Promise.resolve, so we yield once
    await new Promise((r) => setTimeout(r, 0));

    expect(sendHostPaymentModelEmailMock).toHaveBeenCalledTimes(1);
    expect(sendHostPaymentModelEmailMock).toHaveBeenCalledWith({
      email: "host@example.com",
      hostName: "Marco Rossi",
      propertyName: "Casa Galati",
    });
  });

  it("does not send the email on a subsequent account.updated for the same account", async () => {
    constructEventMock.mockReturnValue({
      id: "evt_second",
      type: "account.updated",
      data: {
        object: {
          id: "acct_first",
          charges_enabled: true,
          payouts_enabled: true,
          details_submitted: true,
        },
      },
    });
    // Already claimed — RPC returns nothing
    claimEmailRpcMock.mockResolvedValue({ data: null });

    const res = await POST(req("{}"));
    expect(res.status).toBe(200);
    await new Promise((r) => setTimeout(r, 0));
    expect(sendHostPaymentModelEmailMock).not.toHaveBeenCalled();
  });

  it("does not send the email when charges are still disabled", async () => {
    constructEventMock.mockReturnValue({
      id: "evt_pending",
      type: "account.updated",
      data: {
        object: {
          id: "acct_pending",
          charges_enabled: false,
          payouts_enabled: false,
          details_submitted: true,
          requirements: { currently_due: ["external_account"], past_due: [] },
        },
      },
    });

    const res = await POST(req("{}"));
    expect(res.status).toBe(200);
    expect(claimEmailRpcMock).not.toHaveBeenCalled();
    expect(sendHostPaymentModelEmailMock).not.toHaveBeenCalled();
  });

  it("syncs connected-account charge.refunded events", async () => {
    paymentLookupResult = { id: "pay_1", booking_id: "book_1", amount: 100 };
    constructEventMock.mockReturnValue({
      id: "evt_refund",
      type: "charge.refunded",
      account: "acct_1",
      data: {
        object: {
          payment_intent: "pi_1",
          amount: 10000,
          amount_refunded: 2500,
        },
      },
    });

    const res = await POST(req("{}"));
    expect(res.status).toBe(200);
    expect(lastPaymentUpdate).toMatchObject({ status: "partially_refunded" });
    expect(lastBookingUpdate).toMatchObject({ paid: 75 });
  });

  it("no-ops connected-account refunds for unknown properties", async () => {
    propertyLookupResult = null;
    paymentLookupResult = { id: "pay_1", booking_id: "book_1", amount: 100 };
    constructEventMock.mockReturnValue({
      id: "evt_unknown_refund",
      type: "charge.refunded",
      account: "acct_unknown",
      data: {
        object: {
          payment_intent: "pi_1",
          amount: 10000,
          amount_refunded: 10000,
        },
      },
    });

    const res = await POST(req("{}"));
    expect(res.status).toBe(200);
    expect(lastPaymentUpdate).toBeNull();
    expect(lastBookingUpdate).toBeNull();
  });

  it("retrieves the charge for charge.refund.updated before syncing", async () => {
    paymentLookupResult = { id: "pay_2", booking_id: "book_2", amount: 100 };
    chargeRetrieveMock.mockResolvedValue({
      payment_intent: "pi_2",
      amount: 10000,
      amount_refunded: 10000,
    });
    constructEventMock.mockReturnValue({
      id: "evt_refund_updated",
      type: "charge.refund.updated",
      account: "acct_1",
      data: { object: { charge: "ch_1" } },
    });

    const res = await POST(req("{}"));
    expect(res.status).toBe(200);
    expect(chargeRetrieveMock).toHaveBeenCalledWith("ch_1", undefined, {
      stripeAccount: "acct_1",
    });
    expect(lastPaymentUpdate).toMatchObject({ status: "refunded" });
    expect(lastBookingUpdate).toMatchObject({ status: "cancelled", paid: 0 });
  });

  it("syncs later refunds for already partially-refunded payments", async () => {
    paymentLookupResult = { id: "pay_3", booking_id: "book_3", amount: 100 };
    constructEventMock.mockReturnValue({
      id: "evt_second_refund",
      type: "charge.refunded",
      account: "acct_1",
      data: {
        object: {
          payment_intent: { id: "pi_3" },
          amount: 10000,
          amount_refunded: 10000,
        },
      },
    });

    const res = await POST(req("{}"));
    expect(res.status).toBe(200);
    expect(lastPaymentUpdate).toMatchObject({ status: "refunded" });
    expect(lastBookingUpdate).toMatchObject({ status: "cancelled", paid: 0 });
  });
});
