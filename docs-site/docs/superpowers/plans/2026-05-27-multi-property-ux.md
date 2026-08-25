# Multi-Property UX Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace per-page property filters with a single sidebar switcher (aggregate-first), add a color badge for property identification in lists, and adapt the switcher into a context selector on per-property pages.

**Architecture:** Source of truth is the existing `bedly-active-property` cookie. Null cookie = scope "all" (aggregate). UUID cookie = scope to that property. A new server helper `getScopedPropertyIds` is consumed by API routes for filtering. A React context (`PropertyScopeProvider`) hydrates client pages. `PropertyBadge` is a new DS component. `ScopeBanner` shows a dismissible reminder when filtered. `pathMode` classifies routes as aggregate / per-property / hidden so the switcher adapts.

**Tech Stack:** Next.js 14 App Router, TypeScript, Tailwind CSS, Supabase, vitest + testing-library.

**Spec reference:** `docs/superpowers/specs/2026-05-27-multi-property-ux-design.md`

---

## File structure

**New files (10):**
- `src/lib/scope/path-mode.ts` — route classifier
- `src/lib/scope/__tests__/path-mode.test.ts`
- `src/lib/scope/property-color.ts` — deterministic color hash + label
- `src/lib/scope/__tests__/property-color.test.ts`
- `src/lib/scope/context.tsx` — `PropertyScopeProvider` + `useScope`
- `src/lib/scope/__tests__/context.test.tsx`
- `src/components/ui/property-badge.tsx` — DS component
- `src/components/ui/__tests__/property-badge.test.tsx`
- `src/components/manager/ScopeBanner.tsx`
- `src/components/manager/__tests__/ScopeBanner.test.tsx`

**Modified files (≈14):**
- `src/lib/supabase/get-property-id.ts` — add `getScopedPropertyIds`
- `src/lib/supabase/__tests__/get-property-id.test.ts` — add cases
- `src/app/api/properties/switch/route.ts` — accept `property_id: null`
- `src/components/manager/PropertySwitcher.tsx` — mode prop, "Tutte" option
- `src/app/manager/layout.tsx` — mount provider + banner
- `src/lib/i18n/translations.ts` — new keys
- 8 manager pages: `home`, `rooms`, `bookings`, `calendar`, `inbox`, `tasks`, `stats`, `guests`
- Related API routes: `/api/dashboard`, `/api/bookings-list`, `/api/tasks`, `/api/messages`, `/api/stats/*`, `/api/guests`, `/api/reviews-list`, `/api/search`, `/api/ical/blocks`

---

## Task 1: Add `pathMode` route classifier

**Files:**
- Create: `src/lib/scope/path-mode.ts`
- Test: `src/lib/scope/__tests__/path-mode.test.ts`

- [ ] **Step 1: Write failing tests**

Create `src/lib/scope/__tests__/path-mode.test.ts`:
```ts
import { describe, expect, it } from "vitest";
import { pathMode } from "../path-mode";

describe("pathMode", () => {
  it.each([
    ["/manager/home", "aggregate"],
    ["/manager/rooms", "aggregate"],
    ["/manager/bookings", "aggregate"],
    ["/manager/calendar", "aggregate"],
    ["/manager/inbox", "aggregate"],
    ["/manager/tasks", "aggregate"],
    ["/manager/stats", "aggregate"],
    ["/manager/guests", "aggregate"],
  ])("returns 'aggregate' for %s", (path, expected) => {
    expect(pathMode(path)).toBe(expected);
  });

  it.each([
    ["/manager/settings", "per-property"],
    ["/manager/settings/property", "per-property"],
    ["/manager/settings/branding", "per-property"],
    ["/manager/settings/team", "per-property"],
    ["/manager/settings/billing", "per-property"],
    ["/manager/rooms/abc-uuid", "per-property"],
    ["/manager/bookings/abc-uuid", "per-property"],
    ["/manager/extras", "per-property"],
  ])("returns 'per-property' for %s", (path, expected) => {
    expect(pathMode(path)).toBe(expected);
  });

  it.each([
    ["/manager/login", "hidden"],
    ["/manager/security", "hidden"],
    ["/manager/ai", "hidden"],
  ])("returns 'hidden' for %s", (path, expected) => {
    expect(pathMode(path)).toBe(expected);
  });

  it("returns 'aggregate' for unknown paths (safe default)", () => {
    expect(pathMode("/manager/some-future-page")).toBe("aggregate");
  });

  it("distinguishes /manager/rooms (aggregate) from /manager/rooms/uuid (per-property)", () => {
    expect(pathMode("/manager/rooms")).toBe("aggregate");
    expect(pathMode("/manager/rooms/abc-uuid")).toBe("per-property");
  });
});
```

- [ ] **Step 2: Run test, verify failure**

Run: `npx vitest run src/lib/scope/__tests__/path-mode.test.ts`
Expected: FAIL with "Cannot find module '../path-mode'"

- [ ] **Step 3: Implement `pathMode`**

Create `src/lib/scope/path-mode.ts`:
```ts
/**
 * Classify a manager pathname into a scope mode.
 *
 * - "aggregate"     → pages that show data across all owned properties.
 *                     The sidebar switcher acts as a filter; "Tutte le
 *                     proprietà" is an available option.
 * - "per-property"  → pages tied to one specific property (Settings, individual
 *                     Room/Booking detail, Extras). The switcher omits "Tutte"
 *                     and becomes a context selector.
 * - "hidden"        → pages where the switcher should not render at all
 *                     (login, account-level security/AI).
 */
export type PathMode = "aggregate" | "per-property" | "hidden";

const HIDDEN_PATHS = new Set<string>([
  "/manager/login",
  "/manager/security",
  "/manager/ai",
]);

// Prefix matches — order matters: per-property checked before aggregate so
// /manager/rooms/abc resolves correctly despite "/manager/rooms" being an
// aggregate exact match.
const PER_PROPERTY_PREFIXES = [
  "/manager/settings",
  "/manager/rooms/",
  "/manager/bookings/",
  "/manager/extras",
];

const AGGREGATE_EXACT = new Set<string>([
  "/manager/home",
  "/manager/rooms",
  "/manager/bookings",
  "/manager/calendar",
  "/manager/inbox",
  "/manager/tasks",
  "/manager/stats",
  "/manager/guests",
]);

export function pathMode(pathname: string): PathMode {
  if (HIDDEN_PATHS.has(pathname)) return "hidden";
  if (PER_PROPERTY_PREFIXES.some((p) => pathname === p || pathname.startsWith(p + "/") || pathname === p)) {
    return "per-property";
  }
  if (AGGREGATE_EXACT.has(pathname)) return "aggregate";
  // Safe default: unknown manager paths render the switcher in aggregate
  // mode rather than hiding it.
  return "aggregate";
}
```

- [ ] **Step 4: Run tests, verify pass**

Run: `npx vitest run src/lib/scope/__tests__/path-mode.test.ts`
Expected: PASS (24+ assertions)

- [ ] **Step 5: Commit**

```bash
git add src/lib/scope/path-mode.ts src/lib/scope/__tests__/path-mode.test.ts
git commit -m "feat(scope): add pathMode route classifier

Classifies manager pathnames into aggregate / per-property / hidden so
the PropertySwitcher can adapt its dropdown options to the current page.

Foundation for the multi-property UX refactor (spec
2026-05-27-multi-property-ux-design.md)."
```

---

## Task 2: Add `property-color` helper (hash + palette + label)

**Files:**
- Create: `src/lib/scope/property-color.ts`
- Test: `src/lib/scope/__tests__/property-color.test.ts`

- [ ] **Step 1: Write failing tests**

Create `src/lib/scope/__tests__/property-color.test.ts`:
```ts
import { describe, expect, it } from "vitest";
import { propertyColor, propertyLabel, PROPERTY_PALETTE } from "../property-color";

describe("propertyColor", () => {
  it("returns deterministic color for the same id", () => {
    const a = propertyColor("550e8400-e29b-41d4-a716-446655440000");
    const b = propertyColor("550e8400-e29b-41d4-a716-446655440000");
    expect(a).toBe(b);
  });

  it("returns a color from the palette", () => {
    const color = propertyColor("abc-123");
    expect(PROPERTY_PALETTE).toContainEqual(color);
  });

  it("distributes across the palette for varied ids", () => {
    const ids = Array.from({ length: 100 }, (_, i) => `uuid-${i}-prefix`);
    const colors = new Set(ids.map(propertyColor).map((c) => c.bg));
    // With 6 colors and 100 ids we should see at least 4 distinct buckets.
    expect(colors.size).toBeGreaterThanOrEqual(4);
  });

  it("returns a fallback color when id is empty", () => {
    const color = propertyColor("");
    expect(PROPERTY_PALETTE).toContainEqual(color);
  });
});

describe("propertyLabel", () => {
  it("returns first word uppercase", () => {
    expect(propertyLabel("Casa Galati")).toBe("GALATI");
  });

  it("handles two-word names (returns second word)", () => {
    expect(propertyLabel("Casa Toscana")).toBe("TOSCANA");
  });

  it("caps at 12 chars", () => {
    expect(propertyLabel("Verylongpropertyname Toscana")).toBe("TOSCANA");
    expect(propertyLabel("Verylongnamenoseparator")).toBe("VERYLONGNAME");
  });

  it("returns id prefix when name empty", () => {
    expect(propertyLabel("", "abc123-uuid-rest")).toBe("ABC123");
  });

  it("returns 'PROP' fallback when both name and id empty", () => {
    expect(propertyLabel("")).toBe("PROP");
  });

  it("handles ampersand and special chars", () => {
    expect(propertyLabel("B&B del Mare")).toBe("MARE");
  });
});
```

- [ ] **Step 2: Run tests, verify failure**

Run: `npx vitest run src/lib/scope/__tests__/property-color.test.ts`
Expected: FAIL with "Cannot find module"

- [ ] **Step 3: Implement helper**

Create `src/lib/scope/property-color.ts`:
```ts
/**
 * Deterministic color + label for a property, used by PropertyBadge.
 *
 * Color is derived from a djb2 hash of the property ID, indexed into a
 * 6-color palette chosen for WCAG AA contrast at the bg/fg combos. Same
 * id always yields the same color across the entire app.
 *
 * Label is the most informative word in the property name. Example:
 *   "Casa Galati" → "GALATI"
 *   "B&B del Mare Toscana" → "TOSCANA"
 *   empty name → first 6 chars of id, or "PROP" if id also empty.
 */

export type PropertyColor = { bg: string; fg: string; ring: string };

export const PROPERTY_PALETTE: PropertyColor[] = [
  { bg: "bg-blue-50",   fg: "text-blue-700",   ring: "ring-blue-200" },
  { bg: "bg-emerald-50", fg: "text-emerald-700", ring: "ring-emerald-200" },
  { bg: "bg-violet-50", fg: "text-violet-700", ring: "ring-violet-200" },
  { bg: "bg-amber-50",  fg: "text-amber-700",  ring: "ring-amber-200" },
  { bg: "bg-rose-50",   fg: "text-rose-700",   ring: "ring-rose-200" },
  { bg: "bg-teal-50",   fg: "text-teal-700",   ring: "ring-teal-200" },
];

/**
 * djb2 hash — small, fast, deterministic. Sufficient for color bucketing.
 */
function djb2(input: string): number {
  let hash = 5381;
  for (let i = 0; i < input.length; i++) {
    // (hash * 33) ^ char
    hash = ((hash << 5) + hash) ^ input.charCodeAt(i);
  }
  return Math.abs(hash);
}

export function propertyColor(id: string): PropertyColor {
  const hash = djb2(id || "default");
  return PROPERTY_PALETTE[hash % PROPERTY_PALETTE.length];
}

// Drop tokens like "B&B", "del", "Hotel" — short or generic. Keep words
// that actually distinguish the property.
const SKIP_TOKENS = new Set<string>([
  "b&b", "il", "la", "lo", "i", "le", "gli",
  "del", "della", "dello", "dei", "degli", "delle",
  "di", "da", "a", "su", "in", "con",
  "casa", "hotel", "villa", "appartamento", "loft", "bb",
  "the", "of", "at", "by",
]);

export function propertyLabel(name: string | null | undefined, id?: string): string {
  if (name && name.trim()) {
    // Strip non-letter/digit, split on whitespace, lowercase for matching
    const tokens = name
      .trim()
      .split(/\s+/)
      .map((t) => t.replace(/[^\p{L}\p{N}&]/gu, ""))
      .filter(Boolean);

    // Prefer first token that isn't in SKIP_TOKENS. Falls back to the last
    // token if all are skip-words. Last try: first token raw.
    const meaningful = tokens.find((t) => !SKIP_TOKENS.has(t.toLowerCase()));
    const chosen = meaningful ?? tokens[tokens.length - 1] ?? tokens[0];
    if (chosen) return chosen.slice(0, 12).toUpperCase();
  }
  if (id && id.length > 0) {
    return id.replace(/[^a-z0-9]/gi, "").slice(0, 6).toUpperCase() || "PROP";
  }
  return "PROP";
}
```

- [ ] **Step 4: Run tests, verify pass**

Run: `npx vitest run src/lib/scope/__tests__/property-color.test.ts`
Expected: PASS (12 assertions). If `propertyLabel("Casa Galati")` fails, check the SKIP_TOKENS list includes lowercase "casa".

- [ ] **Step 5: Commit**

```bash
git add src/lib/scope/property-color.ts src/lib/scope/__tests__/property-color.test.ts
git commit -m "feat(scope): add propertyColor + propertyLabel helpers

Deterministic color from djb2(id) into a 6-color WCAG-AA palette.
Label picks the most informative word from the property name."
```

---

## Task 3: Add `PropertyBadge` DS component

**Files:**
- Create: `src/components/ui/property-badge.tsx`
- Test: `src/components/ui/__tests__/property-badge.test.tsx`

- [ ] **Step 1: Write failing tests**

Create `src/components/ui/__tests__/property-badge.test.tsx`:
```tsx
import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import { PropertyBadge } from "../property-badge";

describe("<PropertyBadge>", () => {
  it("renders the property label uppercase", () => {
    render(<PropertyBadge propertyId="abc-uuid" propertyName="Casa Galati" />);
    expect(screen.getByText("GALATI")).toBeInTheDocument();
  });

  it("includes aria-label for screen readers", () => {
    render(<PropertyBadge propertyId="abc-uuid" propertyName="Casa Galati" />);
    expect(screen.getByLabelText("Property: Casa Galati")).toBeInTheDocument();
  });

  it("renders sm by default", () => {
    const { container } = render(
      <PropertyBadge propertyId="x" propertyName="Test" />
    );
    expect(container.firstChild).toHaveClass("text-xs");
  });

  it("renders md when size=md", () => {
    const { container } = render(
      <PropertyBadge propertyId="x" propertyName="Test" size="md" />
    );
    expect(container.firstChild).toHaveClass("text-sm");
  });

  it("uses fallback label when name is empty", () => {
    render(<PropertyBadge propertyId="abcdef-uuid" propertyName="" />);
    expect(screen.getByText("ABCDEF")).toBeInTheDocument();
  });
});
```

- [ ] **Step 2: Run tests, verify failure**

Run: `npx vitest run src/components/ui/__tests__/property-badge.test.tsx`
Expected: FAIL with "Cannot find module"

- [ ] **Step 3: Implement component**

Create `src/components/ui/property-badge.tsx`:
```tsx
import { cn } from "@/lib/utils";
import { propertyColor, propertyLabel } from "@/lib/scope/property-color";

interface PropertyBadgeProps {
  propertyId: string;
  propertyName: string | null | undefined;
  size?: "sm" | "md";
  className?: string;
}

/**
 * Color-coded pill identifying which property an item belongs to.
 * Color is deterministic from propertyId. Used in aggregate list pages
 * (Rooms, Bookings, Calendar, Inbox, Tasks, Guests) when the user has
 * multiple properties.
 */
export function PropertyBadge({
  propertyId,
  propertyName,
  size = "sm",
  className,
}: PropertyBadgeProps) {
  const color = propertyColor(propertyId);
  const label = propertyLabel(propertyName, propertyId);
  const accessibleName = propertyName?.trim() || label;

  return (
    <span
      aria-label={`Property: ${accessibleName}`}
      className={cn(
        "inline-flex items-center font-semibold tracking-wide rounded-full ring-1 ring-inset",
        color.bg,
        color.fg,
        color.ring,
        size === "sm" && "text-xs px-2 py-0.5",
        size === "md" && "text-sm px-2.5 py-1",
        className,
      )}
    >
      {label}
    </span>
  );
}
```

- [ ] **Step 4: Run tests, verify pass**

Run: `npx vitest run src/components/ui/__tests__/property-badge.test.tsx`
Expected: PASS (5 assertions)

- [ ] **Step 5: Commit**

```bash
git add src/components/ui/property-badge.tsx src/components/ui/__tests__/property-badge.test.tsx
git commit -m "feat(ui): add PropertyBadge DS component

Color-coded pill for property identification in aggregate list pages.
Deterministic color via djb2(id) → 6-color WCAG-AA palette.
aria-label exposes full property name to screen readers."
```

---

## Task 4: Add `getScopedPropertyIds` server helper

**Files:**
- Modify: `src/lib/supabase/get-property-id.ts` (add export)
- Modify: `src/lib/supabase/__tests__/get-property-id.test.ts` (add tests) — create if doesn't exist

- [ ] **Step 1: Check if test file exists**

Run: `ls src/lib/supabase/__tests__/get-property-id.test.ts 2>/dev/null`

If missing, create `src/lib/supabase/__tests__/get-property-id.test.ts` with:
```ts
import { describe, expect, it, vi, beforeEach } from "vitest";

const cookiesMock = vi.fn();
const getOwnedPropertyIdsMock = vi.fn();

vi.mock("next/headers", () => ({
  cookies: () => cookiesMock(),
}));

// We hoist mocks for the dependency on getOwnedPropertyIds. The function
// being tested (getScopedPropertyIds) lives in the same file, so we can't
// vi.mock the module — instead we mock the inner call site via spy.

import { getScopedPropertyIds } from "../get-property-id";
import * as helpers from "../get-property-id";

describe("getScopedPropertyIds", () => {
  beforeEach(() => {
    cookiesMock.mockReset();
    getOwnedPropertyIdsMock.mockReset();
    vi.spyOn(helpers, "getOwnedPropertyIds").mockImplementation(getOwnedPropertyIdsMock);
  });

  it("returns [] when user has no owned properties", async () => {
    getOwnedPropertyIdsMock.mockResolvedValue([]);
    cookiesMock.mockReturnValue({ get: () => undefined });

    const result = await getScopedPropertyIds("user-1");
    expect(result).toEqual([]);
  });

  it("returns all owned when cookie is absent", async () => {
    getOwnedPropertyIdsMock.mockResolvedValue(["a", "b", "c"]);
    cookiesMock.mockReturnValue({ get: () => undefined });

    const result = await getScopedPropertyIds("user-1");
    expect(result).toEqual(["a", "b", "c"]);
  });

  it("returns [cookie] when cookie is a valid owned property", async () => {
    getOwnedPropertyIdsMock.mockResolvedValue(["a", "b", "c"]);
    cookiesMock.mockReturnValue({ get: () => ({ value: "b" }) });

    const result = await getScopedPropertyIds("user-1");
    expect(result).toEqual(["b"]);
  });

  it("falls back to all owned when cookie is stale (UUID not owned)", async () => {
    getOwnedPropertyIdsMock.mockResolvedValue(["a", "b", "c"]);
    cookiesMock.mockReturnValue({ get: () => ({ value: "deleted-uuid" }) });

    const result = await getScopedPropertyIds("user-1");
    expect(result).toEqual(["a", "b", "c"]);
  });

  it("falls back to all owned when cookie value is empty string", async () => {
    getOwnedPropertyIdsMock.mockResolvedValue(["a", "b"]);
    cookiesMock.mockReturnValue({ get: () => ({ value: "" }) });

    const result = await getScopedPropertyIds("user-1");
    expect(result).toEqual(["a", "b"]);
  });
});
```

- [ ] **Step 2: Run tests, verify failure**

Run: `npx vitest run src/lib/supabase/__tests__/get-property-id.test.ts`
Expected: FAIL with "getScopedPropertyIds is not a function"

- [ ] **Step 3: Implement helper**

In `src/lib/supabase/get-property-id.ts`, add at the end of the file (after `getOwnedPropertyIds`):
```ts
/**
 * Returns the array of property IDs in scope for the current request.
 *
 * Source of truth: `bedly-active-property` cookie.
 * - Cookie absent or empty → returns ALL owned property IDs (scope = "all")
 * - Cookie = valid owned UUID → returns [that UUID] (scope = that property)
 * - Cookie = stale/unowned UUID → returns ALL owned (safe fallback; the
 *   client will heal the cookie on next switch)
 *
 * Used by aggregate API routes for `.in("property_id", scoped)` filtering.
 * Per-property routes (POST /api/extras, PATCH /api/property) keep using
 * `getPropertyId()` which requires exactly one property.
 */
export async function getScopedPropertyIds(userId: string): Promise<string[]> {
  const ownedIds = await getOwnedPropertyIds(userId);
  if (ownedIds.length === 0) return [];

  const cookieStore = await cookies();
  const scope = cookieStore.get(ACTIVE_PROPERTY_COOKIE)?.value;

  if (!scope) return ownedIds;
  return ownedIds.includes(scope) ? [scope] : ownedIds;
}
```

- [ ] **Step 4: Run tests, verify pass**

Run: `npx vitest run src/lib/supabase/__tests__/get-property-id.test.ts`
Expected: PASS (5 assertions)

- [ ] **Step 5: Verify full test suite still passes**

Run: `npx vitest run`
Expected: 0 regressions (all existing tests pass).

- [ ] **Step 6: Commit**

```bash
git add src/lib/supabase/get-property-id.ts src/lib/supabase/__tests__/get-property-id.test.ts
git commit -m "feat(scope): add getScopedPropertyIds helper

Resolves the cookie-driven scope to an array suitable for
.in('property_id', ...) Supabase filters. Safe fallback when cookie
is stale (returns all owned)."
```

---

## Task 5: Update `/api/properties/switch` to accept null

**Files:**
- Modify: `src/app/api/properties/switch/route.ts`
- Test: `src/app/api/properties/__tests__/switch-null.test.ts` (new)

- [ ] **Step 1: Write failing tests**

Create `src/app/api/properties/__tests__/switch-null.test.ts`:
```ts
import { describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const getUserMock = vi.fn();

vi.mock("@/lib/supabase/api-client", () => ({
  createApiClient: async () => ({
    auth: { getUser: getUserMock },
  }),
}));

vi.mock("@/lib/supabase/admin", () => ({
  createAdminClient: () => ({
    from: () => ({
      select: () => ({ eq: () => ({ eq: () => ({ maybeSingle: () => Promise.resolve({ data: { id: "p1", name: "Casa Galati" } }) }) }) }),
    }),
  }),
}));

const { POST } = await import("../switch/route");

function req(body: unknown) {
  return new NextRequest("http://localhost/api/properties/switch", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
}

describe("POST /api/properties/switch", () => {
  it("clears the cookie when property_id is null", async () => {
    getUserMock.mockResolvedValue({ data: { user: { id: "u1" } } });
    const res = await POST(req({ property_id: null }));
    expect(res.status).toBe(200);
    const setCookie = res.headers.get("set-cookie") ?? "";
    expect(setCookie).toMatch(/bedly-active-property=/);
    expect(setCookie).toMatch(/Max-Age=0/);
  });

  it("sets the cookie when property_id is a UUID", async () => {
    getUserMock.mockResolvedValue({ data: { user: { id: "u1" } } });
    const res = await POST(req({ property_id: "550e8400-e29b-41d4-a716-446655440000" }));
    expect(res.status).toBe(200);
    const setCookie = res.headers.get("set-cookie") ?? "";
    expect(setCookie).toContain("bedly-active-property=550e8400");
  });

  it("returns 400 for invalid property_id format (not null, not UUID)", async () => {
    getUserMock.mockResolvedValue({ data: { user: { id: "u1" } } });
    const res = await POST(req({ property_id: "garbage" }));
    expect(res.status).toBe(400);
  });
});
```

- [ ] **Step 2: Run test, verify failure**

Run: `npx vitest run src/app/api/properties/__tests__/switch-null.test.ts`
Expected: FAIL — current schema rejects null.

- [ ] **Step 3: Update the route**

Modify `src/app/api/properties/switch/route.ts`:
```ts
import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/supabase/auth-guard";
import { createAdminClient } from "@/lib/supabase/admin";
import { z } from "zod";

// Accept either a UUID (set the cookie) or null (clear the cookie → scope "all").
const schema = z.object({
  property_id: z.union([z.string().uuid(), z.null()]),
});

const COOKIE = "bedly-active-property";

export async function POST(request: NextRequest) {
  try {
    const auth = await requireAuth();
    if (auth.error) return auth.error;
    const { supabase } = auth;

    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const body = await request.json();
    const parsed = schema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid property_id" }, { status: 400 });
    }

    // Clear cookie path: scope = "all"
    if (parsed.data.property_id === null) {
      const response = NextResponse.json({ ok: true, property: null });
      response.cookies.set(COOKIE, "", {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "lax",
        maxAge: 0,
        path: "/",
      });
      return response;
    }

    const admin = createAdminClient();

    // Verify user owns this property
    const { data: prop } = await admin
      .from("properties")
      .select("id, name")
      .eq("id", parsed.data.property_id)
      .eq("owner_user_id", user.id)
      .maybeSingle();

    if (!prop) return NextResponse.json({ error: "Property not found" }, { status: 404 });

    const response = NextResponse.json({ ok: true, property: prop });
    response.cookies.set(COOKIE, parsed.data.property_id, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      maxAge: 60 * 60 * 24 * 30,
      path: "/",
    });
    return response;
  } catch (err) {
    console.error("[api/properties/switch POST]", err);
    return NextResponse.json({ error: "Failed to switch property" }, { status: 500 });
  }
}
```

- [ ] **Step 4: Run tests, verify pass**

Run: `npx vitest run src/app/api/properties/__tests__/switch-null.test.ts`
Expected: PASS (3 assertions)

- [ ] **Step 5: Commit**

```bash
git add src/app/api/properties/switch/route.ts src/app/api/properties/__tests__/switch-null.test.ts
git commit -m "feat(scope): /api/properties/switch accepts null to clear cookie

Passing property_id=null clears the bedly-active-property cookie,
restoring scope='all'. Used by the new 'Tutte le proprietà' option
in the upcoming PropertySwitcher refactor."
```

---

## Task 6: Add `PropertyScopeProvider` context

**Files:**
- Create: `src/lib/scope/context.tsx`
- Test: `src/lib/scope/__tests__/context.test.tsx`

- [ ] **Step 1: Write failing test**

Create `src/lib/scope/__tests__/context.test.tsx`:
```tsx
import { describe, expect, it, vi, beforeEach } from "vitest";
import { render, screen, act } from "@testing-library/react";
import { PropertyScopeProvider, useScope } from "../context";

const fetchMock = vi.fn();
const refreshMock = vi.fn();

vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: refreshMock }),
}));

beforeEach(() => {
  vi.stubGlobal("fetch", fetchMock);
  fetchMock.mockReset();
  refreshMock.mockReset();
});

function Probe() {
  const { scope, properties, isLoading } = useScope();
  return (
    <div>
      <span data-testid="scope">{scope}</span>
      <span data-testid="loading">{String(isLoading)}</span>
      <span data-testid="count">{properties.length}</span>
    </div>
  );
}

describe("PropertyScopeProvider", () => {
  it("hydrates from initialScope + initialProperties (no fetch needed)", () => {
    render(
      <PropertyScopeProvider
        initialScope="all"
        initialProperties={[{ id: "a", name: "Casa A" }, { id: "b", name: "Casa B" }]}
      >
        <Probe />
      </PropertyScopeProvider>
    );
    expect(screen.getByTestId("scope")).toHaveTextContent("all");
    expect(screen.getByTestId("count")).toHaveTextContent("2");
    expect(screen.getByTestId("loading")).toHaveTextContent("false");
  });

  it("setScope POSTs to /api/properties/switch then refreshes router", async () => {
    fetchMock.mockResolvedValue({ ok: true, json: async () => ({ ok: true }) });

    let setScopeRef: ((s: string) => Promise<void>) | null = null;
    function Capture() {
      const { setScope } = useScope();
      setScopeRef = setScope;
      return null;
    }

    render(
      <PropertyScopeProvider initialScope="all" initialProperties={[{ id: "a", name: "A" }]}>
        <Capture />
      </PropertyScopeProvider>
    );

    await act(async () => {
      await setScopeRef!("a");
    });

    expect(fetchMock).toHaveBeenCalledWith(
      "/api/properties/switch",
      expect.objectContaining({
        method: "POST",
        body: JSON.stringify({ property_id: "a" }),
      })
    );
    expect(refreshMock).toHaveBeenCalled();
  });

  it("setScope('all') POSTs null to /api/properties/switch", async () => {
    fetchMock.mockResolvedValue({ ok: true, json: async () => ({ ok: true }) });

    let setScopeRef: ((s: string) => Promise<void>) | null = null;
    function Capture() {
      const { setScope } = useScope();
      setScopeRef = setScope;
      return null;
    }

    render(
      <PropertyScopeProvider initialScope="b" initialProperties={[{ id: "a", name: "A" }, { id: "b", name: "B" }]}>
        <Capture />
      </PropertyScopeProvider>
    );

    await act(async () => {
      await setScopeRef!("all");
    });

    expect(fetchMock).toHaveBeenCalledWith(
      "/api/properties/switch",
      expect.objectContaining({
        body: JSON.stringify({ property_id: null }),
      })
    );
  });
});
```

- [ ] **Step 2: Run tests, verify failure**

Run: `npx vitest run src/lib/scope/__tests__/context.test.tsx`
Expected: FAIL with "Cannot find module"

- [ ] **Step 3: Implement context**

Create `src/lib/scope/context.tsx`:
```tsx
"use client";

import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";

export type Scope = "all" | string; // "all" or property UUID

export type PropertyOption = { id: string; name: string };

type ScopeContext = {
  scope: Scope;
  properties: PropertyOption[];
  setScope: (next: Scope) => Promise<void>;
  isLoading: boolean;
};

const Ctx = createContext<ScopeContext | null>(null);

interface ProviderProps {
  children: ReactNode;
  initialScope: Scope;
  initialProperties: PropertyOption[];
}

/**
 * Hydrates from server-side props so first paint has the correct scope
 * with no client fetch and no flash. setScope persists to the server
 * cookie via /api/properties/switch and triggers router.refresh() so
 * server components re-render with the new scope.
 */
export function PropertyScopeProvider({ children, initialScope, initialProperties }: ProviderProps) {
  const router = useRouter();
  const [scope, setScopeState] = useState<Scope>(initialScope);
  const [properties] = useState<PropertyOption[]>(initialProperties);
  const [isLoading, setIsLoading] = useState(false);

  const setScope = useCallback(
    async (next: Scope) => {
      setIsLoading(true);
      try {
        const body = JSON.stringify({
          property_id: next === "all" ? null : next,
        });
        await fetch("/api/properties/switch", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body,
        });
        setScopeState(next);
        router.refresh();
      } finally {
        setIsLoading(false);
      }
    },
    [router]
  );

  const value = useMemo<ScopeContext>(
    () => ({ scope, properties, setScope, isLoading }),
    [scope, properties, setScope, isLoading]
  );

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useScope(): ScopeContext {
  const ctx = useContext(Ctx);
  if (!ctx) {
    throw new Error("useScope must be used inside <PropertyScopeProvider>");
  }
  return ctx;
}
```

- [ ] **Step 4: Run tests, verify pass**

Run: `npx vitest run src/lib/scope/__tests__/context.test.tsx`
Expected: PASS (3 assertions)

- [ ] **Step 5: Commit**

```bash
git add src/lib/scope/context.tsx src/lib/scope/__tests__/context.test.tsx
git commit -m "feat(scope): add PropertyScopeProvider + useScope hook

Hydrates from server props (no flash). setScope POSTs to
/api/properties/switch and router.refresh() so server components
pick up the new cookie. setScope('all') sends property_id=null."
```

---

## Task 7: Add `ScopeBanner` component + i18n keys

**Files:**
- Create: `src/components/manager/ScopeBanner.tsx`
- Test: `src/components/manager/__tests__/ScopeBanner.test.tsx`
- Modify: `src/lib/i18n/translations.ts` (add 2 keys)

- [ ] **Step 1: Add i18n keys**

Edit `src/lib/i18n/translations.ts` — find the `// Calendar` section or any nearby location. Add these keys (alphabetically with other top-level keys is fine):
```ts
  "scope.banner.filtered":  { en: "You're viewing only {name}.",         it: "Stai vedendo solo {name}.",                de: "Sie sehen nur {name}.",              fr: "Vous voyez uniquement {name}." },
  "scope.banner.showAll":   { en: "Show all properties",                 it: "Mostra tutte le proprietà",                de: "Alle Unterkünfte anzeigen",          fr: "Afficher tous les hébergements" },
  "propertySwitcher.allProperties": { en: "All properties",              it: "Tutte le proprietà",                       de: "Alle Unterkünfte",                   fr: "Tous les hébergements" },
```

- [ ] **Step 2: Write failing tests**

Create `src/components/manager/__tests__/ScopeBanner.test.tsx`:
```tsx
import { describe, expect, it, vi, beforeEach } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { ScopeBanner } from "../ScopeBanner";
import { PropertyScopeProvider } from "@/lib/scope/context";

const pathnameMock = vi.fn();
const refreshMock = vi.fn();
const fetchMock = vi.fn();

vi.mock("next/navigation", () => ({
  usePathname: () => pathnameMock(),
  useRouter: () => ({ refresh: refreshMock }),
}));

vi.mock("@/lib/i18n/context", () => ({
  useI18n: () => ({
    t: (k: string) => {
      const m: Record<string, string> = {
        "scope.banner.filtered": "Stai vedendo solo {name}.",
        "scope.banner.showAll": "Mostra tutte",
      };
      return m[k] || k;
    },
    locale: "it",
    setLocale: () => {},
  }),
}));

beforeEach(() => {
  vi.stubGlobal("fetch", fetchMock);
  pathnameMock.mockReset();
  refreshMock.mockReset();
  fetchMock.mockReset().mockResolvedValue({ ok: true, json: async () => ({}) });
});

function wrap(initialScope: "all" | string) {
  return (
    <PropertyScopeProvider
      initialScope={initialScope}
      initialProperties={[
        { id: "a", name: "Casa Galati" },
        { id: "b", name: "Casa Toscana" },
      ]}
    >
      <ScopeBanner />
    </PropertyScopeProvider>
  );
}

describe("<ScopeBanner>", () => {
  it("renders nothing when scope='all'", () => {
    pathnameMock.mockReturnValue("/manager/rooms");
    const { container } = render(wrap("all"));
    expect(container).toBeEmptyDOMElement();
  });

  it("renders nothing on per-property pathnames", () => {
    pathnameMock.mockReturnValue("/manager/settings/property");
    const { container } = render(wrap("a"));
    expect(container).toBeEmptyDOMElement();
  });

  it("renders banner with property name on aggregate pages when filtered", () => {
    pathnameMock.mockReturnValue("/manager/rooms");
    render(wrap("a"));
    expect(screen.getByText(/Casa Galati/)).toBeInTheDocument();
  });

  it("click 'Mostra tutte' triggers setScope('all')", async () => {
    pathnameMock.mockReturnValue("/manager/rooms");
    render(wrap("a"));
    const button = screen.getByRole("button", { name: /Mostra tutte/i });
    fireEvent.click(button);
    // setScope hits the API
    await new Promise((r) => setTimeout(r, 0));
    expect(fetchMock).toHaveBeenCalledWith(
      "/api/properties/switch",
      expect.objectContaining({ body: JSON.stringify({ property_id: null }) })
    );
  });
});
```

- [ ] **Step 3: Run tests, verify failure**

Run: `npx vitest run src/components/manager/__tests__/ScopeBanner.test.tsx`
Expected: FAIL with "Cannot find module"

- [ ] **Step 4: Implement component**

Create `src/components/manager/ScopeBanner.tsx`:
```tsx
"use client";

import { usePathname } from "next/navigation";
import { Info } from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { useScope } from "@/lib/scope/context";
import { useI18n } from "@/lib/i18n/context";
import { pathMode } from "@/lib/scope/path-mode";

/**
 * Visible reminder shown on aggregate pages when the host has narrowed
 * the property filter. Mounted in manager/layout.tsx above main content.
 *
 * - Hidden when scope = "all" (no filtering happening)
 * - Hidden on per-property pages (filter doesn't apply; switcher acts as
 *   context selector instead)
 * - Click "Mostra tutte" → setScope("all"), unmounts banner, router.refresh()
 */
export function ScopeBanner() {
  const { t } = useI18n();
  const { scope, properties, setScope } = useScope();
  const pathname = usePathname();

  if (scope === "all") return null;
  if (pathMode(pathname) !== "aggregate") return null;

  const propertyName = properties.find((p) => p.id === scope)?.name ?? "";

  return (
    <Alert variant="default" className="mb-4" role="status" aria-live="polite">
      <Info className="h-4 w-4" />
      <AlertDescription className="flex items-center justify-between gap-3 flex-wrap">
        <span>{t("scope.banner.filtered").replace("{name}", propertyName)}</span>
        <Button
          variant="link"
          size="sm"
          className="h-auto px-0"
          onClick={() => setScope("all")}
        >
          {t("scope.banner.showAll")}
        </Button>
      </AlertDescription>
    </Alert>
  );
}
```

- [ ] **Step 5: Run tests, verify pass**

Run: `npx vitest run src/components/manager/__tests__/ScopeBanner.test.tsx`
Expected: PASS (4 assertions). If text matching fails, check i18n mock returns the right keys.

- [ ] **Step 6: Commit**

```bash
git add src/components/manager/ScopeBanner.tsx src/components/manager/__tests__/ScopeBanner.test.tsx src/lib/i18n/translations.ts
git commit -m "feat(scope): add ScopeBanner + i18n keys

Reminder banner above aggregate pages when scope != 'all'.
Hidden on per-property pages. Click clears the filter via setScope('all').
i18n: scope.banner.filtered/showAll + propertySwitcher.allProperties."
```

---

## Task 8: Mount `PropertyScopeProvider` + `ScopeBanner` in manager layout

**Files:**
- Modify: `src/app/manager/layout.tsx`

- [ ] **Step 1: Read the current layout**

Run: `grep -n "PropertyScopeProvider\|return.*<\|getOwnedPropertyIds\|getPropertyId" src/app/manager/layout.tsx | head -20`

Identify the current root element returned by the manager layout. The provider will wrap it.

- [ ] **Step 2: Update the layout to fetch scope state + provide it**

In `src/app/manager/layout.tsx`, at the top of the server component:

```tsx
// Add these imports (alongside existing supabase + getPropertyId imports)
import { cookies } from "next/headers";
import { getOwnedPropertyIds } from "@/lib/supabase/get-property-id";
import { createAdminClient } from "@/lib/supabase/admin";
import { PropertyScopeProvider, type Scope } from "@/lib/scope/context";
import { ScopeBanner } from "@/components/manager/ScopeBanner";

const ACTIVE_PROPERTY_COOKIE = "bedly-active-property";
```

Inside the layout's async component body, BEFORE the existing `return (...)`, add:

```tsx
// Resolve scope + properties server-side so the client hydrates with
// the correct state on first paint (no flash, no spinner).
let initialScope: Scope = "all";
let initialProperties: Array<{ id: string; name: string }> = [];
try {
  const cookieStore = await cookies();
  const cookieValue = cookieStore.get(ACTIVE_PROPERTY_COOKIE)?.value;
  const supabaseAuth = /* existing supabase server client from layout */;
  const { data: { user } } = await supabaseAuth.auth.getUser();
  if (user) {
    const ownedIds = await getOwnedPropertyIds(user.id);
    if (ownedIds.length > 0) {
      const admin = createAdminClient();
      const { data: props } = await admin
        .from("properties")
        .select("id, name")
        .in("id", ownedIds)
        .order("created_at", { ascending: true });
      initialProperties = (props ?? []).map((p) => ({ id: p.id as string, name: p.name as string }));
      // Validate cookie against owned ids; fallback to "all" if stale
      if (cookieValue && ownedIds.includes(cookieValue)) {
        initialScope = cookieValue;
      }
    }
  }
} catch (err) {
  // Soft-fail: render with scope="all", no properties. Manager pages
  // will still render via their own RLS-protected queries.
  console.error("[manager/layout] scope fetch failed", err);
}
```

Then wrap the existing JSX return with `<PropertyScopeProvider>`:

```tsx
return (
  <PropertyScopeProvider initialScope={initialScope} initialProperties={initialProperties}>
    {/* existing layout JSX, e.g.: */}
    <div className="...">
      <Sidebar ... />
      <main className="...">
        <ScopeBanner />
        {children}
      </main>
    </div>
  </PropertyScopeProvider>
);
```

**Note for the implementer:** the comment `/* existing supabase server client from layout */` means the layout already has a Supabase server client (from `createServerClient` or `createClient`). Reuse it — don't add a second client.

- [ ] **Step 3: Verify the dev server boots and pages render**

Run: `pnpm dev`
Navigate to: `http://localhost:3000/manager/home` (logged in)
Expected: page renders normally; no console errors. ScopeBanner does not appear (scope = "all" by default).

- [ ] **Step 4: Typecheck**

Run: `npx tsc --noEmit`
Expected: 0 errors

- [ ] **Step 5: Run tests**

Run: `npx vitest run`
Expected: all pass (no regressions)

- [ ] **Step 6: Commit**

```bash
git add src/app/manager/layout.tsx
git commit -m "feat(scope): mount PropertyScopeProvider + ScopeBanner in manager layout

Provides scope state to all manager pages from a single server-resolved
context (no flash). ScopeBanner renders above main content for client
visibility when scope != 'all'."
```

---

## Task 9: Refactor `PropertySwitcher` (mode prop + "Tutte" option)

**Files:**
- Modify: `src/components/manager/PropertySwitcher.tsx`

- [ ] **Step 1: Read the current implementation**

Re-read `src/components/manager/PropertySwitcher.tsx` so you understand the current dual-mode (free plan placeholder + multi plan switcher).

- [ ] **Step 2: Update the component to consume `useScope` + `pathMode`**

Replace the body of `src/components/manager/PropertySwitcher.tsx` with:

```tsx
"use client";

import { useState } from "react";
import { usePathname } from "next/navigation";
import { useI18n } from "@/lib/i18n/context";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Popover, PopoverContent, PopoverTrigger,
} from "@/components/ui/popover";
import { Badge } from "@/components/ui/badge";
import { Check, ChevronDown, Building2, Plus, Globe } from "lucide-react";
import { cn } from "@/lib/utils";
import { usePlan } from "@/lib/plans/context";
import Link from "next/link";
import { useScope } from "@/lib/scope/context";
import { pathMode } from "@/lib/scope/path-mode";

/**
 * Sidebar property switcher. Behavior depends on the current pathname:
 *
 * - On aggregate pages (Home, Rooms, Bookings, ...) — mode "aggregate":
 *   first option is "All properties" (clears scope cookie). Selecting a
 *   specific property filters every aggregate page to it.
 *
 * - On per-property pages (Settings, single Room/Booking, Extras) —
 *   mode "context-required": "All properties" is omitted; the switcher
 *   acts as a context selector. Cookie is auto-aligned to the first
 *   owned property if previously "all".
 *
 * - On hidden pages (login, security, ai): renders null.
 */
export function PropertySwitcher() {
  const { t } = useI18n();
  const { has, propertyName } = usePlan();
  const pathname = usePathname();
  const { scope, properties, setScope } = useScope();
  const [open, setOpen] = useState(false);

  const [giftCode, setGiftCode] = useState("");
  const [redeeming, setRedeeming] = useState(false);
  const [redeemError, setRedeemError] = useState("");

  const isMulti = has("multi_property");
  const mode = pathMode(pathname);

  if (mode === "hidden") return null;

  // Free plan path: keep the existing upgrade prompt UI
  if (!isMulti) {
    return (
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <Button variant="ghost" size="sm" className="w-full justify-between h-9 px-3 gap-2 text-left">
            <div className="flex items-center gap-2 min-w-0">
              <Building2 size={14} className="text-muted-foreground shrink-0" />
              <span className="text-sm font-medium truncate">{propertyName || "Property"}</span>
            </div>
            <ChevronDown size={14} className="text-muted-foreground shrink-0" />
          </Button>
        </PopoverTrigger>
        <PopoverContent className="w-64 p-3" align="start">
          <div className="space-y-3">
            <div className="text-sm">
              <span className="font-semibold block text-foreground mb-1">{t("propertySwitcher.multi")}</span>
              <span className="text-muted-foreground">{t("propertySwitcher.multiDesc")}</span>
            </div>
            <div className="space-y-2">
              <div className="flex gap-2">
                <Input
                  type="text"
                  value={giftCode}
                  onChange={(e) => setGiftCode(e.target.value)}
                  placeholder={t("propertySwitcher.giftCode")}
                  className="h-8 text-sm"
                />
                <Button
                  size="sm"
                  className="h-8 px-3"
                  onClick={async () => {
                    if (!giftCode.trim()) return;
                    setRedeeming(true);
                    setRedeemError("");
                    try {
                      const res = await fetch("/api/billing/gift", {
                        method: "POST",
                        headers: { "Content-Type": "application/json" },
                        body: JSON.stringify({ code: giftCode }),
                      });
                      if (res.ok) {
                        window.location.assign("/manager/home");
                      } else {
                        const data = await res.json();
                        setRedeemError(data.error || "Failed to redeem code");
                      }
                    } catch {
                      setRedeemError("An error occurred");
                    } finally {
                      setRedeeming(false);
                    }
                  }}
                  disabled={redeeming || !giftCode.trim()}
                >
                  {redeeming ? "..." : t("common.apply")}
                </Button>
              </div>
              {redeemError && <p className="text-xs text-destructive">{redeemError}</p>}
            </div>
            <Button className="w-full" size="sm" variant="outline" asChild>
              <Link href="/manager/settings/billing">{t("propertySwitcher.upgrade")}</Link>
            </Button>
          </div>
        </PopoverContent>
      </Popover>
    );
  }

  // Multi-property: aggregate or context-required mode
  const activeProperty = scope === "all" ? null : properties.find((p) => p.id === scope);
  const triggerLabel =
    scope === "all" && mode === "aggregate"
      ? t("propertySwitcher.allProperties")
      : activeProperty?.name ?? properties[0]?.name ?? "Property";

  const triggerIcon = scope === "all" && mode === "aggregate" ? Globe : Building2;
  const TriggerIcon = triggerIcon;

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button variant="ghost" size="sm" className="w-full justify-between h-9 px-3 gap-2 text-left">
          <div className="flex items-center gap-2 min-w-0">
            <TriggerIcon size={14} className="text-muted-foreground shrink-0" />
            <span className="text-sm font-medium truncate">{triggerLabel}</span>
          </div>
          <ChevronDown size={14} className="text-muted-foreground shrink-0" />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-64 p-1" align="start">
        <div className="space-y-0.5">
          {mode === "aggregate" && (
            <button
              type="button"
              className={cn(
                "w-full flex items-center gap-3 px-3 py-2 rounded-lg text-left transition-colors",
                scope === "all" ? "bg-muted" : "hover:bg-muted/50"
              )}
              onClick={() => {
                setOpen(false);
                if (scope !== "all") void setScope("all");
              }}
            >
              <Globe size={14} className="text-muted-foreground shrink-0" />
              <span className="flex-1 text-sm font-medium">{t("propertySwitcher.allProperties")}</span>
              {scope === "all" && <Check size={14} className="text-primary shrink-0" />}
            </button>
          )}

          {properties.map((p) => (
            <button
              key={p.id}
              type="button"
              className={cn(
                "w-full flex items-center gap-3 px-3 py-2 rounded-lg text-left transition-colors",
                p.id === scope ? "bg-muted" : "hover:bg-muted/50"
              )}
              onClick={() => {
                setOpen(false);
                if (p.id !== scope) void setScope(p.id);
              }}
            >
              <Building2 size={14} className="text-muted-foreground shrink-0" />
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium truncate">{p.name}</p>
              </div>
              {p.id === scope && <Check size={14} className="text-primary shrink-0" />}
            </button>
          ))}
        </div>

        <div className="border-t border-border mt-1 pt-1">
          <Link href="/manager/settings/properties">
            <button
              type="button"
              className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-left hover:bg-muted/50 transition-colors"
            >
              <Plus size={14} className="text-muted-foreground" />
              <span className="text-sm text-muted-foreground">{t("propertySwitcher.add")}</span>
              <Badge variant="secondary" className="ml-auto text-xs">{t("propertySwitcher.business")}</Badge>
            </button>
          </Link>
        </div>
      </PopoverContent>
    </Popover>
  );
}
```

**Note:** Removed the `currentPropertyId` prop since the component now reads scope from `useScope()`. Update the call site in `Sidebar.tsx` to remove that prop:

```tsx
// In src/components/manager/Sidebar.tsx, change:
<PropertySwitcher currentPropertyId={propertyId || undefined} />
// to:
<PropertySwitcher />
```

- [ ] **Step 3: Typecheck**

Run: `npx tsc --noEmit`
Expected: 0 errors

- [ ] **Step 4: Manual smoke test**

Run: `pnpm dev`
- Log in as a multi-property user (or seed test data with 2+ properties)
- Sidebar shows current scope (e.g., "All properties" with globe icon if cookie absent)
- Click switcher → see "All properties" + 2+ property options
- Click a property → ScopeBanner appears, page reloads filtered
- Click "Show all properties" in banner → reverts to all
- Navigate to `/manager/settings/property` → switcher dropdown does NOT show "All properties"

- [ ] **Step 5: Run tests**

Run: `npx vitest run`
Expected: all pass

- [ ] **Step 6: Commit**

```bash
git add src/components/manager/PropertySwitcher.tsx src/components/manager/Sidebar.tsx
git commit -m "feat(scope): PropertySwitcher consumes useScope + adapts to pathMode

- Aggregate pages: 'All properties' (globe icon) as first option
- Per-property pages: 'All' omitted, switcher acts as context selector
- Hidden pages: renders null
- Free plan path unchanged
- Wires setScope from context (replaces local switching logic)"
```

---

## Task 10: Migrate `/manager/rooms` to `useScope`

**Files:**
- Modify: `src/app/manager/rooms/page.tsx`

This is the template for migrating an aggregate page. Subsequent migration tasks follow the same shape.

- [ ] **Step 1: Read the existing page**

Open `src/app/manager/rooms/page.tsx` and identify:
- `useState<propertyFilter>` declaration
- `propertyOptions` `useMemo`
- The filter `<Select>` JSX block
- The filter application (`if (propertyFilter !== "all") result = result.filter(...)`)
- The dependency arrays that include `propertyFilter`

- [ ] **Step 2: Remove local filter, add useScope + PropertyBadge**

Edit `src/app/manager/rooms/page.tsx`:

1. **Add imports** at the top (alongside existing):
```tsx
import { useScope } from "@/lib/scope/context";
import { PropertyBadge } from "@/components/ui/property-badge";
```

2. **Remove these declarations** from the component body:
```tsx
// DELETE:
const [propertyFilter, setPropertyFilter] = useState<string>("all");

// DELETE:
const propertyOptions = useMemo(() => {
  const map = new Map<string, string>();
  for (const r of rooms) {
    if (r.properties?.id && r.properties.name) {
      map.set(r.properties.id, r.properties.name);
    }
  }
  return Array.from(map.entries()).map(([id, name]) => ({ id, name }));
}, [rooms]);
```

3. **Add useScope hook**:
```tsx
const { scope, properties } = useScope();
```

4. **Remove the filter logic** in the filtering block:
```tsx
// DELETE these lines:
if (propertyFilter !== "all") {
  result = result.filter((r) => r.property_id === propertyFilter);
}
```

The data is now already pre-filtered server-side (the API uses `getScopedPropertyIds`), so client-side filtering is no longer needed.

5. **Update dependency arrays**: anywhere `propertyFilter` appears in a `useMemo` / `useEffect` deps array, remove it. Add `scope` instead if the API URL depends on scope, but for the rooms page the API already auto-filters via cookie so `scope` isn't needed in deps — but a re-fetch on scope change happens naturally via `router.refresh()`.

6. **Remove the filter Select JSX block**:
```tsx
// DELETE this block (typically lines 229-244 area):
{isMulti && propertyOptions.length > 1 && (
  <Select value={propertyFilter} onValueChange={setPropertyFilter}>
    <SelectTrigger className="...">
      <SelectValue placeholder={t("rooms.filterProperty")} />
    </SelectTrigger>
    <SelectContent>
      <SelectItem value="all">{t("rooms.allProperties")}</SelectItem>
      {propertyOptions.map((p) => (
        <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>
      ))}
    </SelectContent>
  </Select>
)}
```

7. **Replace the subtitle property name rendering with PropertyBadge**:

Find the two places that render property name as subtitle (around lines 286 and 365 — desktop and mobile views). Pattern:
```tsx
// REPLACE THIS:
{isMulti && room.properties?.name && (
  <div className="text-xs text-muted-foreground">{room.properties.name}</div>
)}
```

With:
```tsx
{isMulti && room.properties?.id && (
  <PropertyBadge propertyId={room.properties.id} propertyName={room.properties.name} className="mt-1" />
)}
```

Or, if the badge belongs inline next to the room name (more scannable), put it there:
```tsx
<div className="flex items-center gap-2">
  <span className="font-medium">{room.name}</span>
  {isMulti && room.properties?.id && (
    <PropertyBadge propertyId={room.properties.id} propertyName={room.properties.name} />
  )}
</div>
```

Choose the layout that fits the existing card/row structure best. Keep both desktop and mobile views consistent.

- [ ] **Step 3: Update related API route**

The `/api/rooms?all=true` route should already use `getOwnedPropertyIds` (post-sweep). Update it to `getScopedPropertyIds`.

Edit `src/app/api/rooms/route.ts`:
```tsx
// Change the import:
// FROM:
import { getOwnedPropertyIds } from "@/lib/supabase/get-property-id";
// TO:
import { getScopedPropertyIds } from "@/lib/supabase/get-property-id";

// And inside the `if (all === "true")` block:
// FROM:
const ownedIds = await getOwnedPropertyIds(auth.user.id);
// TO:
const scopedIds = await getScopedPropertyIds(auth.user.id);
// Replace the rest of the variable usage:
if (filterId && !scopedIds.includes(filterId)) {
  return NextResponse.json([]);
}
const targetIds = filterId && scopedIds.includes(filterId) ? [filterId] : scopedIds;
// (rest unchanged)
```

- [ ] **Step 4: Typecheck**

Run: `npx tsc --noEmit`
Expected: 0 errors

- [ ] **Step 5: Lint**

Run: `npx eslint src/app/manager/rooms/page.tsx src/app/api/rooms/route.ts`
Expected: 0 errors. Warnings about unused `useMemo` import etc are OK — clean them up if present.

- [ ] **Step 6: Manual smoke test**

Run: `pnpm dev`. Log in as multi-property user.
- Visit `/manager/rooms`. With scope="all": all rooms across all properties shown with badges.
- Switch via sidebar to one property. Page re-renders with only that property's rooms. ScopeBanner visible.
- Click "Show all" in banner. Reverts to all rooms.
- Confirm badges have distinct colors per property and the right label.

- [ ] **Step 7: Run tests**

Run: `npx vitest run`
Expected: all pass

- [ ] **Step 8: Commit**

```bash
git add src/app/manager/rooms/page.tsx src/app/api/rooms/route.ts
git commit -m "feat(scope): migrate /manager/rooms to useScope + PropertyBadge

Removed local propertyFilter Select + state + filter logic. The API
now uses getScopedPropertyIds (cookie-driven). PropertyBadge replaces
the subtitle property name on multi-property accounts."
```

---

## Task 11: Migrate `/manager/bookings` to `useScope`

**Files:**
- Modify: `src/app/manager/bookings/page.tsx`
- Modify: `src/app/api/bookings-list/route.ts`

Follow the exact same recipe as Task 10. Specific notes:

- [ ] **Step 1: Apply the same removals**

Remove:
- `useState<propertyFilter>`
- `propertyOptions` derivation
- The `<Select>` JSX for property filtering
- The `if (propertyFilter !== "all")` filter logic
- `propertyFilter` from any deps array

Add:
- `import { useScope } from "@/lib/scope/context";`
- `import { PropertyBadge } from "@/components/ui/property-badge";`
- `const { scope, properties } = useScope();`

- [ ] **Step 2: Add PropertyBadge to booking list items**

In both desktop table rows and mobile cards (the bookings page has both):
```tsx
{isMulti && booking.room?.properties?.id && (
  <PropertyBadge propertyId={booking.room.properties.id} propertyName={booking.room.properties.name} />
)}
```

Place it next to the booking_ref or guest name. Match the design density of the rest of the row.

- [ ] **Step 3: Update API route**

Edit `src/app/api/bookings-list/route.ts`. Find the property filter logic (it should already use `getOwnedPropertyIds`). Change to `getScopedPropertyIds(auth.user.id)`.

- [ ] **Step 4: Typecheck + lint + tests + smoke**

Same as Task 10 steps 4–7.

- [ ] **Step 5: Commit**

```bash
git add src/app/manager/bookings/page.tsx src/app/api/bookings-list/route.ts
git commit -m "feat(scope): migrate /manager/bookings to useScope + PropertyBadge"
```

---

## Task 12: Migrate `/manager/home` to `useScope`

**Files:**
- Modify: `src/app/manager/home/page.tsx`
- Modify: `src/app/api/dashboard/route.ts`

The home page is more delicate than rooms/bookings: it aggregates KPIs (revenue, occupancy) that need cross-property summing when scope=all.

- [ ] **Step 1: Update API route to use `getScopedPropertyIds`**

Edit `src/app/api/dashboard/route.ts`:
```tsx
// FROM:
import { getPropertyId } from "@/lib/supabase/get-property-id";
// TO:
import { getScopedPropertyIds } from "@/lib/supabase/get-property-id";

// In the handler:
// FROM:
const propertyId = await getPropertyId();
// ... .eq("property_id", propertyId) ...
// TO:
const scopedIds = await getScopedPropertyIds(auth.user.id);
if (scopedIds.length === 0) return NextResponse.json({ /* empty dashboard */ });
// ... .in("property_id", scopedIds) ...
```

For KPIs computed via aggregate queries (revenue sums, etc.), ensure they correctly aggregate across the scopedIds. For occupancy, compute weighted average:
```ts
const totalAvailableNights = scopedIds.reduce((sum, id) => sum + roomCountByProperty[id] * daysInPeriod, 0);
const totalBookedNights = bookings.reduce((sum, b) => sum + nightsBooked(b), 0);
const occupancy = totalAvailableNights > 0 ? totalBookedNights / totalAvailableNights : 0;
```

- [ ] **Step 2: Update the page component**

Edit `src/app/manager/home/page.tsx`:
- Remove any `propertyFilter` state (if exists)
- Add `import { useScope } from "@/lib/scope/context"`; `const { scope, properties } = useScope();`
- For check-ins / tasks list items that show across properties, add PropertyBadge:
```tsx
{isMulti && checkin.property?.id && (
  <PropertyBadge propertyId={checkin.property.id} propertyName={checkin.property.name} size="sm" />
)}
```

- [ ] **Step 3: Typecheck + lint + tests + smoke**

Same as previous migration tasks. Smoke specifically: KPI numbers should make sense for scope=all (sum across properties) vs scope=single (single property numbers).

- [ ] **Step 4: Commit**

```bash
git add src/app/manager/home/page.tsx src/app/api/dashboard/route.ts
git commit -m "feat(scope): migrate /manager/home to useScope + weighted aggregate KPIs"
```

---

## Task 13: Migrate `/manager/calendar` to `useScope`

**Files:**
- Modify: `src/app/manager/calendar/page.tsx`

The calendar page already fetches rooms via `/api/rooms?all=true` (Task 10 updated this). It already has a `propertyFilter` local Select.

- [ ] **Step 1: Apply migration**

Same recipe as Task 10:
- Remove `useState<propertyFilter>`, `propertyOptions`, the Select JSX, `if (propertyFilter !== "all")` filter
- Add `useScope` import and hook usage
- The `displayedRooms` / `displayedBookings` / `displayedBlocks` derivations no longer need a propertyFilter check (data is pre-filtered server-side)
- For each room row label, replace the property name subtitle with `<PropertyBadge size="sm" />` next to room name

- [ ] **Step 2: Smoke test in browser**

Run dev server. Visit `/manager/calendar`.
- Scope=all: all rooms across properties as rows with badges
- Switch to one property: only that property's rooms; banner visible
- Verify ical_blocks still render correctly in week + month views

- [ ] **Step 3: Tests + commit**

```bash
git add src/app/manager/calendar/page.tsx
git commit -m "feat(scope): migrate /manager/calendar to useScope + PropertyBadge per row"
```

---

## Task 14: Migrate `/manager/inbox` to `useScope`

**Files:**
- Modify: `src/app/manager/inbox/page.tsx`
- Modify: `src/app/api/inbox-conversations/route.ts` (or whichever route the inbox uses)

- [ ] **Step 1: Identify the inbox API route**

Run: `grep -n "fetch.*api/" src/app/manager/inbox/page.tsx | head -3`

- [ ] **Step 2: Update API route to `getScopedPropertyIds`**

In the identified route, replace `getPropertyId` with `getScopedPropertyIds` and `.eq("property_id", X)` with `.in("property_id", scopedIds)`.

- [ ] **Step 3: Update page**

Standard recipe: remove local filter, add useScope, add `PropertyBadge` to conversation cards in both the conversation list and the open thread header.

- [ ] **Step 4: Smoke test in browser**

Multi-property inbox should now show messages across properties with badges. Filtering via switcher reduces to one property.

- [ ] **Step 5: Tests + commit**

```bash
git add src/app/manager/inbox/page.tsx src/app/api/inbox-conversations/route.ts
git commit -m "feat(scope): migrate /manager/inbox to useScope + PropertyBadge"
```

---

## Task 15: Migrate `/manager/tasks` to `useScope`

**Files:**
- Modify: `src/app/manager/tasks/page.tsx`
- Modify: `src/app/api/tasks/route.ts`

Standard recipe:
- API: `getPropertyId` → `getScopedPropertyIds`
- Page: remove local filter, add useScope, add PropertyBadge to task items

- [ ] **Step 1: Apply migration + smoke + commit**

```bash
git add src/app/manager/tasks/page.tsx src/app/api/tasks/route.ts
git commit -m "feat(scope): migrate /manager/tasks to useScope + PropertyBadge"
```

---

## Task 16: Migrate `/manager/stats` to `useScope`

**Files:**
- Modify: `src/app/manager/stats/page.tsx`
- Modify: `src/app/api/stats/*` (likely multiple sub-routes)

- [ ] **Step 1: Inventory stats routes**

Run: `ls src/app/api/stats/`. List the routes.

- [ ] **Step 2: Apply `getScopedPropertyIds` to each route**

For each stats route, replace `getPropertyId` with `getScopedPropertyIds` and adapt filter clauses. For scope="all", aggregate metrics across the array. For scope=specific, single property.

- [ ] **Step 3: Update page**

Remove local filter; useScope; per-room breakdowns show PropertyBadge.

- [ ] **Step 4: Smoke + tests + commit**

```bash
git add src/app/manager/stats/page.tsx src/app/api/stats/
git commit -m "feat(scope): migrate /manager/stats to useScope + cross-property aggregates"
```

---

## Task 17: Migrate `/manager/guests` to `useScope`

**Files:**
- Modify: `src/app/manager/guests/page.tsx`
- Modify: `src/app/api/guests/route.ts` (or whichever lists guests)

- [ ] **Step 1: Apply standard recipe**

- API: `getScopedPropertyIds`
- Page: remove local filter, add useScope, add PropertyBadge per guest. If a guest has bookings on multiple properties, show their "primary" property (most recent stay) badge.

- [ ] **Step 2: Smoke + tests + commit**

```bash
git add src/app/manager/guests/page.tsx src/app/api/guests/route.ts
git commit -m "feat(scope): migrate /manager/guests to useScope + PropertyBadge"
```

---

## Task 18: Per-property pages — verify auto-context behavior

**Files:**
- (verify behavior; no code changes expected unless gaps found)

Pages classified as per-property in `pathMode`:
- `/manager/settings/*`
- `/manager/rooms/[id]`
- `/manager/bookings/[id]`
- `/manager/extras`

These already work correctly because:
- `PropertySwitcher` in `mode="per-property"` omits "All properties"
- `ScopeBanner` doesn't render
- These pages historically used `getPropertyId` (singular) which we keep — the cookie auto-aligns to one property when the switcher is used here

- [ ] **Step 1: Verify each per-property page**

Manually visit each per-property page with scope="all" (cookie absent):
- `/manager/settings/property` → switcher shows first owned property, page loads its data
- `/manager/settings/team` → ditto
- `/manager/settings/billing` → ditto
- `/manager/settings/branding` → ditto
- `/manager/rooms/<id>` → switcher shows the room's parent property
- `/manager/extras` → switcher pre-selects first owned property; "Add extra" creates in that scope

If a page doesn't pre-select correctly (i.e., the switcher shows "All properties" on a per-property page where that option shouldn't exist), debug by checking `pathMode(pathname)` for that route and confirming the route prefix matches `PER_PROPERTY_PREFIXES`.

- [ ] **Step 2: If a page shows "All properties" when it shouldn't**

Likely cause: the prefix is missing in `PER_PROPERTY_PREFIXES` in `src/lib/scope/path-mode.ts`. Add it, add a unit test in `path-mode.test.ts`, run vitest.

- [ ] **Step 3: Commit any pathMode fixes**

```bash
git add src/lib/scope/path-mode.ts src/lib/scope/__tests__/path-mode.test.ts
git commit -m "fix(scope): pathMode includes /manager/<missing> as per-property"
```

If no changes needed, no commit.

---

## Task 19: End-to-end smoke test (staging)

- [ ] **Step 1: Push all migration commits to staging**

```bash
git push origin main
```

Wait for Vercel deploy (~2-3 min).

- [ ] **Step 2: Run the manual test checklist**

In a staging session, log in as a user with 2+ properties (use seed data or temporarily create extra properties via demo flow). Verify:

| Scenario | Expected |
|----------|----------|
| Default scope = "all" | All aggregate pages show data across properties with badges |
| Switch to property A | All aggregate pages filter to A. Banner appears. |
| Click "Show all properties" in banner | Reverts to all. Banner hides. |
| Navigate to `/manager/settings/property` | Switcher dropdown lacks "All properties". Pre-selects first owned. |
| Switch property in settings | Page reloads with that property's settings. |
| Navigate back to `/manager/home` | Back in aggregate mode. Scope reflects last selection (cookie sticky). |
| Mobile iPhone SE (375px) | Switcher works in "More" sheet. Banner is responsive. Badges fit. |
| Logout and re-login | Scope persists (cookie sticky). |
| Delete a non-active property | Switcher dropdown updates; cookie unaffected. |
| Delete the active property (via API) | Cookie cleared; redirect to /manager/home; scope="all". |

- [ ] **Step 3: Capture any regressions**

If anything breaks, file an issue or fix-forward. Common gotchas:
- A page that re-fetches on scope change without `router.refresh()` propagating — add explicit refetch or rely on the layout-level refresh.
- A KPI sum that includes the wrong properties — check the API route handler uses scopedIds, not `getOwnedPropertyIds`.

- [ ] **Step 4: Run full local test suite once more**

Run: `npx vitest run`
Expected: all pass (no regressions across 657+ tests)

- [ ] **Step 5: Document follow-ups (if any)**

If smoke test surfaces small issues (e.g., a badge cropping at a specific breakpoint), open GitHub issues with the label `multi-property-ux-followup`. Don't block the merge if they're polish items.

---

## Task 20: Update CLAUDE.md and ship

- [ ] **Step 1: Add a Session 7 entry to CLAUDE.md**

Open `CLAUDE.md`, find the "Session 6" block. Add below it:

```markdown
### Session 7 — completed (27 May 2026)
- [x] **Multi-property UX refactor** — Spec `2026-05-27-multi-property-ux-design.md` + plan `2026-05-27-multi-property-ux.md`. Replaces 7 per-page propertyFilter Selects with a single sidebar switcher (aggregate-first). New components: `PropertyScopeProvider`, `PropertyBadge`, `ScopeBanner`. New helpers: `pathMode`, `getScopedPropertyIds`, `propertyColor`. PropertySwitcher adapts via `pathMode` (aggregate / per-property / hidden). Sticky cookie + visible banner indicator. 8 aggregate pages migrated (Home, Rooms, Bookings, Calendar, Inbox, Tasks, Stats, Guests).
```

- [ ] **Step 2: Commit**

```bash
git add CLAUDE.md
git commit -m "docs(claude.md): session 7 — multi-property UX refactor shipped"
git push origin main
```

---

## Done criteria

This plan is complete when:
1. All 20 tasks above have been executed and committed
2. `npx vitest run` passes with 0 regressions
3. `npx tsc --noEmit` passes with 0 errors
4. Manual staging smoke test (Task 19) checklist all passes
5. CLAUDE.md updated (Task 20)
6. Production promotion is a separate decision (per-CLAUDE.md memory: "Staging-first deploy — Push only to main (staging). Promote to production only when the user says so.")

---

## Rollback strategy

Each task is one commit. Revert in reverse order:
1. Smoke test surfaces blocker → revert Task 19's findings
2. Page migration breaks → revert that single migration commit; foundations remain inert
3. Foundation issue (Tasks 1–8) → revert those commits; no user-visible change because no pages consume them yet (if reverting before Task 9)

`git revert <commit-sha>` for each, then `git push`. Vercel auto-deploys in ~2 min.
