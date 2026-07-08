import { describe, it, expect, vi, beforeEach } from "vitest";
import { NextRequest } from "next/server";

// ── configurable state ──────────────────────────────────────────────────────

// "guests" import type (B-4)
let existingGuest: { id: string } | null = null;
let ownedLink: { id: string } | null = null;
const guestUpdates: Array<{ id: unknown }> = [];
const guestInserts: Array<Record<string, unknown>> = [];

// "bookings" import type (B·N-3)
let bookingGuest: { id: string } | null = null;
let foreignLink: { id: string } | null = null;
let duplicateBookingRef = false;
const bookingInserts: Array<Record<string, unknown>> = [];
const roomsFixture = [{ id: "room-1", name: "Deluxe" }];

vi.mock("@/lib/rate-limit", () => ({ rateLimit: () => Promise.resolve({ success: true }) }));
vi.mock("@/lib/supabase/auth-guard", () => ({
  requireAuth: () => Promise.resolve({ user: { id: "owner-1" }, error: null }),
}));
vi.mock("@/lib/supabase/get-property-id", () => ({
  getPropertyId: () => Promise.resolve("prop-1"),
  getOwnedPropertyIds: () => Promise.resolve(["prop-1"]),
}));

vi.mock("@/lib/supabase/admin", () => ({
  createAdminClient: () => ({
    from: (table: string) => {
      if (table === "guests") {
        return {
          // "guests" import branch (B-4): existing-check uses maybeSingle().
          // "bookings" import branch (B·N-3): guest lookup uses single().
          select: () => ({
            eq: () => ({
              maybeSingle: () => Promise.resolve({ data: existingGuest }),
              single: () => Promise.resolve({ data: bookingGuest }),
            }),
          }),
          update: () => ({
            eq: (_c: string, id: unknown) => {
              guestUpdates.push({ id });
              return Promise.resolve({ error: null });
            },
          }),
          insert: (row: Record<string, unknown>) => {
            guestInserts.push(row);
            return Promise.resolve({ error: null });
          },
        };
      }
      if (table === "bookings") {
        // Distinguish three call shapes by tracking which filter methods ran:
        //  - guests-branch ownedLink: .eq(guest_id).in(...).limit().maybeSingle()
        //  - bookings-branch foreignLink: .eq(guest_id).not(...).limit().maybeSingle()
        //  - bookings-branch dup-ref check: .eq(booking_ref).single()
        function builder(): Record<string, unknown> {
          return {
            eq: () => builder(),
            in: () => ({
              limit: () => ({ maybeSingle: () => Promise.resolve({ data: ownedLink }) }),
            }),
            not: () => ({
              limit: () => ({ maybeSingle: () => Promise.resolve({ data: foreignLink }) }),
            }),
            single: () =>
              Promise.resolve({ data: duplicateBookingRef ? { id: "dup" } : null }),
          };
        }
        return {
          select: () => builder(),
          insert: (row: Record<string, unknown>) => {
            bookingInserts.push(row);
            return Promise.resolve({ error: null });
          },
        };
      }
      if (table === "rooms") {
        return {
          select: () => ({
            eq: () => Promise.resolve({ data: roomsFixture }),
          }),
        };
      }
      return {};
    },
  }),
}));

const { POST } = await import("../route");

function req(rows: Array<Record<string, string>>) {
  return new NextRequest("http://localhost/api/import", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      type: "guests",
      rows,
      mapping: { name: "name", email: "email", phone: "phone", language: "language", notes: "notes" },
    }),
  });
}

function bookingsReq(rows: Array<Record<string, string>>) {
  return new NextRequest("http://localhost/api/import", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      type: "bookings",
      rows,
      mapping: {
        guest_email: "guest_email",
        room_name: "room_name",
        check_in: "check_in",
        check_out: "check_out",
        status: "status",
        total: "total",
        booking_ref: "booking_ref",
      },
    }),
  });
}

beforeEach(() => {
  existingGuest = null;
  ownedLink = null;
  guestUpdates.length = 0;
  guestInserts.length = 0;
  bookingGuest = null;
  foreignLink = null;
  duplicateBookingRef = false;
  bookingInserts.length = 0;
});

describe("POST /api/import guests (B-4 tenant scope)", () => {
  it("inserts a brand-new guest (email not present)", async () => {
    existingGuest = null;
    const res = await POST(req([{ name: "Ada", email: "ada@x.io" }]));
    const body = await res.json();
    expect(body.imported).toBe(1);
    expect(guestInserts).toHaveLength(1);
    expect(guestUpdates).toHaveLength(0);
  });

  it("updates an existing guest that IS linked to the importing owner", async () => {
    existingGuest = { id: "g1" };
    ownedLink = { id: "b1" }; // has a booking at an owned property
    const res = await POST(req([{ name: "Ada New", email: "ada@x.io" }]));
    const body = await res.json();
    expect(body.updated).toBe(1);
    expect(guestUpdates).toEqual([{ id: "g1" }]);
  });

  it("does NOT overwrite an existing guest that is NOT the owner's (cross-tenant)", async () => {
    existingGuest = { id: "g1" };
    ownedLink = null; // no booking at any owned property → belongs to another account
    const res = await POST(req([{ name: "Hijack", email: "victim@x.io" }]));
    const body = await res.json();
    expect(body.skipped).toBe(1);
    expect(body.updated).toBe(0);
    expect(guestUpdates).toHaveLength(0); // the row was left untouched
  });
});

describe("POST /api/import bookings (B·N-3 tenant scope)", () => {
  const row = {
    guest_email: "guest@x.io",
    room_name: "Deluxe",
    check_in: "2026-08-01",
    check_out: "2026-08-05",
    status: "confirmed",
    total: "400",
    booking_ref: "",
  };

  it("links the booking when the guest has no bookings anywhere yet (brand new)", async () => {
    bookingGuest = { id: "g1" };
    foreignLink = null;
    const res = await POST(bookingsReq([row]));
    const body = await res.json();
    expect(body.imported).toBe(1);
    expect(bookingInserts).toHaveLength(1);
    expect(bookingInserts[0]).toMatchObject({ guest_id: "g1" });
  });

  it("links the booking when the guest's existing bookings are all at the importing owner's own properties", async () => {
    bookingGuest = { id: "g1" };
    foreignLink = null; // no booking outside ownedIds
    const res = await POST(bookingsReq([row]));
    const body = await res.json();
    expect(body.imported).toBe(1);
    expect(bookingInserts).toHaveLength(1);
  });

  it("refuses to link the booking when the guest has a booking at another tenant's property", async () => {
    bookingGuest = { id: "g1" };
    foreignLink = { id: "b-foreign" }; // booking exists outside ownedIds
    const res = await POST(bookingsReq([row]));
    const body = await res.json();
    expect(body.skipped).toBe(1);
    expect(body.imported).toBe(0);
    expect(bookingInserts).toHaveLength(0);
    expect(body.errors[0]).toContain("belongs to another account");
  });

  it("skips with an error when the guest email isn't found at all", async () => {
    bookingGuest = null;
    const res = await POST(bookingsReq([row]));
    const body = await res.json();
    expect(body.skipped).toBe(1);
    expect(bookingInserts).toHaveLength(0);
    expect(body.errors[0]).toContain("not found");
  });
});
