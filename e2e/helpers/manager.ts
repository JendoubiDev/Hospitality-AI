import { dbQuery } from "./db";

// Authenticated-host fixture ids (created in global-setup + seed.sql).
export const HOST_ID = "e0000000-0000-4000-8000-00000000d001";
export const MGR_PROPERTY = "e0000000-0000-4000-8000-0000000000a3";
export const MGR_ROOM = "e0000000-0000-4000-8000-0000000000b4";
export const MGR_GUEST = "e0000000-0000-4000-8000-0000000000c1"; // the verified guest

/**
 * Seeds a booking on the owned manager property in a given status.
 *
 * Dates are placed at CURRENT_DATE + 400..698 (well beyond the guest waves'
 * next-month windows, and below the `bookings_checkout_max_future` cap of
 * CURRENT_DATE + 2 years) so the room+dates exclusion / overlap checks never
 * collide with other fixtures. global-setup clears every booking under an
 * `e0000000-%` property before each run, so these don't accumulate.
 *
 * Pass `guestName` to attach the booking to a freshly-created guest (so list
 * rows are visually distinguishable) — otherwise it reuses MGR_GUEST.
 *
 * Returns { id, ref } where ref is the generated booking_ref.
 */
export async function seedManagerBooking(
  opts: { status?: string; checkInDays?: number; guestName?: string } = {},
): Promise<{ id: string; ref: string }> {
  const status = opts.status ?? "pending";
  // Spread within 400..698 so check_out (+1) stays under the 2-year cap.
  const days = opts.checkInDays ?? 400 + Math.floor(Math.random() * 150) * 2;

  let guestId = MGR_GUEST;
  if (opts.guestName) {
    const email = `e2e-seed-${Date.now()}-${Math.floor(Math.random() * 1e6)}@test.bedly.io`;
    const guestRows = await dbQuery<{ id: string }>(
      `insert into guests (name, email, email_verified, phone_verified, id_verified, language, visits_count)
       values ($1, $2, false, false, false, 'en', 1)
       returning id`,
      [opts.guestName, email],
    );
    guestId = guestRows[0].id;
  }

  // Retry-safety: global-setup clears fixture bookings ONCE per run, but
  // Playwright retries a failed test WITHOUT re-running global-setup. A first
  // attempt that seeds a 'confirmed' row then fails (any flake) leaves that row
  // behind; the retry re-seeds the same room+window and the BEFORE INSERT
  // availability trigger (migration 012 → check_room_availability) raises
  // "Room not available for the selected dates", turning a soft flake into a
  // hard retry failure. Clear any booking overlapping this exact window first
  // (same overlap predicate as check_room_availability). Idempotent; only ever
  // touches the manager fixture room.
  await dbQuery(
    `delete from bookings
       where room_id = $1
         and check_in < CURRENT_DATE + ${days} + 1
         and check_out > CURRENT_DATE + ${days}`,
    [MGR_ROOM],
  );

  const rows = await dbQuery<{ id: string; booking_ref: string }>(
    `insert into bookings (booking_ref, room_id, guest_id, check_in, check_out, status, total, paid, adults, children)
     values ('CS-' || upper(encode(extensions.gen_random_bytes(4),'hex')),
             $1, $2, CURRENT_DATE + ${days}, CURRENT_DATE + ${days} + 1, $3, 120, 0, 2, 0)
     returning id, booking_ref`,
    [MGR_ROOM, guestId, status],
  );
  return { id: rows[0].id, ref: rows[0].booking_ref };
}
