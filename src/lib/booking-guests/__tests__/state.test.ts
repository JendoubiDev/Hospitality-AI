import { describe, it, expect } from "vitest";
import { deriveGuestState, type GuestStateInput } from "../state";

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
