import { describe, it, expect, vi, beforeEach } from "vitest";
import { NextRequest } from "next/server";

// The cron is now an ENQUEUER (E-1): it lists due balance payments and publishes
// one QStash job per payment; the actual charge runs in the worker via
// chargeBalancePayment (covered by src/lib/payments/__tests__).

let duePayments: Array<{ id: string }> = [];
const enqueueMock = vi.fn().mockResolvedValue(undefined);

vi.mock("@/lib/queue/qstash", () => ({ enqueue: (...a: unknown[]) => enqueueMock(...a) }));
vi.mock("@/lib/cron-auth", () => ({ requireCronAuth: () => null }));
vi.mock("@/lib/supabase/admin", () => ({
  createAdminClient: () => ({
    from: () => ({
      select: () => ({
        eq: () => ({
          eq: () => ({
            lte: () => Promise.resolve({ data: duePayments, error: null }),
          }),
        }),
      }),
    }),
  }),
}));

function req() {
  return new NextRequest("http://localhost/api/cron/charge-balances", {
    headers: { authorization: "Bearer test" },
  });
}

beforeEach(() => {
  vi.clearAllMocks();
  duePayments = [];
});

describe("GET /api/cron/charge-balances (enqueuer)", () => {
  it("enqueues nothing when no payments are due", async () => {
    const { GET } = await import("../route");
    const res = await GET(req());
    const body = await res.json();
    expect(res.status).toBe(200);
    expect(body).toMatchObject({ due: 0, enqueued: 0 });
    expect(enqueueMock).not.toHaveBeenCalled();
  });

  it("enqueues one charge-balance job per due payment", async () => {
    duePayments = [{ id: "p1" }, { id: "p2" }, { id: "p3" }];
    const { GET } = await import("../route");
    const res = await GET(req());
    const body = await res.json();
    expect(body).toMatchObject({ due: 3, enqueued: 3 });
    expect(enqueueMock).toHaveBeenCalledTimes(3);
    expect(enqueueMock).toHaveBeenCalledWith(
      "/api/queue/charge-balance",
      { paymentId: "p1" },
      expect.objectContaining({ deduplicationId: expect.stringContaining("balance-p1-") }),
    );
  });

  it("counts only successful enqueues (a failed publish doesn't abort the rest)", async () => {
    duePayments = [{ id: "p1" }, { id: "p2" }];
    enqueueMock.mockRejectedValueOnce(new Error("qstash down"));
    const { GET } = await import("../route");
    const res = await GET(req());
    const body = await res.json();
    expect(body.due).toBe(2);
    expect(body.enqueued).toBe(1);
  });
});
