# Manager Booking Detail Redesign — Design Spec

**Date:** 2026-06-03
**Author:** Giuseppe (host) + Claude (brainstorm session)
**Route affected:** `/manager/bookings/[id]`
**Primary file:** `src/app/manager/bookings/[id]/page.tsx` (627 lines, monolithic)

## Goal

Reorganise the manager booking detail page so a host can scan status, take the most likely next action, and review payment state in under two seconds on a 320px viewport. Eliminate the hierarchy collapse that today muddles identity, stay info, payment and quick actions into one undifferentiated card.

The redesign also applies the share-button-icon-only pattern consistently — replacing every "Condividi / Teilen / Share" text label with a 38px round icon button (`aria-label` for a11y), including on the `CompanionCard` shipped in commit `8f4ed83`.

## Scope

- **In scope:** Entire booking detail page below the back link. Header card, payment block, dates block, self check-in share card, footer actions row, tiered pricing breakdown, section headers for AgreementCard / PaymentSchedule / BankTransferPending.
- **Adjacent and touched:** `CompanionCard` (icon-only share button to match the new pattern).
- **Out of scope:** `BookingGuestsSection` row layout (shipped yesterday, only the share button inside `CompanionCard` is touched), AgreementCard / PaymentSchedule / BankTransferPending internals (only the section header above them changes).

## Architecture

Decompose the monolithic page into focused presentational components, each owning one card:

```
src/app/manager/bookings/[id]/page.tsx
├── BookingBackLink            (NEW)  — "‹ Prenotazioni" back link
├── BookingStickyHeader        (NEW)  — sticky 2-row bar
├── StripeReconcileAlert       (existing inline → extract to component)
├── BookingIdentityCard        (NEW)  — avatar + name + contacts + returning pill
├── BookingPaymentCard         (NEW)  — state-driven payment block
├── BookingDatesCard           (NEW)  — check-in/out + meta line
├── BookerCheckinShare         (modified) — icon-only share + conditional visibility
├── BookingSection             (NEW)  — generic <h3> + slot wrapper for the existing
│   ├── BankTransferPending      sub-blocks below, so they share visual rhythm
│   ├── AgreementCard
│   ├── PaymentSchedule
│   └── BookingGuestsSection
```

The page orchestrates state (fetch booking, action dialogs, reconcile) and threads props through. No business logic moves into the presentational components.

## Component contracts

### BookingBackLink

**Inputs:**
```ts
interface Props {
  href: string;                   // typically "/manager/bookings"
  label: string;                  // typically t("nav.bookings")
}
```

**Behaviour:**
- Renders a single back-link row above the sticky header: chevron `‹` + label, 12px muted, 38px touch target.
- Replaces the previous "Prenotazioni › #ref" breadcrumb which duplicated the booking reference now visible inside the sticky header.
- Linked element is a `<Link>` to `href`; back-navigation is via the browser's normal stack (no `router.back()` so cold-loads still work).

### BookingStickyHeader

**Inputs:**
```ts
interface Props {
  bookingRef: string;
  status: BookingStatus;          // "pending" | "confirmed" | "checked-in" | "checked-out" | "cancelled"
  primaryAction: PrimaryAction | null;  // { label, onClick, disabled }
  overflow: OverflowAction[];     // [{ label, icon, onClick, destructive? }]
  archived?: boolean;
}
```

**Behaviour:**
- Wraps the page in a sticky container — `position: sticky; top: 0; z-index: 30`.
- Row 1 (always rendered): "PRENOTAZIONE" 9px uppercase label + `#{bookingRef}` (13px semibold) on the left; `<StatusBadge status={status} />` on the right.
- Row 2 (rendered only when `primaryAction` is non-null OR `overflow.length > 0`): primary CTA full-width-flex-1 + overflow `⋯` ghost button (icon-only, 38×38, `aria-label={t("bookingDetail.more")}`).
- The CTA hides itself when null (e.g. pending without reconcile, checked-out, cancelled with no actions).
- The booking reference appears here only — never duplicated in the back-link or page title.

**Primary action contextual mapping (computed by parent):**
| Status | Primary action |
|---|---|
| pending | `null` (Stripe reconcile is a separate Alert below) |
| confirmed | "Check-in ospite" → opens existing dialog |
| checked-in | "Check-out ospite" → opens existing dialog |
| checked-out | `null` |
| cancelled | `null` |

**Overflow menu items (always computed by parent):**
| Item | Visibility rule |
|---|---|
| Cancella prenotazione | `status !== "cancelled" && status !== "checked-out"` |
| Archivia / Ripristina | `status === "cancelled" || archived === true` (label switches) |
| Apri stay portal cliente | Always — opens `/stay/[id]?token={generateGuideToken(id)}` in a new tab |

### BookingIdentityCard

**Inputs:**
```ts
interface Props {
  guest: { name; email; phone?; email_verified?; phone_verified?; visits_count? };
}
```

**Layout:** avatar 40×40 circle with initials (foreground/10 bg) + name (13px semibold) + email line + phone line. Inline `<Check size={10} />` after the value when `*_verified` is true. Returning-guest pill at the bottom when `visits_count > 1` — copy is `bookingDetail.returningGuestNth` localised ("3ª visita" / "3rd stay" / "3. Aufenthalt" / "3ème séjour"). The pill replaces the current "Stay #N" hardcoded English.

### BookingPaymentCard

**State-driven variants:**

| Variant | When | Tone | Layout |
|---|---|---|---|
| unpaid | `paid === 0 && total > 0 && refunded === 0` | `bg-destructive/10 border-destructive/30` | Big "€{total}" + `<Badge variant="destructive">{t.toPay}</Badge>` |
| partial | `paid > 0 && paid < total && refunded === 0` | `bg-warning/40 border-warning-foreground/30` | "€{total}" big + progress bar (`paid / total`) + `<Badge variant="warning">{t.paidOf}</Badge>` |
| paid | `paid >= total && refunded === 0` | `bg-success/40 border-success-foreground/30` | "€{total}" big + `<Badge variant="success">{t.paid}</Badge>` |
| refunded | `refunded > 0` | `bg-muted border-border` | "€{total}" with `text-decoration: line-through; color: muted` + neutral pill + secondary line "−€{refunded} {t.refundedOn} {date}" |

Below the main row, an expandable breakdown row: `"Camera {room.name} · €{room.price} × {nights} {t.nights}" chevron`. Click toggles the existing tiered pricing breakdown component (today rendered inline on the page) inside this card. State persists per session via `useState`, not URL.

### BookingDatesCard

```
[CHECK-IN]                              →                    [CHECK-OUT]
Mer 4 giu · 15:00                                 Gio 5 giu · 11:00
────────────────────────────────────────────────────────────────
Tripla · 1 notte · 3 adulti + 1 minore · Diretto
```

Date formatter uses `toLocaleDateString(LOCALE_BCP47[locale], { weekday: "short", day: "numeric", month: "short" })` + time from property `check_in_time` / `check_out_time` (today shown as separate "ab 15:00 Uhr" / "bis 11:00 Uhr" lines).

### BookerCheckinShare (modify existing)

- Visibility now conditional on `precheckin_completed_at == null` (today always rendered).
- Card background changes from default to warning tint (`bg-warning/40 border-warning-foreground/30`) to differentiate from neutral cards.
- Share button changes from "Condividi" text to a **38×38 circular icon button** with `<Share2 size={16} />` and `aria-label={t("bookerShare.shareCta")}` ("Condividi link" / "Share link").
- Behavioural logic (the `navigator.share()` flow with clipboard fallback) is unchanged.

### CompanionCard (modify existing — commit 8f4ed83)

Single change: replace the text-labelled `<Button>Share</Button>` in the pending state with a 38×38 circular icon button. The overflow menu, label, secondary actions, all stay as shipped.

### Section header pattern

New low-fidelity wrapper `<BookingSection title={...}>{children}</BookingSection>` renders:

```
[label] CHECK-IN DATI    [pill: In verifica]    [pill: 2/5]
<children>
```

Applied as headers for: Check-in dati (the BookingGuestsSection), Contratto (AgreementCard), Pagamento (PaymentSchedule), Bonifico in arrivo (BankTransferPending). The section header reduces the eye-load on the page by giving each existing block a clear identity.

**BookingGuestsSection coordination:** that component currently renders its OWN internal header (Users icon + aggregate badge + per-guest counter). Once wrapped by `BookingSection` the internal header becomes a duplicate. Drop the internal header from `BookingGuestsSection` and pass the aggregate state + counter up to the wrapping `BookingSection` via the existing `checkinStatus` + computed `completeCount/total` already in scope on `BookingGuestsSection`. Practically: extract the header JSX out of `BookingGuestsSection`, expose `checkinStatus` / `completeCount` / `total` via a small status callback prop or hoist the fetch one level up. Either approach is acceptable — pick during plan.

### StripeReconcileAlert (extract from page.tsx inline)

Standalone `<Alert>` rendered between the sticky header and the identity card when `status === "pending" && stripe_checkout_session_id`. Same copy and same `handleReconcileStripe` handler as today; only the location and the extraction into its own component change. When the alert is absent (the 99% case) the identity card sits flush against the sticky bar with no extra vertical gap.

## Removed elements

- The footer actions row (`<Separator />` + Check-in button + Cancel button + Archive button at the bottom of the page). All actions now live in the sticky bar or its `⋯`.
- The standalone "BUCHUNG" uppercase label inside the header card. Replaced by the sticky bar's compact "PRENOTAZIONE".
- The "Prenotazioni › #{ref}" breadcrumb. Replaced by `BookingBackLink` (back link without the ref). The ref appears only inside the sticky header.
- The hardcoded English "Stay #N" pill. Replaced by localised `returningGuestNth`.
- The hardcoded `"en-GB"` date formatter. Replaced by `LOCALE_BCP47[locale]`.

## i18n keys (new)

```
bookingDetail.openStayPortal           → Apri portale ospite / Open guest portal / Gästeportal öffnen / Ouvrir le portail invité
bookingDetail.returningGuestNth        → {n}ª visita / {n}rd stay / {n}. Aufenthalt / {n}ème séjour
                                          (with proper ordinal rules per locale)
bookingDetail.toPay                    → Da incassare / To collect / Einzuziehen / À encaisser
bookingDetail.paidOf                   → €{paid} di €{total} / €{paid} of €{total} / €{paid} von €{total} / €{paid} sur €{total}
bookingDetail.paid                     → Pagato / Paid / Bezahlt / Payé
bookingDetail.refunded                 → Rimborsato / Refunded / Erstattet / Remboursé
bookingDetail.refundedOn               → rimborsato il {date} / refunded on {date} / erstattet am {date} / remboursé le {date}
bookingDetail.dateArrow                → " → "   (universal, but keyed for spacing customisation)
bookingDetail.bookerShareNotSent       → Da inviare al cliente / Not yet sent / Noch nicht gesendet / Pas encore envoyé
bookingDetail.bookerShareCardTitle     → Link self check-in / Self check-in link / Self-Check-in-Link / Lien self check-in
```

## Accessibility

- All icon-only buttons (sticky bar overflow, BookerCheckinShare share, CompanionCard share) get `aria-label` set to the localised action.
- All cards use semantic `<section>` with `aria-labelledby` pointing to the section header.
- Sticky bar is keyboard-tabbable: `Tab` lands on primary CTA first, then `⋯` button.
- Status badge has a hidden text equivalent for screen readers (e.g. `<span class="sr-only">Status: Confirmed</span>`).
- Touch targets ≥38px on all interactive elements.
- Color contrast verified WCAG 2.1 AA against the Bedly Rausch theme tokens.

## Performance

- Sticky bar uses CSS `position: sticky` (not JS-driven). No scroll listener, no layout thrash.
- New components are client components but server components stay server (no boundary churn).
- Existing fetch (`/api/manager/bookings/[id]`) shape is unchanged — no new round-trip.
- `generateGuideToken(id)` for the "Open stay portal" action runs on the client (HMAC with public-ish guide secret already used elsewhere in `BookerCheckinShare`). No extra request.

## Error handling

- If the booking 404s, the page renders the existing error skeleton — unchanged.
- If `generateGuideToken` throws (missing secret), the "Open stay portal" menu item disables itself with a tooltip rather than vanishing — host shouldn't wonder where it went.
- Payment card defensively reads `paid`, `total`, `refunded` with `Number(...)` + clamps to non-negative; non-numeric values render as the unpaid variant rather than NaN.

## Testing

- **BookingStickyHeader.test.tsx** — renders status badge per status; primary CTA visibility per status; overflow includes Cancel for non-terminal states; overflow includes Archive only when cancelled/archived; clicking ⋯ opens menu.
- **BookingPaymentCard.test.tsx** — four snapshots (unpaid / partial / paid / refunded); paid threshold edge case (`paid === total`); negative refunded clamped.
- **BookingIdentityCard.test.tsx** — visits_count=1 hides pill; visits_count=3 shows "3ª visita" with locale "it"; verified flags render check.
- **BookingDatesCard.test.tsx** — DE locale renders German weekday short form; check-in/out times pulled from property defaults when booking-level overrides absent.
- **BookerCheckinShare** — existing test extended: icon-only mode renders no text label but preserves `aria-label`; visibility hidden when `precheckin_completed_at` is set.

## Migration notes

- No DB schema change.
- No API contract change.
- Existing `BookerCheckinShare` component breaks one prop: `propertyName` becomes optional (the share message templating still works via the server route — see `src/app/api/manager/bookings/[id]/booker-link/route.ts`).

## Open questions

None. All design decisions captured above are confirmed by the user during the brainstorm session on 2026-06-03 via the visual companion at `http://localhost:53269`:

1. Scope: tutta la pagina (eccetto le card guest interne di `BookingGuestsSection`).
2. Top priority: status + azioni (operational mode).
3. Layout shape: A (sticky action bar + sezioni focalizzate).
4. Overflow ⋯: Cancella + Archivia/Ripristina + Apri stay portal.
5. CTAs visible: solo CTA primaria contestuale.
6. Self check-in card: solo se booker non ha completato.
7. Sticky bar mobile fix: A (2 righe, CTA full-width).
8. Share buttons: icon-only ovunque (38px circolari).
9. Breadcrumb: rimossa per evitare doppione del ref; back link "‹ Prenotazioni" la sostituisce.
