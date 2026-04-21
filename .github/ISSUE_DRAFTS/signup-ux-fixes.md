# Signup form: password hint mismatch + spinner deadlock on nav

## Context

Walkthrough simulation of the signup flow on `hotfix/signup-regressions` found 3 FE bugs on `src/app/signup/page.tsx`. None block launch individually but the first one is user-facing and trivial to fix.

Owner: @galatigiuseppe (per CODEOWNERS — `src/app/**/page.tsx`).

## Bugs

### B1 🔴 Password placeholder says "Min. 6" but validation requires 8

[src/app/signup/page.tsx:122](src/app/signup/page.tsx#L122)

```tsx
placeholder="Min. 6 characters"
```

Client-side validation at [line 46](src/app/signup/page.tsx#L46) rejects passwords under 8, as does the server at `src/app/api/auth/signup/route.ts:33`. A user who trusts the placeholder types 6 characters, hits submit, and gets an error.

**Fix:** change placeholder to `"Min. 8 characters"`.

---

### B2 🟠 Loading spinner stuck if `router.push` stalls after success

[src/app/signup/page.tsx:55-72](src/app/signup/page.tsx#L55-L72)

```tsx
try {
  const res = await fetch("/api/auth/signup", {...});
  // ...
  router.push("/setup");        // never resolves on nav
} catch (err) {
  setError(...);
  setLoading(false);            // only fires on error
}
```

On success, `setLoading(false)` is never called. If the navigation stalls (slow network, CSP error, analytics throw — see B5) the button remains `"Creating account..."` forever with no way to retry.

**Fix:** call `setLoading(false)` before `router.push`, or inside a `finally`.

---

### B5 🟡 Analytics call can throw and skip `router.push`

[src/app/signup/page.tsx:66-68](src/app/signup/page.tsx#L66-L68)

```tsx
analytics.signupCompleted(...);
if (data.userId) analytics.identify(data.userId, { email, name });
router.push("/setup");
```

If PostHog isn't initialized (e.g. blocked by an ad blocker) and `analytics.signupCompleted` throws synchronously, the `router.push` never runs. The user is left on the signup page with the spinner spinning (ties into B2).

**Fix:** wrap both analytics calls in try/catch, or use `void analytics.signupCompleted(...).catch(() => {})` if the analytics helpers return promises.

---

## Acceptance

- [ ] Placeholder matches validation (B1)
- [ ] `setLoading(false)` runs before `router.push` or in `finally` (B2)
- [ ] Analytics errors don't block navigation (B5)
- [ ] `npx tsc --noEmit` stays green
- [ ] `pnpm test` stays green

## Repro

1. Open `/signup` with devtools → Network → throttle to Slow 3G.
2. Fill form with valid data and submit.
3. Observe spinner state after success response vs. navigation complete.

## Labels

`bug` `frontend` `signup` `quick-win`
