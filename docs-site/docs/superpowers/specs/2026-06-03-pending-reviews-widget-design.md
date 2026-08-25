# Pending Reviews Widget on Home — Design Spec

**Date:** 2026-06-03
**Author:** Giuseppe (host) + Claude (brainstorm session)
**Issue:** GitHub #305
**Route affected:** `/manager/home` (new widget) + new API route `/api/manager/pending-reviews`

## Goal

Surface failed-or-borderline biometric verifications on the manager home page so the host doesn't have to open every booking individually to find the ones that need their attention. Click any item in the widget to jump to that booking's detail page where the existing `BiometricPanel` + accordion smart-open already lets the host accept or reject the verification.

## Scope decision (versus #305 as filed)

The issue originally proposed a dedicated centralised page (`/manager/triage` or similar) with side-by-side ID + selfie + Accept/Reject in the queue itself, configurable threshold, audit log table, sidebar count badge.

**User decision during brainstorm:** keep the actual review action inside the existing booking detail page (`BiometricPanel` already does this well). Only add a *discovery surface* on the home so the host knows which bookings need triage without opening each one.

**Cut from this iteration (post-MVP follow-ups):**
- Dedicated queue route — not built
- Threshold UI in Settings — host gets a hardcoded 80% face_match floor
- Audit log of decisions — `audit_logs` insertion deferred (existing `face_verified_by='manual'` + `face_verified_at` already carries enough trail for now)
- Sidebar counter badge — host sees the widget on home; no second surface needed

## Scope

In scope:
- New API route `GET /api/manager/pending-reviews` returning aggregated rows
- New client component `PendingReviewsWidget` rendered on `/manager/home`
- The widget hides itself when there's nothing to triage (no empty state)

Out of scope:
- Anything outside the home + the one API route

## Architecture

### Backend route — `GET /api/manager/pending-reviews`

File: `src/app/api/manager/pending-reviews/route.ts`

Auth-guarded via `requireAuth`. Property scope via `getOwnedPropertyIds(userId)` — host only sees bookings on properties they own.

SELECT shape: join `booking_guests` → `bookings` → `rooms` → `properties`. Filter for rows that need attention:

```ts
.or(
  "face_verified.eq.false," +
  "ai_verification_status.in.(manual_review,rejected)," +
  "face_match_score.lt.0.8"
)
```

Additional filters:
- `bookings.status` in `('confirmed', 'pending')` — checked-out or cancelled bookings drop out
- `bookings.check_in >= today() - 7 days` — exclude old bookings whose verification was already de-facto handled or expired
- ORDER BY `bookings.check_in ASC` — most imminent first
- LIMIT 10

Response shape:
```ts
{
  items: Array<{
    bookingId: string;
    bookingRef: string;
    guestId: string;
    guestName: string;          // first_name + last_name, fallback to full_name
    propertyName: string;
    checkIn: string;            // ISO date
    daysUntilCheckIn: number;   // can be negative if check-in already passed
    faceMatchScore: number | null;
    livenessVerdict: "pass" | "fail" | "review" | null;
    aiVerificationStatus: string;
    isMinor: boolean;
  }>;
}
```

Rate-limited: 30 req/min/user (matches other manager dashboards).

### Frontend widget — `PendingReviewsWidget`

File: `src/components/manager/PendingReviewsWidget.tsx`

Client component. Fetches on mount. Renders nothing while loading (skeleton optional — keep it lean). Renders nothing when `items.length === 0`.

When items present, renders a `<Card>` with title `t("home.pendingReviews.title")` and a list. Each list row:

```
[Avatar GG · 32px] Giuseppe Galati · Casa Galati          [chevron →]
                    Check-in fra 3 giorni · Face 68%
```

Click on a row → `router.push("/manager/bookings/" + bookingId)`. The booking detail page already smart-opens the accordion on the failed guest (we shipped this earlier today).

Below the list, when `items.length === 10` show a small footnote: `t("home.pendingReviews.truncatedHint")` — "Showing 10 oldest. Open the bookings list to see more."

### Render position on `/manager/home`

File: `src/app/manager/home/page.tsx`

Add `<PendingReviewsWidget />` near the top of the existing dashboard, above the existing widgets (so it gets attention when present, gets visually hidden when not).

### i18n keys (new)

```
home.pendingReviews.title          → "Verifiche da revisionare" / "Verifications to review" / "Zu prüfende Verifikationen" / "Vérifications à examiner"
home.pendingReviews.itemHintFuture → "Check-in fra {n} giorni" / "Check-in in {n} days" / "Check-in in {n} Tagen" / "Check-in dans {n} jours"
home.pendingReviews.itemHintToday  → "Check-in oggi" / "Check-in today" / "Check-in heute" / "Check-in aujourd'hui"
home.pendingReviews.itemHintPast   → "Check-in {n} giorni fa" / "Check-in {n} days ago" / "Check-in vor {n} Tagen" / "Check-in il y a {n} jours"
home.pendingReviews.faceScore      → "Face {n}%" / "Face {n}%" / "Face {n}%" / "Face {n}%"
home.pendingReviews.livenessReview → "Liveness da rivedere" / "Liveness needs review" / "Liveness prüfen" / "Liveness à vérifier"
home.pendingReviews.truncatedHint  → "Vengono mostrati i 10 più urgenti. Apri la lista prenotazioni per vederli tutti." (+ 3 locales)
```

## Component contract

### `PendingReviewsWidget`

**Props:** none. Self-contained; calls the API on mount.

**Internal state:**
- `items: Item[] | null` (null while loading)

**Behaviour:**
- Mounted on `/manager/home` only
- Fetches `GET /api/manager/pending-reviews` once
- Polls every 60s while mounted (host may decide review elsewhere — keep in sync)
- Returns `null` if `items == null || items.length === 0`
- Card click handler routes to `/manager/bookings/{bookingId}`

## Accessibility

- Each row is a `<button type="button">` with `aria-label` describing the full content ("Review verification for Giuseppe Galati at Casa Galati, check-in in 3 days, face match 68%").
- Keyboard focus + Enter activates the navigation.
- Chevron is `aria-hidden`.

## Performance

- Single fetch on mount + 60s poll. No realtime subscription (overkill for the volume).
- API uses indexes already present on `face_verified`, `ai_verification_status` (likely no new index needed — the WHERE filters are already covered by the existing scan).
- Top-10 cap prevents the widget from growing unbounded.

## Error handling

- Fetch failure → log to console + the widget returns `null` (no error UI on the home, host can refresh). The widget is a discovery aid, not a critical surface.

## Testing

- **`PendingReviewsWidget.test.tsx`** — renders nothing while loading, renders nothing on empty array, renders rows when present, click on row navigates.
- **`pending-reviews API test`** — auth required (401 without), filters scope to owned properties, the OR filter returns the right rows for a known seeded booking, ordering by `check_in ASC` is correct.

## Migration notes

No DB schema change. No new column. No data migration. The widget reads existing columns populated by `extract-doc` and the manifest PATCH.

## Open questions

None. Decisions:
1. Hardcoded 80% threshold — Settings UI deferred per user request.
2. No audit log row on home navigation — clicking through to the booking detail page is enough; the action itself (Approve/Reject) happens there with the existing `face_verified_by='manual'` audit trail.
3. Widget hides entirely on empty state — no "All clear ✅" surface, per user request.
4. Poll interval 60s — host on the page longer than that benefits from auto-refresh without manual reload.
