# Check-in Instruction Photos Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Let a host attach up to 3 photos to check-in instructions, shown in the access-release email and the guest portal, per-apartment where access codes are per-apartment.

**Architecture:** Extend the existing `access_info` object (`{code, instructions}` → `{code, instructions, photos[]}`) and its single-writer endpoint; add a dedicated guest-safe (no-SVG) photo upload endpoint; render photos in the `access_info_release` email + the stay portal. Reuses the public `room-photos` storage bucket. No migration (JSONB).

**Tech Stack:** Next.js App Router (route handlers + client component), TypeScript, Supabase Storage + admin client, Vitest, DS components.

**Spec:** `docs/superpowers/specs/2026-06-04-checkin-instruction-photos-design.md`

**Prereq:** builds on the per-unit access codes feature (already merged to main): `AccessInfo`/`buildAccessWrite`/`inferAccessMode` in `src/lib/checkin/access-codes.ts`, endpoint `POST /api/manager/property-access-codes`, `AccessCodesSection`, settings wiring.

---

## File Structure

- `src/lib/checkin/access-codes.ts` — **modify** — add `photos` to `AccessInfo`/`UnitInput`/`normalize`/`inferAccessMode`/`buildAccessWrite`.
- `src/lib/checkin/__tests__/access-codes.test.ts` — **modify** — photo cases + fix existing cases for the new field.
- `src/app/api/manager/checkin-photo/route.ts` — **create** — guest-safe photo upload (no SVG), ownership-checked.
- `src/app/api/manager/checkin-photo/__tests__/route.test.ts` — **create**.
- `src/app/api/manager/property-access-codes/route.ts` — **modify** — accept `photos` in Zod schema.
- `src/app/api/manager/property-access-codes/__tests__/route.test.ts` — **modify** — assert photos persisted.
- `src/components/manager/AccessCodesSection.tsx` — **modify** — photo uploader per scope.
- `src/app/manager/settings/property/page.tsx` — **modify** — photos in state, dirty snapshot + baseline, POST payload.
- `src/lib/notifications/types.ts` — **modify** — `accessPhotos?: string[]`.
- `src/lib/notifications/templates.ts` — **modify** — render photos + portal link in `access_info_release`.
- `src/lib/checkin/release-access.ts` — **modify** — pass `accessPhotos`.
- `src/app/stay/[bookingId]/page.tsx` — **modify** — portal gallery.

---

## Task 1: Add `photos` to the access-codes logic

**Files:** Modify `src/lib/checkin/access-codes.ts` + `src/lib/checkin/__tests__/access-codes.test.ts`.

- [ ] **Step 1: Extend the existing tests (add photo cases + fix shape)**

In `access-codes.test.ts`, the `room()` helper and `units` now carry photos. Add/adjust:
```ts
const room = (id: string, code?: string, photos: string[] = []) => ({
  id,
  access_info: code || photos.length ? { code: code ?? "", instructions: "", photos } : null,
});
```
Add these test cases (keep the existing inferAccessMode/buildAccessWrite tests, updating their `units`/expectations to include `photos`):
```ts
it("inferAccessMode: per_unit when a room has only photos (no code)", () => {
  expect(inferAccessMode(null, [room("r1", undefined, ["https://x/p.jpg"])])).toBe("per_unit");
});

it("buildAccessWrite per_unit keeps a room's photos even with empty code", () => {
  const w = buildAccessWrite("per_unit", { code: "", instructions: "", photos: [] }, [
    { roomId: "r1", code: "", instructions: "", photos: ["https://x/p.jpg"] },
  ]);
  expect(w.roomUpdates[0].accessInfo).toEqual({ code: "", instructions: "", photos: ["https://x/p.jpg"] });
});

it("buildAccessWrite shared writes property photos + clears rooms", () => {
  const w = buildAccessWrite("shared", { code: "", instructions: "", photos: ["https://x/a.jpg"] }, [
    { roomId: "r1", code: "", instructions: "", photos: [] },
  ]);
  expect(w.propertyAccessInfo).toEqual({ code: "", instructions: "", photos: ["https://x/a.jpg"] });
  expect(w.roomUpdates).toEqual([{ roomId: "r1", accessInfo: null }]);
});

it("buildAccessWrite entry is null only when code+instructions+photos all empty", () => {
  const w = buildAccessWrite("per_unit", { code: "", instructions: "", photos: [] }, [
    { roomId: "r1", code: "", instructions: "", photos: [] },
  ]);
  expect(w.roomUpdates[0].accessInfo).toBeNull();
});
```
Update the EXISTING `buildAccessWrite` tests so their `units` entries and expected `accessInfo` objects include `photos: []` (e.g. `{ code: "1111", instructions: "door A", photos: [] }`).

- [ ] **Step 2: Run the test, confirm RED**

Run: `npx vitest run src/lib/checkin/__tests__/access-codes.test.ts`
Expected: FAIL (type/shape mismatch on `photos`).

- [ ] **Step 3: Update `access-codes.ts`**

```ts
export interface AccessInfo {
  code: string;
  instructions: string;
  photos: string[];
}
```
```ts
export interface UnitInput {
  roomId: string;
  code: string;
  instructions: string;
  photos: string[];
}
```
Update `RoomAccessRow.access_info` to allow `photos`:
```ts
export interface RoomAccessRow {
  id: string;
  access_info: { code?: string | null; instructions?: string | null; photos?: string[] | null } | null;
}
```
Update `normalize` to include photos (entry is null only when ALL empty):
```ts
function normalize(code: string, instructions: string, photos: string[]): AccessInfo | null {
  const c = code.trim();
  const i = instructions.trim();
  const p = (photos ?? []).filter((u) => typeof u === "string" && u.trim().length > 0);
  return c || i || p.length ? { code: c, instructions: i, photos: p } : null;
}
```
Update `inferAccessMode` to also count photos:
```ts
export function inferAccessMode(
  propertyAccessInfo: { code?: string | null; instructions?: string | null; photos?: string[] | null } | null,
  rooms: RoomAccessRow[],
): AccessMode {
  if (propertyAccessInfo?.code || propertyAccessInfo?.instructions || (propertyAccessInfo?.photos?.length ?? 0) > 0) return "shared";
  if (rooms.some((r) => r.access_info?.code || r.access_info?.instructions || (r.access_info?.photos?.length ?? 0) > 0)) return "per_unit";
  return "shared";
}
```
Update `buildAccessWrite` to thread photos through `normalize`:
```ts
export function buildAccessWrite(
  mode: AccessMode,
  shared: AccessInfo,
  units: UnitInput[],
): AccessWrite {
  if (mode === "shared") {
    return {
      propertyAccessInfo: normalize(shared.code, shared.instructions, shared.photos),
      roomUpdates: units.map((u) => ({ roomId: u.roomId, accessInfo: null })),
    };
  }
  return {
    propertyAccessInfo: null,
    roomUpdates: units.map((u) => ({
      roomId: u.roomId,
      accessInfo: normalize(u.code, u.instructions, u.photos),
    })),
  };
}
```

- [ ] **Step 4: Run the test, confirm GREEN. Run `npx tsc --noEmit`.**

Expect: tests green. tsc will FLAG callers that build `AccessInfo`/`UnitInput` without `photos` (the endpoint Task 3 + settings page Task 5 + AccessCodesSection Task 4). Those are fixed in their tasks; for now confirm the only tsc errors are in those known files. If errors appear elsewhere, reconcile.

- [ ] **Step 5: Commit**

```bash
git add src/lib/checkin/access-codes.ts src/lib/checkin/__tests__/access-codes.test.ts
git commit -m "feat(checkin): add photos[] to access-info logic (#pilot)"
```

---

## Task 2: Guest-safe check-in photo upload endpoint

**Files:** Create `src/app/api/manager/checkin-photo/route.ts` + `__tests__/route.test.ts`.

A DEDICATED endpoint (not `/api/upload`, which allows SVG — unsafe for guest-facing images). No-SVG allowlist; ownership-checked; uploads to the public `room-photos` bucket under a `checkin/` prefix; returns `{ url }`. Does NOT mutate any row (the URL is persisted later via the access-codes save endpoint).

- [ ] **Step 1: Write the failing test**

```ts
import { describe, it, expect, vi, beforeEach } from "vitest";
const requireAuth = vi.fn();
vi.mock("@/lib/supabase/auth-guard", () => ({ requireAuth: () => requireAuth() }));
const getOwned = vi.fn();
vi.mock("@/lib/supabase/get-property-id", () => ({ getOwnedPropertyIds: () => getOwned() }));
const upload = vi.fn();
vi.mock("@/lib/supabase/admin", () => ({
  createAdminClient: () => ({
    storage: { from: () => ({ upload: (...a: unknown[]) => upload(...a), getPublicUrl: () => ({ data: { publicUrl: "https://pub/checkin/x.jpg" } }) }) },
  }),
}));
import { POST } from "../route";

function form(fields: Record<string, unknown>) {
  const fd = new FormData();
  for (const [k, v] of Object.entries(fields)) {
    if (v instanceof File) fd.append(k, v); else fd.append(k, String(v));
  }
  return new Request("http://x", { method: "POST", body: fd }) as never;
}
const img = (type: string) => new File([new Uint8Array([1, 2, 3])], "p", { type });

beforeEach(() => { vi.clearAllMocks(); upload.mockResolvedValue({ error: null }); });

it("403 when caller does not own the property", async () => {
  requireAuth.mockResolvedValue({ user: { id: "u1" }, error: null });
  getOwned.mockResolvedValue(["other"]);
  const res = await POST(form({ propertyId: "11111111-1111-4111-8111-111111111111", file: img("image/jpeg") }));
  expect(res.status).toBe(403);
});

it("415 on a non-image / SVG file", async () => {
  requireAuth.mockResolvedValue({ user: { id: "u1" }, error: null });
  getOwned.mockResolvedValue(["11111111-1111-4111-8111-111111111111"]);
  const res = await POST(form({ propertyId: "11111111-1111-4111-8111-111111111111", file: img("image/svg+xml") }));
  expect(res.status).toBe(415);
});

it("200 + url on a valid image owned by caller", async () => {
  requireAuth.mockResolvedValue({ user: { id: "u1" }, error: null });
  getOwned.mockResolvedValue(["11111111-1111-4111-8111-111111111111"]);
  const res = await POST(form({ propertyId: "11111111-1111-4111-8111-111111111111", file: img("image/jpeg") }));
  expect(res.status).toBe(200);
  expect(await res.json()).toEqual({ url: "https://pub/checkin/x.jpg" });
  expect(upload).toHaveBeenCalled();
});
```

- [ ] **Step 2: Run, confirm RED.** `npx vitest run src/app/api/manager/checkin-photo`

- [ ] **Step 3: Implement `route.ts`**

```ts
import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/supabase/auth-guard";
import { getOwnedPropertyIds } from "@/lib/supabase/get-property-id";
import { createAdminClient } from "@/lib/supabase/admin";

// Guest-facing images: NO SVG (XSS), NO gif. iPhone HEIC allowed.
const ALLOWED = new Set(["image/jpeg", "image/png", "image/webp", "image/heic", "image/heif"]);
const MAX = 5 * 1024 * 1024;
const EXT: Record<string, string> = {
  "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "image/heic": "heic", "image/heif": "heif",
};

export async function POST(request: NextRequest) {
  const auth = await requireAuth();
  if (auth.error) return auth.error;

  const fd = await request.formData();
  const file = fd.get("file") as File | null;
  const propertyId = fd.get("propertyId") as string | null;
  if (!file) return NextResponse.json({ error: "No file provided" }, { status: 400 });
  if (!propertyId) return NextResponse.json({ error: "Missing propertyId" }, { status: 400 });
  if (!ALLOWED.has(file.type)) {
    return NextResponse.json({ error: "Only JPEG, PNG, WebP or HEIC images are allowed" }, { status: 415 });
  }
  if (file.size > MAX) {
    return NextResponse.json({ error: "File must be under 5 MB" }, { status: 413 });
  }

  const owned = await getOwnedPropertyIds(auth.user.id);
  if (!owned.includes(propertyId)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const admin = createAdminClient();
  const ext = EXT[file.type] ?? "jpg";
  const path = `checkin/${propertyId}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
  const bytes = new Uint8Array(await file.arrayBuffer());
  const { error: upErr } = await admin.storage
    .from("room-photos")
    .upload(path, bytes, { contentType: file.type, upsert: true });
  if (upErr) {
    console.error("[checkin-photo] upload failed", upErr);
    return NextResponse.json({ error: "Upload failed" }, { status: 500 });
  }
  const { data } = admin.storage.from("room-photos").getPublicUrl(path);
  return NextResponse.json({ url: data.publicUrl });
}
```

> Verify the real `admin.storage.from("room-photos").upload(...)` + `getPublicUrl(...)` shapes against `src/app/api/upload/route.ts` (it uses the same bucket). The `room-photos` bucket is public there. If `Date.now()`/`Math.random()` are restricted in this codebase's lint, they are fine in a route handler (only workflow scripts ban them); use them.

- [ ] **Step 4: Run, confirm GREEN (3 tests). `npx tsc --noEmit` + `npx eslint` on the route — clean.**

- [ ] **Step 5: Commit**

```bash
git add src/app/api/manager/checkin-photo
git commit -m "feat(api): guest-safe check-in photo upload, ownership-checked (#pilot)"
```

---

## Task 3: Accept `photos` in the access-codes endpoint

**Files:** Modify `src/app/api/manager/property-access-codes/route.ts` + its test.

- [ ] **Step 1: Extend the Zod schema**

In `route.ts`, add `photos` to `accessInfoSchema` and the `units` item schema:
```ts
const accessInfoSchema = z.object({
  code: z.string().max(120).default(""),
  instructions: z.string().max(2000).default(""),
  photos: z.array(z.string().url()).max(3).default([]),
});
```
```ts
units: z.array(z.object({
  roomId: z.string().uuid(),
  code: z.string().max(120).default(""),
  instructions: z.string().max(2000).default(""),
  photos: z.array(z.string().url()).max(3).default([]),
})).max(50),
```
No other change — `buildAccessWrite` (Task 1) already threads `photos`. The `shared`/`units` objects now satisfy `AccessInfo`/`UnitInput`.

- [ ] **Step 2: Add a test asserting photos persist**

In `__tests__/route.test.ts`, add to the existing owner-mock setup:
```ts
it("persists per-unit photos", async () => {
  requireAuth.mockResolvedValue({ user: { id: "u1" }, error: null });
  getOwned.mockResolvedValue(["11111111-1111-4111-8111-111111111111"]);
  // make the ownership room-membership select (if present) return the room as owned
  const res = await POST(req({
    propertyId: "11111111-1111-4111-8111-111111111111", mode: "per_unit",
    shared: { code: "", instructions: "", photos: [] },
    units: [{ roomId: "22222222-2222-4222-8222-222222222222", code: "", instructions: "", photos: ["https://pub/checkin/x.jpg"] }],
  }));
  expect(res.status).toBe(200);
  // assert the room update carried the photos (mirror how the existing tests read roomUpdates)
});
```
Update the EXISTING tests' `shared`/`units` payloads to include `photos: []` (and adjust the room-membership select mock so the submitted room counts as owned, as the existing tests already do).

- [ ] **Step 3: Run, confirm GREEN. `npx tsc --noEmit` clean (the endpoint's `shared`/`units` now match the photos-bearing types).**

- [ ] **Step 4: Commit**

```bash
git add src/app/api/manager/property-access-codes
git commit -m "feat(api): accept access-info photos in the single writer (#pilot)"
```

---

## Task 4: Photo uploader in `AccessCodesSection`

**Files:** Modify `src/components/manager/AccessCodesSection.tsx`.

The component is controlled. Extend `shared` and `perUnit` values from `{code, instructions}` to `{code, instructions, photos: string[]}`, and the change callbacks accordingly. Add a small uploader sub-component used under each instructions textarea (shared + each unit).

- [ ] **Step 1: Update the Props value shapes**

Change the value type used in props from `{ code: string; instructions: string }` to `{ code: string; instructions: string; photos: string[] }` for `shared`, `onSharedChange`, `perUnit` map values, and `onPerUnitChange`. Update `applyToAll` to copy photos too (`{ ...shared }` already does).

- [ ] **Step 2: Add a `CheckinPhotos` sub-component (in the same file)**

```tsx
function CheckinPhotos({ propertyId, photos, onChange, tt }: {
  propertyId: string;
  photos: string[];
  onChange: (next: string[]) => void;
  tt: (k: Parameters<typeof translate>[0]) => string;
}) {
  const [busy, setBusy] = useState(false);
  const upload = async (file: File) => {
    setBusy(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      fd.append("propertyId", propertyId);
      const res = await fetch("/api/manager/checkin-photo", { method: "POST", body: fd });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error ?? "upload failed");
      onChange([...photos, json.url]);
    } catch {
      toast.error(tt("settings.access.photoUploadError"));
    } finally { setBusy(false); }
  };
  return (
    <div className="flex flex-wrap items-center gap-2">
      {photos.map((url) => (
        <div key={url} className="relative h-16 w-16 overflow-hidden rounded-lg border border-border">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={url} alt="" className="h-full w-full object-cover" />
          <button type="button" onClick={() => onChange(photos.filter((p) => p !== url))}
            className="absolute right-0 top-0 bg-background/80 p-0.5" aria-label={tt("settings.access.photoRemove")}>
            <X size={12} />
          </button>
        </div>
      ))}
      {photos.length < 3 && (
        <label className="flex h-16 w-16 cursor-pointer items-center justify-center rounded-lg border-2 border-dashed border-border text-muted-foreground hover:bg-muted/30">
          {busy ? <Loader2 className="animate-spin" size={16} /> : <Plus size={16} />}
          <input type="file" accept="image/jpeg,image/png,image/webp,image/heic,image/heif" className="sr-only"
            disabled={busy}
            onChange={(e) => { const f = e.target.files?.[0]; if (f) void upload(f); e.target.value = ""; }} />
        </label>
      )}
    </div>
  );
}
```
Add imports: `useState` from react, `toast` from `sonner`, `X`, `Plus`, `Loader2` from `lucide-react`. Add a `propertyId: string` prop to `AccessCodesSection` (passed by the settings page) so the uploader can scope the upload.

- [ ] **Step 3: Mount `CheckinPhotos` under each instructions textarea**

- Under the shared instructions Textarea: `<CheckinPhotos propertyId={propertyId} photos={shared.photos} onChange={(photos) => onSharedChange({ ...shared, photos })} tt={tt} />`
- Under each per-unit instructions Textarea: `<CheckinPhotos propertyId={propertyId} photos={v.photos ?? []} onChange={(photos) => onPerUnitChange(u.roomId, { ...v, photos })} tt={tt} />`
- Default the per-unit value to `{ code: "", instructions: "", photos: [] }` where it reads `perUnit[u.roomId] ?? ...`.

- [ ] **Step 4: Add i18n keys** to `src/lib/i18n/translations.ts` (match the existing `settings.access.*` style):
```ts
"settings.access.photosLabel": { en: "Photos", it: "Foto", de: "Fotos", fr: "Photos" },
"settings.access.photoUploadError": { en: "Photo upload failed", it: "Caricamento foto non riuscito", de: "Foto-Upload fehlgeschlagen", fr: "Échec du téléversement de la photo" },
"settings.access.photoRemove": { en: "Remove photo", it: "Rimuovi foto", de: "Foto entfernen", fr: "Supprimer la photo" },
```

- [ ] **Step 5: `npx tsc --noEmit` + `npx eslint src/components/manager/AccessCodesSection.tsx src/lib/i18n/translations.ts` — clean. Commit.**

```bash
git add src/components/manager/AccessCodesSection.tsx src/lib/i18n/translations.ts
git commit -m "feat(manager): check-in photo uploader in AccessCodesSection (#pilot)"
```

---

## Task 5: Wire photos through the settings page

**Files:** Modify `src/app/manager/settings/property/page.tsx`.

The page already manages `accessCode`/`accessInstructions` (shared) + `perUnit` (per-room) + `accessMode`, loads rooms, syncs the dirty baseline, and POSTs to `/api/manager/property-access-codes`. Extend all of these to carry photos.

- [ ] **Step 1: Shared photos state**

Add `const [accessPhotos, setAccessPhotos] = useState<string[]>([]);`. In the property-load effect (where `accessCode`/`accessInstructions` are seeded from `data.access_info`), also `setAccessPhotos(ai?.photos ?? [])`.

- [ ] **Step 2: Per-unit photos**

The rooms-load effect already builds `perUnit` from `r.access_info?.code/instructions`. Add `photos: r.access_info?.photos ?? []` to each entry so `perUnit[roomId]` is `{ code, instructions, photos }`. Update the `inferAccessMode` call's room mapping to pass `access_info` including photos (it already passes `r.access_info`).

- [ ] **Step 3: Dirty snapshot + baseline**

Add `accessPhotos: JSON.stringify(accessPhotos)` to BOTH `currentSnapshot` and the property-load `savedSnapshot` seed. `perUnit` already serialises (now includes photos). In the rooms-effect baseline sync (the `setSavedSnapshot((prev) => ...)` added for the false-dirty fix), the `perUnit` field already covers per-unit photos; ALSO set `accessPhotos: JSON.stringify(loadedSharedPhotos)` if the shared photos are loaded there — but shared photos load in the PROPERTY effect, so just ensure the property-effect `savedSnapshot` seed includes `accessPhotos` with the loaded value. Confirm by reasoning: after load with no edits, current == saved for `accessPhotos` + `perUnit`.

- [ ] **Step 4: Pass photos to `AccessCodesSection`**

Add `propertyId={property.id}` and thread photos through the shared/per-unit props:
```tsx
shared={{ code: accessCode, instructions: accessInstructions, photos: accessPhotos }}
onSharedChange={(v) => { setAccessCode(v.code); setAccessInstructions(v.instructions); setAccessPhotos(v.photos); }}
```
`perUnit` / `onPerUnitChange` already pass the whole value object (now incl. photos) — confirm `onPerUnitChange` stores `{ ...v }` (it does: `(roomId, v) => setPerUnit((p) => ({ ...p, [roomId]: v }))`).

- [ ] **Step 5: Include photos in the POST body**

In `handleSave`'s POST to `/api/manager/property-access-codes`:
```tsx
shared: checkinType === "self" ? { code: accessCode, instructions: accessInstructions, photos: accessPhotos } : { code: "", instructions: "", photos: [] },
units: units.map((u) => ({ roomId: u.roomId, code: perUnit[u.roomId]?.code ?? "", instructions: perUnit[u.roomId]?.instructions ?? "", photos: perUnit[u.roomId]?.photos ?? [] })),
```

- [ ] **Step 6: Verify**

`npx tsc --noEmit` clean. `npx eslint` on the page clean. `npx vitest run` full suite green. Reason: no false-dirty at load (photos baseline synced).

- [ ] **Step 7: Commit**

```bash
git add src/app/manager/settings/property/page.tsx
git commit -m "feat(settings): thread check-in photos through save (#pilot)"
```

---

## Task 6: Render photos in the access-release email

**Files:** Modify `src/lib/notifications/types.ts`, `src/lib/notifications/templates.ts`, `src/lib/checkin/release-access.ts`.

- [ ] **Step 1: Add the variable**

In `src/lib/notifications/types.ts`, add to `NotificationVariables`:
```ts
accessPhotos?: string[];
```

- [ ] **Step 2: Render in the `access_info_release` template**

Read `templates.ts` to learn how variables are substituted (`{{var}}` replacement). The `access_info_release` HTML body renders `{{accessInstructions}}` then `{{portalLink}}`. Add a photos block that renders each URL as an `<img>` AFTER the instructions and BEFORE/with the portal link. Since the engine is `{{var}}` string replacement, build the photos HTML server-side and pass it as a single pre-rendered string variable `accessPhotosHtml` (cleanest given the engine):
- In `types.ts` the rendering var stays `accessPhotos?: string[]`; convert to HTML where the template is assembled. Read how templates.ts builds the body — if it maps a `vars` object to `{{key}}`, add a derived `accessPhotosHtml` computed from `vars.accessPhotos` inside the template function:
```ts
const accessPhotosHtml = (vars.accessPhotos ?? [])
  .map((u) => `<img src="${u}" alt="" width="260" style="max-width:100%;border-radius:8px;margin:8px 0;display:block" />`)
  .join("");
```
Insert `{{accessPhotosHtml}}` (or the equivalent direct interpolation) into the HTML body after `{{accessInstructions}}`. ALWAYS keep `{{portalLink}}` ("View full check-in instructions") present (it already is). The plain-text variant: append the photo URLs as plain lines OR rely on the portal link (the portal link is already in the text variant — acceptable to leave the text variant to the link). Match the file's existing structure; do not restructure the template engine.

- [ ] **Step 3: Pass `accessPhotos` from release-access**

In `src/lib/checkin/release-access.ts`, where the `vars` for `access_info_release` are built (it already sets `accessCode`/`accessInstructions` from `effectiveAccessInfo`), add:
```ts
accessPhotos: (effectiveAccessInfo.photos as string[] | undefined) ?? [],
```
(`effectiveAccessInfo` is `room.access_info ?? property.access_info`; it now carries `photos`.)

- [ ] **Step 4: Verify**

`npx tsc --noEmit` clean. If a notifications template test exists (`grep -rl access_info_release src/**/__tests__`), run it and update expectations to tolerate the new optional var. `npx vitest run` green.

- [ ] **Step 5: Commit**

```bash
git add src/lib/notifications/types.ts src/lib/notifications/templates.ts src/lib/checkin/release-access.ts
git commit -m "feat(notifications): render check-in photos in access-release email (#pilot)"
```

---

## Task 7: Portal gallery

**Files:** Modify `src/app/stay/[bookingId]/page.tsx`.

- [ ] **Step 1: Render the gallery**

Read the file's access-info section (it shows the access code + instructions from the booking's resolved `access_info`). Below the instructions, render the resolved `access_info.photos` as a responsive gallery:
```tsx
{accessPhotos.length > 0 && (
  <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3">
    {accessPhotos.map((url) => (
      // eslint-disable-next-line @next/next/no-img-element
      <img key={url} src={url} alt="" className="aspect-square w-full rounded-lg object-cover" />
    ))}
  </div>
)}
```
where `accessPhotos` is read from the same resolved `access_info` object the page already uses for the code/instructions (find that object — it's `room.access_info ?? property.access_info`, or whatever the page already resolved; reuse it, reading `.photos ?? []`). DS-consistent classes; `<img>` with the eslint-disable comment as the codebase does elsewhere.

- [ ] **Step 2: Verify** — `npx tsc --noEmit` clean, `npx eslint` on the page clean (img warning acceptable). Commit.

```bash
git add src/app/stay/[bookingId]/page.tsx
git commit -m "feat(portal): show check-in photos on the stay portal (#pilot)"
```

---

## Task 8: Full verification + docs

- [ ] **Step 1: Full suite + typecheck + lint**

Run: `npx vitest run && npx tsc --noEmit && npx eslint src/lib/checkin src/app/api/manager/checkin-photo src/app/api/manager/property-access-codes src/components/manager/AccessCodesSection.tsx`
Expected: all green.

- [ ] **Step 2: Manual verification** (`pnpm dev`)

- Settings → Check-in, multi-unit: under each instructions field a photo uploader (max 3). Upload an image → thumbnail appears → save → reload → persists. Verify `properties.access_info.photos` (shared) or `rooms.access_info.photos` (per-unit) in DB.
- Single-unit: shared uploader works.
- No false-dirty at load (StickySaveBar hidden) when a property already has photos.

- [ ] **Step 3: Docs**

- CLAUDE.md: note check-in instructions now support up to 3 photos (`access_info.photos`), uploaded via `POST /api/manager/checkin-photo` (guest-safe, no SVG), rendered in the access-release email + stay portal.
- `docs/architecture.html`: add the `POST /api/manager/checkin-photo` endpoint node.

- [ ] **Step 4: Commit**

```bash
git add CLAUDE.md docs/architecture.html
git commit -m "docs: check-in instruction photos (#pilot)"
```

---

## Self-Review notes (author)

- **Spec coverage:** data (photos[] on AccessInfo) → T1; dedicated guest-safe upload → T2; single-writer accepts photos → T3; uploader UI → T4; settings wiring + dirty/baseline → T5; email render + release wiring → T6; portal gallery → T7; suite/docs → T8. All covered.
- **Type consistency:** `AccessInfo`/`UnitInput` gain `photos: string[]` in T1; the endpoint (T3), AccessCodesSection (T4), and settings page (T5) all updated to supply `photos` (tsc in T1 step 4 flags exactly these). `accessPhotos` var defined in T6 (types) + consumed in T6 (template + release-access).
- **Verify-at-exec flags:** real `templates.ts` substitution mechanism (T6 — build `accessPhotosHtml` to fit it); the page's resolved `access_info` object name for the portal (T7); the `room-photos` bucket upload/getPublicUrl shapes (T2, vs `/api/upload`); the property-access-codes test's room-membership select mock when adding the photos test (T3).
- **Security:** check-in upload excludes SVG/gif (guest-facing XSS) — deliberately a separate endpoint from `/api/upload`. Upload ownership-checked; `photos` capped at 3 client + server (Zod `.max(3)`); URLs validated (`z.string().url()`).
