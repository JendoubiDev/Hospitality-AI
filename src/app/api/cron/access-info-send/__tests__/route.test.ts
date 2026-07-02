import { describe, it, expect, vi, beforeEach } from "vitest";
import { NextRequest } from "next/server";

let dueBookings: Array<{ id: string }> = [];
const enqueueMock = vi.fn().mockResolvedValue(undefined);

vi.mock("@/lib/queue/qstash", () => ({ enqueue: (...a: unknown[]) => enqueueMock(...a) }));
vi.mock("@/lib/cron-auth", () => ({ requireCronAuth: () => null }));
vi.mock("@/lib/supabase/admin", () => ({
  createAdminClient: () => ({
    from: () => ({
      select: () => ({
        in: () => ({ is: () => ({ gte: () => ({ lte: () => Promise.resolve({ data: dueBookings, error: null }) }) }) }),
      }),
    }),
  }),
}));

function req() {
  return new NextRequest("http://localhost/api/cron/access-info-send", { headers: { authorization: "Bearer t" } });
}

beforeEach(() => {
  vi.clearAllMocks();
  dueBookings = [];
});

describe("GET /api/cron/access-info-send (enqueuer)", () => {
  it("enqueues nothing when no bookings are due", async () => {
    const { GET } = await import("../route");
    const res = await GET(req());
    expect(await res.json()).toMatchObject({ due: 0, enqueued: 0 });
    expect(enqueueMock).not.toHaveBeenCalled();
  });

  it("enqueues one access-info job per due booking", async () => {
    dueBookings = [{ id: "b1" }, { id: "b2" }];
    const { GET } = await import("../route");
    const res = await GET(req());
    expect(await res.json()).toMatchObject({ due: 2, enqueued: 2 });
    expect(enqueueMock).toHaveBeenCalledWith(
      "/api/queue/access-info",
      { bookingId: "b1" },
      expect.objectContaining({ deduplicationId: expect.stringContaining("access-b1-") }),
    );
  });
});
