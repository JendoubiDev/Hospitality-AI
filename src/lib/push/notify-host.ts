// Category-specific helpers that find the host's user_id from a property and
// dispatch a Web Push notification. Every helper is non-blocking (returns a
// promise but the caller fires-and-forgets) and silently degrades on missing
// configuration — push must never break the booking/payment/message path.

import { createAdminClient } from "@/lib/supabase/admin";
import { sendPushToUser } from "./server";
import { formatMoney, normalizeCurrency } from "@/lib/currency";
import { shouldNotify, DEFAULT_PREFERENCES, type NotificationPreferences } from "@/lib/notifications/preferences";
import { sendHostBookingEmail, sendHostMessageEmail, sendHostCancellationEmail, sendHostReviewEmail } from "@/lib/email/host-notification";

/**
 * Resolve the property owner's user_id. Two storage shapes coexist:
 *  - `properties.owner_user_id` column (newer rows)
 *  - `properties.settings->>owner_user_id` JSONB key (legacy)
 * Both paths are checked so we don't miss older properties.
 */
async function resolveOwnerUserId(propertyId: string): Promise<string | null> {
  const admin = createAdminClient();
  const { data } = await admin
    .from("properties")
    .select("owner_user_id, settings")
    .eq("id", propertyId)
    .single();
  if (!data) return null;
  if (data.owner_user_id) return data.owner_user_id as string;
  const legacy = (data.settings as Record<string, unknown> | null)?.owner_user_id;
  return typeof legacy === "string" ? legacy : null;
}

/** Owner contact for EMAIL notifications: email + locale + prefs + names. */
async function resolveOwnerContact(propertyId: string): Promise<
  { email: string; locale: string | null; hostName: string | null; prefs: NotificationPreferences; propertyName: string } | null
> {
  const admin = createAdminClient();
  const { data: prop } = await admin
    .from("properties")
    .select("owner_user_id, name, settings")
    .eq("id", propertyId)
    .single();
  if (!prop) return null;
  const settings = (prop.settings as Record<string, unknown> | null) ?? {};
  const userId = (prop.owner_user_id as string | null) ?? (typeof settings.owner_user_id === "string" ? settings.owner_user_id : null);
  if (!userId) return null;
  const { data: u } = await admin.auth.admin.getUserById(userId);
  const email = u?.user?.email;
  if (!email) return null;
  const meta = (u?.user?.user_metadata ?? {}) as Record<string, unknown>;
  return {
    email,
    locale: (meta.locale as string | undefined) ?? (settings.language as string | undefined) ?? null,
    hostName: (meta.full_name as string | undefined) ?? (meta.name as string | undefined) ?? null,
    prefs: (meta.notification_preferences as NotificationPreferences | undefined) ?? DEFAULT_PREFERENCES,
    propertyName: (prop.name as string | null) ?? "your property",
  };
}

function safeName(name: string | null | undefined): string {
  return (name && name.trim()) || "Guest";
}

function fireAndForget(p: Promise<unknown>): void {
  // Never let a push failure crash the calling handler. We log inside
  // sendPushToUser already; this just swallows the unhandled-rejection.
  p.catch((err) => console.error("[push.notifyHost]", err));
}

export function notifyHostNewBooking(
  propertyId: string,
  args: { guestName: string | null; roomName: string | null; bookingRef: string; bookingId: string }
): void {
  fireAndForget((async () => {
    const userId = await resolveOwnerUserId(propertyId);
    if (!userId) return;
    await sendPushToUser(userId, {
      category: "new_booking",
      title: "New booking",
      body: `${safeName(args.guestName)} — ${args.roomName || "Room"} · #${args.bookingRef}`,
      url: `/manager/bookings/${args.bookingId}`,
      tag: `booking-${args.bookingId}`,
    });
  })());

  // Host EMAIL (reliable channel). Deduped so the host gets exactly ONE booking
  // email even though this fires from both creation and the payment webhook.
  fireAndForget((async () => {
    const admin = createAdminClient();
    // Gate: only email actionable bookings — paid (online confirmed) or a
    // pay-later booking (pay-at-property / bank transfer). Skips unpaid
    // online-pending so an abandoned checkout never emails a false "new booking";
    // the webhook re-fires this after payment.
    const { data: bk } = await admin
      .from("bookings")
      .select("paid, pending_payment_method")
      .eq("id", args.bookingId)
      .single();
    const actionable = Number(bk?.paid ?? 0) > 0 || bk?.pending_payment_method != null;
    if (!actionable) return;

    const owner = await resolveOwnerContact(propertyId);
    if (!owner || !shouldNotify(owner.prefs, "new_booking", "email")) return;

    // Stamp exactly once — the conditional update succeeds for only one caller.
    const { data: stamped } = await admin
      .from("bookings")
      .update({ host_notified_at: new Date().toISOString() })
      .eq("id", args.bookingId)
      .is("host_notified_at", null)
      .select("id");
    if (!stamped || stamped.length === 0) return;

    await sendHostBookingEmail({
      to: owner.email,
      language: owner.locale,
      hostName: owner.hostName,
      propertyName: owner.propertyName,
      guestName: args.guestName,
      roomName: args.roomName,
      bookingRef: args.bookingRef,
      bookingId: args.bookingId,
    });
  })());
}

export function notifyHostBookingCancelled(
  propertyId: string,
  args: { guestName: string | null; bookingRef: string; bookingId: string }
): void {
  fireAndForget((async () => {
    const userId = await resolveOwnerUserId(propertyId);
    if (!userId) return;
    await sendPushToUser(userId, {
      category: "cancellation",
      title: "Booking cancelled",
      body: `${safeName(args.guestName)} · #${args.bookingRef}`,
      url: `/manager/bookings/${args.bookingId}`,
      tag: `cancel-${args.bookingId}`,
    });
  })());

  // Host EMAIL — distinct one-off event, no dedup needed.
  fireAndForget((async () => {
    const owner = await resolveOwnerContact(propertyId);
    if (!owner || !shouldNotify(owner.prefs, "cancellation", "email")) return;
    await sendHostCancellationEmail({
      to: owner.email,
      language: owner.locale,
      hostName: owner.hostName,
      propertyName: owner.propertyName,
      guestName: args.guestName,
      bookingRef: args.bookingRef,
      bookingId: args.bookingId,
    });
  })());
}

export function notifyHostNewMessage(
  propertyId: string,
  args: { guestName: string | null; preview: string; bookingId: string | null }
): void {
  fireAndForget((async () => {
    const userId = await resolveOwnerUserId(propertyId);
    if (!userId) return;
    const body = args.preview.length > 80 ? args.preview.slice(0, 77) + "..." : args.preview;
    await sendPushToUser(userId, {
      category: "new_message",
      title: `Message from ${safeName(args.guestName)}`,
      body,
      url: args.bookingId ? `/manager/inbox?booking=${encodeURIComponent(args.bookingId)}` : "/manager/inbox",
      // Tag keyed on guest+booking so several rapid messages collapse into one
      // visible notification instead of stacking — the host taps once and sees
      // the latest in-app.
      tag: `msg-${args.bookingId || "general"}`,
    });
  })());

  // Host EMAIL for guest messages (respects the per-category email preference).
  fireAndForget((async () => {
    const owner = await resolveOwnerContact(propertyId);
    if (!owner || !shouldNotify(owner.prefs, "new_message", "email")) return;
    // Debounce (#396): at most one message email per booking per 15 min, so an
    // active back-and-forth doesn't flood the host inbox. The conditional stamp
    // is atomic — only the first message in the window passes.
    if (args.bookingId) {
      const admin = createAdminClient();
      const cutoff = new Date(Date.now() - 15 * 60 * 1000).toISOString();
      const { data: pass } = await admin
        .from("bookings")
        .update({ host_msg_emailed_at: new Date().toISOString() })
        .eq("id", args.bookingId)
        .or(`host_msg_emailed_at.is.null,host_msg_emailed_at.lt.${cutoff}`)
        .select("id");
      if (!pass || pass.length === 0) return; // within the debounce window
    }
    await sendHostMessageEmail({
      to: owner.email,
      language: owner.locale,
      hostName: owner.hostName,
      propertyName: owner.propertyName,
      guestName: args.guestName,
      preview: args.preview,
      bookingId: args.bookingId,
    });
  })());
}

export function notifyHostNewReview(
  propertyId: string,
  args: { guestName: string | null; rating: number; comment: string | null }
): void {
  fireAndForget((async () => {
    const userId = await resolveOwnerUserId(propertyId);
    if (!userId) return;
    const previewSrc = args.comment?.trim();
    const preview = previewSrc
      ? previewSrc.length > 80 ? `"${previewSrc.slice(0, 77)}..."` : `"${previewSrc}"`
      : `from ${safeName(args.guestName)}`;
    await sendPushToUser(userId, {
      category: "new_review",
      title: `New ${args.rating}-star review`,
      body: preview,
      url: "/manager/reviews",
      tag: "review-new",
    });
  })());

  // Host EMAIL — distinct one-off event, no dedup needed.
  fireAndForget((async () => {
    const owner = await resolveOwnerContact(propertyId);
    if (!owner || !shouldNotify(owner.prefs, "new_review", "email")) return;
    await sendHostReviewEmail({
      to: owner.email,
      language: owner.locale,
      hostName: owner.hostName,
      propertyName: owner.propertyName,
      guestName: args.guestName,
      rating: args.rating,
    });
  })());
}

export function notifyTaskAssigned(
  assigneeUserId: string,
  args: { description: string; propertyName: string; taskId: string; dueDate: string | null; priority: string | null }
): void {
  fireAndForget((async () => {
    const trimmedDesc = args.description.trim() || "New task";
    const body = trimmedDesc.length > 80 ? trimmedDesc.slice(0, 77) + "..." : trimmedDesc;
    const dueLine = args.dueDate ? ` · due ${args.dueDate}` : "";
    await sendPushToUser(assigneeUserId, {
      category: "task_assigned",
      title: args.priority === "high" ? "Urgent task assigned" : "New task assigned",
      body: `${body} · ${args.propertyName}${dueLine}`,
      url: "/manager/tasks",
      tag: `task-${args.taskId}`,
    });
  })());
}

export function notifyHostCheckIn(
  propertyId: string,
  args: { guestName: string | null; roomName: string | null; bookingRef: string; bookingId: string }
): void {
  fireAndForget((async () => {
    const userId = await resolveOwnerUserId(propertyId);
    if (!userId) return;
    await sendPushToUser(userId, {
      category: "check_in",
      title: `Check-in: ${safeName(args.guestName)}`,
      body: `${args.roomName || "Room"} · #${args.bookingRef}`,
      url: `/manager/bookings/${args.bookingId}`,
      tag: `checkin-${args.bookingId}`,
    });
  })());
}

export function notifyHostCheckOut(
  propertyId: string,
  args: { guestName: string | null; roomName: string | null; bookingRef: string; bookingId: string }
): void {
  fireAndForget((async () => {
    const userId = await resolveOwnerUserId(propertyId);
    if (!userId) return;
    await sendPushToUser(userId, {
      category: "check_out",
      title: `Check-out: ${safeName(args.guestName)}`,
      body: `${args.roomName || "Room"} · #${args.bookingRef}`,
      url: `/manager/bookings/${args.bookingId}`,
      tag: `checkout-${args.bookingId}`,
    });
  })());
}

export function notifyHostGuestPreCheckinComplete(
  propertyId: string,
  args: { guestName: string | null; bookingRef: string; bookingId: string; totalGuests: number }
): void {
  fireAndForget((async () => {
    const userId = await resolveOwnerUserId(propertyId);
    if (!userId) return;
    const noun = args.totalGuests === 1 ? "guest" : "guests";
    await sendPushToUser(userId, {
      category: "guest_precheckin_complete",
      title: "Pre-check-in complete",
      body: `${safeName(args.guestName)} completed pre-check-in for ${args.totalGuests} ${noun} · #${args.bookingRef}`,
      url: `/manager/bookings/${args.bookingId}`,
      tag: `precheckin-${args.bookingId}`,
    });
  })());
}

export function notifyHostTaskCompleted(
  propertyId: string,
  args: { taskDescription: string; assigneeName: string | null; taskId: string }
): void {
  fireAndForget((async () => {
    const userId = await resolveOwnerUserId(propertyId);
    if (!userId) return;
    const who = (args.assigneeName && args.assigneeName.trim()) || "Someone";
    const desc = args.taskDescription.length > 80
      ? args.taskDescription.slice(0, 77) + "..."
      : args.taskDescription;
    await sendPushToUser(userId, {
      category: "task_completed",
      title: "Task completed",
      body: `${who} · ${desc}`,
      url: "/manager/tasks",
      tag: `task-done-${args.taskId}`,
    });
  })());
}

export function notifyHostPaymentReceived(
  propertyId: string,
  args: { guestName: string | null; amount: number; bookingRef: string; bookingId: string; isRefund?: boolean; currency?: string }
): void {
  fireAndForget((async () => {
    const userId = await resolveOwnerUserId(propertyId);
    if (!userId) return;
    // Use currency-aware compact format; default EUR so existing callers need no changes.
    const amountLabel = formatMoney(Math.abs(args.amount), normalizeCurrency(args.currency));
    await sendPushToUser(userId, {
      category: "payment_received",
      title: args.isRefund ? `Refund issued ${amountLabel}` : `Payment received ${amountLabel}`,
      body: `${safeName(args.guestName)} · #${args.bookingRef}`,
      url: `/manager/bookings/${args.bookingId}`,
      tag: `pay-${args.bookingId}`,
    });
  })());

  // No host EMAIL here on purpose (#397): for a standard online booking this
  // fires from the same webhook as notifyHostNewBooking (which DOES email once,
  // deduped via host_notified_at), so a payment_received email would be a
  // near-duplicate. The `payment_received` email preference remains for a
  // future balance/deposit-payment email, which is a genuinely distinct event.
}
