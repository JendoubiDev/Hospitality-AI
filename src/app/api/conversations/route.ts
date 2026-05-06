import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/supabase/auth-guard";
import { getOwnedPropertyIds } from "@/lib/supabase/get-property-id";
import { createAdminClient } from "@/lib/supabase/admin";
import { sendMessageSchema, markReadSchema } from "@/lib/validations";
import { dbErrorResponse } from "@/lib/api-error";
import {
  detectLanguage,
  ensureTranslationsForLocale,
  isLocale,
  type Locale,
} from "@/lib/translation";

function relativeTime(dateStr: string): string {
  const diff = Date.now() - new Date(dateStr).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return "Just now";
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  return `${days}d ago`;
}

type MessageRow = {
  id: string;
  content: string;
  sender: string;
  read: boolean;
  channel: string | null;
  guest_id: string | null;
  booking_id: string | null;
  property_id: string;
  created_at: string;
  detected_lang: string | null;
  translations: Record<string, string> | null;
  guests?: { name: string } | null;
  bookings?: { booking_ref: string } | null;
  properties?: { id: string; name: string } | null;
};

export async function GET(request: NextRequest) {
  try {
    const auth = await requireAuth();
    if (auth.error) return auth.error;

    const localeParam = request.nextUrl.searchParams.get("locale");
    const viewerLocale: Locale = isLocale(localeParam) ? localeParam : "en";

    // Aggregate every conversation across every property the host owns,
    // optionally narrowed via ?property_id=. Uses the admin client so the
    // single-property RLS scope on messages doesn't drop the second
    // property's threads.
    const ownedIds = await getOwnedPropertyIds(auth.user.id);
    if (ownedIds.length === 0) return NextResponse.json([]);
    const filterId = request.nextUrl.searchParams.get("property_id");
    if (filterId && !ownedIds.includes(filterId)) {
      return NextResponse.json([]);
    }
    const targetIds = filterId && ownedIds.includes(filterId) ? [filterId] : ownedIds;
    const admin = createAdminClient();

    const { data: messages, error } = await admin
      .from("messages")
      .select("*, guests(name), bookings(booking_ref), properties(id, name)")
      .in("property_id", targetIds)
      .order("created_at", { ascending: true });

    if (error) {
      return dbErrorResponse(error, "conversations");
    }

    if (!messages || messages.length === 0) {
      return NextResponse.json([]);
    }

    // Lazy auto-translate: detect language and translate to viewerLocale on
    // first read, then cache in messages.translations jsonb.
    const typedMessages = messages as MessageRow[];
    await ensureTranslationsForLocale(admin, typedMessages, viewerLocale);

    // Group by guest thread. The messages table uses sender/created_at; older
    // conversation code used direction/sent_at, which made guest messages
    // invisible to the owner inbox after the public chat rewrite.
    const grouped = new Map<string, MessageRow[]>();
    for (const msg of typedMessages) {
      const threadId = msg.booking_id || (msg.guest_id ? `${msg.property_id}:${msg.guest_id}` : msg.id);
      if (!grouped.has(threadId)) grouped.set(threadId, []);
      grouped.get(threadId)!.push(msg);
    }

    const conversations = Array.from(grouped.entries()).map(([threadId, msgs]) => {
      const lastMsg = msgs[msgs.length - 1];
      const unreadCount = msgs.filter((m) => m.sender === "guest" && !m.read).length;

      const buildMessage = (m: MessageRow) => {
        const translation = m.translations?.[viewerLocale];
        const isTranslated = !!translation && m.detected_lang !== viewerLocale;
        return {
          id: m.id,
          role: m.sender === "guest" ? "guest" : "manager",
          text: isTranslated ? translation! : m.content,
          original_text: isTranslated ? m.content : undefined,
          detected_lang: m.detected_lang ?? undefined,
          is_translated: isTranslated,
          time: relativeTime(m.created_at),
        };
      };

      const lastMsgBuilt = buildMessage(lastMsg);

      return {
        id: threadId,
        guest_id: lastMsg.guest_id || undefined,
        property_id: lastMsg.property_id,
        property_name: lastMsg.properties?.name ?? null,
        booking_id: lastMsg.booking_id || undefined,
        guest_name: lastMsg.guests?.name || "Unknown Guest",
        channel: lastMsg.channel || "web",
        preview: lastMsgBuilt.text,
        time: relativeTime(lastMsg.created_at),
        unread: unreadCount > 0,
        unread_count: unreadCount,
        booking_ref: lastMsg.bookings?.booking_ref || undefined,
        messages: msgs.map(buildMessage),
      };
    });

    conversations.sort((a, b) => {
      const aTime = grouped.get(a.id)!.at(-1)!.created_at;
      const bTime = grouped.get(b.id)!.at(-1)!.created_at;
      return new Date(bTime).getTime() - new Date(aTime).getTime();
    });

    return NextResponse.json(conversations);
  } catch (err) {
    console.error("[api/conversations GET]", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const auth = await requireAuth();
    if (auth.error) return auth.error;

    const body = await request.json();
    const parsed = sendMessageSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message || "Invalid input" }, { status: 400 });
    }
    const { guest_id, content, channel, booking_id } = parsed.data;

    // Multi-property aware: resolve the actual property the guest's
    // booking belongs to (must be one we own) instead of pinning the
    // reply to the cookie-active property.
    const ownedIds = await getOwnedPropertyIds(auth.user.id);
    if (ownedIds.length === 0) {
      return NextResponse.json({ error: "No properties for this user" }, { status: 403 });
    }
    const admin = createAdminClient();
    let bookingQuery = admin
      .from("bookings")
      .select("id, rooms!inner(property_id)")
      .eq("guest_id", guest_id)
      .in("rooms.property_id", ownedIds);
    if (booking_id) {
      bookingQuery = bookingQuery.eq("id", booking_id);
    }
    const { data: guestBookings } = await bookingQuery.limit(1);
    if (!guestBookings || guestBookings.length === 0) {
      return NextResponse.json({ error: "Guest not found in your properties" }, { status: 403 });
    }
    const targetBookingId = (guestBookings[0] as { id?: string }).id ?? null;
    // Supabase types the joined `rooms` as either an object or an array
    // depending on the relation cardinality; cast through unknown to keep
    // TS happy with both shapes.
    const joinedRooms = (guestBookings[0] as unknown as { rooms: { property_id: string } | Array<{ property_id: string }> }).rooms;
    const targetPropertyId = Array.isArray(joinedRooms) ? joinedRooms[0]?.property_id : joinedRooms?.property_id;
    if (!targetPropertyId) {
      return NextResponse.json({ error: "Could not resolve property" }, { status: 403 });
    }

    const detected_lang = await detectLanguage(content);

    const { data, error } = await admin
      .from("messages")
      .insert({
        guest_id,
        property_id: targetPropertyId,
        booking_id: targetBookingId,
        channel: channel || "web",
        sender: "manager",
        content,
        read: true,
        detected_lang,
      })
      .select()
      .single();

    if (error) return dbErrorResponse(error, "conversations");
    return NextResponse.json(data);
  } catch (err) {
    console.error("[api/conversations POST]", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const body = await request.json();
    const parsed = markReadSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message || "Invalid input" }, { status: 400 });
    }

    const auth = await requireAuth();
    if (auth.error) return auth.error;

    const ownedIds = await getOwnedPropertyIds(auth.user.id);
    if (ownedIds.length === 0) return NextResponse.json({ success: true });

    const admin = createAdminClient();
    await admin
      .from("messages")
      .update({ read: true })
      .in("property_id", ownedIds)
      .eq("guest_id", parsed.data.guest_id)
      .eq("sender", "guest")
      .eq("read", false);

    return NextResponse.json({ success: true });
  } catch (err) {
    console.error("[api/conversations PATCH]", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
