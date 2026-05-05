import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/supabase/auth-guard";
import { getPropertyId } from "@/lib/supabase/get-property-id";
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
};

export async function GET(request: NextRequest) {
  try {
    const auth = await requireAuth();
    if (auth.error) return auth.error;
    const { supabase } = auth;
    const propertyId = await getPropertyId();

    const localeParam = request.nextUrl.searchParams.get("locale");
    const viewerLocale: Locale = isLocale(localeParam) ? localeParam : "en";

    const { data: messages, error } = await supabase
      .from("messages")
      .select("*, guests(name), bookings(booking_ref)")
      .eq("property_id", propertyId)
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
    await ensureTranslationsForLocale(supabase, typedMessages, viewerLocale);

    // Group by guest thread. The messages table uses sender/created_at; older
    // conversation code used direction/sent_at, which made guest messages
    // invisible to the owner inbox after the public chat rewrite.
    const grouped = new Map<string, MessageRow[]>();
    for (const msg of typedMessages) {
      const threadId = msg.guest_id || msg.booking_id || msg.id;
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
        property_id: lastMsg.property_id,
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
    const { supabase } = auth;
    const propertyId = await getPropertyId();

    const body = await request.json();
    const parsed = sendMessageSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message || "Invalid input" }, { status: 400 });
    }
    const { guest_id, content, channel, booking_id } = parsed.data;

    const { data: guestBookings } = await supabase
      .from("bookings")
      .select("id, rooms!inner(property_id)")
      .eq("guest_id", guest_id)
      .eq("rooms.property_id", propertyId)
      .limit(1);
    if (!guestBookings || guestBookings.length === 0) {
      return NextResponse.json({ error: "Guest not found in your property" }, { status: 403 });
    }

    // Detect language up-front so the guest's GET can serve a translation
    // without paying the detection cost on first view.
    const detected_lang = await detectLanguage(content);

    const { data, error } = await supabase
      .from("messages")
      .insert({
        guest_id,
        property_id: propertyId,
        booking_id: booking_id || null,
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
    const { supabase } = auth;
    const propertyId = await getPropertyId();

    await supabase
      .from("messages")
      .update({ read: true })
      .eq("property_id", propertyId)
      .eq("guest_id", parsed.data.guest_id)
      .eq("sender", "guest")
      .eq("read", false);

    return NextResponse.json({ success: true });
  } catch (err) {
    console.error("[api/conversations PATCH]", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
