import { NextResponse } from "next/server";
import { requireAuth } from "@/lib/supabase/auth-guard";
import { tryGetPropertyId } from "@/lib/supabase/get-property-id";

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
    const propertyId = await tryGetPropertyId();
    // No property yet (user in onboarding) — bell shows empty list.
    if (!propertyId) return NextResponse.json([]);
    const notifications: Array<{
      id: string;
      type: "booking" | "cancellation" | "message" | "checkin" | "checkout" | "task";
      title: string;
      description: string;
      time: string;
      read: boolean;
    }> = [];

    const todayStr = new Date().toISOString().split("T")[0];
    const yesterday = new Date(Date.now() - 86400000).toISOString();

    // Recent bookings (last 24h) scoped to this property
    const { data: recentBookings } = await supabase
      .from("bookings")
      .select("id, booking_ref, created_at, guests(name), rooms!inner(name, property_id)")
      .eq("rooms.property_id", propertyId)
      .gte("created_at", yesterday)
      .order("created_at", { ascending: false })
      .limit(5);

    if (recentBookings) {
      for (const b of recentBookings) {
        const guest = (b as Record<string, unknown>).guests as { name: string } | null;
        const room = (b as Record<string, unknown>).rooms as { name: string } | null;
        notifications.push({
          id: `booking-${b.id}`,
          type: "booking",
          title: `New booking #${b.booking_ref}`,
          description: `${guest?.name || "Guest"} — ${room?.name || "Room"}`,
          time: relativeTime(b.created_at),
          read: false,
        });
      }
    }

    // Unread messages for this property
    const { data: unreadMessages } = await supabase
      .from("messages")
      .select("id, content, sent_at, guests(name)")
      .eq("property_id", propertyId)
      .eq("direction", "inbound")
      .eq("read", false)
      .order("sent_at", { ascending: false })
      .limit(5);

    if (unreadMessages) {
      for (const m of unreadMessages) {
        const guest = (m as Record<string, unknown>).guests as { name: string } | null;
        notifications.push({
          id: `message-${m.id}`,
          type: "message",
          title: `Message from ${guest?.name || "Guest"}`,
          description: (m.content || "").slice(0, 60) + ((m.content || "").length > 60 ? "..." : ""),
          time: relativeTime(m.sent_at),
          read: false,
        });
      }
    }

    // Today's check-ins for this property
    const { data: todayCheckins } = await supabase
      .from("bookings")
      .select("id, booking_ref, guests(name), rooms!inner(name, property_id)")
      .eq("rooms.property_id", propertyId)
      .eq("check_in", todayStr)
      .eq("status", "confirmed");

    if (todayCheckins) {
      for (const b of todayCheckins) {
        const guest = (b as Record<string, unknown>).guests as { name: string } | null;
        const room = (b as Record<string, unknown>).rooms as { name: string } | null;
        notifications.push({
          id: `checkin-${b.id}`,
          type: "checkin",
          title: `Check-in today`,
          description: `${guest?.name || "Guest"} — ${room?.name || "Room"}`,
          time: "Today",
          read: false,
        });
      }
    }

    // Today's check-outs for this property — symmetric to check-ins so the
    // host's bell carries every "what's happening at the property today".
    const { data: todayCheckouts } = await supabase
      .from("bookings")
      .select("id, booking_ref, guests(name), rooms!inner(name, property_id)")
      .eq("rooms.property_id", propertyId)
      .eq("check_out", todayStr)
      .eq("status", "checked-in");

    if (todayCheckouts) {
      for (const b of todayCheckouts) {
        const guest = (b as Record<string, unknown>).guests as { name: string } | null;
        const room = (b as Record<string, unknown>).rooms as { name: string } | null;
        notifications.push({
          id: `checkout-${b.id}`,
          type: "checkout",
          title: `Check-out today`,
          description: `${guest?.name || "Guest"} — ${room?.name || "Room"}`,
          time: "Today",
          read: false,
        });
      }
    }

    // Cancellations in the last 24h. Critical state change for the host —
    // they need to know a room just opened up, not discover it from the
    // bookings list when they happen to look. The bell did not surface this
    // before (#new): the last 24h INSERT query would also pick up cancelled
    // rows but only if they were created and cancelled inside the window.
    // updated_at catches the genuine "this booking was just cancelled" case.
    const { data: cancellations } = await supabase
      .from("bookings")
      .select("id, booking_ref, updated_at, check_in, check_out, guests(name), rooms!inner(name, property_id)")
      .eq("rooms.property_id", propertyId)
      .eq("status", "cancelled")
      .gte("updated_at", yesterday)
      .order("updated_at", { ascending: false })
      .limit(5);

    if (cancellations) {
      for (const b of cancellations) {
        const guest = (b as Record<string, unknown>).guests as { name: string } | null;
        const room = (b as Record<string, unknown>).rooms as { name: string } | null;
        notifications.push({
          id: `cancellation-${b.id}`,
          type: "cancellation",
          title: `Booking cancelled #${b.booking_ref}`,
          description: `${guest?.name || "Guest"} — ${room?.name || "Room"}`,
          time: relativeTime(b.updated_at),
          read: false,
        });
      }
    }

    // Tasks for this property
    const { data: dueTasks } = await supabase
      .from("tasks")
      .select("id, description, due_date, priority")
      .eq("property_id", propertyId)
      .lte("due_date", todayStr)
      .neq("status", "done")
      .order("due_date", { ascending: true })
      .limit(3);

    if (dueTasks) {
      for (const task of dueTasks) {
        notifications.push({
          id: `task-${task.id}`,
          type: "task",
          title: task.due_date === todayStr ? "Task due today" : "Overdue task",
          description: task.description,
          time: task.due_date === todayStr ? "Today" : relativeTime(task.due_date || ""),
          read: false,
        });
      }
    }

    // Recent reviews for bookings in this property (last 48h)
    const twoDaysAgo = new Date(Date.now() - 2 * 86400000).toISOString();
    const { data: recentReviews } = await supabase
      .from("reviews")
      .select("id, rating, comment, created_at, guests(name), bookings!inner(rooms!inner(property_id))")
      .eq("bookings.rooms.property_id", propertyId)
      .gte("created_at", twoDaysAgo)
      .order("created_at", { ascending: false })
      .limit(5);

    if (recentReviews) {
      for (const rev of recentReviews) {
        const reviewGuest = (rev as Record<string, unknown>).guests as { name: string } | null;
        const guestArr = Array.isArray(reviewGuest) ? reviewGuest[0] : reviewGuest;
        notifications.push({
          id: `review-${rev.id}`,
          type: "booking" as const,
          title: `New ${rev.rating}-star review`,
          description: guestArr?.name ? `${guestArr.name}: "${(rev.comment || "").slice(0, 50)}"` : (rev.comment || "").slice(0, 60),
          time: relativeTime(rev.created_at),
          read: false,
        });
      }
    }

    return NextResponse.json(notifications);
  } catch (err) {
    console.error("[api/notifications GET]", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
