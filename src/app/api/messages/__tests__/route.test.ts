import { describe, it, expect, vi, beforeEach } from "vitest";
import { NextRequest, NextResponse } from "next/server";

const bookingId = "11111111-1111-4111-8111-111111111111";
const roomId = "22222222-2222-4222-8222-222222222222";
const propertyId = "33333333-3333-4333-8333-333333333333";
const guestId = "44444444-4444-4444-8444-444444444444";

let authResult: unknown;
let bookingResult: { data: unknown; error: unknown };
let roomResult: { data: unknown; error: unknown };
let messagesResult: { data: unknown; error: unknown };
let insertResult: { data: unknown; error: unknown };
let insertedPayload: Record<string, unknown> | null;

vi.mock("@/lib/supabase/auth-guard", () => ({
  requireAuth: vi.fn(() => Promise.resolve(authResult)),
}));

vi.mock("@/lib/supabase/get-property-id", () => ({
  getPropertyId: vi.fn(() => Promise.resolve(propertyId)),
}));

vi.mock("@/lib/supabase/api-client", () => ({
  createApiClient: vi.fn(() => Promise.resolve(makeClient("api"))),
}));

vi.mock("@/lib/supabase/admin", () => ({
  createAdminClient: vi.fn(() => makeClient("admin")),
}));

vi.mock("@/lib/translation", () => ({
  detectLanguage: vi.fn(() => Promise.resolve("en")),
  ensureTranslationsForLocale: vi.fn(() => Promise.resolve()),
  isLocale: (v: unknown) => typeof v === "string" && ["en", "it", "de", "fr"].includes(v),
}));

// C-1: the guest read path requires a signed guide token. Treat "valid-token"
// as the only acceptable value so we can assert both the happy path and 401.
vi.mock("@/lib/guide-token", () => ({
  validateGuideToken: vi.fn((_bookingId: string, token: string) => token === "valid-token"),
}));

function makeClient(kind: "api" | "admin") {
  return {
    from: (table: string) => makeBuilder(kind, table),
  };
}

function makeBuilder(kind: "api" | "admin", table: string) {
  const builder: Record<string, unknown> = {
    select: () => builder,
    eq: () => builder,
    order: () => builder,
    limit: () => Promise.resolve(messagesResult),
    maybeSingle: () => {
      if (kind !== "admin") throw new Error("Only admin maybeSingle is expected in these tests");
      if (table === "bookings") return Promise.resolve(bookingResult);
      if (table === "rooms") return Promise.resolve(roomResult);
      throw new Error(`Unexpected maybeSingle table: ${table}`);
    },
    insert: (payload: Record<string, unknown>) => {
      insertedPayload = payload;
      return builder;
    },
    single: () => Promise.resolve(insertResult),
  };
  return builder;
}

const { GET, POST } = await import("../route");

function anonAuth() {
  return {
    error: NextResponse.json({ error: "Unauthorized" }, { status: 401 }),
    supabase: null,
    user: null,
  };
}

function req(path: string, init?: ConstructorParameters<typeof NextRequest>[1]) {
  return new NextRequest(`http://localhost${path}`, init);
}

beforeEach(() => {
  authResult = anonAuth();
  bookingResult = { data: { id: bookingId, room_id: roomId, guest_id: guestId }, error: null };
  roomResult = { data: { property_id: propertyId }, error: null };
  messagesResult = {
    data: [{ id: "msg-1", booking_id: bookingId, property_id: propertyId, sender: "manager", content: "Hello" }],
    error: null,
  };
  insertResult = {
    data: { id: "msg-2", booking_id: bookingId, property_id: propertyId, guest_id: guestId, sender: "guest", content: "Hi" },
    error: null,
  };
  insertedPayload = null;
});

describe("/api/messages anonymous guest access", () => {
  it("loads a booking-scoped thread with a valid guide token (no guest auth)", async () => {
    const res = await GET(req(`/api/messages?bookingId=${bookingId}&token=valid-token`));

    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject(messagesResult.data as object[]);
  });

  it("rejects a booking-scoped read with no/invalid token (C-1)", async () => {
    const noToken = await GET(req(`/api/messages?bookingId=${bookingId}`));
    expect(noToken.status).toBe(401);

    const badToken = await GET(req(`/api/messages?bookingId=${bookingId}&token=nope`));
    expect(badToken.status).toBe(401);
  });

  it("loads a booking-scoped thread even when auth cookies are present", async () => {
    authResult = {
      error: null,
      user: { id: "manager_1" },
      supabase: makeClient("api"),
    };

    const res = await GET(req(`/api/messages?bookingId=${bookingId}&token=valid-token`));

    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject(messagesResult.data as object[]);
  });

  it("returns 404 for an unknown booking instead of leaking a database error", async () => {
    bookingResult = { data: null, error: null };

    const res = await GET(req(`/api/messages?bookingId=${bookingId}&token=valid-token`));

    expect(res.status).toBe(404);
    expect(await res.json()).toEqual({ error: "Invalid booking" });
  });

  it("derives property and guest from the booking before inserting", async () => {
    authResult = {
      error: null,
      user: { id: "manager_1" },
      supabase: makeClient("api"),
    };

    const res = await POST(req("/api/messages", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        bookingId,
        propertyId: "public-chat-widget",
        guestId: "browser-hint",
        sender: "manager",
        content: "Hi host",
        channel: "web",
      }),
    }));

    expect(res.status).toBe(200);
    expect(insertedPayload).toMatchObject({
      booking_id: bookingId,
      property_id: propertyId,
      guest_id: guestId,
      sender: "guest",
      content: "Hi host",
      channel: "web",
    });
  });

  it("D-7: persists with detected_lang=null (language detection is async, off the send path)", async () => {
    authResult = { error: null, user: { id: "manager_1" }, supabase: makeClient("api") };

    const res = await POST(req("/api/messages", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        bookingId,
        propertyId: "public-chat-widget",
        guestId: "browser-hint",
        sender: "manager",
        content: "Ciao host",
        channel: "web",
      }),
    }));

    expect(res.status).toBe(200);
    // The synchronous insert no longer waits on detectLanguage — it's null here
    // and backfilled via after(); the read path tolerates null.
    expect(insertedPayload).toMatchObject({ detected_lang: null });
  });
});
