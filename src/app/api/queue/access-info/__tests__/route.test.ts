import { describe, it, expect, vi, beforeEach } from "vitest";
import { NextRequest } from "next/server";

let sigValid = true;
let bookingRow: { id: string } | null = { id: "bk-1" };
const processMock = vi.fn().mockResolvedValue({ status: "sent" });

vi.mock("@/lib/queue/qstash", () => ({ verifyQStash: () => Promise.resolve(sigValid) }));
vi.mock("@/lib/checkin/access-info-release", () => ({
  ACCESS_INFO_SELECT: "id",
  processAccessInfoBooking: (...a: unknown[]) => processMock(...a),
}));
vi.mock("@/lib/supabase/admin", () => ({
  createAdminClient: () => ({
    from: () => ({ select: () => ({ eq: () => ({ in: () => ({ is: () => ({ maybeSingle: () => Promise.resolve({ data: bookingRow }) }) }) }) }) }),
  }),
}));

const { POST } = await import("../route");
function req(body: unknown) {
  return new NextRequest("http://localhost/api/queue/access-info", {
    method: "POST",
    headers: { "content-type": "application/json", "upstash-signature": "sig" },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });
}
beforeEach(() => {
  sigValid = true;
  bookingRow = { id: "bk-1" };
  processMock.mockClear().mockResolvedValue({ status: "sent" });
});

describe("POST /api/queue/access-info (E-1 worker)", () => {
  it("401s an invalid signature", async () => {
    sigValid = false;
    expect((await POST(req({ bookingId: "bk-1" }))).status).toBe(401);
  });
  it("400s when bookingId missing", async () => {
    expect((await POST(req({}))).status).toBe(400);
  });
  it("acks 200 when the booking is no longer due", async () => {
    bookingRow = null;
    const res = await POST(req({ bookingId: "x" }));
    expect(res.status).toBe(200);
    expect((await res.json()).skipped).toBeTruthy();
    expect(processMock).not.toHaveBeenCalled();
  });
  it("processes a due booking", async () => {
    const res = await POST(req({ bookingId: "bk-1" }));
    expect(res.status).toBe(200);
    expect(processMock).toHaveBeenCalledTimes(1);
  });
});
