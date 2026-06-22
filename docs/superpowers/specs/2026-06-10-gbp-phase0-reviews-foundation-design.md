# Spec — GBP Phase 0: reviews external-source foundation (#310)

**Date:** 2026-06-10
**Origin:** Issue #310 (Google Business Profile integration). Ali's triage split it into 4 phases; the whole Google side is gated behind a 2–4 week OAuth app verification (kicked off separately — see `docs/google-oauth-verification.md`). **Phase 0 is the no-Google-dependency slice**: the schema + RLS + Reviews-page UI that lets external (Google) reviews exist and render, so the surface is ready the moment OAuth clears. Testable now with seeded `source='google'` rows.

## Decision

Make the `reviews` table and the Recensioni page first-class for non-booking reviews, behind a clean `property_id` link, and add source-filter UI. No Google API code in this phase.

## The foundational problem

`reviews` (migration 066) links to a property ONLY through `booking_id → bookings → rooms → property`. The list query (`/api/reviews-list`) uses `bookings!inner(...rooms!inner(...property_id))` and RLS (`reviews_select_own`) joins the same chain. A Google review has **no booking** → it would be invisible to both. So we add a direct `property_id` on `reviews`, backfill it for existing rows, point reads at it, and rewrite RLS to use it.

## Migration (102)

```sql
alter table reviews
  add column if not exists property_id        uuid references properties(id) on delete cascade,
  add column if not exists external_id         text,        -- google_review_id (dedup key)
  add column if not exists external_reply_id   text,        -- replies.create id (Phase 3)
  add column if not exists reviewer_name        text,        -- external reviewer display name
  add column if not exists reviewer_photo       text,        -- URL only, no binary
  add column if not exists reply_text           text,        -- the posted reply (external or stored)
  add column if not exists external_created_at  timestamptz; -- review time at the source

-- Backfill property_id for existing booking-derived reviews so ALL rows carry
-- the direct link and reads can stop relying on the booking inner-join.
update reviews r
  set property_id = rm.property_id
  from bookings b
  join rooms rm on rm.id = b.room_id
  where r.booking_id = b.id and r.property_id is null;

-- Dedup: one row per external review per source. Partial (only external rows).
create unique index if not exists reviews_external_uniq
  on reviews (source, external_id) where external_id is not null;

create index if not exists idx_reviews_property_id on reviews (property_id);
```

`booking_id` is already nullable (066) — no change.

### RLS rewrite

`reviews_select_own` currently requires a booking. Rewrite to allow ownership via **either** the direct `property_id` OR the legacy booking chain (keep both so any pre-backfill edge row stays visible):

```sql
drop policy if exists "reviews_select_own" on reviews;
create policy "reviews_select_own" on reviews for select using (
  property_id in (select get_my_property_ids())
  or exists (
    select 1 from bookings b join rooms r on r.id = b.room_id
    where b.id = reviews.booking_id and r.property_id in (select get_my_property_ids())
  )
);
```

(`get_my_property_ids()` is the established SETOF-uuid RLS helper used across the schema.)

## Writers

- **`/api/reviews` (guest submission, admin client):** set `property_id` on insert — resolve it from the booking's room→property (the route already has the booking context). So new direct reviews carry the link going forward; backfill covers old ones.
- **No new writer for Google reviews in Phase 0** — the sync cron (Phase 2) is the future writer. For testing, seed `source='google'` rows directly.

## Reads

- **`/api/reviews-list`:** switch from the `bookings!inner` scoping to **`property_id`-direct**: `.eq("property_id", propertyId)`, with `bookings(booking_ref, …)` as a LEFT (non-inner) embed so booking-less Google reviews are included. Returns `source`, `reviewer_name`, `reviewer_photo`, `reply_text`, `external_reply_id` alongside the existing fields.
- Other reviews readers (`review-info`, `notifications`, `cron/review-requests`) are booking-scoped by nature and unchanged in Phase 0.

## Recensioni page UI (`src/app/manager/reviews/page.tsx`)

- **Source filter tabs:** All / Bedly / Google (reuse the existing toolbar/Tabs pattern; "Bedly" = `source != 'google'`, "Google" = `source = 'google'`). Default All.
- **Google badge** on `source === 'google'` rows (small Google glyph next to "via google").
- **External reviewer rendering:** when `source === 'google'`, show `reviewer_name` (+ `reviewer_photo` avatar if present) instead of the Bedly guest name; show `external_created_at` as the date; hide the `#booking_ref` chip (no booking).
- **Reply state:** if `reply_text` / `external_reply_id` present, show a "Già risposto" state with the reply text (read-only in Phase 0 — the "Pubblica su Google" action is Phase 3). The existing `ReviewResponseTool` (AI draft) stays as-is; no posting wired yet.
- All copy localized (EN/IT/DE/FR) per the existing i18n pattern; one new badge/tab key set.

## Fixtures / test

- Seed a couple of `source='google'` reviews (with `property_id`, `reviewer_name`, `reviewer_photo`, `external_id`, `external_created_at`, one with `reply_text`) on a test property so the filter tabs + badge + external rendering are exercisable without any Google API.
- Unit: `reviews-list` returns booking-less google rows scoped by property_id; the dedup unique index rejects a duplicate `(source, external_id)`.
- (Phase 0 is in-dashboard — a Wave-3-style manager E2E scenario for the filter tabs is a nice-to-have, deferred unless cheap.)

## Out of scope (later phases)

- OAuth connect UI + `gbp_connections` table + token storage (Phase 1 — decided: **Supabase Vault** for the encrypted refresh tokens).
- Background sync cron (Phase 2).
- One-click "Pubblica su Google" reply posting via `replies.create/update` (Phase 3).
- Booking.com / Airbnb review sync (separate issues).

## Risks / mitigations

- **RLS regression:** the rewrite is the sensitive bit. Mitigation: keep BOTH ownership paths (property_id OR booking-chain) so no existing review drops out; a unit/integration check that a host sees their own booking-derived AND a seeded property_id-direct review, and NOT another property's.
- **Backfill on a large table:** `reviews` is tiny (pilot phase); the one-shot `update … from` is instant. No `CONCURRENTLY` needed.
- **Migration parity:** apply 102 to staging at merge; production at promote (after verifying 0 rows violate the new dedup index — they won't, no external rows exist yet).
- **Concurrent sessions:** implement in an isolated worktree; merge latest main first.
