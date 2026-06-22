import { createClient } from "@supabase/supabase-js";
import { dbQuery } from "./helpers/db";

const HOST_ID = "e0000000-0000-4000-8000-00000000d001";
const HOST_EMAIL = "e2e-host@test.bedly.io";
const MANAGER_PROPERTY_ID = "e0000000-0000-4000-8000-0000000000a3";
const MANAGER_ROOM_ID = "e0000000-0000-4000-8000-0000000000b4";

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
 * Creates the auth-FK-dependent host fixtures (demo-login code + owned
 * property + room) AFTER the host auth user exists. These were previously
 * raw-inserted in seed.sql (which had to replicate GoTrue's internal
 * auth.users/auth.identities columns to satisfy the FKs at apply time).
 * Moving them here makes the auth user the single source of truth: seed.sql
 * stays guest-path only, and these rows are created once globalSetup has run
 * ensureHostUser(). Idempotent — safe to re-run locally.
 */
async function ensureHostFixtures() {
  // demo-login code for the host (looked up by /api/auth/demo-login).
  await dbQuery(
    `insert into demo_access_codes (email, code, auth_user_id)
     values ($1, '123456', $2)
     on conflict (email, code) do nothing`,
    [HOST_EMAIL, HOST_ID],
  );

  // Host-owned property (manager routes gate on owner_user_id). The auth FK
  // is ON DELETE SET NULL, so DO UPDATE restores owner_user_id if the auth
  // user was deleted + re-seeded between runs.
  await dbQuery(
    `insert into properties (
       id, name, address, description, currency,
       stripe_charges_enabled, owner_user_id, settings
     )
     values (
       $1,
       'E2E Manager Hotel',
       'Via Manager 1, Testville',
       'E2E owned fixture',
       'EUR',
       true,
       $2,
       jsonb_build_object(
         'checkInTime',  '15:00',
         'checkOutTime', '11:00',
         'houseRules',   'Existing rules'
       )
     )
     on conflict (id) do update set owner_user_id = excluded.owner_user_id`,
    [MANAGER_PROPERTY_ID, HOST_ID],
  );

  await dbQuery(
    `insert into rooms (id, property_id, name, type, price, max_guests, active)
     values ($1, $2, 'E2E Manager Room', 'double', 120.00, 4, true)
     on conflict (id) do nothing`,
    [MANAGER_ROOM_ID, MANAGER_PROPERTY_ID],
  );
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
  await ensureHostFixtures();
  await dbQuery(
    `delete from bookings where room_id in (
       select id from rooms where property_id::text like 'e0000000%'
     )`,
  );
}
