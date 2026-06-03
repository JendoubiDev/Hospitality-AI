import { describe, it, expect, vi, beforeEach } from "vitest";
import { NextRequest } from "next/server";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/database.types";

vi.mock("@/lib/guide-token", () => ({ validateGuideToken: vi.fn() }));
vi.mock("@/lib/supabase/admin", () => ({ createAdminClient: vi.fn() }));

import { POST } from "../route";
import { validateGuideToken } from "@/lib/guide-token";
import { createAdminClient } from "@/lib/supabase/admin";

beforeEach(() => vi.clearAllMocks());

function admin({
  guest = {
    id: "g2",
    booking_id: "b1",
    is_minor: false,
    submitted_by: null,
  },
  updateErr = null as { message: string } | null,
}: {
  guest?: {
    id: string;
    booking_id: string;
    is_minor: boolean;
    submitted_by: string | null;
  } | null;
  updateErr?: { message: string } | null;
} = {}): SupabaseClient<Database> {
  const updateMock = vi
    .fn()
    .mockReturnValue({
      eq: vi.fn().mockResolvedValue({ data: null, error: updateErr }),
    });
  const insertMock = vi.fn().mockResolvedValue({ data: null, error: null });
  return {
    from: vi.fn().mockImplementation((table: string) => {
      if (table === "booking_guests") {
        return {
          select: vi.fn().mockReturnThis(),
          eq: vi.fn().mockReturnThis(),
          maybeSingle: vi.fn().mockResolvedValue({ data: guest, error: null }),
          update: updateMock,
        };
      }
      if (table === "audit_logs") {
        return { insert: insertMock };
      }
      return {};
    }),
  } as unknown as SupabaseClient<Database>;
}

function req(body: unknown, token = "tok") {
  return new NextRequest(
    `http://localhost/api/stay/b1/guests/g2/fill?token=${token}`,
    { method: "POST", body: JSON.stringify(body) },
  );
}

const VALID_GUEST = {
  firstName: "Maria",
  lastName: "Rossi",
  birthDate: "1990-01-01",
  nationality: "IT",
  sex: "F",
  birthPlaceCountry: "IT",
  residenceCountry: "IT",
  docType: "passport",
  docNumber: "AB1234567",
  docIssuingCountry: "IT",
};

describe("POST /api/stay/[bookingId]/guests/[guestId]/fill", () => {
  it("returns 401 on bad token", async () => {
    vi.mocked(validateGuideToken).mockReturnValue(false);
    const res = await POST(
      req({ guest: VALID_GUEST, disclaimerAccepted: true }),
      { params: Promise.resolve({ bookingId: "b1", guestId: "g2" }) },
    );
    expect(res.status).toBe(401);
  });

  it("returns 400 when adult fill is missing disclaimer", async () => {
    vi.mocked(validateGuideToken).mockReturnValue(true);
    vi.mocked(createAdminClient).mockReturnValue(admin());
    const res = await POST(
      req({ guest: VALID_GUEST }),
      { params: Promise.resolve({ bookingId: "b1", guestId: "g2" }) },
    );
    expect(res.status).toBe(400);
  });

  it("allows re-submit (edit flow) when guest was already submitted", async () => {
    vi.mocked(validateGuideToken).mockReturnValue(true);
    vi.mocked(createAdminClient).mockReturnValue(
      admin({ guest: { id: "g2", booking_id: "b1", is_minor: false, submitted_by: "self" } }),
    );
    const res = await POST(
      req({ guest: VALID_GUEST, disclaimerAccepted: true }),
      { params: Promise.resolve({ bookingId: "b1", guestId: "g2" }) },
    );
    expect(res.status).toBe(200);
  });

  it("fills an adult with disclaimer; writes audit + manual_consent_at", async () => {
    vi.mocked(validateGuideToken).mockReturnValue(true);
    const a = admin();
    vi.mocked(createAdminClient).mockReturnValue(a);
    const res = await POST(
      req({ guest: VALID_GUEST, disclaimerAccepted: true }),
      { params: Promise.resolve({ bookingId: "b1", guestId: "g2" }) },
    );
    expect(res.status).toBe(200);
    expect(a.from).toHaveBeenCalledWith("audit_logs");
  });

  it("fills a minor without requiring disclaimer", async () => {
    vi.mocked(validateGuideToken).mockReturnValue(true);
    vi.mocked(createAdminClient).mockReturnValue(
      admin({ guest: { id: "g3", booking_id: "b1", is_minor: true, submitted_by: null } }),
    );
    const res = await POST(
      req({
        guest: { ...VALID_GUEST, docType: undefined, docNumber: undefined, docIssuingCountry: undefined },
      }),
      { params: Promise.resolve({ bookingId: "b1", guestId: "g3" }) },
    );
    expect(res.status).toBe(200);
  });
});
