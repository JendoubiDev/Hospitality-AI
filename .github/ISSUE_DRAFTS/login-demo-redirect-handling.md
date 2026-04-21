# Login: demo path throws NEXT_REDIRECT; drop URL-credential flow

## Context

Walkthrough simulation of `/login` on `hotfix/signup-regressions` found 2 FE bugs related to the demo-login flow. B6 is a visible UX bug (red error flash on success). B7 is a security issue where demo credentials used to travel in the URL; the BE half has already shipped in Ali's PR (`POST /api/demo/create` now signs the user in server-side and sets auth cookies directly — no password in the response).

Owner: @galatigiuseppe (per CODEOWNERS — `src/app/**/page.tsx`).

## Bugs

### B6 🔴 Demo handler catches `NEXT_REDIRECT` and renders it as error

[src/app/login/page.tsx:81-98](src/app/login/page.tsx#L81-L98)

`signIn()` (server action at `src/lib/actions/auth.ts`) calls `redirect(...)` on success. Next.js's `redirect()` throws a special `NEXT_REDIRECT` error that the framework catches to trigger navigation. The `try/catch` around the demo auto-login swallows it and displays it as a login failure — **users see a red banner for a split second before the page navigates**.

**Fix:** re-throw redirect errors so Next.js can handle them.

```tsx
import { isRedirectError } from "next/dist/client/components/redirect";

try {
  // ...
} catch (err) {
  if (isRedirectError(err)) throw err;  // let Next handle it
  setError(err instanceof Error ? err.message : "Demo creation failed");
  setDemoLoading(false);
}
```

Apply in both `handleDemo` and the demo auto-login `useEffect` at [lines 25-40](src/app/login/page.tsx#L25-L40).

---

### B7 🟠 (FE half) Demo auto-login previously used `demo_email` + `demo_password` URL params

[src/app/login/page.tsx:25-40](src/app/login/page.tsx#L25-L40) + [lines 81-98](src/app/login/page.tsx#L81-L98)

URL query strings end up in browser history, referer headers, and Vercel access logs. The old flow leaked the freshly-created demo password into all of those.

**BE is already fixed** (shipped in Ali's PR): `POST /api/demo/create` now:
1. Creates the demo user + property + sample data.
2. Signs the user in server-side and sets auth cookies on the response.
3. Returns `{ ok: true, email, propertyId }` — no password, ever.

**FE changes required:**

**(a) Remove the URL-param auto-login** at [lines 25-40](src/app/login/page.tsx#L25-L40). The whole `useEffect` reading `demo_email`/`demo_password` can be deleted — it's a security liability and no longer needed.

**(b) Simplify `handleDemo`** to just POST and navigate:

```tsx
const handleDemo = async () => {
  setDemoLoading(true);
  setError(null);
  try {
    const res = await fetch("/api/demo/create", { method: "POST" });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error);
    // Cookies are already set by the response; just navigate.
    window.location.href = "/manager/home";
  } catch (err) {
    setError(err instanceof Error ? err.message : "Demo creation failed");
    setDemoLoading(false);
  }
};
```

No `signIn(formData)` call needed anymore — the cookies come with the POST response.

---

## Acceptance

- [ ] Demo login path does not show a red error banner on success (B6)
- [ ] No `demo_email` / `demo_password` anywhere in URL, history, or logs (B7)
- [ ] URL-param auto-login useEffect is deleted
- [ ] Demo login still works end-to-end — click button → land on `/manager/home`
- [ ] `npx tsc --noEmit` stays green
- [ ] `pnpm test` stays green

## Dependencies

- BE already merged: `POST /api/demo/create` sets cookies + returns `{ ok: true }`.

## Repro

**B6**: Click "Try the demo" → watch for the red error flash between click and navigation.
**B7 (pre-fix)**: The URL-query auto-login path exists as legacy code and should be removed.

## Labels

`bug` `security` `frontend` `login`
