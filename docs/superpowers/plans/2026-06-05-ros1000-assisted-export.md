# ROS 1000 Assisted Export Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the broken SPID-incompatible ROS 1000 auto-submit with a per-booking downloadable tracciato file the host uploads manually; ROS no longer gates the access-code release.

**Architecture:** Extract the booking→`ComplianceBooking` load into a shared `loadComplianceBooking` (used by Alloggiati submit AND the new ROS export). Add a `GET …/ros1000-export` route that returns `generateAlloggiatiTxt(...)` as a file download, and a download button on the compliance panel. Delete the dead ROS SOAP client + its settings UI + its place in the gate.

**Tech Stack:** TypeScript, Next.js route handlers, Supabase admin client, Vitest, DS components.

**Spec:** `docs/superpowers/specs/2026-06-05-ros1000-assisted-export-design.md`

---

## File Structure

- `src/lib/compliance/booking-data.ts` — **create** — `loadComplianceBooking(bookingId, admin): Promise<ComplianceBooking>`.
- `src/lib/compliance/__tests__/booking-data.test.ts` — **create**.
- `src/lib/compliance/alloggiati-api.ts` — **modify** — `buildTxtForBooking`/`buildSchedineForBooking` use `loadComplianceBooking`.
- `src/app/api/manager/bookings/[id]/ros1000-export/route.ts` — **create** — GET file download.
- `src/app/api/manager/bookings/[id]/ros1000-export/__tests__/route.test.ts` — **create**.
- `src/components/manager/CompliancePanel.tsx` — **modify** — "Scarica file Ross1000" button.
- `src/lib/i18n/translations.ts` — **modify** — export button label + hint.
- `src/lib/compliance/ros1000-api.ts` — **delete**.
- `src/app/api/settings/ros1000/test/route.ts` — **delete**.
- `src/lib/checkin/compliance-gate.ts` — **modify** — drop `"ros1000"` from `Provider`/`requiredProviders`/`ProviderCreds`.
- `src/lib/checkin/release-access.ts` — **modify** — remove the ros1000 submit + select + type.
- `src/app/manager/settings/property/page.tsx` — **modify** — remove the ROS 1000 settings block.
- `CLAUDE.md` — **modify**.

---

## Task 1: Extract `loadComplianceBooking` (shared booking → ComplianceBooking)

**Files:** Create `src/lib/compliance/booking-data.ts` + test; modify `src/lib/compliance/alloggiati-api.ts`.

Read `alloggiati-api.ts` `buildTxtForBooking` fully first. It (a) fetches the booking + booking_guests, (b) maps them into a `ComplianceBooking` (`compBooking`), (c) returns `generateAlloggiatiTxt(compBooking).content`. Move (a)+(b) into `loadComplianceBooking` (returning the `ComplianceBooking`), keeping (c) in `buildTxtForBooking`. **Do NOT move any IT-born skip / needsManual logic** — that stays in the submit path (`submitAlloggiatiForBooking`/`buildSchedineForBooking`); `loadComplianceBooking` returns ALL guests as data.

- [ ] **Step 1: Write the failing test** `src/lib/compliance/__tests__/booking-data.test.ts`

```ts
import { describe, it, expect, vi } from "vitest";
import { loadComplianceBooking } from "../booking-data";

function admin(bookingRow: Record<string, unknown>) {
  return {
    from: () => ({ select: () => ({ eq: () => ({ single: () => Promise.resolve({ data: bookingRow, error: null }) }) }) }),
  } as never;
}

describe("loadComplianceBooking", () => {
  it("maps booking + booking_guests into a ComplianceBooking", async () => {
    const cb = await loadComplianceBooking("bk1", admin({
      booking_ref: "CS-1", check_in: "2026-07-01", check_out: "2026-07-03",
      guests: { email: "g@x.com" },
      rooms: { properties: { name: "P", address: "Via 1" } },
      booking_guests: [{
        id: "bg1", email: "g@x.com", first_name: "John", last_name: "Doe", full_name: "John Doe",
        sex: "M", birth_date: "1985-01-01", birth_place_country: "US", nationality: "US",
        residence_country: "US", doc_type: "passport", doc_number: "X1", doc_issuing_country: "US",
        is_minor: false, created_at: "2026-06-01",
      }],
    }));
    expect(cb.bookingRef).toBe("CS-1");
    expect(cb.checkIn).toBe("2026-07-01");
    expect(cb.nights).toBe(2);
    expect(cb.guests).toHaveLength(1);
    expect(cb.guests[0]).toMatchObject({ firstName: "John", lastName: "Doe", nationality: "US" });
  });

  it("throws when the booking is not found", async () => {
    const a = { from: () => ({ select: () => ({ eq: () => ({ single: () => Promise.resolve({ data: null, error: { message: "x" } }) }) }) }) } as never;
    await expect(loadComplianceBooking("bk1", a)).rejects.toThrow();
  });
});
```

- [ ] **Step 2: Run, confirm RED.** `npx vitest run src/lib/compliance/__tests__/booking-data.test.ts`

- [ ] **Step 3: Create `booking-data.ts`** by MOVING the fetch + ComplianceBooking mapping out of `alloggiati-api.ts`'s `buildTxtForBooking`:

```ts
import type { ComplianceBooking, ComplianceGuest } from "./types";
import type { SupabaseClient } from "@supabase/supabase-js";

/**
 * Load a booking + its booking_guests and map them into the ComplianceBooking
 * shape consumed by generateAlloggiatiTxt. Shared by the Alloggiati submit and
 * the ROS 1000 export. Returns ALL guests (no IT-born skip — that is a
 * submit-only concern handled by the caller).
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export async function loadComplianceBooking(bookingId: string, admin: SupabaseClient<any, any, any>): Promise<ComplianceBooking> {
  // …paste the booking fetch (the .from("bookings").select(`booking_ref, check_in, …, booking_guests(…)`).eq("id", bookingId).single())
  //   + the unwrap of rooms/properties/booker + the `guests` array typing
  //   + nights computation + sort + leadGuest + complianceGuests map + the
  //   `const compBooking: ComplianceBooking = {…}` — exactly as they exist
  //   today inside buildTxtForBooking, EXCLUDING any IT-born early-return.
  // return compBooking;
}
```
(Move the code verbatim; only drop any IT-born `return`/`throw` so this is a pure loader.)

Then in `alloggiati-api.ts`, replace the moved body so `buildTxtForBooking` becomes:
```ts
import { loadComplianceBooking } from "./booking-data";
// …
async function buildTxtForBooking(bookingId: string, admin: SupabaseClient<any, any, any>): Promise<Buffer> {
  const compBooking = await loadComplianceBooking(bookingId, admin);
  // IT-born guard stays here (submit-only): if any guest is IT-born, the caller
  // (submitAlloggiatiForBooking) already maps that to { needsManual:true } — if
  // that check currently lives inside buildTxtForBooking, KEEP it here, operating
  // on compBooking.guests, before generating the txt.
  return generateAlloggiatiTxt(compBooking).content;
}
```
(Preserve the existing IT-born / needsManual behaviour of the submit path exactly — only the data fetch+map moved.)

- [ ] **Step 4: Run tests** — `npx vitest run src/lib/compliance` → green (booking-data + the existing alloggiati-api tests, which still pass because buildTxtForBooking behaves the same). `npx tsc --noEmit` clean.

- [ ] **Step 5: Commit**

```bash
git add src/lib/compliance/booking-data.ts src/lib/compliance/__tests__/booking-data.test.ts src/lib/compliance/alloggiati-api.ts
git commit -m "refactor(compliance): extract loadComplianceBooking (shared) (#pilot)"
```

---

## Task 2: ROS 1000 export route

**Files:** Create `src/app/api/manager/bookings/[id]/ros1000-export/route.ts` + test.

- [ ] **Step 1: Write the failing test**

```ts
import { describe, it, expect, vi, beforeEach } from "vitest";
const requireAuth = vi.fn();
vi.mock("@/lib/supabase/auth-guard", () => ({ requireAuth: () => requireAuth() }));
const getOwned = vi.fn();
vi.mock("@/lib/supabase/get-property-id", () => ({ getOwnedPropertyIds: () => getOwned() }));
const loadBooking = vi.fn();
vi.mock("@/lib/compliance/booking-data", () => ({ loadComplianceBooking: () => loadBooking() }));
const genTxt = vi.fn();
vi.mock("@/lib/compliance/alloggiati", () => ({ generateAlloggiatiTxt: () => genTxt() }));
vi.mock("@/lib/supabase/admin", () => ({ createAdminClient: () => ({
  from: () => ({ select: () => ({ eq: () => ({ maybeSingle: () => Promise.resolve({ data: { rooms: { property_id: "p1" } } }) }) }) }),
}) }));
import { GET } from "../route";

function req() { return new Request("http://x") as never; }
const ctx = (id: string) => ({ params: Promise.resolve({ id }) }) as never;

beforeEach(() => { vi.clearAllMocks(); });

it("403 when caller does not own the booking's property", async () => {
  requireAuth.mockResolvedValue({ user: { id: "u1" }, error: null });
  getOwned.mockResolvedValue(["other"]);
  const res = await GET(req(), ctx("bk1"));
  expect(res.status).toBe(403);
});

it("422 when there are no complete guest records", async () => {
  requireAuth.mockResolvedValue({ user: { id: "u1" }, error: null });
  getOwned.mockResolvedValue(["p1"]);
  loadBooking.mockResolvedValue({ bookingRef: "CS-1", guests: [] });
  genTxt.mockReturnValue({ content: Buffer.from(""), errors: [{ guestName: "x", missingFields: ["docNumber"] }] });
  const res = await GET(req(), ctx("bk1"));
  expect(res.status).toBe(422);
});

it("200 returns the tracciato as a text/plain attachment", async () => {
  requireAuth.mockResolvedValue({ user: { id: "u1" }, error: null });
  getOwned.mockResolvedValue(["p1"]);
  loadBooking.mockResolvedValue({ bookingRef: "CS-1", guests: [{}] });
  genTxt.mockReturnValue({ content: Buffer.from("RECORD1\r\n"), errors: [] });
  const res = await GET(req(), ctx("bk1"));
  expect(res.status).toBe(200);
  expect(res.headers.get("content-type")).toContain("text/plain");
  expect(res.headers.get("content-disposition")).toContain("ross1000-CS-1.txt");
  expect(await res.text()).toContain("RECORD1");
});
```

- [ ] **Step 2: Run, confirm RED.** `npx vitest run "src/app/api/manager/bookings/[id]/ros1000-export"`

- [ ] **Step 3: Implement `route.ts`**

```ts
import { NextResponse } from "next/server";
import { requireAuth } from "@/lib/supabase/auth-guard";
import { getOwnedPropertyIds } from "@/lib/supabase/get-property-id";
import { createAdminClient } from "@/lib/supabase/admin";
import { loadComplianceBooking } from "@/lib/compliance/booking-data";
import { generateAlloggiatiTxt } from "@/lib/compliance/alloggiati";

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireAuth();
  if (auth.error) return auth.error;
  const { id } = await params;

  const admin = createAdminClient();
  const { data: booking } = await admin
    .from("bookings")
    .select("id, rooms!inner(property_id)")
    .eq("id", id)
    .maybeSingle();
  if (!booking) return NextResponse.json({ error: "Booking not found" }, { status: 404 });
  const roomRaw = (booking as { rooms: unknown }).rooms;
  const room = (Array.isArray(roomRaw) ? roomRaw[0] : roomRaw) as { property_id: string } | null;
  const propertyId = room?.property_id;
  if (!propertyId) return NextResponse.json({ error: "Property not found" }, { status: 404 });

  const owned = await getOwnedPropertyIds(auth.user.id);
  if (!owned.includes(propertyId)) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const compBooking = await loadComplianceBooking(id, admin);
  const { content, errors } = generateAlloggiatiTxt(compBooking);
  if (content.length === 0) {
    return NextResponse.json({ error: "No complete guest records", validation: errors }, { status: 422 });
  }
  return new NextResponse(content, {
    status: 200,
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Content-Disposition": `attachment; filename="ross1000-${compBooking.bookingRef}.txt"`,
    },
  });
}
```
(Confirm `generateAlloggiatiTxt` is exported from `@/lib/compliance/alloggiati` and returns `{ content: Buffer, errors }`. `new NextResponse(buffer, …)` streams the bytes.)

- [ ] **Step 4: Run, confirm GREEN (3 tests). `npx tsc --noEmit` + `npx eslint` on the route — clean.**

- [ ] **Step 5: Commit**

```bash
git add "src/app/api/manager/bookings/[id]/ros1000-export"
git commit -m "feat(api): ROS 1000 assisted export download (#pilot)"
```

---

## Task 3: Download button on the compliance panel

**Files:** Modify `src/components/manager/CompliancePanel.tsx` + `src/lib/i18n/translations.ts`.

- [ ] **Step 1: Add i18n keys** (match the existing `settings.*`/panel key style, all 4 locales):
```ts
"compliance.ros1000Export": { en: "Download ROS 1000 file", it: "Scarica file ROS 1000", de: "ROS-1000-Datei herunterladen", fr: "Télécharger le fichier ROS 1000" },
"compliance.ros1000ExportHint": { en: "Upload it to your region's portal (SPID login).", it: "Caricalo sul portale della tua regione (login SPID).", de: "In das Portal deiner Region hochladen (SPID-Login).", fr: "Téléversez-le sur le portail de votre région (connexion SPID)." },
```

- [ ] **Step 2: Add the button to `CompliancePanel`**

Add a secondary DS `Button` that links to / fetches the export. Simplest robust approach — an anchor styled as a button pointing at the endpoint (browser handles the download via Content-Disposition):
```tsx
<a href={`/api/manager/bookings/${bookingId}/ros1000-export`} download>
  <Button type="button" variant="outline" size="sm">{tt("compliance.ros1000Export")}</Button>
</a>
<p className="text-xs text-muted-foreground">{tt("compliance.ros1000ExportHint")}</p>
```
Place it in the panel near the other compliance actions (alongside "Prova invio" / the per-authority status). Use the panel's existing `tt`/locale + DS components only. (If the panel needs to react to a 422, keep it simple: the browser shows the JSON error; a nicer inline error is a follow-up.)

- [ ] **Step 3: Verify** — `npx tsc --noEmit` clean; `npx eslint src/components/manager/CompliancePanel.tsx src/lib/i18n/translations.ts` clean. Manual: the button appears on a booking detail and downloads `ross1000-<ref>.txt`.

- [ ] **Step 4: Commit**

```bash
git add src/components/manager/CompliancePanel.tsx src/lib/i18n/translations.ts
git commit -m "feat(manager): ROS 1000 file download button on compliance panel (#pilot)"
```

---

## Task 4: Remove the dead ROS auto-submit + gate inclusion

**Files:** Delete `src/lib/compliance/ros1000-api.ts` + `src/app/api/settings/ros1000/test/route.ts`; modify `src/lib/checkin/compliance-gate.ts` (+ test), `src/lib/checkin/release-access.ts` (+ test).

- [ ] **Step 1: compliance-gate — drop ros1000**

In `src/lib/checkin/compliance-gate.ts`: change `Provider` to just `"alloggiati_web"`; remove the `ros1000_*` fields from `ProviderCreds`; remove the `ros1000` line from `requiredProviders` (only the alloggiati line remains). Update `src/lib/checkin/__tests__/compliance-gate.test.ts`: delete the ros1000-only case + change the "both" case to expect `["alloggiati_web"]` (or remove it). Run the test → green.

- [ ] **Step 2: release-access — remove the ros1000 submit**

In `src/lib/checkin/release-access.ts`:
- Remove `import { submitRos1000ForBooking } …` (line ~17) and the `submitRos1000Async` helper if present.
- Remove `ros1000_ws_user, ros1000_ws_password, ros1000_structure_code` from the booking-fetch select (line ~64) and from the property type (lines ~103-105).
- Remove the `if (providers.includes("ros1000")) { … submitRos1000ForBooking … }` block (lines ~134-138).
- The release-access tests' `baseBooking` already sets `ros1000_* = null`; remove those fields from the fixture too (optional) — confirm the tests still pass (`npx vitest run src/lib/checkin/__tests__/release-access.test.ts`).

- [ ] **Step 3: Delete the dead files**

```bash
git rm src/lib/compliance/ros1000-api.ts src/app/api/settings/ros1000/test/route.ts
```
Grep for any remaining importer: `grep -rn "ros1000-api\|settings/ros1000/test\|submitRos1000\|testRos1000" src/` → must be empty (except the deleted files). Fix any dangling reference.

- [ ] **Step 4: Verify** — `npx tsc --noEmit` clean; `npx vitest run` full suite green.

- [ ] **Step 5: Commit**

```bash
git add -A
git commit -m "chore(compliance): remove dead ROS 1000 SOAP auto-submit + gate (#pilot)"
```

---

## Task 5: Remove the ROS 1000 settings section

**Files:** Modify `src/app/manager/settings/property/page.tsx`.

- [ ] **Step 1: Remove state + load + save**

Remove: `ros1000User`, `ros1000Password`, `ros1000StructureCode`, `ros1000TestStatus` state (lines ~151-154); the `setRos1000*` loads (lines ~274-275); the `ros1000_ws_user`/`ros1000_ws_password`/`ros1000_structure_code` lines in the save payload (lines ~432-434); and any ros1000 entries in the dirty snapshot if present.

- [ ] **Step 2: Remove the UI block**

Delete the `{/* ══════ ROS 1000 (Tuscany) ══════ */}` JSX section (starts ~line 1339) — the inputs + the "Verifica connessione" button + its handler (the one POSTing to `/api/settings/ros1000/test`). If that handler is a named function, remove it too.

- [ ] **Step 3: Verify** — `npx tsc --noEmit` clean; `npx eslint src/app/manager/settings/property/page.tsx` clean (no unused vars left from the removal); `npx vitest run` green.

- [ ] **Step 4: Commit**

```bash
git add src/app/manager/settings/property/page.tsx
git commit -m "chore(settings): remove dead ROS 1000 credentials section (#pilot)"
```

---

## Task 6: Full verification + docs

- [ ] **Step 1: Full suite + typecheck + lint**

Run: `npx vitest run && npx tsc --noEmit && npx eslint src/lib/compliance src/lib/checkin "src/app/api/manager/bookings/[id]/ros1000-export" src/components/manager/CompliancePanel.tsx`
Expected: all green.

- [ ] **Step 2: Docs**

CLAUDE.md: note ROS 1000 auto-submit removed (SPID-only, not server-automatable); replaced by a per-booking `GET /api/manager/bookings/[id]/ros1000-export` tracciato download (host uploads to their region's portal after SPID); `requiredProviders` now gates only Alloggiati; the `ros1000_*` columns are deprecated (kept, not dropped). Update `docs/architecture.html` to drop the ros1000 submit / settings-test endpoints and add the export route.

- [ ] **Step 3: Commit**

```bash
git add CLAUDE.md docs/architecture.html
git commit -m "docs: ROS 1000 assisted export (#pilot)"
```

---

## Self-Review notes (author)

- **Spec coverage:** shared loader → T1; export route → T2; download button → T3; remove dead client + gate → T4; remove settings section → T5; suite/docs → T6. All covered.
- **Type consistency:** `loadComplianceBooking(bookingId, admin): Promise<ComplianceBooking>` defined T1, consumed by alloggiati-api (T1) + the export route (T2). `Provider` loses `"ros1000"` (T4) — verify no other consumer of `Provider`/`requiredProviders` breaks (the compliance GET route uses `requiredProviders` for `pending` — its test's property mock + the `ros1000` row handling stay valid since requiredProviders simply never returns ros1000 now; no code references a `"ros1000"` Provider literal after T4 — grep to confirm).
- **Verify-at-exec flags:** the exact span of buildTxtForBooking to move into loadComplianceBooking + where the IT-born guard currently sits (keep it in the submit path); `generateAlloggiatiTxt` import path + return shape; the CompliancePanel anchor-download behaviour; the settings ROS JSX block boundaries.
- **Safety:** export is read-only (no submission, no external call); ROS removal only deletes a non-functional path; Alloggiati untouched.
