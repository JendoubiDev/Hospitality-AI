# Settings → Account: "Change email" is temporarily disabled

During the auth-v2 OTP migration, `POST /api/auth/update-email` returns `410 Gone`. If the Settings → Account page exposes a "Change email" input or button, it will fail silently.

## Fix

In `src/app/manager/settings/account/*` (or wherever the change-email UI lives):

- Disable the input and the submit button
- Add a helper line / tooltip: _"Changing your email is temporarily unavailable. Contact support@bedly.io and we'll update it for you."_

## Follow-up

A dedicated PR (`feat/auth-v2-update-email-reauth`) will restore the feature via OTP re-authentication. Out of scope for this ticket.

## Acceptance
- Settings → Account loads without console errors
- "Change email" is visibly disabled with a clear explanation
