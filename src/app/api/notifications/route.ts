import { NextResponse } from "next/server";
import { requireAuth } from "@/lib/supabase/auth-guard";
import { getScopedPropertyIds } from "@/lib/supabase/get-property-id";
import { formatMoney, normalizeCurrency } from "@/lib/currency";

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
    const { supabase, user } = auth;
    // Respects the active property scope (cookie-based). When a host switches
    // to a specific property, the bell shows only that property's events.
    // Falls back to all owned properties when scope is "all" (default).
    const propertyIds = await getScopedPropertyIds(user.id);
    // No property yet (user in onboarding) — bell shows empty list.
    if (propertyIds.length === 0) return NextResponse.json([]);
    const notifications: Array<{
      id: string;
      type:
        | "booking"
        | "cancellation"
        | "message"
        | "checkin"
        | "checkout"
        | "task"
        | "payment"
        | "refund"
        | "verification_submitted"
        | "bank_transfer_pending";
      title: string;
      description: string;
      time: string;
      read: boolean;
    }> = [];

    const todayStr = new Date().toISOString().split("T")[0];
    // 7-day window: hosts often check the bell after a long weekend or multi-day
    // absence. A 24h cutoff meant bookings / payments from 2+ days ago were
    // silently invisible, which was the primary "no notifications" complaint.
    const sevenDaysAgo = new Date(Date.now() - 7 * 86400000).toISOString();

    const [
      { data: recentBookings },
      { data: unreadMessages },
      { data: todayCheckins },
      { data: todayCheckouts },
      { data: cancellations },
      { data: dueTasks },
      { data: recentReviews },
      { data: recentPayments },
      { data: recentRefunds },
      { data: pendingVerifications },
      { data: bankPending },
    ] = await Promise.all([
      supabase
        .from("bookings")
        .select("id, booking_ref, created_at, guests(name), rooms!inner(name, property_id)")
        .in("rooms.property_id", propertyIds)
        .gte("created_at", sevenDaysAgo)
        .order("created_at", { ascending: false })
        .limit(5),
      supabase
        .from("messages")
        .select("id, content, created_at, guests(name)")
        .in("property_id", propertyIds)
        .eq("sender", "guest")
        .eq("read", false)
        .order("created_at", { ascending: false })
        .limit(5),
      supabase
        .from("bookings")
        .select("id, booking_ref, guests(name), rooms!inner(name, property_id)")
        .in("rooms.property_id", propertyIds)
        .eq("check_in", todayStr)
        .eq("status", "confirmed"),
      supabase
        .from("bookings")
        .select("id, booking_ref, guests(name), rooms!inner(name, property_id)")
        .in("rooms.property_id", propertyIds)
        .eq("check_out", todayStr)
        .eq("status", "checked-in"),
      supabase
        .from("bookings")
        .select("id, booking_ref, updated_at, check_in, check_out, guests(name), rooms!inner(name, property_id)")
        .in("rooms.property_id", propertyIds)
        .eq("status", "cancelled")
        .gte("updated_at", sevenDaysAgo)
        .order("updated_at", { ascending: false })
        .limit(5),
      supabase
        .from("tasks")
        .select("id, description, due_date, priority")
        .in("property_id", propertyIds)
        .lte("due_date", todayStr)
        .neq("status", "done")
        .order("due_date", { ascending: true })
        .limit(3),
      supabase
        .from("reviews")
        .select("id, rating, comment, created_at, guests(name), bookings!inner(rooms!inner(property_id))")
        .in("bookings.rooms.property_id", propertyIds)
        .gte("created_at", sevenDaysAgo)
        .order("created_at", { ascending: false })
        .limit(5),
      supabase
        .from("payments")
        .select("id, amount, kind, status, created_at, bookings!inner(booking_ref, guests(name), rooms!inner(property_id, properties!inner(currency)))")
        .in("bookings.rooms.property_id", propertyIds)
        .eq("status", "completed")
        .neq("kind", "refund")
        .gt("amount", 0)
        .gte("created_at", sevenDaysAgo)
        .order("created_at", { ascending: false })
        .limit(5),
      supabase
        .from("payments")
        .select("id, amount, kind, created_at, bookings!inner(booking_ref, guests(name), rooms!inner(property_id, properties!inner(currency)))")
        .in("bookings.rooms.property_id", propertyIds)
        .or("kind.eq.refund,amount.lt.0")
        .gte("created_at", sevenDaysAgo)
        .order("created_at", { ascending: false })
        .limit(5),
      supabase
        .from("guest_documents")
        .select("id, doc_type, created_at, guests(name), bookings!inner(booking_ref, rooms!inner(property_id))")
        .in("bookings.rooms.property_id", propertyIds)
        .not("front_photo", "is", null)
        .is("verified_at", null)
        .order("created_at", { ascending: false })
        .limit(5),
      supabase
        .from("bookings")
        .select("id, booking_ref, created_at, total, guests(name), rooms!inner(name, property_id)")
        .in("rooms.property_id", propertyIds)
        .eq("status", "pending")
        .eq("pending_payment_method", "bank_transfer")
        .order("created_at", { ascending: false })
        .limit(5),
    ]);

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

    if (unreadMessages) {
      for (const m of unreadMessages) {
        const guest = (m as Record<string, unknown>).guests as { name: string } | null;
        notifications.push({
          id: `message-${m.id}`,
          type: "message",
          title: `Message from ${guest?.name || "Guest"}`,
          description: (m.content || "").slice(0, 60) + ((m.content || "").length > 60 ? "..." : ""),
          time: relativeTime(m.created_at),
          read: false,
        });
      }
    }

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

    if (recentPayments) {
      for (const p of recentPayments) {
        const booking = (p as Record<string, unknown>).bookings as { booking_ref?: string; guests?: { name?: string }; rooms?: { properties?: { currency?: string | null } | { currency?: string | null }[] } | { properties?: { currency?: string | null } | { currency?: string | null }[] }[] } | null;
        const guestName = booking?.guests?.name || "Guest";
        const ref = booking?.booking_ref || "";
        const roomNode = Array.isArray(booking?.rooms) ? booking?.rooms[0] : booking?.rooms;
        const propNode = Array.isArray(roomNode?.properties) ? roomNode?.properties[0] : roomNode?.properties;
        const cur = normalizeCurrency(propNode?.currency);
        notifications.push({
          id: `payment-${p.id}`,
          type: "payment",
          title: `Payment received ${formatMoney(Number(p.amount), cur)}`,
          description: ref ? `${guestName} — #${ref}` : guestName,
          time: relativeTime(p.created_at),
          read: false,
        });
      }
    }

    if (recentRefunds) {
      for (const p of recentRefunds) {
        const booking = (p as Record<string, unknown>).bookings as { booking_ref?: string; guests?: { name?: string }; rooms?: { properties?: { currency?: string | null } | { properties?: { currency?: string | null } }[] } | { properties?: { currency?: string | null } }[] } | null;
        const guestName = booking?.guests?.name || "Guest";
        const ref = booking?.booking_ref || "";
        const absAmount = Math.abs(Number(p.amount));
        const refRoomNode = Array.isArray((booking as Record<string, unknown>)?.rooms) ? ((booking as Record<string, unknown>)?.rooms as { properties?: { currency?: string | null } | { currency?: string | null }[] }[])[0] : (booking as Record<string, unknown>)?.rooms as { properties?: { currency?: string | null } | { currency?: string | null }[] } | null;
        const refPropNode = Array.isArray(refRoomNode?.properties) ? refRoomNode?.properties[0] : refRoomNode?.properties;
        const refCur = normalizeCurrency((refPropNode as { currency?: string | null } | null)?.currency);
        notifications.push({
          id: `refund-${p.id}`,
          type: "refund",
          title: `Refund issued ${formatMoney(absAmount, refCur)}`,
          description: ref ? `${guestName} — #${ref}` : guestName,
          time: relativeTime(p.created_at),
          read: false,
        });
      }
    }

    if (pendingVerifications) {
      for (const d of pendingVerifications) {
        const booking = (d as Record<string, unknown>).bookings as { booking_ref?: string } | null;
        const guests = (d as Record<string, unknown>).guests as { name?: string } | { name?: string }[] | null;
        const guestName = (Array.isArray(guests) ? guests[0]?.name : guests?.name) || "Guest";
        const ref = booking?.booking_ref || "";
        notifications.push({
          id: `verification-${d.id}`,
          type: "verification_submitted",
          title: `ID verification submitted`,
          description: ref ? `${guestName} — #${ref}` : guestName,
          time: relativeTime(d.created_at),
          read: false,
        });
      }
    }

    if (bankPending) {
      for (const b of bankPending) {
        const guest = (b as Record<string, unknown>).guests as { name?: string } | null;
        const room = (b as Record<string, unknown>).rooms as { name?: string } | null;
        notifications.push({
          id: `bank-${b.id}`,
          type: "bank_transfer_pending",
          title: `Bank transfer pending`,
          description: `${guest?.name || "Guest"} — ${room?.name || "Room"} · #${b.booking_ref}`,
          time: relativeTime(b.created_at),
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
