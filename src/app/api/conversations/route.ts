import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/supabase/auth-guard";
import { getPropertyId } from "@/lib/supabase/get-property-id";
import { sendMessageSchema, markReadSchema } from "@/lib/validations";
import { dbErrorResponse } from "@/lib/api-error";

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

export async function GET() {
  try {
    const auth = await requireAuth();
    if (auth.error) return auth.error;
    const { supabase } = auth;
    const propertyId = await getPropertyId();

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

    // Group by guest thread. The messages table uses sender/created_at; older
    // conversation code used direction/sent_at, which made guest messages
    // invisible to the owner inbox after the public chat rewrite.
    const grouped = new Map<string, typeof messages>();
    for (const msg of messages) {
      const threadId = msg.guest_id || msg.booking_id || msg.id;
      if (!grouped.has(threadId)) grouped.set(threadId, []);
      grouped.get(threadId)!.push(msg);
    }

    const conversations = Array.from(grouped.entries()).map(([threadId, msgs]) => {
      const lastMsg = msgs[msgs.length - 1];
      const unreadCount = msgs.filter((m: Record<string, unknown>) => m.sender === "guest" && !m.read).length;

      return {
        id: threadId,
        booking_id: lastMsg.booking_id || undefined,
        guest_name: (lastMsg as Record<string, unknown>).guests
          ? ((lastMsg as Record<string, unknown>).guests as { name: string }).name
          : "Unknown Guest",
        channel: lastMsg.channel || "web",
        preview: lastMsg.content || "",
        time: relativeTime(lastMsg.created_at),
        unread: unreadCount > 0,
        unread_count: unreadCount,
        booking_ref: (lastMsg as Record<string, unknown>).bookings
          ? ((lastMsg as Record<string, unknown>).bookings as { booking_ref: string }).booking_ref
          : undefined,
        messages: msgs.map((m) => ({
          id: m.id,
          role: m.sender === "guest" ? "guest" : "manager",
          text: m.content,
          time: relativeTime(m.created_at),
        })),
      };
    });

    // Sort by most recent message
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

    // Validate the guest actually belongs to one of this property's bookings
    // to prevent cross-tenant message injection.
    const { data: guestBookings } = await supabase
      .from("bookings")
      .select("id")
      .eq("guest_id", guest_id)
      .limit(1);
    if (!guestBookings || guestBookings.length === 0) {
      return NextResponse.json({ error: "Guest not found in your property" }, { status: 403 });
    }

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
