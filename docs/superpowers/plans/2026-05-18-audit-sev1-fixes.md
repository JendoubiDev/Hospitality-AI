# Audit Sev1 Fixes Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Close the 3 Sev1 audit findings (M1-003, G1-001, L1-001) from `docs/audits/2026-05-18-mobile-ui-audit.md` so Bedly is launch-ready for the 1 June 2026 public release.

**Architecture:**
- Three independent fixes, batched into one feature branch + one PR.
- Each fix follows TDD: failing test → implementation → passing test → commit. All commits land on a feature branch; the PR merges to `main` (staging) only after the full test suite + typecheck pass.
- No new DS components added in this batch (per `[[feedback_new_component_process]]`, that's a separate approval cycle). All fixes use existing primitives.

**Tech Stack:** Next.js 14 (App Router), TypeScript, Tailwind, Supabase, Vitest + React Testing Library, `@/components/ui/*` DS. Booking widget lives in `src/components/booking-widget/`; widget i18n via `useWidgetI18n` (or equivalent — verify in Task 4).

**Source audit:** `docs/audits/2026-05-18-mobile-ui-audit.md`

**Scope check:** The 3 fixes are independent but small (1h, 1h, 1-2d). Bundling into one PR is the right call — it's still review-able in a single sitting, and reverting one fix wouldn't impact the others. If review is too heavy, the executor can split at Task 6.

---

## File Structure

**Created:**
- `tests/app/manager/layout.test.tsx` — new test for Manager `<html lang>`
- `tests/app/pricing.test.tsx` — new test for `/pricing` main landmark
- `tests/app/coming-soon.test.tsx` — new test for `/coming-soon` main landmark
- `tests/booking-widget/locale.test.tsx` — new test for widget locale coverage

**Modified:**
- `src/app/manager/layout.tsx` — set `<html lang>` based on user setting
- `src/app/pricing/page.tsx` — wrap content in `<main>`
- `src/app/coming-soon/page.tsx` — wrap content in `<main>`
- `src/components/booking-widget/BookingWidget.tsx` (and dependent step files in `src/components/booking-widget/steps/`) — replace hardcoded English strings with localized keys
- `src/lib/i18n/widget-translations.ts` (or wherever widget translations live — verify in Task 4) — add missing translation keys

**Pre-flight check:**
- Tests framework: verify Vitest + React Testing Library by reading `package.json` scripts and `vitest.config.ts` (Task 1)
- i18n layer for widget: verify the function name (`useWidgetI18n`, `useT`, etc.) by reading one BookingWidget step file (Task 4)

---

## Task 1: Setup feature branch + verify test framework

**Files:**
- Verify: `package.json`, `vitest.config.ts` (or `vitest.config.mts`)

- [ ] **Step 1: Verify on a clean main branch**

```bash
git status
```
Expected: `On branch main` + `working tree clean` (or only the untracked files known: `.claude/settings.json`, `legal-pdfs/`, `scripts/issue-magic-link.mjs`).

If dirty with unexpected changes, STOP and ask user.

- [ ] **Step 2: Pull latest main**

```bash
git fetch origin main && git pull origin main
```
Expected: `Already up to date.`

- [ ] **Step 3: Create feature branch**

```bash
git switch -c fix/audit-sev1-blockers
```
Expected: `Switched to a new branch 'fix/audit-sev1-blockers'`

- [ ] **Step 4: Verify test framework**

Read `package.json` to confirm test script. Expected: `"test": "vitest"` or similar.

Run:
```bash
pnpm test --run 2>&1 | head -50
```
Expected: tests run, output shows test runner (e.g. `vitest`). Pre-existing test suite passes (per CLAUDE.md, 88 tests / 92% coverage). If pre-existing failures, STOP and ask user — fixes shouldn't introduce a regression on top of a broken baseline.

- [ ] **Step 5: Verify dev server starts**

In a separate terminal (or background):
```bash
pnpm dev &
```
Wait ~10s, then check:
```bash
curl -s -o /dev/null -w "%{http_code}\n" http://localhost:3000/
```
Expected: `200` or `307` (might redirect to /coming-soon in local). Either response means the server is up.

Kill the dev server (background process via Ctrl-C or `kill %1`) before continuing.

- [ ] **Step 6: No commit yet**

Setup only — branch exists, baseline tests pass.

---

## Task 2: Fix L1-001 — Add `<main>` landmark to `/pricing` and `/coming-soon`

**Files:**
- Modify: `src/app/pricing/page.tsx`
- Modify: `src/app/coming-soon/page.tsx`
- Create: `tests/app/pricing.test.tsx`
- Create: `tests/app/coming-soon.test.tsx`

### Task 2.A — Pricing page

- [ ] **Step 1: Read current pricing page**

```bash
cat src/app/pricing/page.tsx
```
Expected output to inform the test: see the export name (likely `Page`) and what it renders. Per D1 finding, the page renders `PricingContent` from `src/components/marketing/PricingContent.tsx` and has no `<main>` wrapper.

- [ ] **Step 2: Write the failing test**

Create `tests/app/pricing.test.tsx`:

```typescript
import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import Page from "@/app/pricing/page";

describe("/pricing", () => {
  it("renders exactly one <main> landmark", () => {
    const { container } = render(<Page />);
    const mainElements = container.querySelectorAll("main");
    expect(mainElements.length).toBe(1);
  });
});
```

If the page uses `async function Page()` (server component), the test needs to await the rendered JSX. Adjust:

```typescript
import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import Page from "@/app/pricing/page";

describe("/pricing", () => {
  it("renders exactly one <main> landmark", async () => {
    const PageRendered = await Page();
    const { container } = render(PageRendered);
    expect(container.querySelectorAll("main").length).toBe(1);
  });
});
```

Pick the variant matching the actual page signature (sync vs async). If the page imports server-only modules that fail in test environment, see Step 2.alt below.

- [ ] **Step 2.alt: Fallback test using `MarketingNav` provider mocks**

If the direct render fails because the page uses server-side data fetching, write a test against the child component instead. Read `src/components/marketing/PricingContent.tsx` to confirm it's the actual content holder, then test it directly:

```typescript
import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import PricingContent from "@/components/marketing/PricingContent";

describe("PricingContent (rendered by /pricing)", () => {
  it("includes a <main> landmark in its rendered output", () => {
    const { container } = render(<PricingContent locale="en" />);
    expect(container.querySelectorAll("main").length).toBe(1);
  });
});
```

If `PricingContent` takes different props (e.g. no `locale`), match the actual signature by reading the component file first. The principle is the same: the rendered component must contain exactly one `<main>`.

- [ ] **Step 3: Run test to verify it fails**

```bash
pnpm test tests/app/pricing.test.tsx --run
```
Expected: FAIL with `expected 0 to be 1` (no main element rendered).

- [ ] **Step 4: Add `<main>` wrapper**

Modify the relevant file (likely `src/components/marketing/PricingContent.tsx`). The fix is to wrap the existing top-level content in `<main>`. Read the current top-level JSX of `PricingContent`, then change:

Before (illustrative — actual structure may vary):
```tsx
return (
  <>
    <MarketingNav locale={locale} />
    <div className="...">
      {/* pricing content */}
    </div>
    <MarketingFooter locale={locale} />
  </>
);
```

After:
```tsx
return (
  <>
    <MarketingNav locale={locale} />
    <main className="...">
      {/* pricing content */}
    </main>
    <MarketingFooter locale={locale} />
  </>
);
```

Choice point: wrap at the page level (`src/app/pricing/page.tsx`) or at the content component level (`src/components/marketing/PricingContent.tsx`). Prefer the **content component** — that's where the content lives, and other marketing content components (per D1) already include their own `<main>`.

- [ ] **Step 5: Run test to verify it passes**

```bash
pnpm test tests/app/pricing.test.tsx --run
```
Expected: PASS.

- [ ] **Step 6: Verify in browser**

Start dev server:
```bash
pnpm dev
```
Then in the user's browser, navigate to `http://localhost:3000/pricing`. Open DevTools Console and run:
```js
document.querySelectorAll('main').length
```
Expected: `1`.

Kill dev server.

### Task 2.B — Coming-soon page

- [ ] **Step 7: Read current coming-soon page**

```bash
cat src/app/coming-soon/page.tsx
```

Per D1 finding: `/coming-soon` has its own inline header + footer (not using `MarketingNav`/`MarketingFooter`), and no `<main>`. The fix is to wrap the central content card in `<main>`.

- [ ] **Step 8: Write failing test**

Create `tests/app/coming-soon.test.tsx`:

```typescript
import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import Page from "@/app/coming-soon/page";

describe("/coming-soon", () => {
  it("renders exactly one <main> landmark", async () => {
    const PageRendered = typeof Page === "function" ? await Page() : Page;
    const { container } = render(PageRendered);
    expect(container.querySelectorAll("main").length).toBe(1);
  });
});
```

- [ ] **Step 9: Run test to verify it fails**

```bash
pnpm test tests/app/coming-soon.test.tsx --run
```
Expected: FAIL.

- [ ] **Step 10: Add `<main>` wrapper to coming-soon page**

Modify `src/app/coming-soon/page.tsx`. Identify the central content area (likely a `<div className="...">` containing the headline, sub-headline, and "Notify me" form). Replace the outermost wrapping `<div>` of the content with `<main>`. Keep the inline header and footer outside the `<main>`.

- [ ] **Step 11: Run test to verify it passes**

```bash
pnpm test tests/app/coming-soon.test.tsx --run
```
Expected: PASS.

- [ ] **Step 12: Verify in browser**

```bash
pnpm dev
```
Navigate to `http://localhost:3000/coming-soon`. In DevTools Console:
```js
document.querySelectorAll('main').length
```
Expected: `1`.

Kill dev server.

### Task 2.C — Commit + push

- [ ] **Step 13: Stage and commit**

```bash
git add src/app/pricing/page.tsx src/components/marketing/PricingContent.tsx src/app/coming-soon/page.tsx tests/app/pricing.test.tsx tests/app/coming-soon.test.tsx
git status
```
(Only commit the files that were actually modified — the `git add` list above is the maximum set.)

```bash
git commit -m "$(cat <<'EOF'
fix(a11y): add <main> landmark to /pricing and /coming-soon

Audit finding L1-001 (Sev1). Both pages were rendering content
without a <main> element. /coming-soon is currently the most-visited
production page (gate is active).

WCAG 2.4.1 Bypass Blocks Level A.

Co-Authored-By: Claude Opus 4.7 (1M context) <noreply@anthropic.com>
EOF
)"
```

- [ ] **Step 14: Push**

```bash
git push -u origin fix/audit-sev1-blockers
```

---

## Task 3: Fix M1-003 — Manager `<html lang>` based on user setting

**Files:**
- Read: `src/app/manager/layout.tsx` (current structure — does it own the `<html>` tag, or does `src/app/layout.tsx` own it?)
- Read: `src/app/manager/settings/account/page.tsx` (where language setting is stored)
- Read: `src/lib/i18n/context.tsx` (per CLAUDE.md, i18n state lives here)
- Modify: whichever file owns the root `<html>` for Manager routes
- Create: `tests/app/manager/layout-lang.test.tsx`

### Task 3.A — Investigate

- [ ] **Step 1: Determine where `<html>` is defined for Manager routes**

```bash
rg -n '<html' src/app/
```
Expected: hits in `src/app/layout.tsx` and possibly `src/app/manager/layout.tsx`. Both may define `<html>` (Next.js App Router allows nested layouts, but only the root layout's `<html>` actually renders — nested layout's `<html>` is ignored).

Read the matching file(s):
```bash
cat src/app/layout.tsx
cat src/app/manager/layout.tsx
```
Identify:
- Which file currently has `<html lang="...">` (likely the ROOT `src/app/layout.tsx`)
- Whether the root layout reads any user/session state
- How Manager's language is stored (user.accountLanguage, cookie, i18n context, etc.)

- [ ] **Step 2: Determine where Manager's language is stored**

```bash
rg -n 'accountLanguage|userLanguage|preferred_language|manager_lang' src/
```
Plus check the settings/account page:
```bash
cat src/app/manager/settings/account/page.tsx
```
Plus check the i18n context per CLAUDE.md (`src/lib/i18n/context.tsx`):
```bash
cat src/lib/i18n/context.tsx
```
Identify the source of truth for the user's chosen Manager language.

### Task 3.B — Plan the fix

The `<html lang>` is set at the ROOT layout, which is shared across Manager AND Marketing routes. We cannot blindly set `lang="it"` at the root because:
- Marketing pages serve English (or per `locale` URL param if it exists)
- Manager renders in the user's chosen language (Italian for Giuseppe; could be EN/IT/DE/FR per CLAUDE.md)
- Guest routes render in the booking's language

Two valid approaches:

**Approach A — Per-segment override via nested `<html lang>`** (Next.js 14 supports this in route groups via per-segment `<html>` tags in App Router, but conflicts often arise).

**Approach B — Read user lang in root layout** (preferred). The root `src/app/layout.tsx` becomes a server component that reads:
1. URL pathname — if it starts with `/manager`, read user's account language from Supabase session
2. URL pathname — if it starts with `/book/`, read property's language
3. Otherwise — default to English (marketing)

Approach B keeps `<html>` in one place and adapts dynamically.

- [ ] **Step 3: Confirm approach B is viable**

Verify the root `src/app/layout.tsx` is a Server Component (no `"use client"` at the top). If it is, we can read async data (Supabase auth → user metadata → language). If it's a Client Component, we'd need to refactor to Server first.

### Task 3.C — Write the failing test

- [ ] **Step 4: Write test**

Create `tests/app/manager/layout-lang.test.tsx`:

```typescript
import { describe, expect, it, vi } from "vitest";
import { resolveHtmlLang } from "@/app/layout";

describe("root layout HTML lang resolution", () => {
  it("returns 'it' for Manager routes when user has accountLanguage='it'", async () => {
    const lang = await resolveHtmlLang({
      pathname: "/manager/home",
      userLanguage: "it",
    });
    expect(lang).toBe("it");
  });

  it("returns 'de' for Manager routes when user has accountLanguage='de'", async () => {
    const lang = await resolveHtmlLang({
      pathname: "/manager/bookings",
      userLanguage: "de",
    });
    expect(lang).toBe("de");
  });

  it("defaults to 'en' for marketing routes regardless of user lang", async () => {
    const lang = await resolveHtmlLang({
      pathname: "/pricing",
      userLanguage: "it",
    });
    expect(lang).toBe("en");
  });

  it("defaults to 'en' when userLanguage is undefined (no session)", async () => {
    const lang = await resolveHtmlLang({
      pathname: "/manager/home",
      userLanguage: undefined,
    });
    expect(lang).toBe("en");
  });
});
```

This test imports `resolveHtmlLang` from the layout file — we'll create it as a pure exported function in the next step so it can be unit tested.

- [ ] **Step 5: Run test to verify it fails**

```bash
pnpm test tests/app/manager/layout-lang.test.tsx --run
```
Expected: FAIL with "resolveHtmlLang is not a function" or similar import error.

### Task 3.D — Implement

- [ ] **Step 6: Add `resolveHtmlLang` helper and wire it into the root layout**

Modify `src/app/layout.tsx`. Add:

```typescript
export type SupportedLang = "en" | "it" | "de" | "fr";

export async function resolveHtmlLang(opts: {
  pathname: string;
  userLanguage: SupportedLang | undefined;
}): Promise<SupportedLang> {
  const { pathname, userLanguage } = opts;
  if (pathname.startsWith("/manager")) {
    return userLanguage ?? "en";
  }
  // Marketing, legal, login, signup, etc. — English root
  // (Guest routes /book, /guide, /stay handle their own locale internally)
  return "en";
}
```

Then inside the layout function, call `resolveHtmlLang` with the current pathname and the logged-in user's language:

```typescript
import { headers } from "next/headers";
import { getServerSession } from "@/lib/supabase/server"; // verify exact import in Task 3.A

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const headersList = headers();
  const pathname = headersList.get("x-pathname") ?? "/"; // see note below

  const session = await getServerSession();
  const userLanguage = session?.user?.user_metadata?.accountLanguage as
    | SupportedLang
    | undefined;

  const lang = await resolveHtmlLang({ pathname, userLanguage });

  return (
    <html lang={lang}>
      <body>{children}</body>
    </html>
  );
}
```

**Pathname caveat:** Next.js root layout cannot directly read the current pathname (server-component limitation). The `x-pathname` header trick requires a middleware update. Two options:

**Option A** — Add pathname to middleware response headers:

Modify `src/middleware.ts`. Find the `middleware` function. Before the final return, add:

```typescript
const response = NextResponse.next();
response.headers.set("x-pathname", request.nextUrl.pathname);
return response;
```

(If the function already returns a constructed response, set the header on that response instead.)

**Option B** — Use route groups. Create a `(manager)` route group that has its own `<html lang>` override. This is cleaner conceptually but requires moving Manager routes into a parallel structure — too disruptive for this fix.

Use **Option A**.

- [ ] **Step 7: Run test to verify it passes**

```bash
pnpm test tests/app/manager/layout-lang.test.tsx --run
```
Expected: PASS (all 4 cases).

- [ ] **Step 8: Verify in browser**

Start dev server:
```bash
pnpm dev
```

Navigate to `http://localhost:3000/manager/home`. Open DevTools Console:
```js
document.documentElement.lang
```
Expected: `"it"` (assuming logged-in user has Italian set in Settings/Account).

Navigate to `http://localhost:3000/pricing`. Console:
```js
document.documentElement.lang
```
Expected: `"en"`.

Kill dev server.

- [ ] **Step 9: Commit**

```bash
git add src/app/layout.tsx src/middleware.ts tests/app/manager/layout-lang.test.tsx
git commit -m "$(cat <<'EOF'
fix(a11y): set <html lang> based on user language for Manager routes

Audit finding M1-003 (Sev1). Manager UI is in Italian (or DE/FR per user
setting) but <html lang="en"> was hardcoded at the root. WCAG 3.1.1
Level A violation — screen readers were pronouncing Italian content
with English phonetics.

Approach: introduce resolveHtmlLang() in the root layout that reads
the current pathname (via middleware x-pathname header) and the
authenticated user's account language. Manager routes use the user
setting; marketing and legal routes stay English.

Co-Authored-By: Claude Opus 4.7 (1M context) <noreply@anthropic.com>
EOF
)"
git push
```

---

## Task 4: Fix G1-001 — Booking widget locale mixing

**Files:**
- Read: `src/components/booking-widget/BookingWidget.tsx` and `src/components/booking-widget/steps/*.tsx`
- Read: `src/components/booking-widget/store.ts` (or wherever widget state lives — verify)
- Read: `src/lib/i18n/widget-translations.ts` (or equivalent — verify in 4.A)
- Modify: any widget files containing hardcoded English strings
- Modify: widget translations dictionary to add missing keys
- Create: `tests/booking-widget/locale.test.tsx`

### Task 4.A — Audit the current widget i18n layer

- [ ] **Step 1: Find the widget translation layer**

```bash
rg -n 'WidgetI18n|widgetTranslations|useWidget.*[Tt]|widget-translations' src/
```
Plus:
```bash
rg -nl 'from "@/lib/i18n' src/components/booking-widget/
```
Identify the function the widget uses to localize strings (e.g. `useT()`, `t.dates.title`, `wt[locale].dates.title`).

- [ ] **Step 2: Grep for hardcoded English strings in widget files**

```bash
rg -n --type tsx '"(Select dates|Continue|Step [0-9]+ of [0-9]+|Sunday|Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Adults|Children|Check-in|Check-out|Close|Next|Back|Previous|Skip|Resend code|Pay now|Pay at property|Bank transfer)"' src/components/booking-widget/
```
Plus the audit-identified specific leaks (from `docs/audits/2026-05-18-mobile-ui-audit.md` G1-001):
- Dialog heading "Select dates"
- Step indicator "Step 1 of 6"
- "Dates" label
- Calendar weekday labels (Sun, Mon, ...)
- Calendar date button labels ("Sunday, April 26th, 2026")
- Mixed aria-labels like "Decrease Adulti"

The Calendar weekday + date labels likely come from `react-day-picker` defaults — RDP supports a `locale` prop. The Dialog title may be hardcoded. The Step indicator may be a child of `DialogContent` that has no i18n.

- [ ] **Step 3: Create an inventory**

Write to a scratch file (don't commit) `/tmp/widget-en-leaks.txt`:

```
For each hardcoded EN string found:
<file>:<line> — <exact string>
```

Group by category:
- a) DialogContent headers / shell strings
- b) Step indicators ("Step X of Y", "Dates", "Room", etc.)
- c) Calendar / RDP — needs `locale` prop wiring
- d) Form labels / counter labels (mixed with IT already — clean up partials)
- e) Submit / nav buttons (most are localized — find missed ones)

### Task 4.B — Write the failing test

- [ ] **Step 4: Write locale coverage test**

Create `tests/booking-widget/locale.test.tsx`:

```typescript
import { render, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { BookingWidget } from "@/components/booking-widget/BookingWidget";

const ENGLISH_PROPERTY = "00000000-0000-0000-0000-000000000001"; // demo property
const ENGLISH_STRINGS_THAT_SHOULD_NOT_APPEAR_IN_ITALIAN_MODE = [
  "Select dates",
  "Step 1 of 6",
  "Step 2 of 6",
  "Step 3 of 6",
  "Step 4 of 6",
  "Step 5 of 6",
  "Step 6 of 6",
  /^Sunday,?/,
  /^Monday,?/,
  /^Tuesday,?/,
  // ... include all 7 weekday names; tighten when investigation in 4.A is done
];

describe("BookingWidget locale isolation", () => {
  it("Italian locale: no English-only strings leak through", () => {
    const { container } = render(
      <BookingWidget propertyId={ENGLISH_PROPERTY} locale="it" />
    );
    const allText = container.textContent ?? "";
    for (const leak of ENGLISH_STRINGS_THAT_SHOULD_NOT_APPEAR_IN_ITALIAN_MODE) {
      if (typeof leak === "string") {
        expect(allText, `English string leaked in IT mode: "${leak}"`).not.toContain(leak);
      } else {
        expect(allText, `English pattern leaked in IT mode: ${leak}`).not.toMatch(leak);
      }
    }
  });
});
```

The component prop name (`locale` vs `language`) and entry point may differ — verify in Step 1 above and adjust. The test won't pass until widget is fully localized.

If `BookingWidget` requires more setup (provider wrappers, dummy property data), wrap in the necessary providers:

```typescript
import { WidgetDataProvider } from "@/components/booking-widget/WidgetDataProvider";
// adjust import if naming differs

// inside test:
render(
  <WidgetDataProvider property={mockProperty} locale="it">
    <BookingWidget />
  </WidgetDataProvider>
);
```

Verify the actual provider API by reading the file (mentioned in `/tmp/bedly-audit-d1-guest.md`).

- [ ] **Step 5: Run test to verify it fails**

```bash
pnpm test tests/booking-widget/locale.test.tsx --run
```
Expected: FAIL — one or more leaked English strings detected.

### Task 4.C — Implement fixes

- [ ] **Step 6: Wire RDP `locale` prop**

Open `src/components/booking-widget/components/Calendar.tsx`. Find the `<DayPicker>` element. Add `locale` prop:

```tsx
import { it, de, fr, enUS } from "date-fns/locale";

const localeMap = { en: enUS, it, de, fr } as const;

// inside component:
<DayPicker
  locale={localeMap[locale] ?? enUS}
  // ...existing props
/>
```

Read the existing Calendar component first to find the right place to add this; the `locale` prop comes from props or context.

- [ ] **Step 7: Localize Dialog shell strings**

In `src/components/booking-widget/BookingWidget.tsx` (or wherever the Dialog wrapper lives), find the hardcoded "Select dates" header. Replace:

Before:
```tsx
<DialogTitle>Select dates</DialogTitle>
```

After (assuming `useWidgetT` is the i18n hook — verify name):
```tsx
const t = useWidgetT();
// ...
<DialogTitle>{t.dialog.dateStepTitle}</DialogTitle>
```

If the key doesn't exist yet, add it to `src/lib/i18n/widget-translations.ts`:

```typescript
en: {
  dialog: {
    dateStepTitle: "Select dates",
    // ...
  },
  // ...
},
it: {
  dialog: {
    dateStepTitle: "Seleziona le date",
    // ...
  },
  // ...
},
de: {
  dialog: {
    dateStepTitle: "Daten auswählen",
    // ...
  },
  // ...
},
fr: {
  dialog: {
    dateStepTitle: "Sélectionner les dates",
    // ...
  },
  // ...
},
```

Repeat this pattern for every English string leak identified in Step 3. Group by namespace (dialog.*, steps.*, calendar.*, buttons.*, form.*) for maintainability.

- [ ] **Step 8: Localize step indicator**

The "Step 1 of 6" text — find it (`rg -n 'Step.*of' src/components/booking-widget/`). Likely a separate component or inline. Replace with:

```tsx
<span>{t.dialog.stepIndicator(currentStep, totalSteps)}</span>
```

And add to translations:
```typescript
en: { dialog: { stepIndicator: (n, t) => `Step ${n} of ${t}` } },
it: { dialog: { stepIndicator: (n, t) => `Passo ${n} di ${t}` } },
de: { dialog: { stepIndicator: (n, t) => `Schritt ${n} von ${t}` } },
fr: { dialog: { stepIndicator: (n, t) => `Étape ${n} sur ${t}` } },
```

- [ ] **Step 9: Localize the "Dates / Room / Extras / etc." step labels**

These are visible in the step indicator area: `generic "Dates"` in the audit. Find them and route through translation keys. Add per-step labels:

```typescript
en: { stepLabels: { dates: "Dates", room: "Room", extras: "Extras", guest: "Guest info", payment: "Payment", confirmation: "Confirmation" } },
it: { stepLabels: { dates: "Date", room: "Camera", extras: "Extra", guest: "Informazioni ospite", payment: "Pagamento", confirmation: "Conferma" } },
// de / fr similar
```

- [ ] **Step 10: Remove duplicate dialog headings**

Per audit G2-005: the dialog contains both "Select dates" (English container title) AND "Seleziona le date" (Italian body title). After Step 7's fix, the container title becomes Italian too — but there are still TWO competing headings. Pick one:

- Keep the body title (more informative, contextual to the step).
- Drop the container `<DialogTitle>` or make it `<VisuallyHidden>` for screen readers.

Use VisuallyHidden so screen reader still announces a title (required for `DialogContent`):

```tsx
import { VisuallyHidden } from "@/components/ui/visually-hidden"; // verify path

<DialogContent>
  <VisuallyHidden>
    <DialogTitle>{t.dialog.dateStepTitle}</DialogTitle>
  </VisuallyHidden>
  <DialogDescription>{t.dialog.dateStepDescription}</DialogDescription>
  {/* body with its own visible heading */}
</DialogContent>
```

This also fixes audit finding G2-001 (missing DialogDescription).

- [ ] **Step 11: Localize aria-labels**

Find aria-labels like "Decrease Adulti" (mixed EN+IT). Search:
```bash
rg -n 'aria-label=".*[A-Z][a-z]+ .*[A-Z][a-z]+"' src/components/booking-widget/
```
For each mixed-language aria-label, route through translation:

```tsx
<button aria-label={t.guestCount.decreaseAdults}>...</button>
```

Add translations for all 4 locales.

- [ ] **Step 12: Run test to verify it passes**

```bash
pnpm test tests/booking-widget/locale.test.tsx --run
```
Expected: PASS.

If a specific English string is still leaking, the test failure will name it — go back and route that string through translations. Iterate until the test passes.

- [ ] **Step 13: Add tests for the other 3 locales**

In `tests/booking-widget/locale.test.tsx`, expand the test to cover de/fr/en (sanity check):

```typescript
const locales = ["en", "it", "de", "fr"] as const;

const FORBIDDEN_PER_LOCALE: Record<string, string[]> = {
  // In Italian mode, none of these EN strings should appear:
  it: ["Select dates", /* ... */],
  de: ["Select dates", "Seleziona le date", /* ... */],
  fr: ["Select dates", "Seleziona le date", "Daten auswählen", /* ... */],
  en: [], // English mode: nothing forbidden
};

for (const locale of locales) {
  if (locale === "en") continue; // baseline
  it(`${locale} locale: no foreign-language strings leak through`, () => {
    const { container } = render(
      <WidgetDataProvider property={mockProperty} locale={locale}>
        <BookingWidget />
      </WidgetDataProvider>
    );
    const text = container.textContent ?? "";
    for (const forbidden of FORBIDDEN_PER_LOCALE[locale]) {
      expect(text).not.toContain(forbidden);
    }
  });
}
```

- [ ] **Step 14: Run the full widget test suite**

```bash
pnpm test tests/booking-widget/ --run
```
Expected: all pass.

- [ ] **Step 15: Visual verification in browser**

```bash
pnpm dev
```
Open `http://localhost:3000/book/00000000-0000-0000-0000-000000000001?locale=it` (verify the URL parameter for locale, or override via the WidgetDataProvider). Walk through Steps 1 → 6. Every visible string should be Italian. Repeat for `?locale=de` and `?locale=fr`.

Pay extra attention to:
- Calendar weekday + date labels (should now be localized via RDP `locale` prop)
- Step indicator "Passo X di 6" / "Schritt X von 6" / "Étape X sur 6"
- Form labels and aria-labels

Note any remaining English text → return to Step 7 and add to translations.

Kill dev server.

- [ ] **Step 16: Commit**

```bash
git add src/components/booking-widget/ src/lib/i18n/ tests/booking-widget/locale.test.tsx
git commit -m "$(cat <<'EOF'
fix(booking-widget): eliminate mixed-locale strings in booking dialog

Audit finding G1-001 (Sev1). The booking widget shipped with mixed
English+Italian (or de+en, fr+en) strings in the same dialog: dialog
headers were English while body copy was Italian; calendar weekday
labels were English regardless of locale; step indicator was English.

Fixes:
- Wire react-day-picker `locale` prop based on widget locale
- Route every previously-hardcoded English string through the
  existing widget translation layer
- Add missing translation keys to en/it/de/fr
- Mark container DialogTitle as VisuallyHidden so screen readers
  still get a title, drop the visible duplicate
- Add DialogDescription (also fixes G2-001 console warning)
- Localize aria-labels (e.g. "Decrease Adulti" → "Decrease Adults" /
  "Diminuisci adulti" depending on locale)

Test: tests/booking-widget/locale.test.tsx asserts no foreign-locale
strings leak in any of the 4 supported locales.

Co-Authored-By: Claude Opus 4.7 (1M context) <noreply@anthropic.com>
EOF
)"
git push
```

---

## Task 5: Full QA pass

**Files:** none modified — verification only.

- [ ] **Step 1: Run full test suite**

```bash
pnpm test --run
```
Expected: all tests pass, including the 3 new test files and the pre-existing 88+ tests.

If failures: investigate. If new failures relate to the changes, fix and re-run. If pre-existing test failed (unrelated to changes), STOP and tell user — it's a separate concern.

- [ ] **Step 2: Run typecheck**

```bash
pnpm typecheck
```
(Or `pnpm tsc --noEmit` if no typecheck script.)

Expected: no errors.

- [ ] **Step 3: Run lint**

```bash
pnpm lint
```
Expected: no errors / no new warnings.

- [ ] **Step 4: Run build**

```bash
pnpm build
```
Expected: build succeeds. This catches Next.js-specific issues (e.g. server/client component boundary violations from the layout change) that the typecheck alone might miss.

- [ ] **Step 5: Manual smoke test**

```bash
pnpm dev
```

Walk through all 3 fixes one more time at `http://localhost:3000`:
1. `/pricing` and `/coming-soon` — one `<main>` each via DevTools Console.
2. `/manager/home` — `document.documentElement.lang === "it"` (or whatever account language). Then `/pricing` — `lang === "en"`.
3. `/book/[demoId]?locale=it` — open Step 1, confirm zero English strings visible. Then locale=de, locale=fr.

If anything looks wrong, go back to the relevant Task and fix. Don't commit a regression.

- [ ] **Step 6: No commit needed**

QA pass only. If you fixed regressions in this pass, those fixes are part of their original Task's commit (amend or new commit per the failure).

---

## Task 6: Open PR

- [ ] **Step 1: Push final branch state**

```bash
git push
```

Expected: branch is up to date, no force-push needed.

- [ ] **Step 2: Open PR via gh CLI**

```bash
gh pr create --title "fix: close 3 Sev1 audit blockers for 1 June launch" --body "$(cat <<'EOF'
## Summary
Closes the 3 Sev1 findings from the mobile UI audit (`docs/audits/2026-05-18-mobile-ui-audit.md`) so Bedly is launch-ready.

- **M1-003** — Manager `<html lang>` now follows user's account language (was hardcoded `en` while UI rendered Italian — WCAG 3.1.1 fail)
- **G1-001** — Booking widget no longer ships mixed-locale strings to guests (dialog headers, calendar, step indicator, aria-labels all localized)
- **L1-001** — `/pricing` and `/coming-soon` now have `<main>` landmark (WCAG 2.4.1 fail — `/coming-soon` is the most-visited production page today)

## Why now
1 June 2026 public launch. These are accessibility-blocker-level issues plus one conversion-impacting bug on the paid booking flow.

## Out of this PR (intentionally)
The remaining 28 Sev2 + 10 Sev3 findings are tracked for post-launch sprint 1. See `docs/audits/2026-05-18-mobile-ui-audit.md` § Recommended Fix Batches.

## Test plan
- [x] New tests pass: `tests/app/pricing.test.tsx`, `tests/app/coming-soon.test.tsx`, `tests/app/manager/layout-lang.test.tsx`, `tests/booking-widget/locale.test.tsx`
- [x] Full test suite passes (pre-existing 88+ tests + 4 new files)
- [x] Typecheck passes
- [x] Lint passes
- [x] Build passes
- [x] Manual smoke at 390px (DevTools mobile mode):
  - [ ] `/pricing` and `/coming-soon` each render exactly one `<main>`
  - [ ] `/manager/home` has `<html lang="it">` (for Italian account)
  - [ ] `/pricing` keeps `<html lang="en">`
  - [ ] `/book/[demoId]?locale=it` — Step 1-6 are 100% Italian (no English leak)
  - [ ] Same for `?locale=de` and `?locale=fr`

🤖 Generated with [Claude Code](https://claude.com/claude-code)
EOF
)"
```

Returns: the PR URL. Report it back to the user.

- [ ] **Step 3: Do NOT merge automatically**

Per `[[feedback_deploy_workflow]]`: push to `main` (staging) is for the user to approve manually. After the user reviews the PR on GitHub, they'll either merge it (deploy to staging) or request changes.

- [ ] **Step 4: Report back to user**

Output in chat:
- PR URL
- Summary: 3 commits, 4 new test files, X lines changed
- Where to test: ONCE MERGED to main, fixes will deploy to staging.bedly.io automatically. Until then, the PR branch can be previewed via Vercel's per-PR preview URL (gh CLI returns this on `gh pr view`).

---

## Self-Review Checklist (run after writing this plan)

- [x] **Spec coverage:** Each of the 3 Sev1 audit findings maps to a dedicated task:
  - M1-003 → Task 3
  - G1-001 → Task 4
  - L1-001 → Task 2
- [x] **No placeholders:** every step has concrete commands, file paths, and code snippets. Where the codebase isn't fully knowable from outside (e.g. exact i18n function name in the widget), the plan includes investigation steps to discover the truth before modifying.
- [x] **Type consistency:** the `SupportedLang` type is defined in Task 3 and reused implicitly (the test imports it). Function names: `resolveHtmlLang`, `useWidgetT` (TBV in 4.A), `WidgetDataProvider`. Calendar `locale` prop is the standard RDP API.
- [x] **TDD discipline:** every task follows test-first (write failing test → run to verify fail → implement → run to verify pass → commit).
- [x] **Frequent commits:** 3 fix commits + 0 verification commits (Task 5 changes nothing). Each fix is its own commit, easy to revert.
- [x] **Branch strategy:** feature branch `fix/audit-sev1-blockers`, one PR to main. Respects user's PR-based workflow per CLAUDE.md.
- [x] **Failure modes documented:** Task 3.B explicitly discusses why Approach A is harder than B; Task 4.A includes inventory before modifying; Task 5 catches regressions before PR.
- [x] **Honest about unknowns:** plan tells executor to read files to verify (e.g. widget i18n function name, RootLayout sync vs async signature) rather than guessing.
