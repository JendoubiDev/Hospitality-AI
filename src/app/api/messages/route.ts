import { NextRequest, NextResponse, after } from "next/server";
import { SupabaseClient } from "@supabase/supabase-js";
import { createAdminClient } from "@/lib/supabase/admin";
import { createApiClient } from "@/lib/supabase/api-client";
import { publicMessageSchema } from "@/lib/validations";
import { getPropertyId } from "@/lib/supabase/get-property-id";
import { dbErrorResponse } from "@/lib/api-error";
import { notifyHostNewMessage } from "@/lib/push/notify-host";
import { rateLimit } from "@/lib/rate-limit";
import { validateGuideToken } from "@/lib/guide-token";
import {
  detectLanguage,
  ensureTranslationsForLocale,
  isLocale,
  type Locale,
} from "@/lib/translation";

type BookingThread = {
  bookingId: string;
  propertyId: string;
  guestId: string | null;
};

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

async function resolveBookingThread(admin: SupabaseClient, bookingIdOrRef: string): Promise<{
  data: BookingThread | null;
  error: unknown;
}> {
  // The path param is conventionally the UUID (per ConfirmationStep + email
  // templates), but anyone hand-typing or pasting a booking_ref like
  // "CS-88FBAC5D" should not crash the route with a UUID syntax error from
  // Postgres. Resolve by booking_ref when the value isn't a UUID.
  const lookupColumn = UUID_REGEX.test(bookingIdOrRef) ? "id" : "booking_ref";
  const { data: booking, error: bookingError } = await admin
    .from("bookings")
    .select("id, room_id, guest_id")
    .eq(lookupColumn, bookingIdOrRef)
    .maybeSingle();

  if (bookingError) return { data: null, error: bookingError };
  if (!booking?.room_id) return { data: null, error: null };

  const { data: room, error: roomError } = await admin
    .from("rooms")
    .select("property_id")
    .eq("id", booking.room_id)
    .maybeSingle();

  if (roomError) return { data: null, error: roomError };
  if (!room?.property_id) return { data: null, error: null };

  return {
    data: {
      bookingId: booking.id,
      propertyId: room.property_id,
      guestId: booking.guest_id ?? null,
    },
    error: null,
  };
}

type RawMessage = {
  id: string;
  content: string;
  detected_lang: string | null;
  translations: Record<string, string> | null;
  [key: string]: unknown;
};

function enrichMessages(rows: RawMessage[], viewerLocale: Locale) {
  return rows.map((m) => {
    const translation = m.translations?.[viewerLocale];
    const isTranslated = !!translation && m.detected_lang !== viewerLocale;
    return {
      ...m,
      content: isTranslated ? translation! : m.content,
      original_content: isTranslated ? m.content : null,
      is_translated: isTranslated,
    };
  });
}

export async function GET(request: NextRequest) {
  try {
    const bookingId = request.nextUrl.searchParams.get("bookingId");
    const limitParam = request.nextUrl.searchParams.get("limit");
    const limit = limitParam ? Math.min(Math.max(1, parseInt(limitParam, 10) || 100), 1000) : 100;
    const localeParam = request.nextUrl.searchParams.get("locale");
    const viewerLocale: Locale = isLocale(localeParam) ? localeParam : "en";

    if (bookingId) {
      // C-1: Guest-facing thread read requires a valid HMAC stay-portal token.
      // Without this check any unauthenticated caller who knows (or guesses) a
      // booking UUID can read the full conversation including guest PII.
      const token = request.nextUrl.searchParams.get("token");

      const admin = createAdminClient();
      const thread = await resolveBookingThread(admin, bookingId);
      if (thread.error) {
        console.error("[api/messages GET] booking lookup failed", thread.error);
        return NextResponse.json({ error: "Could not load messages" }, { status: 500 });
      }
      if (!thread.data) {
        return NextResponse.json({ error: "Invalid booking" }, { status: 404 });
      }

      // Validate token against the resolved (canonical) booking UUID, not the
      // raw param which may be a booking_ref string.
      if (!token || !validateGuideToken(thread.data.bookingId, token)) {
        return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
      }

      // Per-booking rate limit on the guest read path — 60 req/min.
      const ip = request.headers.get("x-forwarded-for")?.split(",")[0] || "unknown";
      const rl = await rateLimit(`messages:read:${thread.data.bookingId}:${ip}`, 60, 60 * 1000);
      if (!rl.success) {
        return NextResponse.json({ error: "Too many requests" }, { status: 429 });
      }

      const { data, error } = await admin
        .from("messages")
        .select("*")
        .eq("booking_id", thread.data.bookingId)
        .order("created_at", { ascending: true })
        .limit(limit);
      if (error) return NextResponse.json([], { status: 500 });
      const rows = (data || []) as RawMessage[];
      await ensureTranslationsForLocale(admin, rows as never, viewerLocale, {
        propertyId: thread.data.propertyId,
        featurePrefix: "messages",
      });
      return NextResponse.json(enrichMessages(rows, viewerLocale));
    }

    const { requireAuth } = await import("@/lib/supabase/auth-guard");
    const auth = await requireAuth();
    if (auth.error) return auth.error;

    const propertyId = await getPropertyId();
    const { data, error } = await auth.supabase
      .from("messages")
      .select("*")
      .eq("property_id", propertyId)
      .order("created_at", { ascending: true })
      .limit(limit);
    if (error) return NextResponse.json([], { status: 500 });
    const rows = (data || []) as RawMessage[];
    await ensureTranslationsForLocale(auth.supabase, rows as never, viewerLocale, {
      propertyId,
      userId: auth.user.id,
      featurePrefix: "messages",
    });
    return NextResponse.json(enrichMessages(rows, viewerLocale));
  } catch (err) {
    console.error("[api/messages GET]", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const parsed = publicMessageSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message || "Invalid input" }, { status: 400 });
    }

    let sender: "guest" | "manager" = "guest";
    if (!parsed.data.bookingId) {
      try {
        const { requireAuth } = await import("@/lib/supabase/auth-guard");
        const auth = await requireAuth();
        if (!auth.error && auth.user) {
          sender = "manager";
        }
      } catch {
        // Not authenticated — sender stays "guest"
      }
    }

    let verifiedPropertyId: string | undefined = parsed.data.propertyId;
    let verifiedGuestId: string | null | undefined = parsed.data.guestId;
    let verifiedBookingId: string | null = null;
    let writer: SupabaseClient | null = null;
    if (sender === "guest") {
      if (!parsed.data.bookingId) {
        return NextResponse.json({ error: "bookingId required" }, { status: 400 });
      }
      const admin = createAdminClient();
      const thread = await resolveBookingThread(admin, parsed.data.bookingId);
      if (thread.error) {
        console.error("[api/messages POST] booking lookup failed", thread.error);
        return NextResponse.json({ error: "Could not send message" }, { status: 500 });
      }
      if (!thread.data) {
        return NextResponse.json({ error: "Invalid booking" }, { status: 404 });
      }
      verifiedPropertyId = thread.data.propertyId;
      verifiedGuestId = thread.data.guestId;
      verifiedBookingId = thread.data.bookingId;
      writer = admin;

      // Per-booking rate limit: 20 messages/hr per booking, 60/hr per IP
      const ip = request.headers.get("x-forwarded-for")?.split(",")[0] || "unknown";
      const bookingRl = await rateLimit(`messages:booking:${verifiedBookingId}`, 20, 60 * 60 * 1000);
      if (!bookingRl.success) {
        return NextResponse.json({ error: "Too many messages. Please wait before sending more." }, { status: 429 });
      }
      const ipRl = await rateLimit(`messages:ip:${ip}`, 60, 60 * 60 * 1000);
      if (!ipRl.success) {
        return NextResponse.json({ error: "Too many requests" }, { status: 429 });
      }
    } else {
      try {
        verifiedPropertyId = await getPropertyId();
      } catch { /* keep parsed value */ }
      writer = await createApiClient();
    }
    if (!verifiedPropertyId) {
      return NextResponse.json({ error: "Could not resolve property" }, { status: 400 });
    }

    const trimmedContent = parsed.data.content.trim();

    const insertBookingId = sender === "guest"
      ? verifiedBookingId
      : (parsed.data.bookingId && UUID_REGEX.test(parsed.data.bookingId) ? parsed.data.bookingId : null);

    // D-7 (audit): don't block the send on the AI language-detection round-trip.
    // Persist immediately with detected_lang=null, then detect + backfill async —
    // the read path already tolerates null (translations are backfilled lazily).
    const { data, error } = await writer
      .from("messages")
      .insert({
        booking_id: insertBookingId,
        property_id: verifiedPropertyId,
        guest_id: verifiedGuestId || null,
        sender,
        content: trimmedContent,
        channel: parsed.data.channel || "web",
        detected_lang: null,
      })
      .select()
      .single();

    if (error) return dbErrorResponse(error, "messages");

    if (data?.id) {
      try {
        after(async () => {
          try {
            const lang = await detectLanguage(trimmedContent, {
              propertyId: verifiedPropertyId,
              featurePrefix: "messages",
            });
            if (lang) {
              await createAdminClient().from("messages").update({ detected_lang: lang }).eq("id", data.id);
            }
          } catch (e) {
            console.error("[api/messages] async lang-detect failed", e);
          }
        });
      } catch {
        // after() unavailable — detected_lang stays null; the read path still works.
      }
    }

    // Push to host on guest-side messages only. Manager-sent messages are the
    // host themselves, no point pinging their own device.
    if (sender === "guest" && verifiedPropertyId) {
      let guestName: string | null = null;
      if (verifiedGuestId) {
        const admin = createAdminClient();
        const { data: g } = await admin.from("guests").select("name").eq("id", verifiedGuestId).single();
        guestName = (g?.name as string | undefined) || null;
      }
      notifyHostNewMessage(verifiedPropertyId, {
        guestName,
        preview: trimmedContent,
        bookingId: insertBookingId,
      });
    }

    return NextResponse.json(data);
  } catch (err) {
    console.error("[api/messages POST]", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
