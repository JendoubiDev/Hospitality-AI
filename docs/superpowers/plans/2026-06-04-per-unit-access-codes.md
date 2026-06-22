# Per-Unit Access Codes Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Let a host manage one keybox/access code per apartment from the Check-in settings screen, via a shared/per-apartment toggle, reusing the existing `property.access_info` + `room.access_info` columns.

**Architecture:** Pure logic (`inferAccessMode` + `buildAccessWrite`) decides which of the two existing columns to write per mode (single source of truth per mode). A new ownership-checked API route persists the result. A new `AccessCodesSection` component renders the unit-aware UI inside the existing Property settings page, which routes access-code saving through the new route. No schema change, no change to the `room.access_info ?? property.access_info` release logic.

**Tech Stack:** Next.js App Router (route handlers + client component), TypeScript, Supabase admin client, Vitest, DS components (`@/components/ui/*`).

**Spec:** `docs/superpowers/specs/2026-06-04-per-unit-access-codes-design.md`

---

## File Structure

- `src/lib/checkin/access-codes.ts` — **create** — pure types + `inferAccessMode` + `buildAccessWrite`.
- `src/lib/checkin/__tests__/access-codes.test.ts` — **create** — unit tests.
- `src/app/api/manager/property-access-codes/route.ts` — **create** — `POST`, ownership-checked, persists per the invariant.
- `src/app/api/manager/property-access-codes/__tests__/route.test.ts` — **create**.
- `src/components/manager/AccessCodesSection.tsx` — **create** — unit-aware UI block.
- `src/lib/i18n/translations.ts` — **modify** — `settings.access.*` keys (EN/IT/DE/FR).
- `src/app/manager/settings/property/page.tsx` — **modify** — load active rooms, mount `AccessCodesSection`, route access save through the new route, remove `access_info` from the existing `PUT /api/property` payload.

---

## Task 1: Pure access-mode logic + tests

**Files:**
- Create: `src/lib/checkin/access-codes.ts`
- Test: `src/lib/checkin/__tests__/access-codes.test.ts`

- [ ] **Step 1: Write the failing test**

```ts
import { describe, it, expect } from "vitest";
import { inferAccessMode, buildAccessWrite } from "../access-codes";

const room = (id: string, code?: string) => ({
  id,
  access_info: code ? { code, instructions: "" } : null,
});

describe("inferAccessMode", () => {
  it("shared when the property has a code", () => {
    expect(inferAccessMode({ code: "1234", instructions: "" }, [room("r1")])).toBe("shared");
  });
  it("per_unit when no property code but a room has one", () => {
    expect(inferAccessMode(null, [room("r1", "1111"), room("r2")])).toBe("per_unit");
  });
  it("shared (empty) when nothing is set", () => {
    expect(inferAccessMode(null, [room("r1"), room("r2")])).toBe("shared");
  });
});

describe("buildAccessWrite", () => {
  const units = [
    { roomId: "r1", code: "1111", instructions: "door A" },
    { roomId: "r2", code: "2222", instructions: "" },
  ];

  it("shared → property set, ALL rooms cleared", () => {
    const w = buildAccessWrite("shared", { code: "9999", instructions: "main" }, units);
    expect(w.propertyAccessInfo).toEqual({ code: "9999", instructions: "main" });
    expect(w.roomUpdates).toEqual([
      { roomId: "r1", accessInfo: null },
      { roomId: "r2", accessInfo: null },
    ]);
  });

  it("per_unit → property null, per-room values", () => {
    const w = buildAccessWrite("per_unit", { code: "", instructions: "" }, units);
    expect(w.propertyAccessInfo).toBeNull();
    expect(w.roomUpdates).toEqual([
      { roomId: "r1", accessInfo: { code: "1111", instructions: "door A" } },
      { roomId: "r2", accessInfo: { code: "2222", instructions: "" } },
    ]);
  });

  it("per_unit empty unit → that room null", () => {
    const w = buildAccessWrite("per_unit", { code: "", instructions: "" }, [
      { roomId: "r1", code: "", instructions: "" },
    ]);
    expect(w.roomUpdates).toEqual([{ roomId: "r1", accessInfo: null }]);
  });

  it("shared with empty input → property null", () => {
    const w = buildAccessWrite("shared", { code: "", instructions: "" }, units);
    expect(w.propertyAccessInfo).toBeNull();
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/lib/checkin/__tests__/access-codes.test.ts`
Expected: FAIL — cannot find module `../access-codes`.

- [ ] **Step 3: Write the implementation**

```ts
// src/lib/checkin/access-codes.ts
export interface AccessInfo {
  code: string;
  instructions: string;
}
export type AccessMode = "shared" | "per_unit";

export interface UnitInput {
  roomId: string;
  code: string;
  instructions: string;
}

export interface RoomAccessRow {
  id: string;
  access_info: { code?: string | null; instructions?: string | null } | null;
}

export interface AccessWrite {
  propertyAccessInfo: AccessInfo | null;
  roomUpdates: Array<{ roomId: string; accessInfo: AccessInfo | null }>;
}

/** Empty code AND empty instructions → null (no access info). */
function normalize(code: string, instructions: string): AccessInfo | null {
  const c = code.trim();
  const i = instructions.trim();
  return c || i ? { code: c, instructions: i } : null;
}

/**
 * Decide whether the property currently uses one shared code or a code per
 * unit. Property code wins (single source of truth invariant); else a room
 * code implies per_unit; else default to shared (empty).
 */
export function inferAccessMode(
  propertyAccessInfo: { code?: string | null; instructions?: string | null } | null,
  rooms: RoomAccessRow[],
): AccessMode {
  if (propertyAccessInfo?.code || propertyAccessInfo?.instructions) return "shared";
  if (rooms.some((r) => r.access_info?.code || r.access_info?.instructions)) return "per_unit";
  return "shared";
}

/**
 * Compute the atomic write for the chosen mode, enforcing the single-source-of-
 * truth invariant: shared → property set + every unit cleared; per_unit →
 * property null + each unit's own value (empty unit → null).
 */
export function buildAccessWrite(
  mode: AccessMode,
  shared: AccessInfo,
  units: UnitInput[],
): AccessWrite {
  if (mode === "shared") {
    return {
      propertyAccessInfo: normalize(shared.code, shared.instructions),
      roomUpdates: units.map((u) => ({ roomId: u.roomId, accessInfo: null })),
    };
  }
  return {
    propertyAccessInfo: null,
    roomUpdates: units.map((u) => ({
      roomId: u.roomId,
      accessInfo: normalize(u.code, u.instructions),
    })),
  };
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run src/lib/checkin/__tests__/access-codes.test.ts`
Expected: PASS (7 tests).

- [ ] **Step 5: Commit**

```bash
git add src/lib/checkin/access-codes.ts src/lib/checkin/__tests__/access-codes.test.ts
git commit -m "feat(checkin): pure per-unit access-code logic (#pilot)"
```

---

## Task 2: API route to persist access codes

**Files:**
- Create: `src/app/api/manager/property-access-codes/route.ts`
- Test: `src/app/api/manager/property-access-codes/__tests__/route.test.ts`

- [ ] **Step 1: Write the failing test**

```ts
import { describe, it, expect, vi, beforeEach } from "vitest";
const requireAuth = vi.fn();
vi.mock("@/lib/supabase/auth-guard", () => ({ requireAuth: () => requireAuth() }));
const getOwned = vi.fn();
vi.mock("@/lib/supabase/get-property-id", () => ({ getOwnedPropertyIds: () => getOwned() }));

const propertyUpdates: Record<string, unknown>[] = [];
const roomUpdates: Array<{ id: string; patch: Record<string, unknown> }> = [];
vi.mock("@/lib/supabase/admin", () => ({
  createAdminClient: () => ({
    from: (t: string) => ({
      update: (patch: Record<string, unknown>) => {
        const u = { eq: (_c: string, id: string) => { (t === "properties" ? propertyUpdates : roomUpdates).push(t === "properties" ? patch : { id, patch }); return Promise.resolve({ error: null }); } };
        return u;
      },
    }),
  }),
}));
import { POST } from "../route";

function req(body: unknown) {
  return new Request("http://x", { method: "POST", body: JSON.stringify(body) }) as never;
}

beforeEach(() => { vi.clearAllMocks(); propertyUpdates.length = 0; roomUpdates.length = 0; });

it("403 when caller does not own the property", async () => {
  requireAuth.mockResolvedValue({ user: { id: "u1" }, error: null });
  getOwned.mockResolvedValue(["other-prop"]);
  const res = await POST(req({ propertyId: "p1", mode: "shared", shared: { code: "1", instructions: "" }, units: [] }));
  expect(res.status).toBe(403);
});

it("shared mode writes property + clears rooms", async () => {
  requireAuth.mockResolvedValue({ user: { id: "u1" }, error: null });
  getOwned.mockResolvedValue(["p1"]);
  const res = await POST(req({
    propertyId: "p1", mode: "shared",
    shared: { code: "9999", instructions: "main" },
    units: [{ roomId: "r1", code: "x", instructions: "" }, { roomId: "r2", code: "", instructions: "" }],
  }));
  expect(res.status).toBe(200);
  expect(propertyUpdates[0]).toMatchObject({ access_info: { code: "9999", instructions: "main" } });
  expect(roomUpdates.map((r) => ({ id: r.id, ai: r.patch.access_info }))).toEqual([
    { id: "r1", ai: null }, { id: "r2", ai: null },
  ]);
});

it("per_unit writes null property + per-room values", async () => {
  requireAuth.mockResolvedValue({ user: { id: "u1" }, error: null });
  getOwned.mockResolvedValue(["p1"]);
  const res = await POST(req({
    propertyId: "p1", mode: "per_unit", shared: { code: "", instructions: "" },
    units: [{ roomId: "r1", code: "1111", instructions: "door" }],
  }));
  expect(res.status).toBe(200);
  expect(propertyUpdates[0]).toMatchObject({ access_info: null });
  expect(roomUpdates[0]).toMatchObject({ id: "r1", patch: { access_info: { code: "1111", instructions: "door" } } });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/app/api/manager/property-access-codes`
Expected: FAIL — route module not found.

- [ ] **Step 3: Write the route**

```ts
// src/app/api/manager/property-access-codes/route.ts
import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAuth } from "@/lib/supabase/auth-guard";
import { getOwnedPropertyIds } from "@/lib/supabase/get-property-id";
import { createAdminClient } from "@/lib/supabase/admin";
import { buildAccessWrite } from "@/lib/checkin/access-codes";

const accessInfoSchema = z.object({
  code: z.string().max(120).default(""),
  instructions: z.string().max(2000).default(""),
});
const bodySchema = z.object({
  propertyId: z.string().uuid(),
  mode: z.enum(["shared", "per_unit"]),
  shared: accessInfoSchema,
  units: z.array(z.object({
    roomId: z.string().uuid(),
    code: z.string().max(120).default(""),
    instructions: z.string().max(2000).default(""),
  })).max(50),
});

export async function POST(request: Request) {
  const auth = await requireAuth();
  if (auth.error) return auth.error;

  const parsed = bodySchema.safeParse(await request.json().catch(() => ({})));
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid payload" }, { status: 400 });
  }
  const { propertyId, mode, shared, units } = parsed.data;

  const owned = await getOwnedPropertyIds(auth.user.id);
  if (!owned.includes(propertyId)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const write = buildAccessWrite(mode, shared, units);
  const admin = createAdminClient();

  const { error: propErr } = await admin
    .from("properties")
    .update({ access_info: write.propertyAccessInfo })
    .eq("id", propertyId);
  if (propErr) {
    console.error("[property-access-codes] property update failed", propErr);
    return NextResponse.json({ error: "Save failed" }, { status: 500 });
  }

  for (const ru of write.roomUpdates) {
    const { error: roomErr } = await admin
      .from("rooms")
      .update({ access_info: ru.accessInfo })
      .eq("id", ru.roomId);
    if (roomErr) {
      console.error("[property-access-codes] room update failed", { roomId: ru.roomId, roomErr });
      return NextResponse.json({ error: "Save failed" }, { status: 500 });
    }
  }

  return NextResponse.json({ ok: true });
}
```

> Verify against `src/app/api/manager/bookings/[id]/release-access/route.ts` that `requireAuth` import path/shape (`@/lib/supabase/auth-guard`, `{ user, error }`) and `getOwnedPropertyIds` import (`@/lib/supabase/get-property-id`) match — they were confirmed during the compliance-gate work. Adjust the room-update mock chain in the test if the real admin builder differs (mirror the mock style already used in `release-access/__tests__/route.test.ts`).

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run src/app/api/manager/property-access-codes`
Expected: PASS (3 tests).

- [ ] **Step 5: Commit**

```bash
git add src/app/api/manager/property-access-codes
git commit -m "feat(api): persist per-unit access codes, ownership-checked (#pilot)"
```

---

## Task 3: i18n keys

**Files:**
- Modify: `src/lib/i18n/translations.ts`

- [ ] **Step 1: Add the keys**

Add these entries alongside the other `settings.*` keys (match the existing one-line `{ en, it, de, fr }` format used throughout the file):

```ts
"settings.access.sectionTitle": { en: "Access codes", it: "Codici d'accesso", de: "Zugangscodes", fr: "Codes d'accès" },
"settings.access.modeShared": { en: "Same code for all", it: "Stesso codice per tutti", de: "Gleicher Code für alle", fr: "Même code pour tous" },
"settings.access.modePerUnit": { en: "A code per apartment", it: "Un codice per appartamento", de: "Ein Code pro Wohnung", fr: "Un code par logement" },
"settings.access.codeLabel": { en: "Access code", it: "Codice d'accesso", de: "Zugangscode", fr: "Code d'accès" },
"settings.access.instructionsLabel": { en: "Instructions", it: "Istruzioni", de: "Anweisungen", fr: "Instructions" },
"settings.access.applyToAll": { en: "Apply to all", it: "Applica a tutti", de: "Für alle übernehmen", fr: "Appliquer à tous" },
"settings.access.noCodeHint": { en: "No code set yet", it: "Nessun codice impostato", de: "Noch kein Code", fr: "Aucun code défini" },
"settings.access.perUnitHint": { en: "Each apartment releases its own code at check-in.", it: "Ogni appartamento rilascia il proprio codice al check-in.", de: "Jede Wohnung gibt beim Check-in ihren eigenen Code frei.", fr: "Chaque logement communique son propre code à l'arrivée." },
```

- [ ] **Step 2: Verify they parse + typecheck**

Run: `npx tsc --noEmit`
Expected: clean (the translations map is typed; new keys are accepted and become valid `t()` keys).

- [ ] **Step 3: Commit**

```bash
git add src/lib/i18n/translations.ts
git commit -m "i18n: settings.access.* keys for per-unit access codes (#pilot)"
```

---

## Task 4: AccessCodesSection component

**Files:**
- Create: `src/components/manager/AccessCodesSection.tsx`

This is a controlled component owned by the settings page. It does NOT fetch or save — the page passes data in and reads values out (so the page's dirty-tracking + StickySaveBar drive persistence). Look at an existing manager settings sub-component for DS import style before writing.

- [ ] **Step 1: Implement the component**

```tsx
"use client";

import { useMemo } from "react";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { t as translate, type Locale } from "@/lib/i18n/translations";
import type { AccessMode, UnitInput } from "@/lib/checkin/access-codes";

export interface AccessUnit {
  roomId: string;
  name: string;
}

interface Props {
  locale: Locale;
  units: AccessUnit[];                       // active rooms (id + name)
  mode: AccessMode;
  onModeChange: (m: AccessMode) => void;
  shared: { code: string; instructions: string };
  onSharedChange: (v: { code: string; instructions: string }) => void;
  perUnit: Record<string, { code: string; instructions: string }>; // keyed by roomId
  onPerUnitChange: (roomId: string, v: { code: string; instructions: string }) => void;
}

export function AccessCodesSection(props: Props) {
  const { locale, units, mode, onModeChange, shared, onSharedChange, perUnit, onPerUnitChange } = props;
  const tt = useMemo(
    () => (k: Parameters<typeof translate>[0]) => translate(k, locale),
    [locale],
  );
  const multi = units.length > 1;

  const applyToAll = () => {
    for (const u of units) onPerUnitChange(u.roomId, { ...shared });
  };

  return (
    <div className="space-y-3">
      <h3 className="text-sm font-semibold text-foreground">{tt("settings.access.sectionTitle")}</h3>

      {multi && (
        <ToggleGroup
          type="single"
          value={mode}
          onValueChange={(v) => { if (v === "shared" || v === "per_unit") onModeChange(v); }}
          className="justify-start"
        >
          <ToggleGroupItem value="shared">{tt("settings.access.modeShared")}</ToggleGroupItem>
          <ToggleGroupItem value="per_unit">{tt("settings.access.modePerUnit")}</ToggleGroupItem>
        </ToggleGroup>
      )}

      {(!multi || mode === "shared") && (
        <div className="space-y-2">
          <div className="space-y-1.5">
            <Label htmlFor="shared_access_code">{tt("settings.access.codeLabel")}</Label>
            <Input
              id="shared_access_code"
              value={shared.code}
              onChange={(e) => onSharedChange({ ...shared, code: e.target.value })}
              placeholder="••••"
              autoComplete="off"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="shared_access_instructions">{tt("settings.access.instructionsLabel")}</Label>
            <Textarea
              id="shared_access_instructions"
              value={shared.instructions}
              onChange={(e) => onSharedChange({ ...shared, instructions: e.target.value })}
              rows={3}
              className="rounded-xl"
            />
          </div>
        </div>
      )}

      {multi && mode === "per_unit" && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <p className="text-xs text-muted-foreground">{tt("settings.access.perUnitHint")}</p>
            <Button type="button" variant="ghost" size="sm" onClick={applyToAll}>
              {tt("settings.access.applyToAll")}
            </Button>
          </div>
          {units.map((u) => {
            const v = perUnit[u.roomId] ?? { code: "", instructions: "" };
            return (
              <div key={u.roomId} className="space-y-2 rounded-xl border border-border p-3">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-medium text-foreground">{u.name}</span>
                  {!v.code && !v.instructions && (
                    <span className="text-xs text-muted-foreground">{tt("settings.access.noCodeHint")}</span>
                  )}
                </div>
                <Input
                  value={v.code}
                  onChange={(e) => onPerUnitChange(u.roomId, { ...v, code: e.target.value })}
                  placeholder="••••"
                  autoComplete="off"
                  aria-label={`${u.name} ${tt("settings.access.codeLabel")}`}
                />
                <Textarea
                  value={v.instructions}
                  onChange={(e) => onPerUnitChange(u.roomId, { ...v, instructions: e.target.value })}
                  rows={2}
                  className="rounded-xl"
                  aria-label={`${u.name} ${tt("settings.access.instructionsLabel")}`}
                />
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
```

> Confirm `ToggleGroup`/`ToggleGroupItem` are exported from `@/components/ui/toggle-group` (the file exists). If the export names differ, adjust. If ToggleGroup proves awkward for a segmented control, fall back to `RadioGroup` from `@/components/ui/radio-group` with the same value/onValueChange contract.

- [ ] **Step 2: Typecheck + lint**

Run: `npx tsc --noEmit && npx eslint src/components/manager/AccessCodesSection.tsx`
Expected: clean.

- [ ] **Step 3: Commit**

```bash
git add src/components/manager/AccessCodesSection.tsx
git commit -m "feat(manager): AccessCodesSection unit-aware UI (#pilot)"
```

---

## Task 5: Wire into Property settings page

**Files:**
- Modify: `src/app/manager/settings/property/page.tsx`

Read the file first. Relevant existing anchors: `accessCode`/`accessInstructions` state (~line 132), the load effect that reads `data.access_info` (~line 252), `currentSnapshot`/`savedSnapshot` memos (~line 304/281) feeding `useDirtyForm` (~line 316), `handleSave` (~line 320) which `PUT`s `/api/property` with `access_info` (~line 371-385), and `<StickySaveBar .../>` (~line 1594). The Check-in section JSX renders the current single access-code inputs (search for the existing `accessCode` Input + the `checkinType === "self"` guard).

- [ ] **Step 1: Add state for rooms + access mode + per-unit values**

Near the existing access state, add:
```tsx
import { AccessCodesSection, type AccessUnit } from "@/components/manager/AccessCodesSection";
import { inferAccessMode, type AccessMode } from "@/lib/checkin/access-codes";
// ...
const [units, setUnits] = useState<AccessUnit[]>([]);
const [accessMode, setAccessMode] = useState<AccessMode>("shared");
const [perUnit, setPerUnit] = useState<Record<string, { code: string; instructions: string }>>({});
```

- [ ] **Step 2: Load active rooms + initialise mode/per-unit on mount**

After the property load resolves (where `property.id` is known), fetch active rooms and seed state:
```tsx
useEffect(() => {
  if (!property?.id) return;
  fetch(`/api/rooms?propertyId=${property.id}`)
    .then((r) => (r.ok ? r.json() : []))
    .then((rooms: Array<{ id: string; name: string; active?: boolean; access_info: { code?: string; instructions?: string } | null }>) => {
      const active = rooms.filter((r) => r.active !== false);
      setUnits(active.map((r) => ({ roomId: r.id, name: r.name })));
      setPerUnit(Object.fromEntries(active.map((r) => [r.id, {
        code: r.access_info?.code ?? "", instructions: r.access_info?.instructions ?? "",
      }])));
      const propAccess = accessCode || accessInstructions ? { code: accessCode, instructions: accessInstructions } : null;
      setAccessMode(inferAccessMode(propAccess, active.map((r) => ({ id: r.id, access_info: r.access_info }))));
    })
    .catch(() => {});
  // eslint-disable-next-line react-hooks/exhaustive-deps
}, [property?.id]);
```
(`accessCode`/`accessInstructions` already hold the property-level values from the existing load.)

- [ ] **Step 3: Include access mode/values in the dirty snapshot**

Add `accessMode`, `JSON.stringify(perUnit)`, `accessCode`, `accessInstructions` to BOTH `currentSnapshot` and (after a successful save) `savedSnapshot`, so the StickySaveBar appears when the host edits any access field. Mirror the existing snapshot shape (they already include `accessCode, accessInstructions`).

- [ ] **Step 4: Replace the existing single access-code inputs with `<AccessCodesSection/>`**

In the Check-in section JSX, inside the `checkinType === "self"` branch, replace the current `accessCode`/`accessInstructions` `Input`+`Textarea` block with:
```tsx
<AccessCodesSection
  locale={locale}
  units={units}
  mode={accessMode}
  onModeChange={setAccessMode}
  shared={{ code: accessCode, instructions: accessInstructions }}
  onSharedChange={(v) => { setAccessCode(v.code); setAccessInstructions(v.instructions); }}
  perUnit={perUnit}
  onPerUnitChange={(roomId, v) => setPerUnit((p) => ({ ...p, [roomId]: v }))}
/>
```
(`locale` is already available in the page via the i18n context — use the same source the page already uses for `t`.)

- [ ] **Step 5: Route access saving through the new endpoint + stop the property PUT from writing access_info**

In `handleSave`, AFTER the existing `PUT /api/property` succeeds, call:
```tsx
const accRes = await fetch("/api/manager/property-access-codes", {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({
    propertyId: property.id,
    mode: units.length > 1 ? accessMode : "shared",
    shared: { code: accessCode, instructions: accessInstructions },
    units: units.map((u) => ({ roomId: u.roomId, code: perUnit[u.roomId]?.code ?? "", instructions: perUnit[u.roomId]?.instructions ?? "" })),
  }),
});
if (!accRes.ok) { /* surface error via the page's existing toast/error path */ }
```
Then REMOVE `access_info` from the existing `PUT /api/property` body (~line 382) — the new endpoint is now the single writer of `access_info`, so leaving it in the PUT would double-write and could violate the invariant. (Keep `checkin_type` in the PUT.)

> Concierge mode: the access block is already gated by `checkinType === "self"`. When concierge, do NOT call the access-codes endpoint (or call it with `mode:"shared"` + empty shared + empty units → clears everything, matching today's "force null"). Pick the simpler: skip the call when `checkinType !== "self"` and ensure the property PUT still nulls access_info in concierge (verify the existing concierge behaviour is preserved after removing access_info from the PUT — if the PUT no longer nulls it, have the access endpoint do it: call with shared empty + mode shared).

- [ ] **Step 6: Manual verification**

Run `pnpm dev`. With a multi-room property:
- Check-in section shows the toggle; "Stesso" shows one code; "Per appartamento" lists units by name.
- Save in "per appartamento" with distinct codes → reload → values persist; `properties.access_info` is null and each `rooms.access_info` is set (verify in DB or via the room form).
- Switch to "Stesso", set one code, save → reload → property code set, all room overrides cleared.
- Single-room property → no toggle, behaves as before.
- Concierge mode → access block hidden, no codes written.

- [ ] **Step 7: Commit**

```bash
git add src/app/manager/settings/property/page.tsx
git commit -m "feat(settings): consolidated per-unit access code management (#pilot)"
```

---

## Task 6: Full verification + docs

- [ ] **Step 1: Full suite + typecheck + lint**

Run: `npx vitest run && npx tsc --noEmit && npx eslint src/lib/checkin src/components/manager/AccessCodesSection.tsx src/app/api/manager/property-access-codes`
Expected: all green.

- [ ] **Step 2: Update CLAUDE.md + architecture.html**

- CLAUDE.md: note in the check-in/settings area that access codes are managed per-unit in Settings → Check-in (shared/per-apartment toggle), reusing `room.access_info`; new endpoint `POST /api/manager/property-access-codes`.
- `docs/architecture.html`: add the `POST /api/manager/property-access-codes` endpoint node following the existing `/api/manager/*` pattern.

- [ ] **Step 3: Commit**

```bash
git add CLAUDE.md docs/architecture.html
git commit -m "docs: per-unit access codes (#pilot)"
```

---

## Self-Review notes (author)

- **Spec coverage:** invariant + inferAccessMode/buildAccessWrite → T1; endpoint + ownership → T2; i18n → T3; UI (1-unit / toggle / per-unit list / apply-to-all / no-code hint) → T4; settings load + mode infer + single-writer (remove access_info from property PUT) + save → T5; suite/docs → T6. All covered.
- **Type consistency:** `AccessInfo`/`AccessMode`/`UnitInput` defined in T1, imported in T2 (`buildAccessWrite`) and T4/T5 (`AccessMode`, `inferAccessMode`). Endpoint body shape matches the page's POST body in T5 (`propertyId, mode, shared, units[]`).
- **Verify-at-exec flags:** `requireAuth`/`getOwnedPropertyIds` import paths (confirmed in compliance-gate work); `ToggleGroup` export names; the page's `locale` source + exact Check-in JSX anchor for the access inputs; that removing `access_info` from the property PUT preserves concierge null-ing (T5 step 5 note).
