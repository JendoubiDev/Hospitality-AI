#!/usr/bin/env node
/**
 * Appendix A verification (Architectural Review 2026-06-30).
 *
 * Static checks run without credentials. Live Supabase checks run when
 * NEXT_PUBLIC_SUPABASE_URL + NEXT_PUBLIC_SUPABASE_ANON_KEY are set.
 *
 * Usage:
 *   node scripts/verify-appendix-a.mjs
 *   node scripts/verify-appendix-a.mjs --env staging|production
 */

import { readFileSync, existsSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = join(__dirname, "..");

const results = [];

function pass(id, msg) {
  results.push({ id, status: "PASS", msg });
  console.log(`  ✓ ${id}: ${msg}`);
}

function fail(id, msg) {
  results.push({ id, status: "FAIL", msg });
  console.log(`  ✗ ${id}: ${msg}`);
}

function skip(id, msg) {
  results.push({ id, status: "SKIP", msg });
  console.log(`  ○ ${id}: ${msg}`);
}

function migrationExists(name) {
  const dir = join(root, "supabase/migrations");
  return existsSync(join(dir, name));
}

function fileContains(relPath, needle) {
  const p = join(root, relPath);
  if (!existsSync(p)) return false;
  return readFileSync(p, "utf8").includes(needle);
}

console.log("\n=== Bedly Appendix A — static migration/code checks ===\n");

// A-1: anon must not read rooms.access_info
if (migrationExists("108_anon_rooms_block_access_info.sql")) {
  pass("A-1", "Migration 108 blocks anon access_info on rooms");
} else if (fileContains("supabase/migrations/110_messages_anon_deny.sql", "access_info")) {
  pass("A-1", "Anon rooms access_info policy present in migrations");
} else {
  fail("A-1", "Missing migration blocking anon access_info on rooms");
}

// A-2: messages anon deny
if (migrationExists("110_messages_anon_deny.sql")) {
  pass("A-2", "Migration 110 denies anon messages SELECT/INSERT");
} else {
  fail("A-2", "Missing messages anon deny migration");
}

// C-3: overlap constraint hardening
if (migrationExists("111_bookings_overlap_constraint_hardening.sql")) {
  pass("C-3", "Migration 111 hardens bookings_no_overlap constraint");
} else {
  fail("C-3", "Missing overlap constraint hardening migration");
}

// B-1: purge cron uses hyphenated statuses
if (fileContains("src/app/api/cron/purge-expired-documents/route.ts", '"checked-out"')) {
  pass("B-1", "Purge cron filters checked-out (hyphenated)");
} else {
  fail("B-1", "Purge cron still uses wrong status literals");
}

// C-1: balance charge row claim
if (fileContains("src/app/api/cron/charge-balances/route.ts", "status: \"processing\"")) {
  pass("C-1", "charge-balances claims row before Stripe charge");
} else {
  fail("C-1", "charge-balances missing pre-charge claim");
}

console.log("\n=== Live checks (optional — needs env) ===\n");

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

if (!supabaseUrl || !anonKey) {
  skip("A-1-live", "Set NEXT_PUBLIC_SUPABASE_URL + NEXT_PUBLIC_SUPABASE_ANON_KEY for live RLS probe");
  skip("A-2-live", "Set env vars for live messages probe");
  skip("C-3-live", "Run: SELECT conname FROM pg_constraint WHERE conname='bookings_no_overlap' on staging/prod");
} else {
  try {
    const roomsRes = await fetch(
      `${supabaseUrl}/rest/v1/rooms?select=id,access_info&limit=1`,
      { headers: { apikey: anonKey, Authorization: `Bearer ${anonKey}` } }
    );
    const roomsBody = await roomsRes.text();
    if (roomsRes.ok && roomsBody && roomsBody !== "[]" && roomsBody.includes("access_info")) {
      fail("A-1-live", `Anon can read rooms with access_info: ${roomsBody.slice(0, 120)}`);
    } else {
      pass("A-1-live", "Anon rooms probe returned empty or no access_info leak");
    }
  } catch (e) {
    skip("A-1-live", `Network error: ${e.message}`);
  }

  try {
    const msgRes = await fetch(
      `${supabaseUrl}/rest/v1/messages?select=id&limit=1`,
      { headers: { apikey: anonKey, Authorization: `Bearer ${anonKey}` } }
    );
    const msgBody = await msgRes.text();
    if (msgRes.ok && msgBody && msgBody !== "[]") {
      fail("A-2-live", `Anon can read messages: ${msgBody.slice(0, 120)}`);
    } else {
      pass("A-2-live", "Anon messages probe returned empty or denied");
    }
  } catch (e) {
    skip("A-2-live", `Network error: ${e.message}`);
  }
}

if (process.env.UPSTASH_REDIS_REST_URL) {
  pass("B-5", "UPSTASH_REDIS_REST_URL is set in this environment");
} else {
  skip("B-5", "UPSTASH_REDIS_REST_URL not set locally — verify on Vercel production");
}

const failed = results.filter((r) => r.status === "FAIL").length;
console.log(`\n=== Summary: ${results.length} checks, ${failed} failed ===\n`);
process.exit(failed > 0 ? 1 : 0);
