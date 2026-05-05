import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { NextRequest } from "next/server";

// ─── Mock control state ────────────────────────────────────────────────────────

const constructEventMock = vi.fn();
const notifySlackMock = vi.fn();

// Stores the last update() payload for bookings and payments so tests can
// assert what was actually written to the DB.
let lastBookingUpdate: Record<string, unknown> | null = null;
let lastPaymentUpdate: Record<string, unknown> | null = null;

// Configurable: what payments.maybeSingle() returns (set per test)
let paymentsLookupResult: { id: string; booking_id: string; amount?: number } | null = null;

// ─── Module mocks ─────────────────────────────────────────────────────────────

// Run after() callbacks inline so tests can assert on side-effects.
vi.mock("next/server", async () => {
  const actual = await vi.importActual<typeof import("next/server")>("next/server");
  return {
    ...actual,
    after: (fn: () => unknown | Promise<unknown>) => { void Promise.resolve(fn()); },
  };
});

vi.mock("@/lib/stripe", () => ({
  getStripe: () => ({ webhooks: { constructEvent: constructEventMock } }),
}));

vi.mock("@/lib/slack", () => ({
  notifySlack: (...args: unknown[]) => notifySlackMock(...args),
}));

vi.mock("@/lib/email/payment-receipt", () => ({
  sendPaymentReceipt: vi.fn().mockResolvedValue(undefined),
}));

vi.mock("@/lib/agreements/generate-pdf", () => ({
  generateAgreementPdf: vi.fn().mockResolvedValue(Buffer.from("pdf")),
}));

vi.mock("@/lib/agreements/templates", () => ({
  DEFAULT_TEMPLATES: { en: "template text" },
}));

vi.mock("@/lib/supabase/admin", () => ({
  createAdminClient: () => ({
    from: (table: string) => makeTableBuilder(table),
    auth: { admin: { getUserById: () => Promise.resolve({ data: { user: null } }) } },
    storage: {
      from: () => ({ upload: () => Promise.resolve({ error: null }) }),
    },
  }),
}));

// ─── Table builder factory ────────────────────────────────────────────────────

function makeTableBuilder(table: string): Record<string, unknown> {
  // stripe_webhook_logs: INSERT succeeds immediately, SELECT/UPDATE no-ops
  if (table === "stripe_webhook_logs") {
    const b: Record<string, unknown> = {};
    b.insert = () => ({ select: () => ({ single: () => Promise.resolve({ data: { id: "log_test" }, error: null }) }) });
    b.select = () => ({ eq: () => ({ single: () => Promise.resolve({ data: null, error: null }) }) });
    b.update = () => ({ eq: () => ({ eq: () => Promise.resolve({ error: null }) }) });
    // Allow chaining on update (logId path)
    const upd: Record<string, unknown> = {};
    upd.eq = () => Promise.resolve({ error: null });
    upd.then = (onFulfilled: (r: unknown) => unknown) => Promise.resolve({ error: null }).then(onFulfilled);
    b.update = () => upd;
    return b;
  }

  // payments: configurable maybeSingle; records update calls
  if (table === "payments") {
    const b: Record<string, unknown> = {};
    b.select = () => b;
    b.eq = () => b;
    b.maybeSingle = () => Promise.resolve({ data: paymentsLookupResult });
    b.update = (data: Record<string, unknown>) => {
      lastPaymentUpdate = data;
      const eqChain: Record<string, unknown> = {};
      eqChain.eq = () => Promise.resolve({ error: null });
      eqChain.then = (onFulfilled: (r: unknown) => unknown) => Promise.resolve({ error: null }).then(onFulfilled);
      return eqChain;
    };
    b.insert = () => ({ then: (onFulfilled: (r: unknown) => unknown) => Promise.resolve({ error: null }).then(onFulfilled) });
    return b;
  }

  // bookings: records update calls; select returns null (no overlap check needed for charge events)
  if (table === "bookings") {
    const b: Record<string, unknown> = {};
    b.select = () => b;
    b.eq = () => b;
    b.neq = () => b;
    b.lt = () => b;
    b.gt = () => b;
    b.single = () => Promise.resolve({ data: null, error: null });
    b.maybeSingle = () => Promise.resolve({ data: null });
    b.update = (data: Record<string, unknown>) => {
      lastBookingUpdate = data;
      const eqChain: Record<string, unknown> = {};
      eqChain.eq = () => eqChain;
      eqChain.then = (onFulfilled: (r: unknown) => unknown) => Promise.resolve({ error: null }).then(onFulfilled);
      return eqChain;
    };
    b.then = (onFulfilled: (r: unknown) => unknown) => Promise.resolve({ data: [], error: null }).then(onFulfilled);
    return b;
  }

  // Fallback (rental_agreements, properties, etc.) — silent no-ops
  const b: Record<string, unknown> = {};
  b.select = () => b;
  b.insert = () => b;
  b.update = () => b;
  b.eq = () => b;
  b.single = () => Promise.resolve({ data: null, error: null });
  b.maybeSingle = () => Promise.resolve({ data: null });
  b.limit = () => b;
  b.contains = () => b;
  b.then = (onFulfilled: (r: unknown) => unknown) => Promise.resolve({ data: null, error: null }).then(onFulfilled);
  return b;
}

// ─── Request / event helpers ──────────────────────────────────────────────────

const ORIGINAL_SECRET = process.env.STRIPE_WEBHOOK_SECRET;

function req(body = "{}") {
  return new NextRequest("http://localhost/api/stripe/webhook", {
    method: "POST",
    headers: { "stripe-signature": "sig-ok", "content-type": "application/json" },
    body,
  });
}

function stripeEvent(type: string, object: Record<string, unknown>, id = "evt_test") {
  return { id, type, created: Math.floor(Date.now() / 1000), data: { object } };
}

const { POST } = await import("../route");

// ─── Setup / teardown ─────────────────────────────────────────────────────────

beforeEach(() => {
  constructEventMock.mockReset();
  notifySlackMock.mockReset();
  lastBookingUpdate = null;
  lastPaymentUpdate = null;
  paymentsLookupResult = null;
  process.env.STRIPE_WEBHOOK_SECRET = "whsec_test";
});

afterEach(() => {
  if (ORIGINAL_SECRET === undefined) delete process.env.STRIPE_WEBHOOK_SECRET;
  else process.env.STRIPE_WEBHOOK_SECRET = ORIGINAL_SECRET;
});

// ─── Tests ────────────────────────────────────────────────────────────────────

describe("POST /api/stripe/webhook — charge.refunded", () => {
  it("full refund: marks booking cancelled and payment refunded", async () => {
    paymentsLookupResult = { id: "pay_1", booking_id: "book_1", amount: 100 };
    constructEventMock.mockReturnValue(
      stripeEvent("charge.refunded", {
        payment_intent: "pi_1",
        amount: 10000,         // 100 EUR in cents
        amount_refunded: 10000, // full refund
      })
    );

    const res = await POST(req());
    expect(res.status).toBe(200);

    // Payment → "refunded"
    expect(lastPaymentUpdate).toMatchObject({ status: "refunded" });
    // Booking → cancelled, paid = 0
    expect(lastBookingUpdate).toMatchObject({ status: "cancelled", paid: 0 });
  });

  it("partial refund: updates paid to net amount (not cancelled)", async () => {
    paymentsLookupResult = { id: "pay_2", booking_id: "book_2", amount: 100 };
    constructEventMock.mockReturnValue(
      stripeEvent("charge.refunded", {
        payment_intent: "pi_2",
        amount: 20000,          // 200 EUR
        amount_refunded: 5000,  // 50 EUR partial
      })
    );

    const res = await POST(req());
    expect(res.status).toBe(200);

    expect(lastPaymentUpdate).toMatchObject({ status: "partially_refunded" });
    // netPaid = 200 - 50 = 150
    expect(lastBookingUpdate).toMatchObject({ paid: 150 });
    expect(lastBookingUpdate).not.toHaveProperty("status");
  });

  it("no-op when payment_intent is not in our DB (no booking_id)", async () => {
    paymentsLookupResult = null; // not found
    constructEventMock.mockReturnValue(
      stripeEvent("charge.refunded", {
        payment_intent: "pi_unknown",
        amount: 10000,
        amount_refunded: 10000,
      })
    );

    const res = await POST(req());
    // Must not throw — returns 200 and doesn't try to update a booking
    expect(res.status).toBe(200);
    expect(lastBookingUpdate).toBeNull();
  });

  it("no-op when charge has no payment_intent", async () => {
    constructEventMock.mockReturnValue(
      stripeEvent("charge.refunded", {
        // no payment_intent
        amount: 5000,
        amount_refunded: 5000,
      })
    );

    const res = await POST(req());
    expect(res.status).toBe(200);
    expect(lastBookingUpdate).toBeNull();
  });
});

describe("POST /api/stripe/webhook — charge.dispute.created", () => {
  it("marks booking as disputed and fires Slack notification", async () => {
    paymentsLookupResult = { id: "pay_3", booking_id: "book_3" };
    constructEventMock.mockReturnValue(
      stripeEvent("charge.dispute.created", {
        id: "dp_1",
        payment_intent: "pi_3",
        amount: 15000,
        reason: "fraudulent",
      })
    );

    const res = await POST(req());
    expect(res.status).toBe(200);
    expect(lastBookingUpdate).toMatchObject({ status: "disputed" });
    expect(notifySlackMock).toHaveBeenCalled();
  });

  it("no-op when payment not found — does not throw", async () => {
    paymentsLookupResult = null;
    constructEventMock.mockReturnValue(
      stripeEvent("charge.dispute.created", {
        id: "dp_2",
        payment_intent: "pi_nope",
        amount: 5000,
        reason: "unrecognized",
      })
    );

    const res = await POST(req());
    expect(res.status).toBe(200);
    expect(lastBookingUpdate).toBeNull();
    // Slack is still notified for every dispute
    expect(notifySlackMock).toHaveBeenCalled();
  });
});

describe("POST /api/stripe/webhook — charge.dispute.closed", () => {
  it("won: restores booking to confirmed", async () => {
    paymentsLookupResult = { id: "pay_4", booking_id: "book_4" };
    constructEventMock.mockReturnValue(
      stripeEvent("charge.dispute.closed", {
        id: "dp_3",
        payment_intent: "pi_4",
        status: "won",
      })
    );

    const res = await POST(req());
    expect(res.status).toBe(200);
    expect(lastBookingUpdate).toMatchObject({ status: "confirmed" });
    expect(notifySlackMock).toHaveBeenCalled();
  });

  it("lost: does NOT restore booking to confirmed", async () => {
    paymentsLookupResult = { id: "pay_5", booking_id: "book_5" };
    constructEventMock.mockReturnValue(
      stripeEvent("charge.dispute.closed", {
        id: "dp_4",
        payment_intent: "pi_5",
        status: "lost",
      })
    );

    const res = await POST(req());
    expect(res.status).toBe(200);
    // When lost, there's no update to bookings (booking stays disputed)
    expect(lastBookingUpdate).toBeNull();
    expect(notifySlackMock).toHaveBeenCalled();
  });
});

describe("POST /api/stripe/webhook — payment_intent.payment_failed", () => {
  it("cancels the pending booking", async () => {
    constructEventMock.mockReturnValue(
      stripeEvent("payment_intent.payment_failed", {
        id: "pi_failed",
        metadata: { booking_ref: "CS-ABCD1234" },
        last_payment_error: { message: "Your card was declined." },
      })
    );

    const res = await POST(req());
    expect(res.status).toBe(200);
    expect(lastBookingUpdate).toMatchObject({ status: "cancelled" });
  });

  it("no-op when payment_intent has no booking_ref metadata", async () => {
    constructEventMock.mockReturnValue(
      stripeEvent("payment_intent.payment_failed", {
        id: "pi_no_ref",
        metadata: {}, // no booking_ref
        last_payment_error: { message: "Card declined" },
      })
    );

    const res = await POST(req());
    expect(res.status).toBe(200);
    expect(lastBookingUpdate).toBeNull();
  });
});

describe("POST /api/stripe/webhook — idempotency", () => {
  it("returns 400 when stripe-signature header is missing", async () => {
    const r = new NextRequest("http://localhost/api/stripe/webhook", {
      method: "POST",
      body: "{}",
    });
    const res = await POST(r);
    expect(res.status).toBe(400);
  });

  it("returns 400 on signature verification failure", async () => {
    constructEventMock.mockImplementation(() => {
      throw new Error("No signatures found matching the expected signature for payload.");
    });
    const res = await POST(req());
    expect(res.status).toBe(400);
  });

  it("returns 400 for stale signed events", async () => {
    constructEventMock.mockReturnValue({
      ...stripeEvent("invoice.payment_succeeded", {}),
      created: Math.floor(Date.now() / 1000) - 301,
    });
    const res = await POST(req());
    expect(res.status).toBe(400);
    expect(await res.json()).toEqual({ error: "Stale event" });
  });

  it("silently no-ops unknown event types", async () => {
    constructEventMock.mockReturnValue(stripeEvent("invoice.payment_succeeded", {}));
    const res = await POST(req());
    expect(res.status).toBe(200);
    expect(lastBookingUpdate).toBeNull();
  });
});
