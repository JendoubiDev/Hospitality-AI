import { describe, it, expect, vi, beforeEach } from "vitest";
import { NextRequest } from "next/server";

vi.mock("@/lib/supabase/admin", () => ({ createAdminClient: vi.fn() }));
vi.mock("@/lib/email/companion-reminder", () => ({
  sendCompanionReminder: vi.fn().mockResolvedValue(undefined),
}));
vi.mock("@/lib/email/booker-companion-missing", () => ({
  sendBookerCompanionMissing: vi.fn().mockResolvedValue(undefined),
}));

import { GET } from "../route";
import { createAdminClient } from "@/lib/supabase/admin";

beforeEach(() => {
  vi.clearAllMocks();
  process.env.CRON_SECRET = "test-secret";
});

function mockAdminForBookings(bookings: unknown[]) {
  // bookings.select(...).gte(...).lte(...).order(...) — chain of
  // builders that finally resolves to the rows.
  const bookingChain = {
    select: vi.fn().mockReturnThis(),
    gte: vi.fn().mockReturnThis(),
    lte: vi.fn().mockReturnThis(),
    order: vi.fn().mockResolvedValue({ data: bookings, error: null }),
  };

  // booking_guests.select(...).eq(...) → rows, and .update(...).eq(...) → ok.
  const bookingGuestsChain = {
    select: vi.fn().mockReturnThis(),
    eq: vi.fn().mockResolvedValue({ data: [], error: null }),
    update: vi.fn().mockReturnValue({
      eq: vi.fn().mockResolvedValue({ data: null, error: null }),
    }),
  };

  return {
    from: vi.fn((table: string) =>
      table === "bookings" ? bookingChain : bookingGuestsChain,
    ),
  } as unknown as ReturnType<typeof createAdminClient>;
}

describe("GET /api/cron/companion-reminders", () => {
  it("returns 401 without cron auth header", async () => {
    const res = await GET(
      new NextRequest("http://localhost/api/cron/companion-reminders"),
    );
    expect(res.status).toBe(401);
  });

  it("returns 200 with the cron secret and no bookings due", async () => {
    vi.mocked(createAdminClient).mockReturnValue(mockAdminForBookings([]));
    const res = await GET(
      new NextRequest("http://localhost/api/cron/companion-reminders", {
        headers: { authorization: "Bearer test-secret" },
      }),
    );
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body).toEqual({ processed: 0, sentToGuests: 0, sentToBookers: 0 });
  });
});
