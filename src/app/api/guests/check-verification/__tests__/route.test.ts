import { describe, it, expect, vi, beforeEach } from "vitest";
import { NextRequest } from "next/server";

// #313: check-verification must only report phone_verified=true when the
// SUBMITTED phone matches the stored, previously-verified one. A returning
// guest who changes their number must NOT short-circuit the OTP.

vi.mock("@/lib/rate-limit", () => ({
  rateLimit: vi.fn().mockResolvedValue({ success: true }),
  isE2ERateLimitBypass: () => false,
}));

let guestRow: { phone_verified: boolean; phone: string | null } | null;
vi.mock("@/lib/supabase/admin", () => ({
  createAdminClient: () => ({
    from: () => ({
      select: () => ({ eq: () => ({ maybeSingle: () => Promise.resolve({ data: guestRow }) }) }),
    }),
  }),
}));

const { GET } = await import("../route");

function get(params: Record<string, string>) {
  const qs = new URLSearchParams(params).toString();
  return GET(new NextRequest(`http://localhost/api/guests/check-verification?${qs}`));
}

beforeEach(() => {
  guestRow = { phone_verified: true, phone: "+39 333 1234567" };
});

describe("GET /api/guests/check-verification — phone match (#313)", () => {
  it("verified=true when the submitted phone matches the stored verified one", async () => {
    const res = await get({ email: "m@x.it", phone: "+39 333 1234567" });
    expect(await res.json()).toEqual({ phone_verified: true });
  });

  it("verified=true ignoring formatting differences (digits only)", async () => {
    const res = await get({ email: "m@x.it", phone: "00393331234567".replace("0039", "+39 ") });
    expect(await res.json()).toEqual({ phone_verified: true });
  });

  it("verified=FALSE when the submitted phone differs (returning guest, new number)", async () => {
    const res = await get({ email: "m@x.it", phone: "+39 333 9999999" });
    expect(await res.json()).toEqual({ phone_verified: false });
  });

  it("verified=false when the stored row was never verified, even if the phone matches", async () => {
    guestRow = { phone_verified: false, phone: "+39 333 1234567" };
    const res = await get({ email: "m@x.it", phone: "+39 333 1234567" });
    expect(await res.json()).toEqual({ phone_verified: false });
  });

  it("falls back to the email-only flag when no phone is supplied (legacy callers)", async () => {
    const res = await get({ email: "m@x.it" });
    expect(await res.json()).toEqual({ phone_verified: true });
  });
});
