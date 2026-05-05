import { NextRequest, NextResponse } from "next/server";
import { SupabaseClient } from "@supabase/supabase-js";
import { createAdminClient } from "@/lib/supabase/admin";
import { createApiClient } from "@/lib/supabase/api-client";
import { publicMessageSchema } from "@/lib/validations";
import { getPropertyId } from "@/lib/supabase/get-property-id";
import { dbErrorResponse } from "@/lib/api-error";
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

async function resolveBookingThread(admin: SupabaseClient, bookingId: string): Promise<{
  data: BookingThread | null;
  error: unknown;
}> {
  const { data: booking, error: bookingError } = await admin
    .from("bookings")
    .select("id, room_id, guest_id")
    .eq("id", bookingId)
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
      const admin = createAdminClient();
      const thread = await resolveBookingThread(admin, bookingId);
      if (thread.error) {
        console.error("[api/messages GET] booking lookup failed", thread.error);
        return NextResponse.json({ error: "Could not load messages" }, { status: 500 });
      }
      if (!thread.data) {
        return NextResponse.json({ error: "Invalid booking" }, { status: 404 });
      }

      const { data, error } = await admin
        .from("messages")
        .select("*")
        .eq("booking_id", bookingId)
        .order("created_at", { ascending: true })
        .limit(limit);
      if (error) return NextResponse.json([], { status: 500 });
      const rows = (data || []) as RawMessage[];
      await ensureTranslationsForLocale(admin, rows as never, viewerLocale);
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
    await ensureTranslationsForLocale(auth.supabase, rows as never, viewerLocale);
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
      writer = admin;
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
    const detected_lang = await detectLanguage(trimmedContent);

    const { data, error } = await writer
      .from("messages")
      .insert({
        booking_id: parsed.data.bookingId || null,
        property_id: verifiedPropertyId,
        guest_id: verifiedGuestId || null,
        sender,
        content: trimmedContent,
        channel: parsed.data.channel || "web",
        detected_lang,
      })
      .select()
      .single();

    if (error) return dbErrorResponse(error, "messages");
    return NextResponse.json(data);
  } catch (err) {
    console.error("[api/messages POST]", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
