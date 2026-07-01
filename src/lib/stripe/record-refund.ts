import type { SupabaseClient } from "@supabase/supabase-js";

/**
 * C-5 (audit): record a refund as a dedicated negative `kind='refund'` payment
 * row, so `SUM(payments.amount)` = net paid and the refund feed / remaining-
 * balance guard read from real data instead of a mutated status flag.
 *
 * Idempotent via the `(booking_id, stripe_id, kind)` unique index (migration
 * 047): re-inserting the same Stripe refund id is a no-op (23505 swallowed).
 * This mirrors the reference implementation in reconcile-stripe.
 */
export async function recordRefund(
  supabase: SupabaseClient,
  args: { bookingId: string; refundId: string; amount: number; method?: string }
): Promise<void> {
  const { error } = await supabase.from("payments").insert({
    booking_id: args.bookingId,
    amount: -Math.abs(args.amount), // negative → SUM(amount) stays net-of-refunds
    method: args.method ?? "refund",
    stripe_id: args.refundId,
    status: "completed",
    kind: "refund",
  });
  // 23505 = unique violation → this refund is already recorded (retry/replay).
  if (error && error.code !== "23505") {
    console.error("[recordRefund] insert failed", args.refundId, error);
  }
}

/** Sum of refund amounts already recorded for a booking (positive number). */
export async function sumRecordedRefunds(
  supabase: SupabaseClient,
  bookingId: string
): Promise<number> {
  const { data } = await supabase
    .from("payments")
    .select("amount")
    .eq("booking_id", bookingId)
    .eq("kind", "refund");
  return (data ?? []).reduce((s, r) => s + Math.abs(Number(r.amount) || 0), 0);
}
