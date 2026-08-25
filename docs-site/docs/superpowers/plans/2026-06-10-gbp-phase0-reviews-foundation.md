# GBP Phase 0 — Reviews External-Source Foundation Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make `reviews` + the Recensioni page first-class for non-booking (Google) reviews — a direct `property_id` link, RLS rewrite, external-source columns, source-filter UI — with no Google API code, so the surface is ready when OAuth verification clears.

**Architecture:** Add `property_id` + external columns to `reviews` (migration 102), backfill `property_id` from the booking chain, repoint reads/RLS at `property_id`. Recensioni page gains All/Bedly/Google filter tabs + external-reviewer rendering. Seeded `source='google'` rows make it all testable now.

**Tech Stack:** Supabase (Postgres + RLS), Next.js App Router, the existing manager Reviews surface + i18n.

**Spec:** `docs/superpowers/specs/2026-06-10-gbp-phase0-reviews-foundation-design.md`

**Execution context:** ⚠️ Other sessions may be active. Execute in an isolated git worktree (`superpowers:using-git-worktrees`), branch `feat/gbp-phase0`, off current `origin/main`. Ship via PR to main. Local Supabase + Colima must run (reuse the running stack; DB container `supabase_db_e2e-foundation`, same schema). `.env.e2e.local` from `supabase status -o env` keys for booting the app.

**Verified facts:**
- `reviews` (migration 066): `id, booking_id (nullable, FK bookings), guest_id, rating, comment, source text NOT NULL DEFAULT 'direct', created_at`. RLS `reviews_select_own` joins `booking → rooms → property` via `get_my_property_ids()` (SETOF-uuid helper). NO `property_id` column.
- `/api/reviews-list/route.ts`: `requireAuth()` + `getPropertyId()`, query `.select("*, guests(...), bookings!inner(booking_ref, check_in, check_out, rooms!inner(name, property_id))").eq("bookings.rooms.property_id", propertyId)`. The `!inner` excludes booking-less reviews.
- `/api/reviews/route.ts` (guest submission): has `booking` with `rooms(property_id)` (line ~41); inserts `{ booking_id, guest_id, rating, comment, source: "bedly" }` (line ~53).
- `src/app/manager/reviews/page.tsx`: `type Review` (id, rating, comment, source, created_at, guests, bookings); `type Filter = "all" | "needs-response" | "month"`; `ReviewCard` derives `guest`/`booking`; meta renders `via {review.source}` + `#{booking.booking_ref}`. Uses `useI18n()`.
- i18n: `src/lib/i18n/translations.ts` flat `"key": { en, it, de, fr }`. Filter keys like `filter.all` exist.
- Privacy: `src/app/(legal)/privacy/page.tsx` + `it/de/fr/privacy/page.tsx` — section-based (`<section><h2>N. Title</h2>…`).
- `get_my_property_ids()` RLS helper defined in migration 024.

---

### Task 0: Worktree

- [ ] **Step 1:** Worktree via `superpowers:using-git-worktrees`: branch `feat/gbp-phase0` off `origin/main`. `pnpm install`.
- [ ] **Step 2:** `colima status || colima start`; reuse/`supabase start`. Write `.env.e2e.local`. `pnpm vitest run 2>&1 | tail -2` → baseline green.

### Task 1: Migration 102 — columns + backfill + dedup index + RLS rewrite

**Files:**
- Create: `supabase/migrations/102_reviews_external_source.sql`

- [ ] **Step 1:** Write the migration:

```sql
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
```

- [ ] **Step 2:** Apply to local + verify (DB container `supabase_db_e2e-foundation`):

```bash
cat supabase/migrations/102_reviews_external_source.sql | docker exec -i supabase_db_e2e-foundation psql -U postgres -d postgres -v ON_ERROR_STOP=1
docker exec supabase_db_e2e-foundation psql -U postgres -d postgres -c "\d reviews" | grep -E "property_id|external_id|reviewer|reply_text"
docker exec supabase_db_e2e-foundation psql -U postgres -d postgres -c "select count(*) filter (where property_id is null) as null_pid, count(*) total from reviews"
```

Expected: the new columns present; `null_pid` = count of reviews with no booking (should be 0 if all existing reviews have bookings). Re-run the file → idempotent (no errors).
- [ ] **Step 3: Commit**

```bash
git add supabase/migrations/102_reviews_external_source.sql
git commit -m "feat(#310): migration 102 — reviews property_id + external-source columns + RLS"
```

### Task 2: Writers — insert sets property_id; reviews-list reads property_id-direct

**Files:**
- Modify: `src/app/api/reviews/route.ts`, `src/app/api/reviews-list/route.ts`
- Test: `src/app/api/reviews-list/__tests__/route.test.ts` (create)

- [ ] **Step 1:** `/api/reviews/route.ts` — set `property_id` on the guest-submission insert. The `booking` select already pulls `rooms(property_id)`. Extract it and add to the insert:

```ts
  // booking.rooms is the embedded room; pull its property_id for the direct link.
  const room = Array.isArray(booking.rooms) ? booking.rooms[0] : booking.rooms;
  const propertyId = (room as { property_id?: string } | null)?.property_id ?? null;
  // …in the .insert({...}):
  //   booking_id: bookingId,
  //   property_id: propertyId,   // #310: direct link (backfill covers old rows)
  //   guest_id: booking.guest_id,
  //   rating, comment: comment || null, source: "bedly",
```

Add `property_id: propertyId` to the existing insert object.
- [ ] **Step 2:** `/api/reviews-list/route.ts` — switch from `bookings!inner` to `property_id`-direct so booking-less Google reviews are included; `bookings` becomes a LEFT embed:

```ts
  const { data, error } = await supabase
    .from("reviews")
    .select("*, guests(name, email), bookings(booking_ref, check_in, check_out, rooms(name))")
    .eq("property_id", propertyId)
    .order("created_at", { ascending: false });
```

(Note: dropping `!inner` makes `bookings`/`rooms` left joins; remove the now-invalid `.eq("bookings.rooms.property_id", …)` — scoping is now the direct `.eq("property_id", propertyId)`.)
- [ ] **Step 3:** Write a unit test for the list-route query shape. Mock `requireAuth` + `getPropertyId` + the supabase chain; assert the route selects with `.eq("property_id", propertyId)` (not the booking-inner path) and returns the rows. Follow the mock style of `src/app/api/bookings/__tests__/route.test.ts`:

```ts
import { describe, it, expect, vi } from "vitest";

const eqMock = vi.fn().mockReturnValue({ order: () => Promise.resolve({ data: [{ id: "r1", source: "google", property_id: "p1" }], error: null }) });
const selectMock = vi.fn().mockReturnValue({ eq: (col: string, val: string) => { eqMock(col, val); return eqMock.mock.results.at(-1)!.value; } });
vi.mock("@/lib/supabase/auth-guard", () => ({
  requireAuth: vi.fn().mockResolvedValue({ supabase: { from: () => ({ select: selectMock }) }, error: null }),
}));
vi.mock("@/lib/supabase/get-property-id", () => ({ getPropertyId: vi.fn().mockResolvedValue("p1") }));

const { GET } = await import("../route");

describe("GET /api/reviews-list — property_id-direct scoping (#310)", () => {
  it("scopes by reviews.property_id (includes booking-less google reviews)", async () => {
    const res = await GET();
    expect(eqMock).toHaveBeenCalledWith("property_id", "p1");
    const body = await res.json();
    expect(body[0]).toMatchObject({ source: "google", property_id: "p1" });
  });
});
```

Adjust the mock chain to the real call order if the assertion shape differs; the key assertion is `.eq("property_id", "p1")`.
- [ ] **Step 4:** Run `pnpm vitest run src/app/api/reviews-list 2>&1 | tail -3` → pass. `npx tsc --noEmit`. Manual: boot app, `curl -s localhost:3000/api/reviews-list` won't work unauthenticated — instead verify via the page in Task 3.
- [ ] **Step 5: Commit**

```bash
git add src/app/api/reviews/route.ts src/app/api/reviews-list/route.ts src/app/api/reviews-list/__tests__/route.test.ts
git commit -m "feat(#310): reviews insert sets property_id; reviews-list scopes by property_id"
```

### Task 3: Recensioni page — source filter tabs + Google badge + external rendering

**Files:**
- Modify: `src/app/manager/reviews/page.tsx`, `src/lib/i18n/translations.ts`

- [ ] **Step 1:** Extend the `Review` type with the new fields:

```ts
type Review = {
  id: string;
  rating: number;
  comment: string | null;
  source: string;
  created_at: string;
  external_created_at: string | null;
  reviewer_name: string | null;
  reviewer_photo: string | null;
  reply_text: string | null;
  external_reply_id: string | null;
  guests: { name: string; email: string } | null;
  bookings: { booking_ref: string; check_in: string; check_out: string; rooms: { name: string } | null } | null;
};
```

- [ ] **Step 2:** Add a source filter alongside the existing `Filter`. Add a `SourceFilter` state (`"all" | "bedly" | "google"`) and tab buttons (reuse the page's existing button/tab styling — read how the existing `Filter` tabs render and mirror them). Filter logic: `bedly` = `source !== "google"`, `google` = `source === "google"`. Apply in the existing `useMemo` that derives the visible list.
- [ ] **Step 3:** In `ReviewCard`, branch the identity + meta rendering on `source`:

```tsx
  const isGoogle = review.source === "google";
  const displayName = isGoogle ? (review.reviewer_name || "Google user") : (guest?.name || "Guest");
  const displayDate = isGoogle ? (review.external_created_at || review.created_at) : review.created_at;
  // avatar: when isGoogle && review.reviewer_photo → <img src={reviewer_photo}…> (else initials/placeholder)
  // meta line: `via {isGoogle ? "Google" : review.source}` + a small Google badge when isGoogle
  // hide the #booking_ref chip when isGoogle (no booking)
  // when review.reply_text || review.external_reply_id → show a read-only "Già risposto" block with reply_text
```

The "Pubblica su Google" action is Phase 3 — Phase 0 only shows the existing AI-draft tool (unchanged) + the read-only replied state. Use a Google glyph (inline SVG or a lucide icon if a suitable one exists; a small "G" badge is acceptable — keep it DS-consistent, no arbitrary colors beyond a neutral badge).
- [ ] **Step 4:** i18n — add keys to `translations.ts` (all 4 locales): `reviews.filter.all` / `reviews.filter.bedly` / `reviews.filter.google` (if not reusing existing `filter.all`), `reviews.replied` ("Already replied" / "Già risposto" / "Bereits beantwortet" / "Déjà répondu"), `reviews.sourceGoogle` ("Google"). Verify diacritics.
- [ ] **Step 5:** Run `pnpm vitest run 2>&1 | tail -2` (widget-translations parity test must still pass with the new keys present in all locales), `npx tsc --noEmit`, `pnpm lint`. Then manual-verify in Task 4 (needs seeded google rows).
- [ ] **Step 6: Commit**

```bash
git add src/app/manager/reviews/page.tsx src/lib/i18n/translations.ts
git commit -m "feat(#310): Recensioni page — source filter tabs, Google badge, external-reviewer rendering"
```

### Task 4: Seed google reviews + verify the surface

**Files:**
- Modify: `e2e/fixtures/seed.sql` (add a few `source='google'` reviews on a fixture property)

- [ ] **Step 1:** Add idempotent seed rows (use the guest-path fixture property `e0000000-0000-4000-8000-0000000000a1` "E2E Hotel" so they're visible when testing; fixed UUIDs):

```sql
-- #310 Phase 0: external (Google) reviews for the Recensioni surface.
insert into reviews (id, property_id, source, rating, comment, reviewer_name, reviewer_photo, external_id, external_created_at, reply_text)
values
  ('e0000000-0000-4000-8000-00000000e001', 'e0000000-0000-4000-8000-0000000000a1', 'google', 5,
   'Lovely stay, great host!', 'Anna B.', null, 'grev_001', now() - interval '5 days', null),
  ('e0000000-0000-4000-8000-00000000e002', 'e0000000-0000-4000-8000-0000000000a1', 'google', 4,
   'Clean and central.', 'Marco R.', null, 'grev_002', now() - interval '12 days', 'Thanks Marco, come back soon!')
on conflict (id) do nothing;
```

- [ ] **Step 2:** Apply: `cat e2e/fixtures/seed.sql | docker exec -i supabase_db_e2e-foundation psql -U postgres -d postgres -v ON_ERROR_STOP=1` → no errors. Verify dedup index works: re-inserting `(source='google', external_id='grev_001')` with a different id must fail:

```bash
docker exec supabase_db_e2e-foundation psql -U postgres -d postgres -c "insert into reviews (id, property_id, source, rating, external_id) values (gen_random_uuid(), 'e0000000-0000-4000-8000-0000000000a1', 'google', 3, 'grev_001')" 2>&1 | grep -i "duplicate\|unique" && echo "DEDUP OK"
```

- [ ] **Step 3:** Manual surface check: boot the app (prod build, env sourced), log in as the manager host (the Wave-3 demo-login fixture, or any owned-property session) — BUT note the google reviews are seeded on E2E Hotel (null owner). To see them in the dashboard, either (a) temporarily set E2E Hotel's `owner_user_id` to the demo host for the check, or (b) seed the google reviews on the Wave-3 owned property `e0000000-0000-4000-8000-0000000000a3` instead. **Prefer (b)** — change the seed `property_id` to the owned manager property so the authenticated host sees them. Then: `/manager/reviews` shows the 2 google reviews with the Google badge, the filter tabs narrow correctly (Google → 2, Bedly → only non-google), the replied one shows its reply_text. Fix any selector/render issue.
- [ ] **Step 4: Commit**

```bash
git add e2e/fixtures/seed.sql
git commit -m "feat(#310): seed google reviews fixture for the Recensioni surface"
```

### Task 5: Privacy-policy "Google Business Profile data" paragraph

**Files:**
- Modify: `src/app/(legal)/privacy/page.tsx`, `src/app/it/privacy/page.tsx`, `src/app/de/privacy/page.tsx`, `src/app/fr/privacy/page.tsx`

- [ ] **Step 1:** Read the EN privacy page structure (section list). Add a new `<section>` (after the "Data We Collect" / third-party-services section — place it where third-party integrations are described; if none, after "Data We Collect"). EN copy:

> **Google Business Profile data.** If you connect your Google Business Profile to Bedly, we access the reviews of the location(s) you explicitly select, using Google's Business Profile APIs and the `business.manage` scope, solely to (a) display those reviews in your Bedly dashboard and (b) post replies you write or approve. We do not modify any other Business Profile data, and we do not access locations you have not connected. Refresh tokens are encrypted at rest and used only for review sync and replies you initiate. This Google user data is shown only to you (the authenticated property owner), is never sold or shared with third parties, and Bedly's use complies with the Google API Services User Data Policy, including the Limited Use requirements. You can revoke access at any time from Settings → Integrations or from your Google Account permissions.

- [ ] **Step 2:** Add localized equivalents to the it/de/fr privacy pages, matching each page's section style + numbering. Keep the meaning identical; native phrasing (don't machine-translate awkwardly — mirror the existing localized sections' register). Verify diacritics.
- [ ] **Step 3:** `npx tsc --noEmit` + `pnpm lint` (pages are static JSX — confirm they compile). Visually confirm the EN section renders by booting + opening `/privacy` (or trust tsc since it's static copy).
- [ ] **Step 4: Commit**

```bash
git add "src/app/(legal)/privacy/page.tsx" src/app/it/privacy/page.tsx src/app/de/privacy/page.tsx src/app/fr/privacy/page.tsx
git commit -m "docs(#310): privacy policy — Google Business Profile data + Limited Use disclosure"
```

### Task 6: Verify + docs + PR

**Files:**
- Modify: `docs/architecture.html` (reviews table gains external-source columns — update the reviews node note if present; validate JSON if edited)

- [ ] **Step 1:** Full verification: `pnpm vitest run` (all green incl. new list-route + translations parity), `npx tsc --noEmit`, `pnpm lint` (0 errors). Boot prod build; manual: `/manager/reviews` filter tabs + Google badge + replied state all correct (per Task 4 Step 3).
- [ ] **Step 2:** `docs/architecture.html`: if there's a `reviews` table node, note the external-source columns + that it now links directly via `property_id`. Validate the JSON block parses. If awkward, skip (note in report).
- [ ] **Step 3:** Apply migration 102 to **staging** via the Supabase MCP (`apply_migration`, project `agtahelcbqaqhwaqqius`) after confirming 0 null-property reviews / 0 dedup violations on staging. (Production at promote.)
- [ ] **Step 4: Commit + push + PR**

```bash
git add docs/architecture.html 2>/dev/null
git commit -m "docs(#310): architecture note — reviews external-source columns" || true
git push -u origin feat/gbp-phase0
```

Merge latest `origin/main` into the branch (resolve conflicts in `seed.sql` / `translations.ts` / migration numbering — if main added a 102, renumber to 103). Re-run `pnpm vitest run`. Open the PR to main. Body: Phase 0 of #310 (no Google API), the migration (102, applied to staging), the RLS rewrite, the reviews-list repoint, the Recensioni filter UI, the privacy-policy disclosure, the seeded google reviews. Call out the RLS change for review. Note Phases 1–3 (OAuth/sync/reply) remain, gated on Google verification (kit in `docs/google-oauth-verification.md`). Watch CI to green; leave merge to the user.

---

## Self-review notes

- **Spec coverage:** migration + backfill + dedup + RLS (Task 1); writers insert/list (Task 2); UI filter+badge+external render+replied state (Task 3); seed + dedup verify (Task 4); privacy disclosure (Task 5, user-requested); verify/ship + staging migration (Task 6). Supabase Vault token storage = Phase 1 (out of scope, noted).
- **RLS risk:** the policy keeps BOTH ownership paths (property_id OR booking chain) — no existing review drops out; Task 4 Step 3 visually confirms the host sees seeded property_id-direct reviews.
- **Migration parity:** 102 applied to staging in Task 6; production at promote (verify 0 violations first — none exist, no external rows yet).
- **No-Google guarantee:** zero Google API calls anywhere in Phase 0; the surface is exercised purely via seeded `source='google'` rows.
- **Selector/render hypotheses:** the Recensioni tab/badge rendering is validate-against-the-real-page (read the existing Filter tabs + ReviewCard) — investigation guidance, not placeholders.
