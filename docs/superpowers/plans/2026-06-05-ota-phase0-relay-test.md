# OTA Phase 0 — Booking.com Relay Validation Runbook

**Date:** 2026-06-05
**Spec:** `docs/superpowers/specs/2026-06-05-ota-checkin-automation-design.md` (Phase 0)
**Goal:** Prove that Bedly's guest emails reach a Booking.com guest through the relay alias (`xxx@mguest.booking.com`) and that the stay-portal link survives Booking's content filters. The outcome conditions only the email template, not the architecture.

## What we validated up front (production, 2026-06-05)

- Nadja's property "Orange Blossom Apartments" (`63c35ccf-…`) is fully configured: `checkin_type=self`, `compliance_mode=auto`, `access_info` present, Alloggiati creds complete.
- Manual bookings (`POST /api/bookings/manual`) send **no instant guest email**. Guest touchpoints are: `pre_arrival_t3` cron (T-3 days, wizard link), `manifest_reminder` (T-24h if docs incomplete, via `access-info-send` cron 09:00 UTC), `access_info_release` (on manifest completion). The booking detail also exposes **"booker-link"** — a magic link the host can share immediately.
- ⚠️ Because Nadja is `compliance_mode=auto`, completing a test wizard would fire a REAL Alloggiati submission to the Questura. **The test MUST switch her property to "Manuale" first** (Settings → Alloggiati Web → Registrazione in Questura), and switch back after.

## Recommended path: controlled self-booking (no real guest involved)

Actors: **Giuseppe** (plays the guest), **Nadja** (or Giuseppe with her consent, via her Bedly account is NOT needed — only the Booking.com side is hers).

1. **Book on Booking.com**: Giuseppe books a cheap, **free-cancellation** date on Nadja's Booking.com listing. Booking generates a relay alias for the reservation (visible to Nadja in the extranet under the reservation's contact details, format `xxx@mguest.booking.com`).
2. **Switch compliance mode**: Nadja (or Giuseppe guiding her) sets Settings → Alloggiati Web → Registrazione in Questura = **Manuale**. (Prevents a real Questura submission during the test.)
3. **Enter the booking in Bedly**: manager → Prenotazioni → Nuova, with `channel=booking.com`, the relay alias as guest email, check-in **tomorrow** (so the T-24h cron window applies), Giuseppe's name.
4. **Relay test #1 — cron email (passive)**: wait for the next `access-info-send` cron run (09:00 UTC daily). With docs incomplete it sends `manifest_reminder` to the relay alias. Giuseppe checks his real inbox (the one used for the Booking reservation):
   - Did the email arrive at all? (relay delivery)
   - Is the check-in form link present and clickable? (filter survival)
   - Does the link open the wizard? (token integrity through any link-rewrapping)
5. **Relay test #2 — release email (active)**: Giuseppe completes the wizard from the received link (test document upload OK — no Questura submission in manual mode). On completion `releaseAccessCodeIfReady` fires → `access_info_release` email to the relay alias. Check:
   - Arrival, access code visible inline, instructions/photos rendering, portal link working.
6. **Record results** in this file (below) and clean up:
   - Archive/cancel the Bedly test booking.
   - Cancel the Booking.com reservation (free cancellation).
   - Switch Nadja back to **Automatica**.

### Faster variant (skip the cron wait)
After step 3, open the booking detail → copy the **booker-link** → DO NOT use it directly; instead send it in an email from any external mailbox to the relay alias. This tests relay forwarding + link survival without waiting for the cron — but it does not exercise Bedly's actual sender (`booking@bedly.io` via Resend), so SPF/DMARC handling by the relay is only proven by tests #1/#2. Use as a smoke check only.

## What can fail and what it means

| Observation | Conclusion | Action |
|---|---|---|
| No email arrives at all | Relay blocks Resend/bedly.io sender (SPF/DKIM ok but relay policy) | Investigate headers; consider asking guest's real email in widget… not applicable for OTA — escalate: phone/SMS channel becomes necessary for OTA guests |
| Email arrives, link stripped/dead | Booking filters external links | Template fallback: inline instructions + access code in body (template variables already support it); wizard link shared by host via booker-link/WhatsApp |
| Email arrives, link rewrapped but works | OK | No change |
| Everything works | OK | Proceed to OTA block→booking implementation as spec'd |

## Results (fill in after the test)

- [ ] Test #1 (manifest_reminder via relay): _pending_
- [ ] Test #2 (access_info_release via relay): _pending_
- [ ] Decision on template fallback: _pending_
