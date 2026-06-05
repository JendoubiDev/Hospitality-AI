# Spec — Conditional phone OTP (verify only unpaid bookings)

**Date:** 2026-06-06
**Origin:** Product review of the guest phone-OTP step in the direct booking widget. Today the OTP fires in `GuestInfoStep` for every Pro+ booking, *before* the guest picks a payment method. For pay-now bookings this is redundant: EU SCA/3DS (or Apple Pay / Google Pay biometrics) already strong-authenticates the payer, and a successful charge is the strongest possible trust signal. The OTP adds a drop-off point in the worst place of the funnel and contradicts the "3-tap booking, under 90 seconds" core UX decision. Where the OTP *does* earn its keep is the unpaid paths (pay at property, bank transfer): there, nothing else stops a throwaway identity from blocking calendar dates.

## Decision

Move the phone OTP from `GuestInfoStep` to `ReviewStep`, and trigger it **only when the guest selects an unpaid payment option** (`at_property` or `bank_transfer`).

- **Pay now (Stripe / Apple Pay / Google Pay):** no OTP. SCA is the verification.
- **Pay at property / bank transfer:** OTP mandatory before the confirm button activates.
- **All plans** — the `phone_verification` plan gate is removed. Calendar protection is basic trust, not a premium feature (same reasoning as the stay-terms acceptance move to all plans). SMS cost only accrues on unpaid bookings — low volume.
- **Returning guests** already `phone_verified` skip the OTP (existing `/api/guests/check-verification` logic, reused at the new trigger point).
- **Twilio outage in production:** fall back to the existing email-verification path (booking `pending` + signed link) instead of blocking unpaid bookings. Never 503 the funnel for an SMS outage.

## Behavior matrix

| Scenario | Verification |
|---|---|
| Pay now (any plan) | None — SCA/3DS handles it |
| Pay at property / bank transfer, new guest | Phone OTP inline in ReviewStep, confirm disabled until verified |
| Pay at property / bank transfer, returning guest `phone_verified=true` | Skipped automatically |
| Unpaid booking, Twilio down (prod) | Fallback: booking created `pending`, email verification link sent (existing flow) |
| Dev/test, Twilio unconfigured | Dev mode, code `000000` accepted (existing behavior, unchanged) |

## Architecture / data flow

```
GuestInfoStep: collect phone (unchanged field) — NO OTP, straight to next
ReviewStep:
  payOption = "now"            → confirm/pay active immediately
  payOption = "at_property" or "bank_transfer"
      → check /api/guests/check-verification?email=…
          verified → no OTP block, confirm active
          not verified → <PhoneVerifyInline> appears
              → /api/verify/phone/send  (existing endpoint, rate limits unchanged)
              → /api/verify/phone/check (existing endpoint, sets guests.phone_verified)
              → on success: block collapses, confirm activates
              → on 503 (Twilio down): block collapses with info note,
                confirm activates, server will route to email-verification fallback
Server (submitBooking, src/lib/actions/booking.ts):
  unpaid method + guest not phone_verified
      → Twilio healthy: REJECT (defense in depth — UI should have prevented this)
      → Twilio down: accept as `pending` + createEmailVerification (existing cascade)
  paid method (Stripe path): no phone requirement (unchanged)
```

## Changes

### 1. Extract `PhoneVerifyInline` component

The OTP UI in `GuestInfoStep.tsx` (code input, resend cooldown, country flags, SMS autofill — the 4 UX wins from `b857eefd`) is **extracted into a reusable widget component** (`src/components/booking-widget/PhoneVerifyInline.tsx`), not rewritten. Props: `phone`, `email`, `onVerified`, `onUnavailable` (Twilio-down signal). It owns the send/check/resend lifecycle.

### 2. `GuestInfoStep.tsx`

Strip the OTP trigger and UI. Phone field stays (collected for host contact + compliance). `handleNext` goes straight to `next()` — the `phoneVerificationRequired` branch is deleted.

### 3. `ReviewStep.tsx`

- Selecting `at_property` / `bank_transfer` mounts `PhoneVerifyInline` (after the check-verification short-circuit) with motivated copy: *"To confirm without paying upfront, verify your phone number."*
- Confirm button disabled until `verified || payOption === "now" || twilioUnavailable`.
- Switching back to `"now"` unmounts the block; a verification already completed is kept in state (don't re-ask if they toggle).

### 4. Server-side enforcement — `src/lib/actions/booking.ts`

`submitBooking` on the `on_arrival` / `bank_transfer` paths checks `guest.phone_verified`:
- Not verified + Twilio configured/healthy → reject with a clear error (no API bypass of the UI gate).
- Not verified + Twilio unavailable → create booking `pending` + `createEmailVerification` (the existing `!email_verified && !phone_verified` cascade, now demoted to fallback-only).
- The existing cascade logic itself stays in code — it IS the fallback.

"Twilio unavailable" = the same condition `/api/verify/phone/send` already detects (missing config or Verify API failure). Expose it via a small helper in `src/lib/twilio.ts` so widget API and `submitBooking` share one definition.

### 5. Plan-gate cleanup

- `phone_verification` removed from the feature matrix in `src/lib/plans/config.ts` (all tiers).
- `phone_verification_required` removed from `/api/property/public` (route.ts:88) and from `WidgetDataProvider` — the widget already knows `allowPayAtProperty` / `bankTransfer`, which is the only signal it needs now.
- Billing page (`billing.feature.*`) and any marketing feature-matrix mention updated: the row either disappears or is reframed as included-in-all-plans ("Verifica ospite per prenotazioni senza pagamento anticipato").

### 6. Unchanged

`/api/verify/phone/send` + `/check` endpoints and their rate limits, `guests.phone_verified` / `phone_verified_at` columns, the returning-guest check endpoint, dev-mode `000000`, the phone-verified → skip-email-verification trust cascade. **No migration.**

## i18n

New keys (EN/IT/DE/FR): ReviewStep verification block title/body, "verify to confirm" helper, Twilio-down info note. Existing OTP strings move with the extracted component (keys unchanged where possible).

## Testing

- Unit: `PhoneVerifyInline` lifecycle (send → check → verified; resend cooldown; dev mode).
- Unit: `submitBooking` rejects unpaid+unverified when Twilio healthy; falls back to pending+email when not; paid path untouched.
- Widget integration: ReviewStep confirm-button gating per payOption; toggle now→at_property→now keeps verified state.
- Regression: GuestInfoStep no longer references OTP; Free-plan property now gets OTP on unpaid bookings (was: nothing).

## Out of scope

- WhatsApp/SMS transactional messaging (separate topic).
- Changing rate limits or the Verify provider.
- Email-verification UX improvements (stays as-is, fallback only).
