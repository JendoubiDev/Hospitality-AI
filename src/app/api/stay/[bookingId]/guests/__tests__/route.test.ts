import { describe, it, expect, vi, beforeEach } from "vitest";
import { NextRequest } from "next/server";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/database.types";

vi.mock("@/lib/guide-token", () => ({ validateGuideToken: vi.fn() }));
vi.mock("@/lib/supabase/admin", () => ({ createAdminClient: vi.fn() }));
vi.mock("@/lib/rate-limit", () => ({
  rateLimit: vi.fn().mockResolvedValue({ success: true }),
}));
vi.mock("@/lib/booking-guests/placeholders", () => ({
  ensureCompanionPlaceholders: vi.fn().mockResolvedValue(undefined),
}));

import { GET } from "../route";
import { validateGuideToken } from "@/lib/guide-token";
import { createAdminClient } from "@/lib/supabase/admin";

beforeEach(() => vi.clearAllMocks());

type GuestRow = {
  id: string;
  full_name: string;
  is_minor: boolean;
  email: string | null;
  doc_upload_token: string | null;
  doc_upload_token_expires_at: string | null;
  link_opened_at: string | null;
  document_id: string | null;
  submitted_by: string | null;
  face_match_score: number | null;
  liveness_score: number | null;
  consent_given_at: string | null;
};

function admin({
  booking = { id: "b1", adults: 2, guest_id: "g-booker" },
  guests = [] as GuestRow[],
}: {
  booking?: { id: string; adults: number; guest_id: string | null };
  guests?: GuestRow[];
} = {}): SupabaseClient<Database> {
  return {
    from: vi.fn().mockImplementation((table: string) => {
      if (table === "bookings") {
        return {
          select: vi.fn().mockReturnThis(),
          eq: vi.fn().mockReturnThis(),
          maybeSingle: vi.fn().mockResolvedValue({ data: booking, error: null }),
        };
      }
      if (table === "booking_guests") {
        return {
          select: vi.fn().mockReturnThis(),
          eq: vi.fn().mockReturnThis(),
          order: vi.fn().mockResolvedValue({ data: guests, error: null }),
        };
      }
      return {};
    }),
  } as unknown as SupabaseClient<Database>;
}

function req(bookingId = "b1", token = "tok") {
  return new NextRequest(
    `http://localhost/api/stay/${bookingId}/guests?token=${token}`,
  );
}

describe("GET /api/stay/[bookingId]/guests", () => {
  it("returns 401 when token validation fails", async () => {
    vi.mocked(validateGuideToken).mockReturnValue(false);
    const res = await GET(req(), { params: Promise.resolve({ bookingId: "b1" }) });
    expect(res.status).toBe(401);
  });

  it("returns booker + companions with derived state", async () => {
    vi.mocked(validateGuideToken).mockReturnValue(true);
    vi.mocked(createAdminClient).mockReturnValue(
      admin({
        guests: [
          {
            id: "guest-booker",
            full_name: "Giuseppe Galati",
            is_minor: false,
            email: null,
            doc_upload_token: null,
            doc_upload_token_expires_at: null,
            link_opened_at: null,
            document_id: "doc-1",
            submitted_by: "self",
            face_match_score: 0.92,
            liveness_score: null,
            consent_given_at: "2026-06-02T15:00:00Z",
          },
          {
            id: "guest-companion",
            full_name: "Guest 2",
            is_minor: false,
            email: null,
            doc_upload_token: "tok-companion",
            doc_upload_token_expires_at: "2026-06-16T00:00:00Z",
            link_opened_at: null,
            document_id: null,
            submitted_by: null,
            face_match_score: null,
            liveness_score: null,
            consent_given_at: null,
          },
        ],
      }),
    );
    const res = await GET(req(), { params: Promise.resolve({ bookingId: "b1" }) });
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.booker.state).toBe("self_done");
    expect(body.companions).toHaveLength(1);
    expect(body.companions[0].state).toBe("link_sent");
    expect(body.companions[0].link).toContain("/guest-doc/tok-companion");
    expect(body.allComplete).toBe(false);
  });

  it("returns allComplete=true when every row is terminal", async () => {
    vi.mocked(validateGuideToken).mockReturnValue(true);
    vi.mocked(createAdminClient).mockReturnValue(
      admin({
        booking: { id: "b1", adults: 2, guest_id: "g-booker" },
        guests: [
          {
            id: "g1",
            full_name: "Booker",
            is_minor: false,
            email: null,
            doc_upload_token: null,
            doc_upload_token_expires_at: null,
            link_opened_at: null,
            document_id: "d1",
            submitted_by: "self",
            face_match_score: 0.9,
            liveness_score: null,
            consent_given_at: "2026-06-02T15:00:00Z",
          },
          {
            id: "g2",
            full_name: "Adulto 2",
            is_minor: false,
            email: null,
            doc_upload_token: "tok2",
            doc_upload_token_expires_at: "2026-06-16T00:00:00Z",
            link_opened_at: "2026-06-02T16:00:00Z",
            document_id: "d2",
            submitted_by: "self",
            face_match_score: 0.85,
            liveness_score: null,
            consent_given_at: "2026-06-02T16:30:00Z",
          },
        ],
      }),
    );
    const res = await GET(req(), { params: Promise.resolve({ bookingId: "b1" }) });
    const body = await res.json();
    expect(body.allComplete).toBe(true);
  });
});
