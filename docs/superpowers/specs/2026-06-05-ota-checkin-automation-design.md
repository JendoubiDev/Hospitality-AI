# OTA Check-in Automation — iCal Block → Booking Conversion

**Date:** 2026-06-05
**Status:** Approved (brainstorming with Giuseppe)
**Origin:** Pilot host Nadja (Booking.com host) asked whether Bedly's automated check-in can serve guests who book on Booking.com.

## Problem

Bedly's automated check-in flow (pre-check-in email → stay portal → document wizard → Alloggiati gate → access-code release) only fires for bookings that exist in Bedly with a guest email. OTA reservations today arrive only as `ical_blocks` (availability blocks from the 30-min iCal sync) — they block the calendar but are not bookings, carry no guest contact data, and therefore never enter the check-in automation.

Key insight: the check-in pipeline (`releaseAccessCodeIfReady`, `access-info-send` cron) is already **channel-agnostic**. The only missing piece is getting the OTA reservation into Bedly as a real booking with a reachable guest email.

Second key insight: Booking.com (and Airbnb) provide a **relay email alias** per reservation (`xxx@mguest.booking.com`) that forwards to the real guest. Bedly can email the guest without knowing their real address. Caveat: Booking's relay strips attachments and may filter links — deliverability of the portal link must be validated before building (Phase 0).

## Decisions (from brainstorming)

| Question | Decision |
|---|---|
| Automation level | Semi-automatic: Bedly detects the block and guides the host to complete it. Manual paste of name + relay email from the OTA extranet is accepted (~30-60s per booking). Full auto requires a channel manager (Stage 2) — out of scope. |
| Resulting record | **Full booking**: appears in bookings list, calendar, and stats with its channel badge. Amount is optional (host copies it from the extranet); no payment through Bedly — the OTA collects. |
| Cancellations | **Notify + manual confirm**, never auto-cancel (iCal feeds glitch). |
| Channel scope | **Generic for all iCal feeds** (booking.com, airbnb, vrbo, other) — the mechanism is identical, channel is already on the block. |

## Phase 0 — Relay validation (no code, this week)

With Nadja, on a real upcoming Booking.com reservation:

1. She creates the booking manually via the existing manual booking form, with the relay email and `channel=booking.com`; property toggled to `checkin_type='self'`.
2. Verify: (a) the pre-check-in email reaches the guest through the relay, (b) the portal link survives Booking's content filters, (c) the document wizard + Alloggiati gate + access-code release complete end-to-end.
3. If the link is filtered → fallback is a template variant with full instructions and the access code inline in the email body (template already supports instructions/code variables).

**Phase 0 outcome conditions only the email template, not the architecture below.**

## Design

### 1. Data model (migration 097)

- `bookings.ical_feed_id uuid NULL` (FK → `ical_feeds`)
- `bookings.ical_event_uid text NULL`

The booking links to its source block by **feed + iCal event UID**, not by `ical_blocks` row id: block rows are recreated by every sync; the event UID is the stable identity. A block is "converted" iff a booking references its (feed_id, uid).

No changes to `ical_blocks`.

### 2. Detection + notification

In the existing import cron (`/api/ical/import`, every 30 min), after the upsert:

- Every **new** block (UID never seen before for that feed) generates an `ota_booking_detected` notification — "Nuova prenotazione Booking.com · Camera X · 12–15 giu · Completa per il check-in automatico" — through the existing NotificationBell + push pipeline.
- Exactly one notification per (feed, UID): idempotent across syncs.
- Applies to all channels, not just booking.com.

### 3. Conversion UX

- Tapping the notification (or the block in the calendar, which shows a "Da completare" state) opens the existing new-booking form **pre-filled and locked** on room, dates, and channel (e.g. `/manager/bookings/new?feed=<id>&uid=<uid>`).
- Host fills: guest name, email (relay alias), phone (optional), amount (optional), guest count.
- Submit → existing `POST /api/bookings/manual`, extended to accept the block reference: creates the booking with `status=confirmed`, no Bedly payment, channel badge visible in list/calendar/stats.
- **No double-counting:** when a booking references a block, the availability check and the iCal export feed must ignore that block (today both the block and the booking would count, blocking the dates twice and re-exporting the event).

### 4. Check-in automation

**Zero changes.** Once the booking exists with a guest email, the existing pipeline fires: pre-check-in email with portal link → guest document wizard → manifest completeness → Alloggiati submission gate → access-code release. The existing `checkin_type='self'` gate applies unchanged.

### 5. Cancellations and modifications (subsequent syncs)

- **Block disappeared** while a linked booking exists → notification "La prenotazione Booking risulta cancellata — confermi?" + a banner on the booking detail page with 1-tap cancellation. Never auto-cancel. Anti-noise: notify only after the block is missing for **2 consecutive syncs**.
- **Dates changed** on the block vs. the linked booking → notification "Date modificate su Booking (12–15 → 13–16)"; host corrects manually. Same mechanism, marginal cost.

### 6. Accepted trade-offs

- **Guest CRM:** relay aliases are unique per reservation → every OTA booking creates a new guest row; returning-guest recognition does not work for OTA guests. Accepted.
- **Optional amount:** if the host skips it, revenue stats are partial for that booking. Accepted.
- **iCal lag:** up to 30 min between the OTA reservation and the notification (plus the OTA's own feed regeneration cadence). Irrelevant for check-in (24h horizon).
- **Relay content filtering:** Booking strips attachments and may filter links; mitigated by Phase 0 validation and the inline-instructions template fallback.

### 7. Testing

- **Unit:** conversion endpoint (block→booking link, availability/export double-count exclusion, notification idempotency per UID), cancellation detection (2-sync rule), date-change detection.
- **Manual E2E on staging** with a synthetic iCal feed.
- **i18n:** EN/IT/DE/FR for all new strings.

## Out of scope

- Channel manager / Booking.com Connectivity API (Stage 2) — this design is the bridge until then; the conversion UX remains useful afterwards.
- SMS/WhatsApp delivery (scope cut pre-launch).
- Auto-creation of bookings from blocks without host input (no guest email exists in iCal).
