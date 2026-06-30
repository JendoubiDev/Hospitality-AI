import { describe, it, expect, vi, beforeEach } from "vitest";
import { NextRequest } from "next/server";

// ── helpers ────────────────────────────────────────────────────────────────

function makePayment(overrides: Record<string, unknown> = {}) {
  return {
    id: "pay-1",
    booking_id: "bk-1",
    amount: 100,
    attempt_count: 0,
    bookings: {
      booking_ref: "BK-001",
      stripe_customer_id: "cus_test",
      stripe_payment_method: "pm_test",
      paid: 0,
      check_in: "2026-06-01",
      guests: { name: "Mario Rossi", email: "mario@example.com" },
      rooms: { property_id: "prop-1" },
    },
    ...overrides,
  };
}

function makeRequest() {
  return new NextRequest("http://localhost/api/cron/charge-balances", {
    headers: { authorization: `Bearer ${process.env.CRON_SECRET}` },
  });
}

// ── mocks ──────────────────────────────────────────────────────────────────

const paymentsUpdateMock = vi.fn().mockResolvedValue({ error: null });
const bookingsUpdateMock = vi.fn().mockResolvedValue({ error: null });
// T16 host-account refactor: properties row is FK-joined to
// stripe_connect_accounts via `connect_account:stripe_connect_accounts(...)`.
const propertiesSelectMock = vi.fn().mockResolvedValue({
  data: {
    settings: {},
    connect_account: { stripe_account_id: null, charges_enabled: false },
  },
  error: null,
});
const piCreateMock = vi.fn().mockResolvedValue({ id: "pi_test", status: "succeeded" });
let duePayments: ReturnType<typeof makePayment>[] = [];
// C-1: controls whether the atomic claim (scheduled→processing) matches a row.
let claimSucceeds = true;

vi.mock("@/lib/supabase/admin", () => ({
  createAdminClient: () => ({
    from: (table: string) => ({
      select: (_cols?: string) => ({
        eq: (_c1: string, _v1: unknown) => ({
          eq: (_c2: string, _v2: unknown) => ({
            lte: (_c3: string, _v3: unknown) =>
              Promise.resolve({ data: duePayments, error: null }),
            single: () => propertiesSelectMock(),
          }),
          single: () => propertiesSelectMock(),
        }),
        single: () => propertiesSelectMock(),
      }),
      update: (payload: Record<string, unknown>) => ({
        // `update().eq()` is awaitable for the terminal completed/failed updates,
        // AND chainable for the C-1 claim: `update().eq().eq().select().maybeSingle()`.
        eq: (_col: string, _val: unknown) => {
          const p: Promise<{ error: null }> & { eq?: unknown } = Promise.resolve(
            table === "payments" ? paymentsUpdateMock(payload) : bookingsUpdateMock(payload)
          );
          // Claim continuation: pretend the conditional UPDATE matched a row.
          p.eq = (_c2: string, _v2: unknown) => ({
            select: () => ({
              maybeSingle: () =>
                Promise.resolve({ data: claimSucceeds ? { id: "claimed" } : null, error: null }),
            }),
          });
          return p;
        },
      }),
    }),
  }),
}));

vi.mock("@/lib/stripe", () => ({
  getStripe: () => ({
    paymentIntents: { create: piCreateMock },
  }),
}));

vi.mock("@/lib/slack", () => ({ notifySlack: vi.fn() }));
vi.mock("@/lib/email/balance", () => ({
  sendBalanceCharged: vi.fn().mockResolvedValue(undefined),
  sendBalanceFailed: vi.fn().mockResolvedValue(undefined),
}));
vi.mock("@/lib/cron-auth", () => ({
  requireCronAuth: () => null, // always authorized in tests
}));

// ── tests ──────────────────────────────────────────────────────────────────

describe("GET /api/cron/charge-balances", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    duePayments = [];
    claimSucceeds = true;
  });

  it("returns 200 with zero counts when no payments are due", async () => {
    const { GET } = await import("../route");
    const res = await GET(makeRequest());
    const body = await res.json();
    expect(res.status).toBe(200);
    expect(body).toMatchObject({ processed: 0, charged: 0, failed: 0 });
  });

  it("increments charged on a successful Stripe charge", async () => {
    duePayments = [makePayment()];
    const { GET } = await import("../route");
    const res = await GET(makeRequest());
    const body = await res.json();
    expect(body.charged).toBe(1);
    expect(body.failed).toBe(0);
    expect(paymentsUpdateMock).toHaveBeenCalledWith(
      expect.objectContaining({ status: "completed" })
    );
  });

  it("C-1: does NOT charge when the row is already claimed (lost the claim race)", async () => {
    claimSucceeds = false; // cron/manual already flipped it out of 'scheduled'
    duePayments = [makePayment()];
    const { GET } = await import("../route");
    const res = await GET(makeRequest());
    const body = await res.json();
    expect(body.charged).toBe(0);
    expect(body.failed).toBe(0);
    // The load-bearing guard: no Stripe charge happens when the claim is lost.
    expect(piCreateMock).not.toHaveBeenCalled();
  });

  it("C-1: passes a deterministic idempotency key on the charge", async () => {
    duePayments = [makePayment()];
    const { GET } = await import("../route");
    await GET(makeRequest());
    expect(piCreateMock).toHaveBeenCalledWith(
      expect.any(Object),
      expect.objectContaining({ idempotencyKey: "balance-pay-1-1" })
    );
  });

  it("increments failed (not charged) when payment method is missing", async () => {
    duePayments = [
      makePayment({
        bookings: {
          booking_ref: "BK-002",
          stripe_customer_id: null,
          stripe_payment_method: null,
          paid: 0,
          check_in: "2026-06-01",
          guests: { name: "Guest", email: "g@example.com" },
          rooms: { property_id: "prop-1" },
        },
      }),
    ];
    const { GET } = await import("../route");
    const res = await GET(makeRequest());
    const body = await res.json();
    expect(body.charged).toBe(0);
    expect(body.failed).toBe(1);
    expect(body.errors[0]).toContain("no saved payment method");
    expect(paymentsUpdateMock).toHaveBeenCalledWith(
      expect.objectContaining({ status: "failed", failure_reason: "missing_customer_or_payment_method" })
    );
  });

  it("skips without bumping any counter when attempt_count >= MAX_ATTEMPTS", async () => {
    // This was the bug: MAX_ATTEMPTS guard was returning { ok: true } → charged++
    duePayments = [makePayment({ attempt_count: 3 })];
    const { GET } = await import("../route");
    const res = await GET(makeRequest());
    const body = await res.json();
    expect(body.charged).toBe(0);
    expect(body.failed).toBe(0);
    expect(body.errors).toHaveLength(0);
    // No DB update should have been triggered — payment already exhausted
    expect(paymentsUpdateMock).not.toHaveBeenCalled();
  });

  it("processes a batch of payments returning correct aggregated counts", async () => {
    duePayments = [
      makePayment({ id: "p1", attempt_count: 0 }),               // → charged
      makePayment({ id: "p2", attempt_count: 3 }),               // → skipped (MAX_ATTEMPTS)
      makePayment({                                               // → failed (no method)
        id: "p3",
        bookings: {
          booking_ref: "BK-003",
          stripe_customer_id: null,
          stripe_payment_method: null,
          paid: 0,
          check_in: "2026-06-01",
          guests: null,
          rooms: { property_id: "prop-1" },
        },
      }),
    ];
    const { GET } = await import("../route");
    const res = await GET(makeRequest());
    const body = await res.json();
    expect(body.processed).toBe(3);
    expect(body.charged).toBe(1);
    expect(body.failed).toBe(1);
    expect(body.errors).toHaveLength(1);
  });
});
