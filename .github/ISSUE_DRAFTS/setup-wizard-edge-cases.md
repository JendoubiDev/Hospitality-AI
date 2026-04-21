# Setup wizard: locked email invisible, session race too tight, 401 dead-end, email-failure hidden

## Context

Walkthrough simulation of `/setup` on `hotfix/signup-regressions` found 4 FE bugs. All are UX issues on the 4-step wizard — none block the happy path but they make failure modes opaque.

Owner: @galatigiuseppe (per CODEOWNERS — `src/app/**/page.tsx`).

## Bugs

### B10 🟠 Locked email is unmounted — user can't see where notifications go

[src/app/setup/page.tsx:286-293](src/app/setup/page.tsx#L286-L293)

```tsx
{!emailLocked && (
  <div className="flex flex-col gap-1.5">
    <Label htmlFor="email">Your Email ...</Label>
    <Input id="email" ... />
    <p>We'll send your booking notifications here.</p>
  </div>
)}
```

When a session is detected, `emailLocked=true` and the entire email block is removed from the DOM. The user never sees *which* email the system will notify — if they're onboarding from a shared machine or signed in with an unexpected account, they can't tell.

**Fix:** always render the field. When locked, show a disabled input with the session email and a 🔒 icon or helper text like *"Notifications will be sent to this address. Sign out to use a different one."*.

---

### B11 🟠 Session-propagation retry is only 2×400ms, kicks to /login too soon

[src/app/setup/page.tsx:100-123](src/app/setup/page.tsx#L100-L123)

```tsx
const tryGet = async (attempt: number) => {
  const { data } = await supabase.auth.getUser();
  // ...
  if (attempt < 2) {
    setTimeout(() => tryGet(attempt + 1), 400);
  } else {
    router.replace("/login?next=/setup");
  }
};
```

On cold Supabase or slow network, `auth.getUser()` regularly exceeds 500ms. Total retry window is ~800ms, after which the user is bounced to /login **even though the Set-Cookie from `/api/auth/signup` eventually commits**.

**Fix:** bump to 4 attempts with progressive backoff:

```tsx
const delays = [400, 600, 900, 1200];
if (attempt < delays.length) {
  setTimeout(() => tryGet(attempt + 1), delays[attempt]);
} else {
  router.replace("/login?next=/setup");
}
```

Total window ~3.1s, which covers >99th percentile cookie propagation.

---

### B16 🟠 401 error has no re-login CTA — button just 401s again

[src/app/setup/page.tsx:240-241](src/app/setup/page.tsx#L240-L241)

```tsx
if (createRes.status === 401) {
  setCreateError("Your session expired. Please sign in again to finish setup.");
}
```

The error message tells the user to sign in again, but the "Go Live" button is still active and just 401s on retry. There's no actual path to re-authenticate from this screen.

**Fix:** when `createError` contains "session expired" (or introduce a dedicated state flag), render a prominent link to `/login?next=/setup` instead of the retry button. Something like:

```tsx
{step === 3 && sessionExpired ? (
  <Button asChild className="flex-1">
    <Link href="/login?next=/setup">Sign in again</Link>
  </Button>
) : step === 3 ? (
  <Button className="flex-1" onClick={handleCreate} disabled={creating}>...</Button>
) : ...}
```

Preserve form state across the /login roundtrip by persisting the wizard state to localStorage before redirecting.

---

### B18 🟠 `emailSent:false` returned but never surfaced to user

[src/app/api/setup/route.ts:165](src/app/api/setup/route.ts#L165) (BE returns it) → [src/app/setup/success/page.tsx](src/app/setup/success/page.tsx) (FE never reads it)

The setup API returns `{ success, propertyId, emailSent }`. Today `emailSent` is discarded. If Resend is down / domain unverified / API key invalid, the user thinks a confirmation email was sent (the page says "Your property is live!") but it wasn't.

**Fix:**
1. In [setup/page.tsx:232-237](src/app/setup/page.tsx#L232-L237), pass `emailSent` through to the success page:
   ```tsx
   const params = new URLSearchParams({
     propertyId: data.propertyId,
     name: propertyName,
     emailSent: String(data.emailSent ?? true),
   });
   ```
2. In `setup/success/page.tsx`, read the param and if `"false"` render an `<Alert variant="warning">` below the header:
   *"We couldn't send your confirmation email. Your property is still live — bookmark this page or copy the link below."*

---

## Acceptance

- [ ] Locked email is visible (disabled) on step 0 (B10)
- [ ] Session retry survives ≥3s cookie propagation delay (B11)
- [ ] 401 on Go Live shows a "Sign in again" link (B16) and preserves form state via localStorage
- [ ] `emailSent:false` renders a warning on `/setup/success` (B18)
- [ ] `npx tsc --noEmit` stays green
- [ ] `pnpm test` stays green

## Repro

- **B10**: Sign up fresh → land on /setup → inspect DOM: no email field.
- **B11**: Throttle Network to Slow 3G → sign up → observe premature bounce to /login.
- **B16**: Clear cookies while on /setup step 3 → click Go Live → error shown but retry button 401s again.
- **B18**: Unset `RESEND_API_KEY` locally → complete setup → success page claims email sent.

## Labels

`bug` `frontend` `setup` `ux`
