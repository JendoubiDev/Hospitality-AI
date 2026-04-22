# Auth v2 FE: wire Google OAuth start + improve resend error UX

Two small FE polish items surfaced during auth-v2 post-launch smoke testing.

## A10 — Google button is a no-op

`src/app/login/page.tsx` has a commented-out `window.location.href = "/api/auth/callback/google"` — clicking the Google button currently does nothing.

The correct BE endpoint to hit is `/api/auth/google/start` (shipped in PR #17). It handles PKCE + redirects to Google's consent screen, then bounces back through `/api/auth/callback`.

**Fix:**

```tsx
// inside the Google button click handler
const redirect = params.get("redirect") ?? "";
const url = redirect
  ? `/api/auth/google/start?redirect=${encodeURIComponent(redirect)}`
  : "/api/auth/google/start";
window.location.href = url;
```

## A11 — Resend rate-limit copy is generic

On `src/app/login/verify/page.tsx`, `handleResend` treats `reason: "rate_limited"` with a generic "Too many requests" toast. For a better UX, tighten the copy — e.g. `"Please wait a few minutes before requesting another code."` — and consider surfacing the resend cooldown countdown already tracked locally (`resendCooldown`).

## Acceptance
- `npx tsc --noEmit` clean (excluding the 2 pre-existing unrelated errors)
- `npx vitest run` all green
- Manual smoke: clicking Google button on `/login` redirects to Google's OAuth consent page
- Manual smoke: resending OTP 4× in a row surfaces the improved copy
