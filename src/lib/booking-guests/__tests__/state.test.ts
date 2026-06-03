import { describe, it, expect, vi } from "vitest";
import { deriveGuestState, isBookingFullyReady, type GuestStateInput } from "../state";

function row(overrides: Partial<GuestStateInput> = {}): GuestStateInput {
  return {
    doc_upload_token: null,
    link_opened_at: null,
    document_id: null,
    submitted_by: null,
    is_minor: false,
    ...overrides,
  };
}

describe("deriveGuestState", () => {
  it("returns 'pending' for a freshly created placeholder", () => {
    expect(deriveGuestState(row())).toBe("pending");
  });

  it("returns 'link_sent' when token is set but link never opened", () => {
    expect(deriveGuestState(row({ doc_upload_token: "tok" }))).toBe("link_sent");
  });

  it("returns 'opened' when link_opened_at is set but no document", () => {
    expect(
      deriveGuestState(
        row({ doc_upload_token: "tok", link_opened_at: "2026-06-02T10:00:00Z" }),
      ),
    ).toBe("opened");
  });

  it("returns 'self_done' when companion submitted via mini-wizard", () => {
    expect(deriveGuestState(row({ submitted_by: "self" }))).toBe("self_done");
  });

  it("returns 'manual_done' when booker submitted via Compila io", () => {
    expect(deriveGuestState(row({ submitted_by: "booker" }))).toBe("manual_done");
  });

  it("returns 'minor_done' when booker submitted for a minor", () => {
    expect(deriveGuestState(row({ submitted_by: "booker_minor", is_minor: true }))).toBe(
      "minor_done",
    );
  });
});

function admin(rows: Array<{ doc_upload_token: string | null; link_opened_at: string | null; document_id: string | null; submitted_by: string | null; is_minor: boolean }>) {
  return {
    from: vi.fn().mockReturnValue({
      select: vi.fn().mockReturnThis(),
      eq: vi.fn().mockResolvedValue({ data: rows, error: null }),
    }),
  } as unknown as Parameters<typeof isBookingFullyReady>[0];
}

describe("isBookingFullyReady", () => {
  it("returns false when no guests", async () => {
    expect(await isBookingFullyReady(admin([]), "b1")).toBe(false);
  });

  it("returns true when all guests are in *_done state", async () => {
    const result = await isBookingFullyReady(
      admin([
        { doc_upload_token: null, link_opened_at: null, document_id: "d", submitted_by: "self", is_minor: false },
        { doc_upload_token: "tok", link_opened_at: null, document_id: null, submitted_by: "booker", is_minor: false },
      ]),
      "b1",
    );
    expect(result).toBe(true);
  });

  it("returns false when any guest is not done", async () => {
    const result = await isBookingFullyReady(
      admin([
        { doc_upload_token: null, link_opened_at: null, document_id: "d", submitted_by: "self", is_minor: false },
        { doc_upload_token: "tok", link_opened_at: null, document_id: null, submitted_by: null, is_minor: false },
      ]),
      "b1",
    );
    expect(result).toBe(false);
  });
});
