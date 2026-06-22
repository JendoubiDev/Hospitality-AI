import { describe, it, expect, vi, beforeEach } from "vitest";
import { NextRequest } from "next/server";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/database.types";

vi.mock("@/lib/booking-guests/token", () => ({
  validateBookingGuestToken: vi.fn(),
}));
vi.mock("@/lib/supabase/admin", () => ({ createAdminClient: vi.fn() }));
vi.mock("@/lib/rate-limit", () => ({
  rateLimit: vi.fn().mockResolvedValue({ success: true }),
  isE2ERateLimitBypass: () => false,
}));
vi.mock("@/lib/checkin/release-access", () => ({
  releaseAccessCodeIfReady: vi.fn().mockResolvedValue({ released: false }),
}));

import { GET, POST } from "../route";
import { validateBookingGuestToken } from "@/lib/booking-guests/token";
import { createAdminClient } from "@/lib/supabase/admin";

beforeEach(() => vi.clearAllMocks());

/* ──────────────────────────────────────────────────────────────────────────────
 * Mock builder
 * ────────────────────────────────────────────────────────────────────────────── */

type GuestRowGet = {
  id: string;
  full_name: string | null;
  ai_verification_status: string | null;
  document_id: string | null;
  doc_upload_token_expires_at: string | null;
  bookings: { rooms: { properties: { name: string } } } | null;
};

type GuestRowPost = {
  id: string;
  full_name: string | null;
  email: string | null;
  doc_upload_token_expires_at: string | null;
  booking_id: string;
  document_id: string | null;
  ai_verification_status: string | null;
  face_verified: boolean | null;
};

interface BuiltMocks {
  client: SupabaseClient<Database>;
  updateMock: ReturnType<typeof vi.fn>;
  updateEqMock: ReturnType<typeof vi.fn>;
  updateIsMock: ReturnType<typeof vi.fn>;
  countMaybeSingleMock: ReturnType<typeof vi.fn>;
}

function admin({
  getGuest = null as GuestRowGet | null,
  postGuest = null as GuestRowPost | null,
  remainingCount = 0,
}: {
  getGuest?: GuestRowGet | null;
  postGuest?: GuestRowPost | null;
  remainingCount?: number;
} = {}): BuiltMocks {
  // .update(...).eq(...).is(...)  — used by GET (idempotent link_opened_at)
  // .update(...).eq(...)         — used by POST (final write)
  const updateIsMock = vi.fn().mockResolvedValue({ data: null, error: null });
  const updateEqMock = vi.fn().mockImplementation(() => ({
    is: updateIsMock,
    // POST .update(...).eq() awaits this — return a thenable-like resolved value
    then: (resolve: (v: { data: null; error: null }) => unknown) =>
      resolve({ data: null, error: null }),
  }));
  const updateMock = vi.fn().mockReturnValue({ eq: updateEqMock });

  // remaining count query uses select(..., {head:true}).eq().eq().is().neq()
  const countMaybeSingleMock = vi
    .fn()
    .mockResolvedValue({ count: remainingCount, error: null });

  // Calls counter to know which select() call we're on (GET / POST guest fetch
  // vs the POST "remaining unfinished companions" count).
  let bookingGuestsSelectCallIndex = 0;

  const client = {
    from: vi.fn().mockImplementation((table: string) => {
      if (table !== "booking_guests") return {};
      bookingGuestsSelectCallIndex += 1;
      // The 1st select() call in any handler is the guest fetch.
      // The 2nd select() in POST is the "remaining" count query.
      if (bookingGuestsSelectCallIndex === 1) {
        // Fetch by token
        return {
          select: vi.fn().mockReturnThis(),
          eq: vi.fn().mockReturnThis(),
          maybeSingle: vi
            .fn()
            .mockResolvedValue({ data: getGuest ?? postGuest, error: null }),
          update: updateMock,
        };
      }
      // Subsequent calls: the count query OR the update().eq().is() chain.
      return {
        select: vi.fn().mockReturnThis(),
        eq: vi.fn().mockReturnThis(),
        is: vi.fn().mockReturnThis(),
        neq: countMaybeSingleMock,
        update: updateMock,
      };
    }),
  } as unknown as SupabaseClient<Database>;

  return { client, updateMock, updateEqMock, updateIsMock, countMaybeSingleMock };
}

/* ──────────────────────────────────────────────────────────────────────────────
 * GET tests — link_opened_at idempotent write
 * ────────────────────────────────────────────────────────────────────────────── */

function getReq(token = "tok") {
  return new NextRequest(`http://localhost/api/guest-doc/${token}`);
}

const BASE_GET_GUEST: GuestRowGet = {
  id: "guest-1",
  full_name: "Maria Rossi",
  ai_verification_status: "pending",
  document_id: null,
  doc_upload_token_expires_at: null,
  bookings: { rooms: { properties: { name: "Casa Galati" } } },
};

describe("GET /api/guest-doc/[token]", () => {
  it("returns 401 when token validation fails", async () => {
    vi.mocked(validateBookingGuestToken).mockReturnValue(false);
    const { client } = admin({ getGuest: BASE_GET_GUEST });
    vi.mocked(createAdminClient).mockReturnValue(client);
    const res = await GET(getReq(), { params: Promise.resolve({ token: "tok" }) });
    expect(res.status).toBe(401);
  });

  it("stamps link_opened_at on first successful load (idempotent .is(null) guard)", async () => {
    vi.mocked(validateBookingGuestToken).mockReturnValue(true);
    const { client, updateMock, updateEqMock, updateIsMock } = admin({
      getGuest: BASE_GET_GUEST,
    });
    vi.mocked(createAdminClient).mockReturnValue(client);

    const res = await GET(getReq(), { params: Promise.resolve({ token: "tok" }) });
    expect(res.status).toBe(200);

    // .update({ link_opened_at: <iso> })
    expect(updateMock).toHaveBeenCalledWith(
      expect.objectContaining({ link_opened_at: expect.any(String) }),
    );
    // .eq("id", guestId)
    expect(updateEqMock).toHaveBeenCalledWith("id", "guest-1");
    // .is("link_opened_at", null)  — the idempotency guard
    expect(updateIsMock).toHaveBeenCalledWith("link_opened_at", null);
  });

  it("returns 410 when token expired (and does NOT stamp link_opened_at)", async () => {
    vi.mocked(validateBookingGuestToken).mockReturnValue(true);
    const expired: GuestRowGet = {
      ...BASE_GET_GUEST,
      doc_upload_token_expires_at: new Date(Date.now() - 1000).toISOString(),
    };
    const { client, updateMock } = admin({ getGuest: expired });
    vi.mocked(createAdminClient).mockReturnValue(client);

    const res = await GET(getReq(), { params: Promise.resolve({ token: "tok" }) });
    expect(res.status).toBe(410);
    expect(updateMock).not.toHaveBeenCalled();
  });
});

/* ──────────────────────────────────────────────────────────────────────────────
 * POST tests — submitted_by = 'self' on successful submit
 * ────────────────────────────────────────────────────────────────────────────── */

function postReq(body: unknown = { consent: true }, token = "tok") {
  return new NextRequest(`http://localhost/api/guest-doc/${token}`, {
    method: "POST",
    body: JSON.stringify(body),
  });
}

const BASE_POST_GUEST: GuestRowPost = {
  id: "guest-1",
  full_name: "Maria Rossi",
  email: "m@example.com",
  doc_upload_token_expires_at: null,
  booking_id: "booking-1",
  // /extract has already run and stored the document_id + face verdict
  document_id: "doc-abc",
  ai_verification_status: "pending",
  face_verified: true,
};

describe("POST /api/guest-doc/[token]", () => {
  it("returns 401 on invalid token", async () => {
    vi.mocked(validateBookingGuestToken).mockReturnValue(false);
    const { client } = admin({ postGuest: BASE_POST_GUEST });
    vi.mocked(createAdminClient).mockReturnValue(client);
    const res = await POST(postReq(), { params: Promise.resolve({ token: "tok" }) });
    expect(res.status).toBe(401);
  });

  it("returns 400 when consent is missing", async () => {
    vi.mocked(validateBookingGuestToken).mockReturnValue(true);
    const { client } = admin({ postGuest: BASE_POST_GUEST });
    vi.mocked(createAdminClient).mockReturnValue(client);
    const res = await POST(postReq({ consent: false }), {
      params: Promise.resolve({ token: "tok" }),
    });
    expect(res.status).toBe(400);
  });

  it("writes submitted_by='self' + consent_given_at + verified status when face_verified=true", async () => {
    vi.mocked(validateBookingGuestToken).mockReturnValue(true);
    const { client, updateMock } = admin({ postGuest: BASE_POST_GUEST });
    vi.mocked(createAdminClient).mockReturnValue(client);

    const res = await POST(postReq(), { params: Promise.resolve({ token: "tok" }) });
    expect(res.status).toBe(200);

    expect(updateMock).toHaveBeenCalledWith(
      expect.objectContaining({
        submitted_by: "self",
        consent_given_at: expect.any(String),
        ai_verification_status: "verified",
      }),
    );
  });

  it("writes submitted_by='self' even when face verdict routes to manual_review", async () => {
    vi.mocked(validateBookingGuestToken).mockReturnValue(true);
    const { client, updateMock } = admin({
      postGuest: { ...BASE_POST_GUEST, face_verified: false },
    });
    vi.mocked(createAdminClient).mockReturnValue(client);

    const res = await POST(postReq(), { params: Promise.resolve({ token: "tok" }) });
    expect(res.status).toBe(200);

    expect(updateMock).toHaveBeenCalledWith(
      expect.objectContaining({
        submitted_by: "self",
        ai_verification_status: "manual_review",
      }),
    );
  });
});
