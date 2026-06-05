# Compliance Mode (Auto vs Manual Questura Registration) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Give hosts an explicit per-property choice between automatic Alloggiati Web submission (gates the access-code release) and manual Questura registration (code releases on document completeness; assisted tracciato download).

**Architecture:** New `properties.compliance_mode` column (`'auto' | 'manual'`, backfilled to preserve today's implicit credentials-based behaviour). `requiredProviders()` returns `[]` in manual mode, which transparently disables the gate in `releaseAccessCodeIfReady` and the `pending` flag in the compliance GET route. Settings UI adds a RadioGroup in the existing Alloggiati card; CompliancePanel shows a manual-mode line with the existing tracciato download relabeled for Alloggiati.

**Tech Stack:** Next.js App Router, Supabase (Postgres), Zod, vitest, i18n via `src/lib/i18n/translations.ts` (flat keys, EN/IT/DE/FR).

**Spec:** `docs/superpowers/specs/2026-06-05-compliance-mode-design.md`

**Deviation from spec (discovered during planning):** Spec §4 calls for a new `GET .../alloggiati-export` endpoint reusing `generateAlloggiatiTxt`. Not needed: `GET /api/manager/bookings/[id]/ros1000-export` already returns exactly that tracciato (its doc comment says it can be uploaded directly to Alloggiati Web). We reuse it with an optional `?label=alloggiati` query param that only changes the download filename. (A separate `alloggiati-export` route also exists but returns a CSV for form copy-paste — leave it untouched.)

**Conventions to respect:**
- Manager-facing strings in settings pages go through `t()` (translations.ts). `CompliancePanel.tsx` is hardcoded Italian today — follow that existing convention inside the panel (do not introduce a half-translated component).
- DS components only (`src/components/ui/*`), no arbitrary Tailwind values, no `!` modifiers.
- Commit after every task. Push at the end of Task 1 (migration is backward-compatible) and after the final task.

---

### Task 1: Migration 098 + database types

**Files:**
- Create: `supabase/migrations/098_properties_compliance_mode.sql`
- Modify: `src/lib/supabase/database.types.ts` (properties Row/Insert/Update)

- [ ] **Step 1: Write the migration**

```sql
-- 098_properties_compliance_mode.sql
-- Explicit host choice for Questura registration (Alloggiati Web):
--   'auto'   → Bedly submits the schedina before releasing the access code (hard gate)
--   'manual' → host registers guests themselves on the portal; the code releases
--              on document completeness alone (assisted tracciato download in UI)
-- Backfill preserves today's implicit behaviour exactly: properties with
-- complete Alloggiati credentials were gated → 'auto'; everyone else → 'manual'.
ALTER TABLE properties ADD COLUMN IF NOT EXISTS compliance_mode text NOT NULL DEFAULT 'manual'
  CHECK (compliance_mode IN ('auto', 'manual'));

UPDATE properties SET compliance_mode = 'auto'
  WHERE alloggiati_ws_user IS NOT NULL
    AND alloggiati_ws_password IS NOT NULL
    AND alloggiati_ws_key IS NOT NULL;
```

- [ ] **Step 2: Add the column to database.types.ts**

In `src/lib/supabase/database.types.ts`, find the `properties` table types (search for `alloggiati_ws_user`). Add as a sibling of the alloggiati fields, in each of the three blocks:

```ts
// in properties Row:
compliance_mode: string
// in properties Insert:
compliance_mode?: string
// in properties Update:
compliance_mode?: string
```

- [ ] **Step 3: Typecheck**

Run: `pnpm tsc --noEmit`
Expected: no new errors.

- [ ] **Step 4: Commit**

```bash
git add supabase/migrations/098_properties_compliance_mode.sql src/lib/supabase/database.types.ts
git commit -m "feat(compliance): migration 098 — properties.compliance_mode (auto/manual)"
```

- [ ] **Step 5: Apply migration to STAGING Supabase (project ref `agtahelcbqaqhwaqqius`)**

Run the SQL from Step 1 against staging (Supabase MCP `execute_sql`/`apply_migration`, or ask Giuseppe). This is safe before any code ships: old code never references the column. **Do not apply to production yet** — that happens at promote time (see final task notes).

Then push: `git push origin main`

---

### Task 2: `requiredProviders` honours compliance_mode (TDD)

**Files:**
- Modify: `src/lib/checkin/compliance-gate.ts`
- Test: `src/lib/checkin/__tests__/compliance-gate.test.ts`

- [ ] **Step 1: Write the failing tests**

Append to `src/lib/checkin/__tests__/compliance-gate.test.ts` (import `hasCompleteAlloggiatiCreds` alongside `requiredProviders`):

```ts
import { requiredProviders, hasCompleteAlloggiatiCreds } from "../compliance-gate";

describe("requiredProviders — compliance_mode", () => {
  const fullCreds = { alloggiati_ws_user: "u", alloggiati_ws_password: "p", alloggiati_ws_key: "k" };

  it("returns [] in manual mode even with complete credentials", () => {
    expect(requiredProviders({ ...fullCreds, compliance_mode: "manual" })).toEqual([]);
  });
  it("gates in auto mode with complete credentials", () => {
    expect(requiredProviders({ ...fullCreds, compliance_mode: "auto" })).toEqual(["alloggiati_web"]);
  });
  it("back-compat: undefined mode behaves as before (credentials-driven)", () => {
    expect(requiredProviders(fullCreds)).toEqual(["alloggiati_web"]);
    expect(requiredProviders({ compliance_mode: undefined })).toEqual([]);
  });
});

describe("hasCompleteAlloggiatiCreds", () => {
  it("requires user, password AND ws_key", () => {
    expect(hasCompleteAlloggiatiCreds({})).toBe(false);
    expect(hasCompleteAlloggiatiCreds({ alloggiati_ws_user: "u", alloggiati_ws_password: "p" })).toBe(false);
    expect(hasCompleteAlloggiatiCreds({ alloggiati_ws_user: "u", alloggiati_ws_password: "p", alloggiati_ws_key: "k" })).toBe(true);
  });
});
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `pnpm vitest run src/lib/checkin/__tests__/compliance-gate.test.ts`
Expected: FAIL — `hasCompleteAlloggiatiCreds` is not exported; manual-mode case returns `["alloggiati_web"]`.

- [ ] **Step 3: Implement**

In `src/lib/checkin/compliance-gate.ts`, extend `ProviderCreds` and split out the creds check:

```ts
export interface ProviderCreds {
  alloggiati_ws_user?: string | null;
  alloggiati_ws_password?: string | null;
  alloggiati_ws_key?: string | null;
  /** 'auto' | 'manual' — migration 098. Manual mode disables all gating providers. */
  compliance_mode?: string | null;
}

/** True when all three Alloggiati Web credentials are set (precondition for auto mode). */
export function hasCompleteAlloggiatiCreds(p: ProviderCreds): boolean {
  return Boolean(p.alloggiati_ws_user && p.alloggiati_ws_password && p.alloggiati_ws_key);
}

export function requiredProviders(p: ProviderCreds): Provider[] {
  // Host chose manual Questura registration — nothing gates the release.
  if (p.compliance_mode === "manual") return [];
  const out: Provider[] = [];
  if (hasCompleteAlloggiatiCreds(p)) out.push("alloggiati_web");
  return out;
}
```

Keep the existing doc comment on `requiredProviders` and extend it with one line about manual mode.

- [ ] **Step 4: Run tests to verify they pass**

Run: `pnpm vitest run src/lib/checkin/__tests__/compliance-gate.test.ts`
Expected: PASS (all old + new cases — old tests pass unchanged because `compliance_mode` is undefined there).

- [ ] **Step 5: Commit**

```bash
git add src/lib/checkin/compliance-gate.ts src/lib/checkin/__tests__/compliance-gate.test.ts
git commit -m "feat(compliance): requiredProviders honours compliance_mode (manual disables gate)"
```

---

### Task 3: `releaseAccessCodeIfReady` reads compliance_mode (TDD)

**Files:**
- Modify: `src/lib/checkin/release-access.ts:60-101`
- Test: `src/lib/checkin/__tests__/release-access.test.ts`

- [ ] **Step 1: Write the failing test**

Append to the `describe` block in `src/lib/checkin/__tests__/release-access.test.ts`:

```ts
  it("skips the gate and releases when compliance_mode is manual (creds present)", async () => {
    const b = structuredClone(baseBooking);
    (b.rooms.properties as Record<string, unknown>).compliance_mode = "manual";
    const admin = makeAdmin(b);
    const r = await releaseAccessCodeIfReady("bk1", admin as never);
    expect(r.released).toBe(true);
    expect(submitAlloggiati).not.toHaveBeenCalled();
    expect(alertHost).not.toHaveBeenCalled();
  });
```

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm vitest run src/lib/checkin/__tests__/release-access.test.ts`
Expected: the new test FAILS — `submitAlloggiati` IS called (mocked booking still carries full creds and the select/cast doesn't yet pass `compliance_mode`). Note: it fails on the `not.toHaveBeenCalled()` assertion, because `requiredProviders` from Task 2 never sees the field.

Wait — the mock returns the whole booking object, so `property.compliance_mode` WILL be visible to `requiredProviders` once the cast includes it. The failure before Step 3 comes from the property cast type stripping nothing at runtime; if the test passes already, that proves Task 2 wiring suffices at runtime — still complete Step 3 so the **real** Supabase select fetches the column (the mock bypasses the select string). Step 3 is required regardless of this test's pre-state; verify the test is green after Step 3.

- [ ] **Step 3: Implement — fetch and thread the column**

In `src/lib/checkin/release-access.ts`:

a) Add `compliance_mode` to the select (line ~60):

```ts
        properties!inner(
          id, name, checkin_type, access_info,
          alloggiati_ws_user, alloggiati_ws_password, alloggiati_ws_key,
          compliance_mode
        )
```

b) Add it to the property cast (line ~93):

```ts
  const property = (Array.isArray(propertyRaw) ? propertyRaw[0] : propertyRaw) as {
    id: string;
    name: string;
    checkin_type: string | null;
    access_info: { code?: string; instructions?: string; photos?: string[] } | null;
    alloggiati_ws_user: string | null;
    alloggiati_ws_password: string | null;
    alloggiati_ws_key: string | null;
    compliance_mode: string | null;
  } | null;
```

No other change — `requiredProviders(property)` (line 119) now receives the field.

- [ ] **Step 4: Run tests to verify they pass**

Run: `pnpm vitest run src/lib/checkin/__tests__/release-access.test.ts`
Expected: PASS (4 tests).

- [ ] **Step 5: Commit**

```bash
git add src/lib/checkin/release-access.ts src/lib/checkin/__tests__/release-access.test.ts
git commit -m "feat(compliance): release gate respects compliance_mode=manual"
```

---

### Task 4: Compliance GET route returns compliance_mode

**Files:**
- Modify: `src/app/api/manager/bookings/[id]/compliance/route.ts`
- Test: `src/app/api/manager/bookings/[id]/compliance/__tests__/route.test.ts`

- [ ] **Step 1: Read the existing route test** (`src/app/api/manager/bookings/[id]/compliance/__tests__/route.test.ts`) to learn its mock shape before editing.

- [ ] **Step 2: Extend the failing test**

Add to the route test (adapting to its existing mock harness — the booking mock's `properties` object gains `compliance_mode`):

```ts
  it("returns compliance_mode and pending=false for manual-mode properties", async () => {
    // arrange: property mock with full creds + compliance_mode: "manual",
    // no successful submissions
    // act: GET
    // assert:
    //   body.compliance_mode === "manual"
    //   body.pending === false   // requiredProviders returns [] in manual mode
  });
```

Write the real arrange/act using the harness found in Step 1 — the comment block above states the required assertions; do not leave it as a comment-only test.

- [ ] **Step 3: Run test to verify it fails**

Run: `pnpm vitest run "src/app/api/manager/bookings/[id]/compliance/__tests__/route.test.ts"`
Expected: FAIL — `compliance_mode` undefined in response.

- [ ] **Step 4: Implement**

In `src/app/api/manager/bookings/[id]/compliance/route.ts`:

a) Add `compliance_mode` to the select string (line ~32):

```ts
      "id, rooms!inner(property_id, properties!inner(alloggiati_ws_user, alloggiati_ws_password, alloggiati_ws_key, compliance_mode, ros1000_ws_user, ros1000_ws_password, ros1000_structure_code))",
```

b) Add `compliance_mode?: string | null;` to the `properties` object type in the `room` cast (line ~44-51).

c) Return it (line ~81):

```ts
  return NextResponse.json({
    submissions,
    pending,
    compliance_mode: (property as { compliance_mode?: string | null }).compliance_mode ?? "manual",
  });
```

(`pending` is automatically false in manual mode via Task 2 — no extra logic.)

- [ ] **Step 5: Run tests to verify they pass**

Run: `pnpm vitest run "src/app/api/manager/bookings/[id]/compliance/__tests__/route.test.ts"`
Expected: PASS (existing tests may need their mock `properties` extended with `compliance_mode: "auto"` to keep prior assertions — that is an acceptable test-fixture update, not a behaviour change).

- [ ] **Step 6: Commit**

```bash
git add "src/app/api/manager/bookings/[id]/compliance/"
git commit -m "feat(compliance): GET compliance returns compliance_mode; pending=false in manual mode"
```

---

### Task 5: Property PUT accepts compliance_mode with auto-requires-creds guard

**Files:**
- Modify: `src/lib/validations.ts:167-169` (area)
- Modify: `src/app/api/property/route.ts:89-110` (area)

- [ ] **Step 1: Add the Zod field**

In `src/lib/validations.ts`, next to the alloggiati fields (line ~169):

```ts
  compliance_mode: z.enum(["auto", "manual"]).optional(),
```

- [ ] **Step 2: Handle it in the PUT with the guard**

In `src/app/api/property/route.ts`, import the helper at the top:

```ts
import { hasCompleteAlloggiatiCreds } from "@/lib/checkin/compliance-gate";
```

After the `alloggiati_ws_key` block (line ~97), add:

```ts
    // Migration 098 — Questura registration mode. 'auto' is only valid when
    // the effective (incoming ∪ stored) Alloggiati credentials are complete:
    // the gate would otherwise silently never fire.
    if ("compliance_mode" in parsed.data && parsed.data.compliance_mode) {
      if (parsed.data.compliance_mode === "auto") {
        const { data: current } = await supabase
          .from("properties")
          .select("alloggiati_ws_user, alloggiati_ws_password, alloggiati_ws_key")
          .eq("id", propertyId)
          .single();
        const effective = {
          alloggiati_ws_user: "alloggiati_ws_user" in parsed.data
            ? parsed.data.alloggiati_ws_user
            : current?.alloggiati_ws_user,
          // password is never echoed to the client; an empty incoming value means "keep existing"
          alloggiati_ws_password: parsed.data.alloggiati_ws_password || current?.alloggiati_ws_password,
          alloggiati_ws_key: "alloggiati_ws_key" in parsed.data
            ? parsed.data.alloggiati_ws_key
            : current?.alloggiati_ws_key,
        };
        if (!hasCompleteAlloggiatiCreds(effective)) {
          return NextResponse.json(
            { error: "Alloggiati Web credentials (username, password, WS key) are required for automatic registration" },
            { status: 400 },
          );
        }
      }
      updatePayload.compliance_mode = parsed.data.compliance_mode;
    }
```

- [ ] **Step 3: Typecheck + full checkin test suite**

Run: `pnpm tsc --noEmit && pnpm vitest run src/lib/checkin`
Expected: clean.

- [ ] **Step 4: Commit**

```bash
git add src/lib/validations.ts src/app/api/property/route.ts
git commit -m "feat(compliance): property PUT accepts compliance_mode, auto requires complete creds"
```

---

### Task 6: Settings UI — mode selector + disclaimer + i18n

**Files:**
- Modify: `src/app/manager/settings/property/page.tsx` (state ~line 146, load ~line 259, snapshot ~line 338, save payload ~line 416, Alloggiati card ~line 1304)
- Modify: `src/lib/i18n/translations.ts` (after `alloggiati.*` keys, ~line 631)

- [ ] **Step 1: Add i18n keys**

In `src/lib/i18n/translations.ts`, after the existing `alloggiati.*` block:

```ts
  "alloggiati.modeTitle":      { en: "Police registration", it: "Registrazione in Questura", de: "Polizei-Registrierung", fr: "Enregistrement Police" },
  "alloggiati.modeAuto":       { en: "Automatic", it: "Automatica", de: "Automatisch", fr: "Automatique" },
  "alloggiati.modeAutoDesc":   { en: "Bedly submits the guest schedule to the Questura before releasing the access code", it: "Bedly invia la schedina alla Questura prima di rilasciare il codice d'accesso", de: "Bedly übermittelt die Gästemeldung an die Questura, bevor der Zugangscode freigegeben wird", fr: "Bedly soumet la fiche client à la Questura avant de communiquer le code d'accès" },
  "alloggiati.modeAutoHint":   { en: "Enter your Alloggiati Web credentials above to enable", it: "Inserisci le credenziali Alloggiati Web qui sopra per attivarla", de: "Geben Sie oben Ihre Alloggiati-Web-Zugangsdaten ein, um dies zu aktivieren", fr: "Saisissez vos identifiants Alloggiati Web ci-dessus pour l'activer" },
  "alloggiati.modeManual":     { en: "Manual", it: "Manuale", de: "Manuell", fr: "Manuel" },
  "alloggiati.modeManualDesc": { en: "You download the schedule file and upload it to the Alloggiati portal yourself", it: "Scarichi il file della schedina e lo carichi tu sul portale Alloggiati", de: "Sie laden die Meldedatei herunter und laden sie selbst im Alloggiati-Portal hoch", fr: "Vous téléchargez le fichier de la fiche et le déposez vous-même sur le portail Alloggiati" },
  "alloggiati.modeDisclaimer": { en: "Registering guests with the Questura is a legal obligation (art. 109 TULPS) within 24 hours of arrival, regardless of the chosen mode.", it: "La registrazione degli ospiti in Questura è un obbligo di legge (art. 109 TULPS) entro 24 ore dall'arrivo, indipendentemente dalla modalità scelta.", de: "Die Registrierung der Gäste bei der Questura ist eine gesetzliche Pflicht (Art. 109 TULPS) innerhalb von 24 Stunden nach Ankunft, unabhängig vom gewählten Modus.", fr: "L'enregistrement des clients auprès de la Questura est une obligation légale (art. 109 TULPS) dans les 24 heures suivant l'arrivée, quel que soit le mode choisi." },
```

Diacritics check (per session-8 lesson): verify `übermittelt`, `Gästemeldung`, `gesetzliche`, `soumet`, `déposez`, `légale` render correctly in the saved file.

- [ ] **Step 2: Wire state in the page**

In `src/app/manager/settings/property/page.tsx`:

a) State (after `alloggiatiTestError`, ~line 146):

```ts
  // Migration 098 — Questura registration mode (auto = gate on submission)
  const [complianceMode, setComplianceMode] = useState<"auto" | "manual">("manual");
```

b) Load (next to the other alloggiati setters, ~line 261):

```ts
          setComplianceMode((((data as Record<string, unknown>).compliance_mode as string) === "auto") ? "auto" : "manual");
```

c) Dirty snapshot (~line 338-346): add `complianceMode,` to the `currentSnapshot` object AND to its dependency array.

d) Save payload (after `alloggiati_ws_key`, ~line 416):

```ts
          compliance_mode: complianceMode,
```

e) Import `RadioGroup, RadioGroupItem` from `@/components/ui/radio-group` (check it isn't already imported).

- [ ] **Step 3: Render the selector**

In the Alloggiati card, after the test-connection `<div className="flex items-center gap-3 flex-wrap">…</div>` block (~line 1304) and before the `alloggiatiSubmittedAt` block, insert:

```tsx
            {/* Migration 098 — Questura registration mode (auto vs manual) */}
            <div className="space-y-3 border-t border-border pt-4">
              <Label>{t("alloggiati.modeTitle")}</Label>
              <RadioGroup
                value={complianceMode}
                onValueChange={(v) => setComplianceMode(v === "auto" ? "auto" : "manual")}
              >
                <div className="flex items-start gap-3">
                  <RadioGroupItem
                    value="auto"
                    id="compliance-auto"
                    disabled={!alloggiatiUser || !alloggiatiWsKey}
                    className="mt-1"
                  />
                  <div className="space-y-1">
                    <Label htmlFor="compliance-auto" className="font-medium">{t("alloggiati.modeAuto")}</Label>
                    <p className="text-xs text-muted-foreground">{t("alloggiati.modeAutoDesc")}</p>
                    {(!alloggiatiUser || !alloggiatiWsKey) && (
                      <p className="text-xs text-muted-foreground italic">{t("alloggiati.modeAutoHint")}</p>
                    )}
                  </div>
                </div>
                <div className="flex items-start gap-3">
                  <RadioGroupItem value="manual" id="compliance-manual" className="mt-1" />
                  <div className="space-y-1">
                    <Label htmlFor="compliance-manual" className="font-medium">{t("alloggiati.modeManual")}</Label>
                    <p className="text-xs text-muted-foreground">{t("alloggiati.modeManualDesc")}</p>
                  </div>
                </div>
              </RadioGroup>
              <p className="text-xs text-muted-foreground">{t("alloggiati.modeDisclaimer")}</p>
            </div>
```

Notes: the client-side disable checks user+wsKey only (password is never echoed back — server guard from Task 5 is authoritative). DS check: only token classes (`border-border`, `text-muted-foreground`), no arbitrary values.

- [ ] **Step 4: Verify locally**

Run: `pnpm dev` → open `http://localhost:3000/manager/settings/property` → Alloggiati Web card:
- Selector renders, "Automatica" disabled when username/WS-key empty, hint visible.
- Pick "Manuale" → StickySaveBar appears (dirty) → Save → reload → selection persisted.
- Switch all 4 languages from Settings → Account and spot-check the new strings.

- [ ] **Step 5: Lint + typecheck + commit**

```bash
pnpm lint && pnpm tsc --noEmit
git add src/app/manager/settings/property/page.tsx src/lib/i18n/translations.ts
git commit -m "feat(compliance): settings UI — Questura registration mode selector + legal disclaimer"
```

---

### Task 7: CompliancePanel manual-mode rendering + export filename

**Files:**
- Modify: `src/components/manager/CompliancePanel.tsx`
- Modify: `src/app/api/manager/bookings/[id]/ros1000-export/route.ts:20-70`

- [ ] **Step 1: Filename label on the export route**

In `ros1000-export/route.ts`, rename the unused `_request` param to `request` and derive the filename prefix:

```ts
export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
```

and before the final `return`:

```ts
  // ?label=alloggiati → same tracciato, Alloggiati-labelled filename (manual compliance mode)
  const label = new URL(request.url).searchParams.get("label") === "alloggiati" ? "alloggiati" : "ross1000";
```

then use it:

```ts
      "Content-Disposition": `attachment; filename="${label}-${compBooking.bookingRef}.txt"`,
```

- [ ] **Step 2: Panel reads compliance_mode**

In `CompliancePanel.tsx`:

a) Extend the response interface:

```ts
interface ComplianceResponse {
  submissions: ComplianceSubmission[];
  pending: boolean;
  compliance_mode?: "auto" | "manual";
}
```

b) Add state + set it in `fetchCompliance`:

```ts
  const [complianceMode, setComplianceMode] = useState<"auto" | "manual">("auto");
```

```ts
        setSubmissions(json.submissions);
        setPending(json.pending ?? false);
        setComplianceMode(json.compliance_mode === "manual" ? "manual" : "auto");
```

(also in the two failure branches leave mode untouched — default "auto" keeps prior rendering).

c) In the JSX, immediately before the existing ROS-download `<div className="flex flex-col gap-1 pt-1">`, add the manual-mode block (hardcoded Italian — matches the rest of this component):

```tsx
          {complianceMode === "manual" && (
            <div className="flex flex-col gap-1 pt-1">
              <p className="text-xs text-muted-foreground">
                Registrazione in Questura: <span className="font-medium text-foreground">manuale</span> — Bedly non invia automaticamente.
              </p>
              <Button variant="outline" size="sm" className="w-fit" asChild>
                <a
                  href={`/api/manager/bookings/${encodeURIComponent(bookingId)}/ros1000-export?label=alloggiati`}
                  download
                >
                  Scarica file Alloggiati (.txt)
                </a>
              </Button>
              <span className="text-xs text-muted-foreground">
                Caricalo sul portale Alloggiati Web. Stesso tracciato del file ROS 1000.
              </span>
            </div>
          )}
```

The "Rilascia manualmente" override button needs no change: in manual mode `pending` is always false (Task 4), so it never renders.

- [ ] **Step 3: Verify locally**

`pnpm dev` → set a property to manual mode (Task 6 UI) → open a booking detail with guests → CompliancePanel shows the manual line + "Scarica file Alloggiati (.txt)"; download works and the filename starts with `alloggiati-`. Flip the property back to auto → manual block disappears.

- [ ] **Step 4: Lint + typecheck + commit**

```bash
pnpm lint && pnpm tsc --noEmit
git add src/components/manager/CompliancePanel.tsx "src/app/api/manager/bookings/[id]/ros1000-export/route.ts"
git commit -m "feat(compliance): CompliancePanel manual-mode state + Alloggiati-labelled tracciato download"
```

---

### Task 8: Full verification + ship

- [ ] **Step 1: Full test suite + lint + typecheck**

Run: `pnpm vitest run && pnpm lint && pnpm tsc --noEmit`
Expected: all green. Fix anything that isn't before proceeding.

- [ ] **Step 2: Local E2E sanity (pnpm dev)**

1. Property with creds + mode **auto** → booking release path still requires submission (unchanged behaviour; reuse an existing staging-style test booking).
2. Same property switched to **manual** → completing guest docs releases the code without any `compliance_submissions` row; host email arrives.
3. Settings: selecting auto without creds is impossible client-side; a forged PUT with `compliance_mode: "auto"` and no creds returns 400 (test with curl while logged in, or trust Task 5 guard + unit coverage).

- [ ] **Step 3: Push to staging**

```bash
git push origin main
```

- [ ] **Step 4: Update CLAUDE.md session notes**

Add a bullet under the current session section describing compliance_mode (migration 098, gate change, UI, panel). Commit + push.

**Promote-time reminder (NOT part of this plan's execution):** apply migration 098 to production Supabase (`ffprvxvsjvaswwmzeizx`) BEFORE promoting `main → production`, since `releaseAccessCodeIfReady` selects the new column.

---

## Self-review

- **Spec coverage:** §1 data model → Task 1; §2 gate logic → Tasks 2-3; §3 settings UI + disclaimer → Task 6; §4 assisted export → Task 7 (reuses existing endpoint — deviation documented in header); §5 edge cases → auto→manual covered by gate logic (no code needed: cron retry simply finds `requiredProviders=[]`), manual→auto future-only by construction, override endpoint untouched; §6 testing → Tasks 2-5 + Task 8.
- **Placeholder scan:** Task 4 Step 2 deliberately defers exact mock code to the harness read in Step 1, with assertions specified — acceptable, flagged inline.
- **Type consistency:** `hasCompleteAlloggiatiCreds` defined in Task 2, used in Task 5; `compliance_mode` string shape consistent (`"auto" | "manual"`, DB `text` + CHECK).
