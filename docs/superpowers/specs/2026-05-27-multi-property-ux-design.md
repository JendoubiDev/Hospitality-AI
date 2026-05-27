# Multi-Property UX Design Spec

**Status:** Approved (Giuseppe, 2026-05-27)
**Author:** Giuseppe + Claude
**Implementation target:** post-pilot, before public launch

## Summary

Restructure the multi-property UX for the Bedly manager dashboard. Today's behavior is incoherent: there's a property switcher in the sidebar suggesting "one property at a time" context, but every list page (Rooms, Bookings, Calendar, Inbox, Tasks, Stats, Guests, Home) defaults to "all properties" with a separate per-page filter dropdown — two controls that overlap and confuse multi-property hosts (pilot host Andrea with 3 properties).

The new model is **aggregate-first with a single global filter**: list pages show data across all owned properties by default, the sidebar switcher acts as the unique filter (no per-page selects), and settings pages adapt the switcher into a context selector. Selection persists via cookie with a visible banner indicator when not "all".

## Goals

1. Eliminate cognitive dissonance between switcher and per-page filters
2. Reduce duplicated UI (~150–200 lines of identical `propertyFilter` Selects)
3. Surface multi-property data without forcing context switches for read-only operations
4. Keep configuration pages (Settings, Branding, Team) safely scoped to one property at a time
5. Provide a recognizable safety net so hosts can't accidentally "miss" data hidden by a filter

## Non-goals

- Cross-property comparison views (e.g., "compare Casa Galati vs Casa Toscana revenue side by side") — future work
- Bulk operations across properties (duplicate a seasonal pricing period to all properties) — future work
- Custom property colors picked by host — uses deterministic hash-based palette for now
- Booking widget (guest-facing) — not in scope, separate stack

## Background & Current State

### What exists today

- **Property switcher** in sidebar (`PropertySwitcher.tsx`) shows the currently active property, cookie-backed via `bedly-active-property`. Switching reloads to `/manager/home`.
- **Per-page `propertyFilter` Select dropdown** on 7 pages (rooms, bookings, calendar, inbox, tasks, stats, guests). Each maintains local state with default `"all"`.
- **`getPropertyId()` (singular)** server helper reads the cookie and returns one property ID, falling back to the first owned property.
- **`getOwnedPropertyIds(userId)`** returns all property IDs the user owns or collaborates on. Recently introduced (2026-05-23 sweep, commits `2bf08a4`, `f962d22`, `0b2bc7d`) to fix multi-property bugs in mutation endpoints.

### Why this is broken

1. **Two filters, one mental model**: switcher says "you're working on Casa Galati", but the Rooms page still shows rooms from all three properties. Multi-property hosts feel scope confusion.
2. **Duplication**: same `<Select propertyFilter>` + state + derive logic copy-pasted across 7 files.
3. **Inconsistent API behavior**: some routes use `getPropertyId` (active only), others `getOwnedPropertyIds` (all owned). Recent sweep fixed mutations, but read endpoints are still inconsistent.

## Decisions

Five core decisions, each made explicitly during brainstorming on 2026-05-27:

| # | Question | Decision |
|---|----------|----------|
| 1 | Mental model for multi-property hosts | **B: Aggregate-first** — default view shows everything; user filters down |
| 2 | Where does the property filter live | **A: Single global switcher** in sidebar — no per-page dropdowns |
| 3 | How are items visually differentiated by property in lists | **2: Colored badge** next to item name — deterministic color from property ID, palette of 6 DS-friendly colors |
| 4 | Switcher behavior on per-property pages (Settings, Branding, Team, single Room/Booking detail, Extras) | **1: Context selector** — switcher dynamically omits "All" option, only lists individual properties |
| 5 | Filter persistence across sessions | **3: Sticky cookie + visible banner indicator** — cookie persists like Stripe/Notion; when filter ≠ "All", a banner sits above page content reminding the host they're filtered |

## Architecture

### Source of truth

A single cookie `bedly-active-property`:
- `null` (cookie absent or empty) → scope = `"all"` (aggregate view)
- `<uuid>` → scope = that specific property

This single value drives every UX choice:

```
┌────────────────────────────────────────────────────────────────┐
│  Cookie: bedly-active-property                                 │
│  ────────────────────────────                                  │
│  null   →  scope = "all"                                       │
│  <uuid> →  scope = <uuid>                                      │
└────────────────────────────────────────────────────────────────┘
              │
              ├──→ Sidebar PropertySwitcher reads it to label
              │
              ├──→ Server-side: API routes use it via scoped helper
              │
              ├──→ Client-side: pages read via React context provider
              │
              └──→ Layout: ScopeBanner shown when scope != "all"
```

### High-level flow

1. **Login** → manager layout reads cookie SSR, fetches `getOwnedPropertyIds`, hydrates `PropertyScopeProvider` with both.
2. **Page render** → server components call `getScopedPropertyIds(userId)` which returns `[scope]` or `ownedIds` based on cookie. Used in `.in("property_id", ...)` filters.
3. **Switch property** → click switcher → `POST /api/properties/switch { property_id }` → cookie updated → `router.refresh()` → all server components re-render with new scope.
4. **ScopeBanner** → client component reads scope from context, hides on per-property pages (path-based), shows on aggregate pages.

### What we don't change

- DB schema (zero migrations)
- RLS policies (ownership-based, already multi-property safe)
- Per-property pages already working correctly (Property Settings, Branding, etc.)
- Booking widget (guest-facing, takes `propertyId` from URL)
- Demo property creation flow

## Components

### New components

#### 1. `PropertyScopeProvider` (React Context)

```ts
// src/lib/scope/context.tsx
type Scope = "all" | string;  // "all" or property UUID
type ScopeContext = {
  scope: Scope;
  properties: Array<{ id: string; name: string }>;
  setScope: (next: Scope) => Promise<void>;
  isLoading: boolean;
};

export function PropertyScopeProvider({ children }: { children: ReactNode }): JSX.Element
export function useScope(): ScopeContext
```

Mounted at `src/app/manager/layout.tsx` so all manager pages have access. Single instance per session.

#### 2. `PropertyBadge` (DS component)

```tsx
<PropertyBadge propertyId="abc-uuid" propertyName="Casa Galati" size="sm" />
// renders: <span class="bg-blue-50 text-blue-700 ...">GALATI</span>
```

**Color assignment**: deterministic hash (djb2) of the property ID → index into 6-color palette:

| Hue | bg / fg (Tailwind 50 / 700) |
|-----|------------------------------|
| blue | `#DBEAFE / #1D4ED8` |
| green | `#D1FAE5 / #047857` |
| purple | `#EDE9FE / #6D28D9` |
| amber | `#FEF3C7 / #B45309` |
| rose | `#FFE4E6 / #BE123C` |
| teal | `#CCFBF1 / #0F766E` |

All 6 verified WCAG AA contrast.

**Label rule**: first word of property name, uppercase, max 12 chars. "Casa Galati" → `GALATI`. "B&B del Mare Toscana" → `B&B`. Empty/missing name → first 6 chars of property ID uppercased.

**Variants**: `size="sm"` (text-xs, default for list items), `size="md"` (text-sm, for card headers).

#### 3. `ScopeBanner` (layout component)

```tsx
function ScopeBanner() {
  const { scope, properties, setScope } = useScope();
  const pathname = usePathname();
  if (scope === "all") return null;
  if (pathMode(pathname) !== "aggregate") return null;

  const propertyName = properties.find(p => p.id === scope)?.name ?? "";
  return (
    <Alert variant="info" className="mb-4" role="status" aria-live="polite">
      <Info className="h-4 w-4" />
      <AlertDescription>
        {t("scope.banner.filtered").replace("{name}", propertyName)}
        <Button variant="link" size="sm" onClick={() => setScope("all")}>
          {t("scope.banner.showAll")}
        </Button>
      </AlertDescription>
    </Alert>
  );
}
```

Rendered at the top of `<main>` inside `manager/layout.tsx`, above `{children}`.

i18n keys to add:
- `scope.banner.filtered`: `"You're viewing only {name}."` / `"Stai vedendo solo {name}."` / `"Sie sehen nur {name}."` / `"Vous voyez seulement {name}."`
- `scope.banner.showAll`: `"Show all properties"` / `"Mostra tutte le proprietà"` / `"Alle Unterkünfte anzeigen"` / `"Afficher tous les hébergements"`

### Modified components

#### 4. `PropertySwitcher` (refactor)

New props:
```ts
<PropertySwitcher mode="aggregate" | "context-required" />
```

- `mode="aggregate"`: dropdown options = `[Tutte le proprietà, property1, property2, ...]`. Trigger label shows current property name or "Tutte le proprietà" with globe icon if scope=all.
- `mode="context-required"`: dropdown options = `[property1, property2, ...]` (no "Tutte"). If cookie is null on a per-property page, switcher pre-selects the first owned property by created_at and triggers a `setScope` to align state.

`mode` derived from `pathMode(usePathname())`.

i18n key to add:
- `propertySwitcher.allProperties`: `"All properties"` / `"Tutte le proprietà"` / `"Alle Unterkünfte"` / `"Tous les hébergements"`

#### 5. `getScopedPropertyIds` (server helper)

```ts
// src/lib/supabase/get-property-id.ts (new export)
export async function getScopedPropertyIds(userId: string): Promise<string[]> {
  const ownedIds = await getOwnedPropertyIds(userId);
  if (ownedIds.length === 0) return [];

  const cookieStore = await cookies();
  const scope = cookieStore.get(ACTIVE_PROPERTY_COOKIE)?.value;

  if (!scope) return ownedIds;
  return ownedIds.includes(scope) ? [scope] : ownedIds;
}
```

Used by all aggregate-page API routes to filter via `.in("property_id", ownedIds)`.

#### 6. `pathMode` (route classifier)

```ts
// src/lib/scope/path-mode.ts
export function pathMode(pathname: string): "aggregate" | "per-property" | "hidden" {
  if (HIDDEN_PATHS.includes(pathname)) return "hidden";
  if (PER_PROPERTY_PATHS.some(p => pathname.startsWith(p))) return "per-property";
  if (AGGREGATE_PATHS.some(p => pathname === p || pathname.startsWith(p + "/"))) return "aggregate";
  return "aggregate"; // safe default
}

const HIDDEN_PATHS = ["/manager/login", "/manager/security", "/manager/ai"];

const PER_PROPERTY_PATHS = [
  "/manager/settings",
  "/manager/rooms/",   // matches /manager/rooms/<id>, NOT /manager/rooms exactly
  "/manager/bookings/",
  "/manager/extras",
];

const AGGREGATE_PATHS = [
  "/manager/home",
  "/manager/rooms",     // exactly /manager/rooms (list)
  "/manager/bookings",  // exactly /manager/bookings (list)
  "/manager/calendar",
  "/manager/inbox",
  "/manager/tasks",
  "/manager/stats",
  "/manager/guests",
];
```

Path matching is order-sensitive: per-property check runs before aggregate so `/manager/rooms/abc-uuid` resolves to per-property despite `/manager/rooms` being in aggregate. Implementation tip: check exact match for aggregate paths, then prefix match for per-property.

## Data flow

### Switching properties (host clicks "Casa Toscana")

```
PropertySwitcher.handleClick("toscana-uuid")
  │
  ├─► POST /api/properties/switch { property_id: "toscana-uuid" }
  │   └─► server: Set-Cookie bedly-active-property=toscana-uuid
  │       (HttpOnly, SameSite=Lax, Max-Age=1y)
  │
  ├─► useScope.setScope("toscana-uuid")  // optimistic context update
  │
  └─► router.refresh()
        │
        └─► all Server Components re-render
            │
            ├─► API calls use new cookie
            │   getScopedPropertyIds → ["toscana-uuid"]
            │   .in("property_id", ["toscana-uuid"])
            │
            └─► UI reflects new scope
                ScopeBanner appears with "Stai vedendo solo Casa Toscana"
                Lists show only Toscana rooms/bookings/etc
```

`router.refresh()` is the default (Section 3 decision). Preserves scroll position, no full reload. Tested adequate for all pages; fallback to `location.assign()` only if specific pages develop refresh issues.

### Switching to "All"

Same flow, but:
- `setScope("all")` → `POST /api/properties/switch { property_id: null }`
- Server clears the cookie (`Set-Cookie ... Max-Age=0`)
- `getScopedPropertyIds` returns full `ownedIds`
- ScopeBanner unmounts

### Navigation aggregate → per-property

Example: `/manager/rooms` → click a room → `/manager/rooms/<id>`

1. Pathname changes
2. `PropertySwitcher` re-evaluates `pathMode(pathname)` → `"per-property"`
3. Switcher dropdown re-renders without "Tutte"
4. If cookie was null (scope=all):
   - Switcher trigger shows the property of the room being edited (derived from URL → fetched in page server component)
   - User is implicitly in that property's context for this page only — cookie unchanged
5. ScopeBanner does not render

## Per-page changes

### Aggregate pages (filter removed, badge added)

| Page | Change |
|------|--------|
| `/manager/home` | Remove `propertyFilter` Select + state. Cross-property aggregate KPIs (sum revenue, weighted occupancy). Check-ins/tasks list shows badges. |
| `/manager/rooms` | Remove filter. Add `<PropertyBadge>` next to room name (replaces current "B&B Galati" subtitle). |
| `/manager/bookings` | Remove filter. Add badge in list item (mobile cards + desktop table). Status filters (confirmed/pending/cancelled) remain. |
| `/manager/calendar` | Remove filter. Add badge in row label of each room (under room name). Week/month views both. |
| `/manager/inbox` | Remove filter. Add badge in conversation header (list left + open thread). |
| `/manager/tasks` | Remove filter. Add badge in task item. |
| `/manager/stats` | Remove filter. Add badge in per-room breakdowns. Cross-property aggregation when scope=all. |
| `/manager/guests` | Remove filter. Add badge per guest (if guest has bookings across properties, show primary + count). |

### Per-property pages (context selector mode)

| Page | Switcher behavior |
|------|------------------|
| `/manager/settings/property` | `mode="context-required"`. When scope=all, pre-select first owned property. Click another → reload with new property data. |
| `/manager/settings/team` | Same as above. Team rows scoped per property (current behavior). |
| `/manager/settings/billing` | Same as above. Plan is per-property; subscription is user-level. |
| `/manager/settings/branding` | Same as above. |
| `/manager/rooms/[id]` | Switcher shows the room's property pre-selected. Click another property → navigate to `/manager/rooms` filtered to that property (the specific room doesn't exist there). |
| `/manager/extras` | Same as above. POST creates extra in active property scope. Existing extras shown only for selected property. |
| `/manager/bookings/[id]` | Same as `/manager/rooms/[id]` — booking belongs to one property, switcher shows it. |

### Hidden pages (no switcher visible)

- `/manager/login`
- `/manager/security`
- `/manager/ai`

These are account-level, not property-level.

### API contract: route updates

| Route | From | To |
|-------|------|-----|
| `/api/rooms?all=true` | `getOwnedPropertyIds` | `getScopedPropertyIds` |
| `/api/bookings-list` | (custom logic) | `getScopedPropertyIds` |
| `/api/dashboard` | `getPropertyId` (singular) | `getScopedPropertyIds` |
| `/api/tasks` | `getPropertyId` | `getScopedPropertyIds` |
| `/api/messages` | `getPropertyId` | `getScopedPropertyIds` |
| `/api/stats/*` | `getPropertyId` | `getScopedPropertyIds` |
| `/api/guests/*` | `getPropertyId` | `getScopedPropertyIds` |
| `/api/inbox-conversations` | `getPropertyId` | `getScopedPropertyIds` |
| `/api/ical/blocks` | `getOwnedPropertyIds` (post-sweep) | `getScopedPropertyIds` |
| `/api/reviews-list` | `getPropertyId` | `getScopedPropertyIds` |
| `/api/search` | `getPropertyId` | `getScopedPropertyIds` |

Per-property routes (`/api/property/*`, `/api/team/*`, `/api/extras/manage POST`, `/api/upload` branding path) stay on `getPropertyId` — they require exactly one property.

## Edge cases

### Collaborators (team_members)

`getOwnedPropertyIds` already includes team memberships (active=true). Behaviors:
- Owner of A + collaborator on B: switcher lists both
- Only collaborator (no owned properties): switcher lists membership properties, "Tutte" appears if ≥2

### Plan downgrade (Pro → Free)

- Free plan: `has("multi_property") = false`
- Free + 0/1 property: switcher shows name with disabled dropdown (existing component variant)
- Free + 2+ properties (post-downgrade): switcher continues to work as multi-property (RLS by ownership, not plan flag). New property creation is gated.

### Property creation

- Click "+ Add property" in switcher → navigate to `/manager/settings/properties/new`
- After create: form action calls `POST /api/properties/switch { property_id: <newId> }` automatically → cookie updated → redirect to `/manager/home` with new property as scope
- Rationale: host wants to configure the newly created property

### Property deletion (active property)

- `DELETE /api/property/[id]` → server clears cookie if `id === cookieValue`
- Client redirects to `/manager/home` with scope=all

### Logout

- Auth session ends → middleware redirects to /login
- `bedly-active-property` cookie remains (no PII, no auth value)
- Re-login same user: scope persists ✓
- Re-login different user on same browser: `getScopedPropertyIds` validates `ownedIds.includes(scope)` → falls back to "all" if not owned ✓

### Demo sandbox

- `/api/demo/create` creates 1 property → cookie set in response
- Demo accounts have 1 property → "Tutte" doesn't appear in switcher (no multi_property feature)

### Stale cookie (UUID of deleted property)

```
ownedIds = ["a", "b"]
cookie  = "c"  (property c was deleted)
─────────────────────────────────────
getScopedPropertyIds:
  ownedIds.includes("c") === false
  → return ownedIds (scope="all")
  → cookie remains stale but harmless
  → cleaned up on next /api/properties/switch
```

### Concurrent tabs

HttpOnly cookie is server-only. Tab A switches → cookie updated. Tab B reads cookie only on next navigation/refresh → sees new scope. Acceptable for pilot — no cross-tab broadcast.

### Browser back/forward after scope change

`router.refresh()` does not affect browser history. Forward/back works as expected. The scope shown is whatever the cookie value is at navigation time, not at the historical click time. Accepted as expected behavior.

## Mobile UX

Bedly is mobile-first. On mobile the sidebar is closed by default; the switcher lives inside the "More" Sheet (bottom tab).

- Bottom tab bar unchanged
- Switcher in More Sheet top of list (current placement)
- "Tutte le proprietà" appears with globe icon distinct from building icons for individual properties
- `ScopeBanner` is responsive: `text-sm` and reduced padding on mobile
- `PropertyBadge` defaults to `size="sm"` (`text-xs`, 4px–8px padding), already the size used in mobile-first lists

Manual test devices: iPhone SE (375px), Pixel 5 (393px).

## Accessibility

- `PropertyBadge` carries `aria-label="Property: {name}"` — screen reader reads "Camera 1, Property: Casa Galati, €80"
- `ScopeBanner` carries `role="status"` and `aria-live="polite"` so the screen reader announces scope changes
- `PropertySwitcher` is keyboard-navigable (Tab, arrow keys, Enter) via DS Popover — already compliant
- Color contrast: all 6 badge palette combos verified WCAG AA (Tailwind 50/700 pairs)

## Migration plan

Five sequential PRs, each independently shippable to staging in a day:

| PR | Scope | Risk | Reversible |
|----|-------|------|------------|
| 1 | Add `PropertyScopeProvider`, `PropertyBadge`, `ScopeBanner`, `pathMode`, `getScopedPropertyIds`. No page consumes them yet. | Low (additive) | Yes (revert PR) |
| 2 | Refactor `PropertySwitcher` (mode prop, "Tutte" option, cookie supports `null`). Wire into manager layout. | Medium (changes existing component) | Yes |
| 3 | Migrate 3 aggregate pages: Home, Rooms, Bookings. Use `useScope()` instead of local filter. Update their API routes to `getScopedPropertyIds`. | Medium (visible UX change) | Yes per page |
| 4 | Migrate remaining 5 aggregate pages: Calendar, Inbox, Tasks, Stats, Guests. | Low | Yes |
| 5 | Migrate per-property pages: Settings/* + Extras. Switch to `mode="context-required"`. | Low | Yes |

Each PR ships with typecheck + vitest passing + manual smoke test on staging before merge.

## Testing strategy

### Unit tests (vitest)

```ts
// src/lib/scope/__tests__/path-mode.test.ts
- pathMode("/manager/home") → "aggregate"
- pathMode("/manager/rooms") → "aggregate"
- pathMode("/manager/rooms/abc-uuid") → "per-property"
- pathMode("/manager/settings/property") → "per-property"
- pathMode("/manager/extras") → "per-property"
- pathMode("/manager/login") → "hidden"
- pathMode("/non-existent") → "aggregate"

// src/lib/supabase/__tests__/get-scoped-property-ids.test.ts
- 0 owned, no cookie → []
- 3 owned, no cookie → [...3 ids]
- 3 owned, cookie=valid → [cookie]
- 3 owned, cookie=stale → [...3 ids] (fallback)
- 3 owned, cookie=other-user's-uuid → [...3 ids] (security)

// src/components/ui/__tests__/property-badge.test.ts
- color hash deterministic across same id
- label = first word, uppercase, max 12 chars
- fallback to id prefix when name empty
- WCAG contrast assertion on all 6 colors
```

### Component tests (vitest + testing-library)

```ts
// src/components/manager/__tests__/scope-banner.test.tsx
- scope="all" → renders null
- scope=uuid + pathname="/manager/rooms" → banner visible with property name
- scope=uuid + pathname="/manager/settings" → banner hidden (per-property)
- click "Mostra tutte" → setScope("all") called
```

### Integration tests

```ts
// src/app/manager/rooms/__tests__/multi-property.test.tsx
- mount with PropertyScopeProvider scope="all" → fetch returns cross-property rooms + badges visible
- setScope("toscana-uuid") → fetch refires, badges still rendered (single property visible)
```

### Manual E2E checklist (staging)

Test scenarios documented in a sibling file `2026-05-27-multi-property-ux-test-plan.md` after PR 1 lands:
- 1 property host: switcher disabled, no regression
- 3 property host (Andrea simulation): all 8 aggregate pages
- Collaborator with 1 non-owned property: only that property visible
- Corrupted cookie: graceful fallback to "all"
- Mobile iPhone SE: layout + interactions OK

### Performance check

Measure before/after on staging:
- Bundle size delta (target < +5KB for new components combined)
- Time-to-interactive on `/manager/home` (target ≤ baseline +50ms)
- API response time `/api/dashboard` with scope=all (3 properties × ~50 bookings each): target < 500ms

## Rollback strategy

Each PR can be reverted in isolation:

1. If PR 3 (Home/Rooms/Bookings migration) introduces a regression caught in staging or prod:
   - Revert that PR only
   - PRs 1–2 (foundation components) remain in production but inert — nothing consumes them
   - Mean time to rollback: < 10 min via `git revert` + Vercel auto-deploy

2. If a foundation PR (1 or 2) is itself broken:
   - Revert before later PRs land
   - No user-visible UX change at that point (nothing consumes the components yet)

3. If multiple PRs already shipped and a foundational issue emerges:
   - Revert PRs 3–5 in reverse order to restore old behavior
   - PRs 1–2 stay; they're additive

## Open questions

None blocking. The following can be deferred to implementation:

- Exact color hash function (djb2 vs FNV-1a vs Math.abs(hashCode)) — any deterministic 32-bit hash works; pick whichever is simplest
- Whether to add a "Recent properties" section at top of switcher dropdown if user has 5+ properties — defer until a host complains
- Cross-tab broadcast (BroadcastChannel API) for scope sync — defer; current acceptable behavior is "tab B updates on next navigation"

## References

- Brainstorming session: 2026-05-27 (Giuseppe + Claude)
- Related fixes shipped this week:
  - `2bf08a4` — rate-periods multi-property
  - `f962d22` — ical-feeds multi-property
  - `0b2bc7d` — multi-property sweep (7 routes)
  - `cbbff28` — calendar renders ical_blocks
  - `01627e4` — widget respects ical_blocks + applies rate_periods
- Current property switcher code: `src/components/manager/PropertySwitcher.tsx`
- Current `getPropertyId` / `getOwnedPropertyIds`: `src/lib/supabase/get-property-id.ts`
