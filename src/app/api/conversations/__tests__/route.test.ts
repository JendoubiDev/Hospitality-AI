import { describe, expect, it, vi, beforeEach } from "vitest";
import { NextRequest } from "next/server";

const propertyId = "33333333-3333-4333-8333-333333333333";
const guestId = "44444444-4444-4444-8444-444444444444";
const bookingId = "55555555-5555-4555-8555-555555555555";

let messagesResult: { data: unknown[] | null; error: unknown };
let insertedPayload: Record<string, unknown> | null;
let updatedPayload: Record<string, unknown> | null;
let orderColumn: string | null;

vi.mock("@/lib/supabase/auth-guard", () => ({
  requireAuth: vi.fn(() =>
    Promise.resolve({
      error: null,
      user: { id: "user_1" },
      supabase: makeClient(),
    })
  ),
}));

vi.mock("@/lib/supabase/get-property-id", () => ({
  getPropertyId: vi.fn(() => Promise.resolve(propertyId)),
}));

vi.mock("@/lib/translation", () => ({
  detectLanguage: vi.fn(() => Promise.resolve("en")),
  ensureTranslationsForLocale: vi.fn(() => Promise.resolve()),
  isLocale: (v: unknown) => typeof v === "string" && ["en", "it", "de", "fr"].includes(v),
}));

function makeClient() {
  return {
    from: (table: string) => makeBuilder(table),
  };
}

function makeBuilder(table: string) {
  const builder: Record<string, unknown> = {
    select: () => builder,
    eq: () => builder,
    limit: () => Promise.resolve({ data: [{ id: "booking_1" }], error: null }),
    order: (column: string) => {
      orderColumn = column;
      return Promise.resolve(messagesResult);
    },
    insert: (payload: Record<string, unknown>) => {
      insertedPayload = payload;
      return builder;
    },
    update: (payload: Record<string, unknown>) => {
      updatedPayload = payload;
      return builder;
    },
    single: () => Promise.resolve({ data: { id: "msg_manager" }, error: null }),
    then: (onFulfilled: (value: unknown) => unknown) => {
      if (table === "bookings") {
        return Promise.resolve({ data: [{ id: bookingId }], error: null }).then(onFulfilled);
      }
      return Promise.resolve({ data: null, error: null }).then(onFulfilled);
    },
  };
  return builder;
}

const { GET, POST, PATCH } = await import("../route");

beforeEach(() => {
  orderColumn = null;
  insertedPayload = null;
  updatedPayload = null;
  messagesResult = {
    data: [
      {
        id: "msg_guest",
        guest_id: guestId,
        booking_id: bookingId,
        property_id: propertyId,
        sender: "guest",
        content: "What time is check-in?",
        channel: "web",
        read: false,
        created_at: new Date().toISOString(),
        guests: { name: "Nadia Guest" },
        bookings: { booking_ref: "CS-123" },
      },
    ],
    error: null,
  };
});

function req(body: Record<string, unknown>) {
  return new NextRequest("http://localhost/api/conversations", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
}

function getReq(qs = "") {
  return new NextRequest(`http://localhost/api/conversations${qs}`);
}

describe("/api/conversations", () => {
  it("builds inbox conversations from sender and created_at", async () => {
    const res = await GET(getReq());

    expect(res.status).toBe(200);
    expect(orderColumn).toBe("created_at");
    expect(await res.json()).toMatchObject([
      {
        id: guestId,
        booking_id: bookingId,
        guest_name: "Nadia Guest",
        preview: "What time is check-in?",
        unread: true,
        unread_count: 1,
        booking_ref: "CS-123",
        messages: [{ id: "msg_guest", role: "guest", text: "What time is check-in?" }],
      },
    ]);
  });

  it("sends manager replies using the current messages schema", async () => {
    const res = await POST(
      req({
        guest_id: guestId,
        booking_id: bookingId,
        content: "Check-in is at 15:00",
        channel: "web",
      })
    );

    expect(res.status).toBe(200);
    expect(insertedPayload).toMatchObject({
      guest_id: guestId,
      booking_id: bookingId,
      property_id: propertyId,
      sender: "manager",
      content: "Check-in is at 15:00",
      read: true,
    });
    expect(insertedPayload).not.toHaveProperty("direction");
    expect(insertedPayload).not.toHaveProperty("sent_at");
  });

  it("marks guest-authored unread messages as read", async () => {
    const res = await PATCH(req({ guest_id: guestId }));

    expect(res.status).toBe(200);
    expect(updatedPayload).toEqual({ read: true });
  });
});
