#!/usr/bin/env node
/**
 * #462 — Backfill: move pre-existing check-in-instruction photos out of the
 * PUBLIC `room-photos` bucket into the PRIVATE `checkin-photos` bucket
 * (migration 120), and rewrite the stored URLs to long-lived signed URLs.
 *
 * Migration 120 + the checkin-photo route change (B·N-1/B-8, PR #461) only
 * fixed NEW uploads. Photos uploaded before that — door codes, keyboxes —
 * remain publicly enumerable at
 *   {SUPABASE_URL}/storage/v1/object/public/room-photos/checkin/...
 * until this backfill runs.
 *
 * What it does, per environment:
 *   1. Scans properties.access_info.photos[] and rooms.access_info.photos[]
 *      for URLs on the public room-photos bucket (checkin/ prefix).
 *   2. Copies each object to checkin-photos (download → upload, upsert).
 *   3. Mints a 10-year signed URL (same policy as the upload route) and
 *      rewrites the JSON — only after the copy succeeded.
 *   4. Deletes the public original — only after the DB rewrite succeeded.
 *   5. Sweeps ORPHANED checkin/* objects in room-photos (left behind by
 *      re-uploads; unreferenced but still public) into the private bucket.
 *
 * Idempotent: already-signed URLs don't match the public pattern and are
 * skipped; a re-run after full success finds nothing to do.
 *
 * KNOWN CONSEQUENCE: access-info emails already sent contain the public
 * URLs; those <img>s stop rendering once the originals are deleted. That is
 * the point of the exercise — the stay portal re-renders from access_info
 * and keeps working with the new signed URLs.
 *
 * Usage (dry-run by default; nothing is written without --apply):
 *   export NEXT_PUBLIC_SUPABASE_URL=...   # env under repair
 *   export SUPABASE_SERVICE_ROLE_KEY=...
 *   node scripts/backfill-checkin-photos.mjs           # report only
 *   node scripts/backfill-checkin-photos.mjs --apply   # migrate
 */
import { createClient } from "@supabase/supabase-js";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !key) {
  console.error("Set NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY.");
  process.exit(1);
}
const APPLY = process.argv.includes("--apply");
const admin = createClient(url, key, { auth: { persistSession: false } });

// Matches the upload route: 10 years, effectively permanent for a door photo.
const SIGNED_URL_EXPIRY_SECONDS = 10 * 365 * 24 * 60 * 60;

const PUBLIC_PREFIX = `${url.replace(/\/$/, "")}/storage/v1/object/public/room-photos/`;

/** room-photos storage path for a public URL, or null if it isn't one. */
function publicPath(photoUrl) {
  if (typeof photoUrl !== "string" || !photoUrl.startsWith(PUBLIC_PREFIX)) return null;
  const raw = photoUrl.slice(PUBLIC_PREFIX.length).split("?")[0];
  const path = decodeURIComponent(raw);
  // Only the check-in prefix — never touch actual room gallery photos.
  return path.startsWith("checkin/") ? path : null;
}

/** Copy one object room-photos → checkin-photos and return a signed URL. */
async function migrateObject(path) {
  const { data: blob, error: dlErr } = await admin.storage.from("room-photos").download(path);
  if (dlErr) throw new Error(`download ${path}: ${dlErr.message}`);
  const { error: upErr } = await admin.storage
    .from("checkin-photos")
    .upload(path, blob, { contentType: blob.type || "image/jpeg", upsert: true });
  if (upErr) throw new Error(`upload ${path}: ${upErr.message}`);
  const { data: signed, error: signErr } = await admin.storage
    .from("checkin-photos")
    .createSignedUrl(path, SIGNED_URL_EXPIRY_SECONDS);
  if (signErr || !signed) throw new Error(`sign ${path}: ${signErr?.message ?? "no data"}`);
  return signed.signedUrl;
}

let migrated = 0;
let rowsUpdated = 0;
let deleted = 0;
let failures = 0;
const migratedPaths = new Set();

/** Rewrite one row's access_info.photos; returns the paths it migrated. */
async function processRow(table, row) {
  const info = row.access_info;
  const photos = Array.isArray(info?.photos) ? info.photos : [];
  const targets = photos.map(publicPath);
  if (!targets.some(Boolean)) return;

  console.log(`${APPLY ? "" : "[dry-run] "}${table} ${row.id}: ${targets.filter(Boolean).length} public photo(s)`);
  if (!APPLY) {
    migrated += targets.filter(Boolean).length;
    return;
  }

  const next = [...photos];
  const donePaths = [];
  for (let i = 0; i < photos.length; i++) {
    const path = targets[i];
    if (!path) continue;
    try {
      next[i] = await migrateObject(path);
      donePaths.push(path);
      migrated++;
    } catch (e) {
      failures++;
      console.error(`  ✗ ${e.message} — leaving this URL untouched`);
    }
  }
  if (donePaths.length === 0) return;

  const { error: updErr } = await admin
    .from(table)
    .update({ access_info: { ...info, photos: next } })
    .eq("id", row.id);
  if (updErr) {
    failures++;
    console.error(`  ✗ ${table} ${row.id} update failed: ${updErr.message} — public originals NOT deleted`);
    return;
  }
  rowsUpdated++;

  // Delete the public originals only now that nothing references them.
  const { error: rmErr } = await admin.storage.from("room-photos").remove(donePaths);
  if (rmErr) {
    failures++;
    console.error(`  ✗ cleanup of ${donePaths.length} public original(s) failed: ${rmErr.message} — re-run to retry`);
  } else {
    deleted += donePaths.length;
    for (const p of donePaths) migratedPaths.add(p);
  }
}

async function sweepOrphans() {
  // Anything still under room-photos/checkin/ after the referenced pass is an
  // orphan (re-upload leftovers) — unreferenced but still publicly readable.
  const { data: objects, error } = await admin.storage
    .from("room-photos")
    .list("checkin", { limit: 1000 });
  if (error) {
    console.error(`orphan sweep list failed: ${error.message}`);
    failures++;
    return;
  }
  const orphans = (objects ?? []).map((o) => `checkin/${o.name}`).filter((p) => !migratedPaths.has(p));
  if (orphans.length === 0) return;

  console.log(`${APPLY ? "" : "[dry-run] "}orphan sweep: ${orphans.length} unreferenced public checkin object(s)`);
  if (!APPLY) return;

  for (const path of orphans) {
    try {
      // Preserve into the private bucket (no signed URL needed — unreferenced),
      // then remove the public copy.
      const { data: blob, error: dlErr } = await admin.storage.from("room-photos").download(path);
      if (dlErr) throw new Error(dlErr.message);
      const { error: upErr } = await admin.storage
        .from("checkin-photos")
        .upload(path, blob, { contentType: blob.type || "image/jpeg", upsert: true });
      if (upErr) throw new Error(upErr.message);
      const { error: rmErr } = await admin.storage.from("room-photos").remove([path]);
      if (rmErr) throw new Error(rmErr.message);
      deleted++;
    } catch (e) {
      failures++;
      console.error(`  ✗ orphan ${path}: ${e.message}`);
    }
  }
}

const { data: props, error: pErr } = await admin
  .from("properties")
  .select("id, access_info")
  .not("access_info", "is", null);
if (pErr) {
  console.error("properties query failed:", pErr.message);
  process.exit(1);
}
const { data: rooms, error: rErr } = await admin
  .from("rooms")
  .select("id, access_info")
  .not("access_info", "is", null);
if (rErr) {
  console.error("rooms query failed:", rErr.message);
  process.exit(1);
}

for (const row of props ?? []) await processRow("properties", row);
for (const row of rooms ?? []) await processRow("rooms", row);
await sweepOrphans();

console.log(
  `\n${APPLY ? "" : "[dry-run] "}done — photos migrated: ${migrated}, rows updated: ${rowsUpdated}, public objects deleted: ${deleted}, failures: ${failures}`,
);
if (failures > 0) process.exit(1);
