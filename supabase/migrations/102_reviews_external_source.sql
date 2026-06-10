-- 102_reviews_external_source.sql (#310 Phase 0)
-- reviews can come from external sources (Google Business Profile) that have no
-- Bedly booking. Add a direct property_id link (+ external columns), backfill it
-- for existing booking-derived rows, and rewrite RLS to scope by property_id OR
-- the legacy booking chain.

alter table reviews
  add column if not exists property_id         uuid references properties(id) on delete cascade,
  add column if not exists external_id          text,
  add column if not exists external_reply_id    text,
  add column if not exists reviewer_name         text,
  add column if not exists reviewer_photo        text,
  add column if not exists reply_text            text,
  add column if not exists external_created_at   timestamptz;

-- Backfill property_id from the booking chain so ALL rows carry the direct link.
update reviews r
  set property_id = rm.property_id
  from bookings b
  join rooms rm on rm.id = b.room_id
  where r.booking_id = b.id and r.property_id is null;

-- Dedup external reviews: one row per (source, external_id).
create unique index if not exists reviews_external_uniq
  on reviews (source, external_id) where external_id is not null;

create index if not exists idx_reviews_property_id on reviews (property_id);

-- RLS: own a review via the direct property_id OR the legacy booking chain.
drop policy if exists "reviews_select_own" on reviews;
create policy "reviews_select_own" on reviews for select using (
  property_id in (select get_my_property_ids())
  or exists (
    select 1 from bookings b join rooms r on r.id = b.room_id
    where b.id = reviews.booking_id and r.property_id in (select get_my_property_ids())
  )
);
