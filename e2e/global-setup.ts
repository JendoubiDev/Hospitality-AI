import { createClient } from "@supabase/supabase-js";
import { dbQuery } from "./helpers/db";

const HOST_ID = "e0000000-0000-4000-8000-00000000d001";
const HOST_EMAIL = "e2e-host@test.bedly.io";

/**
 * Idempotently creates the authenticated-host auth user via the Supabase admin
 * API with a FIXED id, so seed.sql can reference it as `properties.owner_user_id`
 * + `demo_access_codes.auth_user_id`. The magiclink path used by /api/auth/demo-login
 * needs a CONFIRMED user, which only the admin API (not a raw INSERT) produces.
 *
 * Local GoTrue honors an explicit `id` on createUser (verified against the
 * supabase_db_e2e-foundation stack), so the static-id seed rows resolve cleanly.
 */
async function ensureHostUser() {
  const admin = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL || "http://127.0.0.1:54321",
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
    { auth: { autoRefreshToken: false, persistSession: false } },
  );
  const { error } = await admin.auth.admin.createUser({
    // Explicit id so the seed SQL can reference a fixed owner. Local GoTrue
    // honors it (verified against the supabase_db_e2e-foundation stack).
    id: HOST_ID,
    email: HOST_EMAIL,
    email_confirm: true,
  });
  if (
    error &&
    !/already.*registered|already.*exists|duplicate|email.*exists|database error checking email/i.test(
      error.message,
    )
  ) {
    throw error;
  }
}

/**
 * Clears fixture bookings (any room under an e0000000-% property) before the
 * suite runs. The unpaid specs book FIXED next-month dates, so a confirmed
 * booking persisted from a prior local run would collide with the room+dates
 * exclusion constraint on re-run. CI seeds a fresh DB each time and doesn't
 * need this, but it makes local re-runs deterministic. Idempotent + safe:
 * only ever touches fixture rows.
 */
export default async function globalSetup() {
  await ensureHostUser();
  await dbQuery(
    `delete from bookings where room_id in (
       select id from rooms where property_id::text like 'e0000000%'
     )`,
  );
}
