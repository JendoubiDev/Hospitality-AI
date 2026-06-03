import { describe, it, expect, vi, beforeEach } from "vitest";
import { NextRequest } from "next/server";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/database.types";

// Token module reads SECRET at import time. vi.hoisted runs before any
// import, so the env var is set before the route's transitive import of
// `@/lib/booking-guests/token`.
vi.hoisted(() => {
  process.env.GUIDE_TOKEN_SECRET = "test-secret-do-not-use-in-prod";
});

vi.mock("@/lib/guide-token", () => ({ validateGuideToken: vi.fn() }));
vi.mock("@/lib/supabase/admin", () => ({ createAdminClient: vi.fn() }));

import { POST } from "../route";
import { validateGuideToken } from "@/lib/guide-token";
import { createAdminClient } from "@/lib/supabase/admin";

beforeEach(() => vi.clearAllMocks());

function admin({
  guest = { id: "g2", booking_id: "b1", email: null, is_minor: false },
}: {
  guest?: { id: string; booking_id: string; email: string | null; is_minor: boolean } | null;
} = {}): SupabaseClient<Database> {
  const update = vi.fn().mockReturnValue({
    eq: vi.fn().mockResolvedValue({ data: null, error: null }),
  });
  return {
    from: vi.fn().mockReturnValue({
      select: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      maybeSingle: vi.fn().mockResolvedValue({ data: guest, error: null }),
      update,
    }),
  } as unknown as SupabaseClient<Database>;
}

describe("POST /stay/[id]/guests/[guestId]/resend", () => {
  it("returns 401 on bad token", async () => {
    vi.mocked(validateGuideToken).mockReturnValue(false);
    const res = await POST(
      new NextRequest("http://localhost/api/stay/b1/guests/g2/resend?token=bad", {
        method: "POST",
      }),
      { params: Promise.resolve({ bookingId: "b1", guestId: "g2" }) },
    );
    expect(res.status).toBe(401);
  });

  it("rotates token and returns the new one", async () => {
    vi.mocked(validateGuideToken).mockReturnValue(true);
    vi.mocked(createAdminClient).mockReturnValue(admin());
    const res = await POST(
      new NextRequest("http://localhost/api/stay/b1/guests/g2/resend?token=ok", {
        method: "POST",
      }),
      { params: Promise.resolve({ bookingId: "b1", guestId: "g2" }) },
    );
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(typeof body.token).toBe("string");
    expect(body.token.length).toBeGreaterThan(10);
  });

  it("returns 404 when guest is not in this booking", async () => {
    vi.mocked(validateGuideToken).mockReturnValue(true);
    vi.mocked(createAdminClient).mockReturnValue(
      admin({ guest: { id: "g2", booking_id: "other", email: null, is_minor: false } }),
    );
    const res = await POST(
      new NextRequest("http://localhost/api/stay/b1/guests/g2/resend?token=ok", {
        method: "POST",
      }),
      { params: Promise.resolve({ bookingId: "b1", guestId: "g2" }) },
    );
    expect(res.status).toBe(404);
  });

  it("returns 400 for minor", async () => {
    vi.mocked(validateGuideToken).mockReturnValue(true);
    vi.mocked(createAdminClient).mockReturnValue(
      admin({ guest: { id: "g2", booking_id: "b1", email: null, is_minor: true } }),
    );
    const res = await POST(
      new NextRequest("http://localhost/api/stay/b1/guests/g2/resend?token=ok", {
        method: "POST",
      }),
      { params: Promise.resolve({ bookingId: "b1", guestId: "g2" }) },
    );
    expect(res.status).toBe(400);
  });
});
