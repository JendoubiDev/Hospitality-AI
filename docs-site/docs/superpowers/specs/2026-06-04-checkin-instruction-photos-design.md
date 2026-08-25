# Spec — Check-in instruction photos

**Date:** 2026-06-04
**Origin:** Pilot host Nadia wants to attach photos to her check-in instructions (e.g. a photo of where the lockbox is and how to open it). The instructions field is plain text today.

## Problem

Self check-in instructions (`access_info.instructions`) are plain text, shown in the `access_info_release` email (sent ~24h before arrival) and on the guest stay portal. A photo of the entrance / lockbox location / how to open it is far clearer than text and cuts guest confusion + host support messages. Hosts cannot attach any image today.

**Goal:** let a host attach up to 3 photos to the check-in instructions, shown in both the release email and the guest portal. Builds directly on the per-unit access-codes work (same `access_info` object, same save endpoint) so photos are per-apartment where codes are per-apartment.

## Scope decisions (from brainstorming)

- **Dedicated photo uploader**, NOT a rich-text/markdown editor (avoids sanitisation/XSS + unpredictable email rendering).
- **Photos appear in email AND portal**, with the email always including a "View full instructions" link to the portal as the reliable fallback (some email clients block images by default).
- **Max 3 photos per scope**; images only (jpeg/png/webp/heic) with a size cap.
- **Reuse the existing public Supabase Storage bucket** (`room-photos`) via the existing `/api/upload` pattern — no new bucket.
- Inherits the shared / per-apartment structure already built: shared → `property.access_info.photos`; per-unit → each `room.access_info.photos`.

## Data model (no migration)

`access_info` is JSONB. Extend the shape from `{ code, instructions }` to `{ code, instructions, photos: string[] }` (array of public image URLs). The `AccessInfo` type (`src/lib/checkin/access-codes.ts`) grows a `photos: string[]` field. Release logic `room.access_info ?? property.access_info` is unchanged — `photos` rides along on the resolved object.

`photos` defaults to `[]` (absent/empty array = no photos = text-only, as today).

## Upload

A new authenticated, ownership-checked upload target for check-in photos:
- Extend `/api/upload` with a `target=checkin` (or add a focused `POST /api/manager/checkin-photo`) that uploads the file to the public `room-photos` bucket under a `checkin/<propertyId>-<timestamp>.<ext>` path and returns `{ url }` (public URL). It does NOT itself mutate `access_info` — the URL is collected client-side and persisted via the access-codes save endpoint (below).
- Validation: image MIME allowlist (`image/jpeg`, `image/png`, `image/webp`, `image/heic`, `image/heif`), size cap (e.g. 5 MB), and the caller must own the property.

## Persistence — extend the existing single writer

`POST /api/manager/property-access-codes` (the single writer of `access_info`, built for per-unit codes) gains `photos: string[]` in its payload:
- `shared: { code, instructions, photos }`
- `units: [{ roomId, code, instructions, photos }]`

`buildAccessWrite` (`src/lib/checkin/access-codes.ts`) includes `photos` in the normalised `AccessInfo`:
- An access entry is `null` only when code AND instructions AND photos are all empty; otherwise `{ code, instructions, photos }` (photos defaults to `[]`).
- shared mode → property gets the shared photos, all rooms cleared (`null`); per_unit → each room gets its own photos, property `null`. (Same single-source-of-truth invariant — photos move with the rest of the access entry.)

The endpoint's Zod schema gains `photos: z.array(z.string().url()).max(3)` on `shared` and each `units[]` entry.

## UI — `AccessCodesSection`

Under each instructions textarea (shared block + each per-unit row), add a compact photo uploader:
- Thumbnails of current photos with a remove (×) button each; an "Add photo" control while count < 3.
- On file pick → upload via the check-in upload endpoint → append the returned URL to that scope's `photos` array (lifted to the parent settings state, like code/instructions).
- DS components only (`@/components/ui/*`); reuse the existing upload/thumbnail affordances used elsewhere (e.g. room photos / branding upload).
- Photos participate in the page's dirty snapshot (so StickySaveBar appears + the false-dirty baseline sync includes photos).

## Email — `access_info_release` template

- Add `accessPhotos?: string[]` to `NotificationVariables` (`src/lib/notifications/types.ts`).
- `releaseAccessCodeIfReady` passes `effectiveAccessInfo.photos` as `accessPhotos` into the notification vars.
- The `access_info_release` template (`src/lib/notifications/templates.ts`) renders, below the instructions text: each photo as an `<img src="{url}" width="…">` (public Supabase URL), and ALWAYS a "View full check-in instructions" link/button to the guest portal (`/stay/{bookingId}?token=…`, the link is already built in release-access). When `accessPhotos` is empty, render text only (unchanged).

## Portal — `stay/[bookingId]/page.tsx`

In the access-info section, render the resolved `access_info.photos` as a small responsive gallery below the instructions text (DS components). Empty → nothing extra.

## Error handling / edge cases

- Upload failure → toast error, photo not added; the rest of the form is unaffected.
- Email image blocking → mitigated by the always-present portal link (decided).
- Switching to "shared" clears per-room access entries including their photos (existing invariant); switching to "per_unit" nulls the property entry including its photos.
- Max 3 enforced client-side (hide "Add" at 3) AND server-side (Zod `.max(3)`).
- Concierge mode: access block hidden + endpoint clears everything (photos included), as today.

## Testable core

- `buildAccessWrite` (extended): photos normalised; entry null only when code+instructions+photos all empty; shared clears room photos; per_unit writes per-room photos. Unit tests extend the existing `access-codes.test.ts`.
- Upload endpoint: 403 non-owner; 415 on non-image MIME; 200 + `{ url }` on success (mock storage).
- (Email/portal rendering verified via the integration + manual staging check.)

## Files (anticipated)

- `src/lib/checkin/access-codes.ts` (modify) — `AccessInfo.photos`; `buildAccessWrite` normalises photos.
- `src/lib/checkin/__tests__/access-codes.test.ts` (modify) — photo cases.
- `src/app/api/upload/route.ts` (modify) OR `src/app/api/manager/checkin-photo/route.ts` (create) — check-in photo upload, ownership-checked.
- `src/app/api/manager/property-access-codes/route.ts` (modify) — accept `photos` in schema + pass through (via `buildAccessWrite`).
- `src/components/manager/AccessCodesSection.tsx` (modify) — photo uploader per scope.
- `src/app/manager/settings/property/page.tsx` (modify) — photos in state, dirty snapshot (+ baseline sync), POST payload.
- `src/lib/notifications/types.ts` (modify) — `accessPhotos`.
- `src/lib/notifications/templates.ts` (modify) — render photos + portal link in `access_info_release`.
- `src/lib/checkin/release-access.ts` (modify) — pass `accessPhotos` from `effectiveAccessInfo.photos`.
- `src/app/stay/[bookingId]/page.tsx` (modify) — portal gallery.

## Out of scope

- Rich-text / markdown instructions.
- Per-photo captions, reordering beyond add/remove, video.
- Smart-lock integration.
- A new dedicated storage bucket (reuse `room-photos`).
