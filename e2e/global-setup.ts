import { dbQuery } from "./helpers/db";

/**
 * Clears fixture bookings (any room under an e0000000-% property) before the
 * suite runs. The unpaid specs book FIXED next-month dates, so a confirmed
 * booking persisted from a prior local run would collide with the room+dates
 * exclusion constraint on re-run. CI seeds a fresh DB each time and doesn't
 * need this, but it makes local re-runs deterministic. Idempotent + safe:
 * only ever touches fixture rows.
 */
export default async function globalSetup() {
  await dbQuery(
    `delete from bookings where room_id in (
       select id from rooms where property_id::text like 'e0000000%'
     )`,
  );
}
