import { describe, it, expect, vi, beforeEach } from "vitest";
import { NextRequest } from "next/server";

// The cron is now an ENQUEUER (E-1): it lists due balance payments and publishes
// one QStash job per payment; the actual charge runs in the worker via
// chargeBalancePayment (covered by src/lib/payments/__tests__).

let duePayments: Array<{ id: string; status?: string; last_attempt_at?: string | null }> = [];
const enqueueMock = vi.fn().mockResolvedValue(undefined);
const orMock = vi.fn();

vi.mock("@/lib/queue/qstash", () => ({ enqueue: (...a: unknown[]) => enqueueMock(...a) }));
vi.mock("@/lib/cron-auth", () => ({ requireCronAuth: () => null }));
vi.mock("@/lib/supabase/admin", () => ({
  createAdminClient: () => ({
    from: () => ({
      select: () => ({
        eq: () => ({
          // C·N-1: .or(scheduled | stale processing) replaced .eq("status", "scheduled")
          or: (filter: string) => {
            orMock(filter);
            return {
              lte: () => Promise.resolve({ data: duePayments, error: null }),
            };
          },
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

// Top-level import (mocks are hoisted by vi.mock): importing inside each
// test re-pays the route module-graph cost per test and times out (>5s)
// under full-suite parallel load.
const { GET } = await import("../route");

beforeEach(() => {
  vi.clearAllMocks();
  duePayments = [];
});

describe("GET /api/cron/charge-balances (enqueuer)", () => {
  it("enqueues nothing when no payments are due", async () => {
    const res = await GET(req());
    const body = await res.json();
    expect(res.status).toBe(200);
    expect(body).toMatchObject({ due: 0, enqueued: 0 });
    expect(enqueueMock).not.toHaveBeenCalled();
  });

  it("enqueues one charge-balance job per due payment", async () => {
    duePayments = [{ id: "p1" }, { id: "p2" }, { id: "p3" }];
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

  it("C·N-1: the due-query also selects stale 'processing' rows", async () => {
    await GET(req());
    expect(orMock).toHaveBeenCalledWith(
      expect.stringMatching(/^status\.eq\.scheduled,and\(status\.eq\.processing,last_attempt_at\.lt\./),
    );
  });

  it("C·N-1: a reclaim gets a dedup id keyed on the stale attempt, not the day bucket", async () => {
    duePayments = [
      { id: "p1", status: "scheduled", last_attempt_at: null },
      { id: "p2", status: "processing", last_attempt_at: "2026-07-08T01:00:00.000Z" },
    ];
    await GET(req());
    expect(enqueueMock).toHaveBeenCalledWith(
      "/api/queue/charge-balance",
      { paymentId: "p2" },
      { deduplicationId: "balance-reclaim-p2-2026-07-08T01:00:00.000Z" },
    );
    expect(enqueueMock).toHaveBeenCalledWith(
      "/api/queue/charge-balance",
      { paymentId: "p1" },
      expect.objectContaining({ deduplicationId: expect.stringMatching(/^balance-p1-\d{4}-\d{2}-\d{2}$/) }),
    );
  });

  it("counts only successful enqueues (a failed publish doesn't abort the rest)", async () => {
    duePayments = [{ id: "p1" }, { id: "p2" }];
    enqueueMock.mockRejectedValueOnce(new Error("qstash down"));
    const res = await GET(req());
    const body = await res.json();
    expect(body.due).toBe(2);
    expect(body.enqueued).toBe(1);
  });

  it("E·N-1: 500s when ALL enqueues fail with work pending (unset QSTASH_TOKEN must not be a silent 200)", async () => {
    duePayments = [{ id: "p1" }, { id: "p2" }];
    enqueueMock
      .mockRejectedValueOnce(new Error("QSTASH_TOKEN is not set"))
      .mockRejectedValueOnce(new Error("QSTASH_TOKEN is not set"));
    const res = await GET(req());
    expect(res.status).toBe(500);
  });
});
