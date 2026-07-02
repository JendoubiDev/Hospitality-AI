import { describe, it, expect, vi, beforeEach } from "vitest";
import { chargeBalancePayment } from "../charge-balance-payment";

vi.mock("@/lib/slack", () => ({ notifySlack: vi.fn() }));
vi.mock("@/lib/email/balance", () => ({
  sendBalanceCharged: vi.fn().mockResolvedValue(undefined),
  sendBalanceFailed: vi.fn().mockResolvedValue(undefined),
}));

const paymentsUpdateMock = vi.fn().mockResolvedValue({ error: null });
const bookingsUpdateMock = vi.fn().mockResolvedValue({ error: null });
const piCreateMock = vi.fn().mockResolvedValue({ id: "pi_test", status: "succeeded" });
let claimSucceeds = true;

// Minimal admin mock: mirrors the shapes chargeBalancePayment uses —
// properties.select().eq().single(); payments.update().eq() (terminal) and
// payments.update().eq().eq().select().maybeSingle() (the C-1 claim).
function makeSupabase() {
  return {
    from: (table: string) => ({
      select: () => ({
        eq: () => ({
          single: () =>
            Promise.resolve({
              data: { currency: "eur", settings: {}, connect_account: { stripe_account_id: null, charges_enabled: false } },
              error: null,
            }),
        }),
      }),
      update: (payload: Record<string, unknown>) => ({
        eq: () => {
          const p: Promise<{ error: null }> & { eq?: unknown } = Promise.resolve(
            table === "payments" ? paymentsUpdateMock(payload) : bookingsUpdateMock(payload),
          ) as never;
          p.eq = () => ({
            select: () => ({
              maybeSingle: () => Promise.resolve({ data: claimSucceeds ? { id: "claimed" } : null, error: null }),
            }),
          });
          return p;
        },
      }),
    }),
  };
}
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const supa = () => makeSupabase() as any;
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const stripe = () => ({ paymentIntents: { create: piCreateMock } }) as any;

function payment(overrides: Record<string, unknown> = {}) {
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
      guests: { name: "Mario", email: "mario@example.com" },
      rooms: { property_id: "prop-1" },
    },
    ...overrides,
  };
}

beforeEach(() => {
  vi.clearAllMocks();
  claimSucceeds = true;
});

describe("chargeBalancePayment (E-1 shared per-payment charge)", () => {
  it("charges + marks completed on a successful PaymentIntent", async () => {
    const r = await chargeBalancePayment(supa(), stripe(), payment());
    expect(r.ok).toBe(true);
    expect(paymentsUpdateMock).toHaveBeenCalledWith(expect.objectContaining({ status: "completed" }));
  });

  it("C-1: does NOT charge when the claim is lost (row no longer scheduled)", async () => {
    claimSucceeds = false;
    const r = await chargeBalancePayment(supa(), stripe(), payment());
    expect(r.ok).toBe(false);
    expect(piCreateMock).not.toHaveBeenCalled(); // load-bearing: no charge without the claim
  });

  it("C-1: uses a deterministic idempotency key (payment + attempt)", async () => {
    await chargeBalancePayment(supa(), stripe(), payment());
    expect(piCreateMock).toHaveBeenCalledWith(
      expect.any(Object),
      expect.objectContaining({ idempotencyKey: "balance-pay-1-1" }),
    );
  });

  it("marks failed (no charge) when the saved payment method is missing", async () => {
    const r = await chargeBalancePayment(
      supa(),
      stripe(),
      payment({ bookings: { booking_ref: "BK-002", stripe_customer_id: null, stripe_payment_method: null, paid: 0, check_in: "2026-06-01", guests: null, rooms: { property_id: "prop-1" } } }),
    );
    expect(r.ok).toBe(false);
    expect(r.error).toContain("no saved payment method");
    expect(paymentsUpdateMock).toHaveBeenCalledWith(
      expect.objectContaining({ status: "failed", failure_reason: "missing_customer_or_payment_method" }),
    );
    expect(piCreateMock).not.toHaveBeenCalled();
  });

  it("skips without any DB write when attempt_count >= MAX_ATTEMPTS", async () => {
    const r = await chargeBalancePayment(supa(), stripe(), payment({ attempt_count: 3 }));
    expect(r.ok).toBe(false);
    expect(paymentsUpdateMock).not.toHaveBeenCalled();
    expect(piCreateMock).not.toHaveBeenCalled();
  });

  it("marks failed on a Stripe error", async () => {
    piCreateMock.mockRejectedValueOnce({ code: "card_declined", message: "declined" });
    const r = await chargeBalancePayment(supa(), stripe(), payment());
    expect(r.ok).toBe(false);
    expect(paymentsUpdateMock).toHaveBeenCalledWith(
      expect.objectContaining({ status: "failed", failure_reason: "card_declined" }),
    );
  });
});
