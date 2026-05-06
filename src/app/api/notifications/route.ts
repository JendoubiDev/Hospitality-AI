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
      .select("id, content, created_at, guests(name)")
      .eq("property_id", propertyId)
      .eq("sender", "guest")
      .eq("read", false)
      .order("created_at", { ascending: false })
      .limit(5);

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

    // Recent successful payments (last 24h). We tell the host "X paid Y €Z"
    // for genuine money-in events — refunds (kind='refund' or amount<0) get
    // their own row below so the host doesn't confuse the two.
    const { data: recentPayments } = await supabase
      .from("payments")
      .select("id, amount, kind, status, created_at, bookings!inner(booking_ref, guests(name), rooms!inner(property_id))")
      .eq("bookings.rooms.property_id", propertyId)
      .eq("status", "completed")
      .neq("kind", "refund")
      .gt("amount", 0)
      .gte("created_at", yesterday)
      .order("created_at", { ascending: false })
      .limit(5);

    if (recentPayments) {
      for (const p of recentPayments) {
        const booking = (p as Record<string, unknown>).bookings as { booking_ref?: string; guests?: { name?: string } } | null;
        const guestName = booking?.guests?.name || "Guest";
        const ref = booking?.booking_ref || "";
        notifications.push({
          id: `payment-${p.id}`,
          type: "payment",
          title: `Payment received €${Number(p.amount).toFixed(0)}`,
          description: ref ? `${guestName} — #${ref}` : guestName,
          time: relativeTime(p.created_at),
          read: false,
        });
      }
    }

    // Refunds in the last 24h. Catch both modelling conventions: an
    // explicit kind='refund' row, or a negative-amount kind row that some
    // older flows insert.
    const { data: recentRefunds } = await supabase
      .from("payments")
      .select("id, amount, kind, created_at, bookings!inner(booking_ref, guests(name), rooms!inner(property_id))")
      .eq("bookings.rooms.property_id", propertyId)
      .or("kind.eq.refund,amount.lt.0")
      .gte("created_at", yesterday)
      .order("created_at", { ascending: false })
      .limit(5);

    if (recentRefunds) {
      for (const p of recentRefunds) {
        const booking = (p as Record<string, unknown>).bookings as { booking_ref?: string; guests?: { name?: string } } | null;
        const guestName = booking?.guests?.name || "Guest";
        const ref = booking?.booking_ref || "";
        const absAmount = Math.abs(Number(p.amount));
        notifications.push({
          id: `refund-${p.id}`,
          type: "refund",
          title: `Refund issued €${absAmount.toFixed(0)}`,
          description: ref ? `${guestName} — #${ref}` : guestName,
          time: relativeTime(p.created_at),
          read: false,
        });
      }
    }

    // Identity-verification submissions awaiting host review. front_photo
    // not null + verified_at null = guest uploaded their doc but the AI
    // didn't auto-verify with high confidence. The host needs to make the
    // call manually, so we surface it on the bell until they do.
    const { data: pendingVerifications } = await supabase
      .from("guest_documents")
      .select("id, doc_type, created_at, guests(name), bookings!inner(booking_ref, rooms!inner(property_id))")
      .eq("bookings.rooms.property_id", propertyId)
      .not("front_photo", "is", null)
      .is("verified_at", null)
      .order("created_at", { ascending: false })
      .limit(5);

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

    // Bank-transfer reservations that are still waiting for the host to
    // mark the wire received. If the booking is in pending status with
    // pending_payment_method='bank_transfer', it's blocking the host's
    // calendar — they need a nudge.
    const { data: bankPending } = await supabase
      .from("bookings")
      .select("id, booking_ref, created_at, total, guests(name), rooms!inner(name, property_id)")
      .eq("rooms.property_id", propertyId)
      .eq("status", "pending")
      .eq("pending_payment_method", "bank_transfer")
      .order("created_at", { ascending: false })
      .limit(5);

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
