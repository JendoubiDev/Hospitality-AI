import { randomBytes } from "crypto";
import { createAdminClient } from "@/lib/supabase/admin";

/**
 * Email verification token management.
 * See Notion: Bedly — Host Trust & Safety — Product Spec.
 */

const EXPIRY_HOURS = 6;

export function generateToken(): string {
  return randomBytes(32).toString("hex");
}

/**
 * Create a fresh verification token row for a newly-created booking.
 * Returns the token that should be placed in the confirmation email.
 */
export async function createEmailVerification(bookingId: string, guestId: string): Promise<string> {
  const supabase = createAdminClient();
  const token = generateToken();
  const expiresAt = new Date(Date.now() + EXPIRY_HOURS * 3600 * 1000).toISOString();

  const { error } = await supabase.from("email_verifications").insert({
    booking_id: bookingId,
    guest_id: guestId,
    token,
    expires_at: expiresAt,
  });

  if (error) throw error;
  return token;
}

/**
 * Consume a token: return { ok, guestId, bookingId } and mark it verified.
 * Idempotent — if already verified, returns the same ok result.
 */
export async function consumeEmailVerification(
  token: string
): Promise<{ ok: true; booking_id: string; guest_id: string } | { ok: false; reason: "not_found" | "expired" }> {
  const supabase = createAdminClient();

  const { data: row } = await supabase
    .from("email_verifications")
    .select("id, booking_id, guest_id, expires_at, verified_at")
    .eq("token", token)
    .maybeSingle();

  if (!row) return { ok: false, reason: "not_found" };
  if (new Date(row.expires_at).getTime() < Date.now() && !row.verified_at) {
    return { ok: false, reason: "expired" };
  }

  if (!row.verified_at) {
    await supabase
      .from("email_verifications")
      .update({ verified_at: new Date().toISOString() })
      .eq("id", row.id);

    await supabase
      .from("guests")
      .update({ email_verified: true, email_verified_at: new Date().toISOString() })
      .eq("id", row.guest_id);

    await supabase
      .from("bookings")
      .update({ status: "confirmed" })
      .eq("id", row.booking_id)
      .eq("status", "pending");
  }

  return { ok: true, booking_id: row.booking_id, guest_id: row.guest_id };
}
