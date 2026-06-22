import { describe, it, expect, vi, beforeEach } from "vitest";

// #315: findOrCreateGuest must normalize the email to lowercase on both the
// existence check and the insert, so a guest is never split across case
// variants (Mario@Example.com vs mario@example.com).

const selectEqMock = vi.fn();
const insertMock = vi.fn();
const updateEqMock = vi.fn();

vi.mock("@/lib/supabase/admin", () => ({
  createAdminClient: () => ({
    from: () => ({
      // .select("...").eq("email", X).single()
      select: () => ({
        eq: (_col: string, val: string) => {
          selectEqMock(val);
          return { single: () => Promise.resolve({ data: null }) };
        },
      }),
      // .insert({...}).select().single()
      insert: (row: Record<string, unknown>) => {
        insertMock(row);
        return { select: () => ({ single: () => Promise.resolve({ data: { id: "g1", ...row } }) }) };
      },
      // .update({...}).eq("id", X).select().single()  (existing-guest branch)
      update: () => ({
        eq: (_c: string, v: string) => {
          updateEqMock(v);
          return { select: () => ({ single: () => Promise.resolve({ data: { id: v } }) }) };
        },
      }),
    }),
  }),
}));

const { findOrCreateGuest } = await import("../guests");

beforeEach(() => {
  selectEqMock.mockClear();
  insertMock.mockClear();
  updateEqMock.mockClear();
});

describe("findOrCreateGuest — email normalization (#315)", () => {
  it("lowercases the email when matching and inserting a new guest", async () => {
    await findOrCreateGuest({ name: "Mario", email: "  Mario@Example.COM ", phone: "+39 333" });
    // Matched by lowercased+trimmed email…
    expect(selectEqMock).toHaveBeenCalledWith("mario@example.com");
    // …and the inserted row stores the lowercased email.
    expect(insertMock).toHaveBeenCalledWith(
      expect.objectContaining({ email: "mario@example.com" }),
    );
  });
});
