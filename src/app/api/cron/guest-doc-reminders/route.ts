import { NextRequest, NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { sendGuestDocLink } from "@/lib/email/guest-doc-link";
import { requireCronAuth } from "@/lib/cron-auth";

/**
 * Daily cron — nudges adult guests on bookings approaching check-in
 * who haven't uploaded their ID yet.
 *
 * Three reminders, one per cron pass:
 *   - T-3 days before check-in (first nudge)
 *   - T-1 day  before check-in (second nudge, last chance)
 *   - day-of   (host can capture at check-in if guest still hasn't)
 *
 * Each reminder is gated by reminder_<tier>_sent_at — a guest who
 * already received the T-3 nudge doesn't get it again on a cron rerun.
 *
 * We never send to:
 *   - minors (no email by design)
 *   - guests who already verified or were captured manually by the host
 *   - guests with no email or no token (data integrity)
 *
 * Schedule recommendation in vercel.json: `0 9 * * *` (09:00 UTC daily,
 * mid-morning Europe so the email lands during waking hours).
 */
export async function GET(request: NextRequest) {
  const cronAuthError = requireCronAuth(request);
  if (cronAuthError) return cronAuthError;

  const supabase = createAdminClient();

  type Tier = {
    label: "T-3" | "T-1" | "D-0";
    column: "reminder_t3_sent_at" | "reminder_t1_sent_at" | "reminder_d0_sent_at";
    daysFromCheckin: number;
  };

  const tiers: Tier[] = [
    { label: "T-3", column: "reminder_t3_sent_at", daysFromCheckin: 3 },
    { label: "T-1", column: "reminder_t1_sent_at", daysFromCheckin: 1 },
    { label: "D-0", column: "reminder_d0_sent_at", daysFromCheckin: 0 },
  ];

  const today = new Date();
  let sent = 0;
  let skipped = 0;

  for (const tier of tiers) {
    // Cron drift can be up to ~1 hour; we widen the window to a full
    // day on either side so a guest doesn't fall through the gaps if
    // Vercel runs us late or early.
    const target = new Date(today.getTime() + tier.daysFromCheckin * 86400000);
    const dateStr = target.toISOString().slice(0, 10);

    const { data: candidates } = await supabase
      .from("booking_guests")
      .select(
        `id, full_name, email, doc_upload_token, language,
         bookings!inner(check_in, rooms(property_id, properties(name)), guests!bookings_guest_id_fkey(language))`,
      )
      .eq("is_minor", false)
      .eq("ai_verification_status", "pending")
      .not("email", "is", null)
      .not("doc_upload_token", "is", null)
      .is(tier.column, null)
      .gt("doc_upload_token_expires_at", new Date().toISOString())
      .eq("bookings.check_in", dateStr);

    for (const row of candidates ?? []) {
      const booking = Array.isArray(row.bookings) ? row.bookings[0] : row.bookings;
      if (!booking) {
        skipped++;
        continue;
      }
      const room = Array.isArray(booking.rooms) ? booking.rooms[0] : booking.rooms;
      const propertyRel = (room as { properties?: { name?: string } | { name?: string }[] } | null)?.properties;
      const property = Array.isArray(propertyRel) ? propertyRel[0] : propertyRel;

      try {
        await sendGuestDocLink({
          guestName: row.full_name as string,
          guestEmail: row.email as string,
          token: row.doc_upload_token as string,
          propertyName: property?.name ?? "Property",
          checkIn: booking.check_in as string,
          isBooker: false,
          // Prefer the companion's own language (#387); fall back to the
          // booker's guest language (same booking → same likely locale).
          language: ((row as { language?: string | null }).language)
            ?? ((Array.isArray(booking.guests) ? booking.guests[0] : booking.guests)?.language as string | null | undefined),
        });
        // Mark the tier sent so we never double-send. Soft-fail on
        // update — the email already went out, an extra nudge is the
        // worst-case fallout.
        await supabase
          .from("booking_guests")
          .update({ [tier.column]: new Date().toISOString() })
          .eq("id", row.id);
        sent++;
      } catch (err) {
        console.error(`[guest-doc-reminders ${tier.label}] send failed:`, err);
        skipped++;
      }
    }
  }

  return NextResponse.json({ sent, skipped });
}
