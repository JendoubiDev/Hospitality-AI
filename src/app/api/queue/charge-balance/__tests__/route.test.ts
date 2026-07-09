import { describe, it, expect, vi, beforeEach } from "vitest";
import { NextRequest } from "next/server";

let sigValid = true;
let paymentRow: { id: string } | null = { id: "pay-1" };
const chargeMock = vi.fn().mockResolvedValue({ ok: true });

vi.mock("@/lib/queue/qstash", () => ({ verifyQStash: () => Promise.resolve(sigValid) }));
vi.mock("@/lib/stripe", () => ({ getStripe: () => ({ paymentIntents: {} }) }));
vi.mock("@/lib/payments/charge-balance-payment", () => ({
  BALANCE_PAYMENT_SELECT: "id",
  chargeBalancePayment: (...a: unknown[]) => chargeMock(...a),
  chargeableStatusFilter: () => "status.eq.scheduled,and(status.eq.processing,last_attempt_at.lt.cutoff)",
}));
vi.mock("@/lib/supabase/admin", () => ({
  createAdminClient: () => ({
    from: () => ({
      // C·N-1: .eq(id).eq(kind).or(scheduled | stale processing).maybeSingle()
      select: () => ({ eq: () => ({ eq: () => ({ or: () => ({ maybeSingle: () => Promise.resolve({ data: paymentRow }) }) }) }) }),
    }),
  }),
}));

const { POST } = await import("../route");

function req(body: unknown) {
  return new NextRequest("http://localhost/api/queue/charge-balance", {
    method: "POST",
    headers: { "content-type": "application/json", "upstash-signature": "sig" },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });
}

beforeEach(() => {
  sigValid = true;
  paymentRow = { id: "pay-1" };
  chargeMock.mockClear().mockResolvedValue({ ok: true });
});

describe("POST /api/queue/charge-balance (E-1 worker)", () => {
  it("401s an invalid QStash signature", async () => {
    sigValid = false;
    const res = await POST(req({ paymentId: "pay-1" }));
    expect(res.status).toBe(401);
    expect(chargeMock).not.toHaveBeenCalled();
  });

  it("400s when paymentId is missing", async () => {
    const res = await POST(req({}));
    expect(res.status).toBe(400);
  });

  it("acks (200) without charging when the payment is no longer scheduled", async () => {
    paymentRow = null;
    const res = await POST(req({ paymentId: "gone" }));
    expect(res.status).toBe(200);
    expect((await res.json()).skipped).toBeTruthy();
    expect(chargeMock).not.toHaveBeenCalled();
  });

  it("charges the scheduled payment and returns 200", async () => {
    const res = await POST(req({ paymentId: "pay-1" }));
    expect(res.status).toBe(200);
    expect(chargeMock).toHaveBeenCalledTimes(1);
    expect((await res.json()).ok).toBe(true);
  });
});
