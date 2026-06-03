import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/database.types";
import { generateBookingGuestToken } from "./token";

type Admin = SupabaseClient<Database>;

/**
 * Materialise placeholder rows for the expected non-booker adults on a
 * booking. Idempotent: only inserts up to (expectedAdults − existingAdults)
 * rows so multiple callers (StepShare in the wizard + the manager booking
 * detail) converge on the same set.
 *
 * Why this exists: the booker's own row only lands on Step Consent (via
 * manifest PATCH). The companion rows were previously never materialised
 * — the wizard's StepShare came back empty and the manager booking detail
 * showed "1/1 complete" for what should have been a 2-guest booking.
 * Both surfaces now ensure placeholders exist before reading.
 *
 * Each placeholder gets:
 *   • is_minor: false
 *   • ai_verification_status: 'pending'
 *   • a signed doc_upload_token (14d TTL) so the booker can forward links
 *     and the companion can complete /guest-doc/[token] independently
 *
 * Soft-fail on insert/token errors — the caller should keep rendering
 * whatever rows already exist rather than 500.
 */
export async function ensureCompanionPlaceholders(
  admin: Admin,
  bookingId: string,
  expectedAdults: number,
  expectedMinors: number = 0,
): Promise<void> {
  const adultCount = Math.max(1, expectedAdults);
  const minorCount = Math.max(0, expectedMinors);

  const { count: existingAdults } = await admin
    .from("booking_guests")
    .select("id", { count: "exact", head: true })
    .eq("booking_id", bookingId)
    .eq("is_minor", false);

  const { count: existingMinors } = await admin
    .from("booking_guests")
    .select("id", { count: "exact", head: true })
    .eq("booking_id", bookingId)
    .eq("is_minor", true);

  const missingAdults = adultCount - (existingAdults ?? 0);
  const missingMinors = minorCount - (existingMinors ?? 0);

  if (missingAdults <= 0 && missingMinors <= 0) return;

  // birth_date + nationality are NOT NULL on booking_guests. The companion's
  // /guest-doc/[token] mini-wizard or the booker's Compila io overwrites
  // both. We use '1900-01-01' and 'XX' (ISO-3166 reserved code for
  // unassigned) so they're clearly fake — host tooling like Alloggiati
  // submission gates on real values and will skip un-completed placeholders.
  const placeholderRows: Array<{
    booking_id: string;
    full_name: string;
    birth_date: string;
    nationality: string;
    is_minor: boolean;
    ai_verification_status: "pending";
  }> = [];

  // Adult companion numbering: booker is implicitly "Guest 1". Companions
  // start at "Guest 2" regardless of whether the booker row already exists
  // (existingAdults could be 0 if we're seeding pre-Consent, or 1+ if the
  // booker has already submitted). Math.max prevents double-counting when
  // the booker row hasn't materialised yet.
  const bookerCounted = Math.max(existingAdults ?? 0, 1);
  for (let i = 0; i < Math.max(0, missingAdults); i++) {
    placeholderRows.push({
      booking_id: bookingId,
      full_name: `Adulto ${bookerCounted + i + 1}`,
      birth_date: "1900-01-01",
      nationality: "XX",
      is_minor: false,
      ai_verification_status: "pending",
    });
  }

  for (let i = 0; i < Math.max(0, missingMinors); i++) {
    placeholderRows.push({
      booking_id: bookingId,
      full_name: `Minore ${(existingMinors ?? 0) + i + 1}`,
      birth_date: "1900-01-01",
      nationality: "XX",
      is_minor: true,
      ai_verification_status: "pending",
    });
  }

  if (placeholderRows.length === 0) return;

  const { data: inserted, error: insertErr } = await admin
    .from("booking_guests")
    .insert(placeholderRows)
    .select("id, is_minor");

  if (insertErr) {
    console.error("[ensureCompanionPlaceholders] insert failed", insertErr);
    return;
  }

  // Tokens only for adults — minors are filled by the booker, no upload link.
  for (const row of inserted ?? []) {
    if (row.is_minor) continue;
    try {
      const { token, expiresAt } = generateBookingGuestToken(row.id as string);
      await admin
        .from("booking_guests")
        .update({
          doc_upload_token: token,
          doc_upload_token_expires_at: expiresAt.toISOString(),
        })
        .eq("id", row.id);
    } catch (err) {
      console.error("[ensureCompanionPlaceholders] token update failed", err);
      // Soft fail — host can re-issue from the dashboard if a token is missing.
    }
  }
}
