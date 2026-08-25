# Spec — "Termini del soggiorno" acceptance (replace auto-generated rental contract)

**Date:** 2026-06-05
**Origin:** Product review of the auto-generated "CONTRATTO DI LOCAZIONE TURISTICA" PDF (`rental_agreements` + `src/lib/agreements/*`). The feature was a paid-tier marketing bullet, not a real value driver: a post-payment boilerplate PDF, emailed as an attachment, that nobody reads; "acceptance" was a weak email-link click; and the **legal framing was wrong** — a B&B/affittacamere provides a hospitality service, not a *locazione*, so labelling every stay a "contratto di locazione" is inaccurate and potentially counterproductive.

## Benchmark (why this shape)

- **Airbnb / Booking.com:** no per-booking rental contract. The guest accepts platform T&Cs + the host's house rules + cancellation policy via a **checkbox at booking time**. For 28+ nights Airbnb layers extra terms; hosts can require additional rules — still opt-in, host-authored, click-accept.
- **Direct-booking PMS (Lodgify, Guesty, Hostaway):** *do* offer a guest agreement — precisely because **direct bookings have no platform T&C umbrella**. That is exactly Bedly's core surface (the shareable direct booking page).

**Conclusion:** the value is real but only for **direct bookings**, and the right artifact is Airbnb's: a lightweight, mandatory, in-flow acceptance of *house rules + stay terms + cancellation policy* — not a heavyweight "locazione" PDF.

## Decision

Replace the rental-contract PDF with an **in-flow "Termini del soggiorno" acceptance** in the direct booking widget.

- **Mandatory:** the pay button is disabled until the guest ticks the box (this is what gives the acceptance evidentiary value).
- **Availability:** base feature for **all plans (Free included)** — basic trust, not a premium gate. The marketing matrix row moves to ✓/✓/✓.
- **Scope:** direct booking widget only. Manual (manager) and OTA bookings get no acceptance (those channels carry their own terms).
- **Storage:** reuse the existing `rental_agreements` table — **no migration**. `status='accepted'`, `accepted_method='widget'` (both already in the schema/CHECK), `template_snapshot` = the exact composed text the guest saw, `accepted_at/accepted_ip/accepted_user_agent` captured server-side. `pdf_url` stays NULL (column deprecated, not dropped).

## Architecture / data flow

```
Guest → direct widget → ReviewStep (final step, before pay)
  → [ ] "Accetto regole casa + termini soggiorno + cancellazione"  (expandable text)
  → pay button DISABLED until ticked
  → handlePay() → booking-creation path (card via Stripe / bank transfer / pay-on-arrival)
  → server (booking.ts submitBooking + the Stripe-webhook creation path):
       compose terms snapshot from property.settings
       insert rental_agreements row { status:'accepted', accepted_method:'widget',
         template_snapshot, accepted_at, accepted_ip, accepted_user_agent, pdf_url:NULL }
Manager → booking detail → AgreementCard (read-only):
  "Termini del soggiorno — ✅ Accettati il <data> · IP <x> · [Vedi testo]"
```

### Composed terms content (what the guest accepts)

A single composed, localized (EN/IT/DE/FR) block, assembled at acceptance time:

1. **House rules** — `property.settings.houseRules` (free text).
2. **Cancellation policy** — `property.settings.cancellation_policy` (label + description/custom_text).
3. **Standard stay terms** — a short standard clause block (liability disclaimer, no subletting, no parties, quiet hours, no smoking, agreed occupancy). Host-overridable via the existing `property.settings.agreement_template` (when set, it replaces the standard block).

`src/lib/agreements/templates.ts` is **rewritten**: drop the "CONTRATTO DI LOCAZIONE TURISTICA" title and the booking-detail interpolation (room/dates/price/booking_ref — already shown elsewhere in the widget). It becomes the multilingual "Termini del soggiorno" standard-clauses text. The snapshot stored is `houseRules + cancellation summary + standard terms` so the record is self-contained.

### Where the acceptance row is written

The booking is created in more than one path depending on pay method. The acceptance must be recorded for **every direct-widget path**:

- **Pay on arrival / bank transfer** → booking created in `submitBooking` (`src/lib/actions/booking.ts`). Write the row here (replacing the old PDF-generation block ~line 343).
- **Card (Stripe)** → booking created post-payment in `src/lib/stripe/process-checkout-session.ts`. Write the row here too (replacing the old PDF-generation block).

To carry the guest's tick through the Stripe path, thread a `terms_accepted: true` flag in the widget payload; the snapshot itself is recomposed server-side from property settings (never trusted from the client). The plan pins the exact two write points and confirms no third widget path creates bookings.

IP / user-agent are read from request headers at the `/api/bookings` (and checkout-session creation) boundary and passed into the write.

## UI

### Widget — `ReviewStep.tsx`
- A DS `Checkbox` + label above the pay button, with an inline expandable ("leggi") region showing the composed terms (house rules + cancellation summary + standard terms).
- Pay button `disabled` while unticked (in addition to existing `isProcessing`). Applies to all three pay options.
- New widget i18n keys (`widget.review.terms*`) in `src/lib/i18n/translations.ts`, all 4 locales. The standard-terms clause text lives in `templates.ts` (longer-form, per-locale), referenced by the expandable region.

### Manager — `AgreementCard.tsx` (booking detail)
- Read-only. If a `rental_agreements` row exists with `status='accepted'`: show "Termini del soggiorno — ✅ Accettati il <localized date> · IP <ip>" + a "Vedi testo" disclosure rendering `template_snapshot`.
- If no row (manual/OTA booking): render nothing (or a muted "Non applicabile"). Remove the "Download PDF", "Generate manually", and "Resend" actions.
- Keep a minimal `GET /api/agreements?bookingId=` to fetch the row (status, accepted_at, accepted_ip, template_snapshot) for the card. **Remove** `POST /api/agreements` (generate) and `GET /api/agreements/download` (+ its test). The `/api/agreements/accept` route is removed (acceptance now happens server-side at booking creation, not via an email link).

## Removals

- `src/lib/agreements/generate-pdf.ts` (PDF generator) — deleted. `pdf-lib` stays (still used by `src/lib/pdf/receipt.ts`).
- PDF attachment in the booking-confirmation email — removed.
- `POST /api/agreements`, `GET /api/agreements/download` (+ test), `POST /api/agreements/accept` — deleted.
- Legacy PDF-generation blocks in `src/lib/actions/booking.ts` and `src/lib/stripe/process-checkout-session.ts` — replaced by the acceptance-row write.
- `src/lib/agreements/templates.ts` — rewritten (not deleted): "Termini del soggiorno" standard clauses, multilingual, no booking-detail interpolation.

## Marketing

`src/components/marketing/PricingContent.tsx`:
- Line 99 (EN): `"Auto rental agreement"` → `"Digital house-rules & terms acceptance"`, `free: "✓", pro: "✓", business: "✓"`.
- Line 206 (IT): `"Contratto di locazione automatico"` → `"Accettazione digitale regole & termini"`, `free: "✓", pro: "✓", business: "✓"`.
- (Mirror in DE/FR matrices if present.)

No new gating logic in code (the old Pro/Business gate was documented but never enforced).

## Error handling / edge cases

- **Acceptance write fails** (DB error): do NOT fail the booking — the booking + payment already succeeded. Log + continue (the row can be absent; manager card shows "Non applicabile"). The tick itself is the gate; the row is the record. (Mirrors the old PDF generation being best-effort / non-blocking.)
- **No house rules / no cancellation policy configured:** the standard-terms block is always present, so the snapshot is never empty. House rules / cancellation sections are omitted from the composed text when their settings are absent.
- **Host override (`agreement_template`) present:** it replaces the standard-terms block (house rules + cancellation still appended around it as today).
- **Locale:** composed via the widget locale resolver (URL `?lang=` → localStorage → `settings.language` → navigator → en).
- **Manual / OTA bookings:** no tick, no row — by design.
- **Re-submit / idempotency:** `rental_agreements` has `UNIQUE(booking_id)`; the write uses upsert-by-booking so a retried creation doesn't violate the constraint.

## Testing

- **templates:** the composed snapshot includes house rules + cancellation + standard terms; host override replaces the standard block; missing sections are omitted; localized in all 4 locales.
- **ReviewStep:** pay button disabled until the checkbox is ticked (all three pay options); ticking enables it.
- **submitBooking / process-checkout-session:** on a widget booking with `terms_accepted`, a `rental_agreements` row is written with `status='accepted'`, `accepted_method='widget'`, non-empty `template_snapshot`, `pdf_url` NULL; a DB error on the write does not fail the booking.
- **AgreementCard:** renders accepted state (date + IP + snapshot disclosure) when a row exists; renders nothing/"Non applicabile" when absent; no download/generate actions present.
- **Removals:** full suite green after deleting the PDF generator + routes (no dangling imports); the Stripe-webhook test no longer asserts PDF generation.

## Files

- **Modify:** `src/components/booking-widget/steps/ReviewStep.tsx`, `src/components/booking-widget/store.ts` (terms-accepted state), `src/lib/validations.ts` (`guestBookingSchema` + `terms_accepted`), `src/app/api/bookings/route.ts` (capture IP/UA, pass flag), `src/lib/actions/booking.ts` (write acceptance row, drop PDF gen), `src/lib/stripe/process-checkout-session.ts` (write acceptance row, drop PDF gen), `src/lib/agreements/templates.ts` (rewrite), `src/components/manager/AgreementCard.tsx` (read-only), `src/app/api/agreements/route.ts` (GET-only), `src/lib/i18n/translations.ts`, `src/components/marketing/PricingContent.tsx`, the booking-confirmation email template (drop attachment), `CLAUDE.md`, `docs/architecture.html`.
- **Delete:** `src/lib/agreements/generate-pdf.ts`, `src/app/api/agreements/download/route.ts` (+ test), `src/app/api/agreements/accept/route.ts`.
- **No migration** (reuse `rental_agreements`; `pdf_url` deprecated in place).

## Out of scope

- Qualified e-signature (eIDAS) / real digital signatures — the click-accept + snapshot + IP/UA is the chosen evidentiary level.
- Terms acceptance for manual / OTA bookings.
- Retroactive acceptance for already-existing bookings.
- Dropping the `rental_agreements.pdf_url` column or the table (deprecate in place).
- A standalone editable terms editor in Settings (host override via existing `agreement_template` is enough for now).
