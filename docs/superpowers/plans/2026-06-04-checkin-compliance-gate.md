# Compliance Gate Before Access-Code Release — Implementation Plan (#216)

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Release the guest access code ONLY after every configured compliance authority (Alloggiati Web / ROS 1000) has accepted the submission, with hourly retry, a deduplicated host alert on failure, a manual host override, per-authority observability, and a safe dry-run test.

**Architecture:** The gate lives inside `releaseAccessCodeIfReady` (`src/lib/checkin/release-access.ts`) — the single release path called by both the hourly cron and the real-time companion-finalize trigger. The submit clients (`alloggiati-api.ts`, `ros1000-api.ts`) become awaited and return a typed outcome. Pure decision logic (which providers are required) is extracted to `src/lib/checkin/compliance-gate.ts` for unit testing.

**Tech Stack:** Next.js App Router (route handlers), TypeScript, Supabase (Postgres + admin client), Vitest, SOAP-over-fetch, Vercel Cron.

**Spec:** `docs/superpowers/specs/2026-06-04-checkin-compliance-gate-design.md`

---

## File Structure

- `supabase/migrations/092_bookings_compliance_alert.sql` — **create** — `compliance_alert_sent_at` column
- `supabase/migrations/093_compliance_submissions_manual_override.sql` — **create** — extend `authority` CHECK
- `supabase/migrations/094_drop_manifest_strict.sql` — **create** — drop legacy column
- `src/lib/checkin/compliance-gate.ts` — **create** — pure helpers: `Provider`, `SubmitResult`, `requiredProviders()`
- `src/lib/checkin/__tests__/compliance-gate.test.ts` — **create** — unit tests for the pure helpers
- `src/lib/compliance/alloggiati-api.ts` — **modify** — `submitAlloggiatiForBooking` returns `SubmitResult`; add `testAlloggiatiSubmission`
- `src/lib/compliance/ros1000-api.ts` — **modify** — `submitRos1000ForBooking` returns `SubmitResult`
- `src/lib/checkin/compliance-alert.ts` — **create** — `alertHostComplianceFailure()` (Slack + email, deduped)
- `src/lib/checkin/release-access.ts` — **modify** — invert gate: await submits, gate release, alert
- `src/lib/checkin/__tests__/release-access.test.ts` — **create** — integration tests for the gate
- `vercel.json` — **modify** — `access-info-send` schedule → hourly
- `src/app/api/manager/bookings/[id]/release-access/route.ts` — **create** — manual override endpoint
- `src/app/api/manager/bookings/[id]/release-access/__tests__/route.test.ts` — **create**
- `src/app/api/manager/bookings/[id]/compliance/route.ts` — **create** — GET per-authority status
- `src/app/api/manager/bookings/[id]/compliance-test/route.ts` — **create** — dry-run test endpoint
- `src/components/manager/CompliancePanel.tsx` — **create** — per-authority status + actions UI
- `src/components/manager/BookingGuestsSection.tsx` — **modify** — mount `CompliancePanel`
- `src/app/manager/settings/property/page.tsx` — **modify** — remove `manifest_strict` toggle
- `CLAUDE.md` — **modify** — update check-in/compliance section

---

## Task 1: Database migrations

**Files:**
- Create: `supabase/migrations/092_bookings_compliance_alert.sql`
- Create: `supabase/migrations/093_compliance_submissions_manual_override.sql`
- Create: `supabase/migrations/094_drop_manifest_strict.sql`

- [ ] **Step 1: Write migration 092**

```sql
-- 092_bookings_compliance_alert.sql
-- Dedup marker for the host "compliance submission failed" alert. Stamped on
-- first failure during a release attempt; cleared on success / manual override
-- so the hourly retry does not re-alert every tick.
ALTER TABLE bookings ADD COLUMN IF NOT EXISTS compliance_alert_sent_at timestamptz;
```

- [ ] **Step 2: Write migration 093**

```sql
-- 093_compliance_submissions_manual_override.sql
-- Allow a 'manual_override' authority row: written when the host releases the
-- access code by hand, taking responsibility for registering guests. A success
-- row here satisfies the gate and stops the hourly retry.
ALTER TABLE compliance_submissions DROP CONSTRAINT IF EXISTS compliance_submissions_authority_check;
ALTER TABLE compliance_submissions ADD CONSTRAINT compliance_submissions_authority_check
  CHECK (authority IN ('alloggiati_web', 'ros1000', 'manual_override'));
```

- [ ] **Step 3: Write migration 094**

```sql
-- 094_drop_manifest_strict.sql
-- The manifest_strict toggle was superseded by the manifest-completeness gate
-- (isBookingFullyReady) and the compliance gate. No code reads it after this PR.
ALTER TABLE bookings DROP COLUMN IF EXISTS manifest_strict;
```

- [ ] **Step 4: Apply to staging via Supabase MCP / SQL editor (project `agtahelcbqaqhwaqqius`)**

Run each migration's SQL against staging. Verify:

```sql
select column_name from information_schema.columns
where table_name='bookings' and column_name in ('compliance_alert_sent_at','manifest_strict');
```
Expected: one row `compliance_alert_sent_at`, NO `manifest_strict`.

> NOTE: do NOT apply to production yet — production apply happens at promote time, after the code that depends on these columns is live. Migration 094 (drop manifest_strict) must run only AFTER Task 11 removes all reads.

- [ ] **Step 5: Commit**

```bash
git add supabase/migrations/092_bookings_compliance_alert.sql supabase/migrations/093_compliance_submissions_manual_override.sql supabase/migrations/094_drop_manifest_strict.sql
git commit -m "feat(db): compliance alert column + manual_override authority + drop manifest_strict (#216)"
```

---

## Task 2: Pure gate helpers + tests

**Files:**
- Create: `src/lib/checkin/compliance-gate.ts`
- Test: `src/lib/checkin/__tests__/compliance-gate.test.ts`

- [ ] **Step 1: Write the failing test**

```ts
import { describe, it, expect } from "vitest";
import { requiredProviders } from "../compliance-gate";

describe("requiredProviders", () => {
  it("returns [] when no credentials configured", () => {
    expect(requiredProviders({})).toEqual([]);
  });
  it("includes alloggiati_web when both ws creds set", () => {
    expect(requiredProviders({ alloggiati_ws_user: "u", alloggiati_ws_password: "p" }))
      .toEqual(["alloggiati_web"]);
  });
  it("requires all three fields for ros1000", () => {
    expect(requiredProviders({ ros1000_ws_user: "u", ros1000_ws_password: "p" })).toEqual([]);
    expect(requiredProviders({ ros1000_ws_user: "u", ros1000_ws_password: "p", ros1000_structure_code: "c" }))
      .toEqual(["ros1000"]);
  });
  it("includes both when a Tuscany property has both configured", () => {
    expect(requiredProviders({
      alloggiati_ws_user: "u", alloggiati_ws_password: "p",
      ros1000_ws_user: "u", ros1000_ws_password: "p", ros1000_structure_code: "c",
    })).toEqual(["alloggiati_web", "ros1000"]);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/lib/checkin/__tests__/compliance-gate.test.ts`
Expected: FAIL — cannot find module `../compliance-gate`.

- [ ] **Step 3: Write minimal implementation**

```ts
// src/lib/checkin/compliance-gate.ts
export type Provider = "alloggiati_web" | "ros1000";

export interface SubmitResult {
  ok: boolean;
  ref?: string;       // authority protocol number on success
  error?: string;     // human-readable failure reason
  needsManual?: boolean; // true when auto-submit cannot proceed (e.g. IT-born guests)
}

export interface ProviderCreds {
  alloggiati_ws_user?: string | null;
  alloggiati_ws_password?: string | null;
  ros1000_ws_user?: string | null;
  ros1000_ws_password?: string | null;
  ros1000_structure_code?: string | null;
}

/** Providers a property is required to submit to, derived from its credentials. */
export function requiredProviders(p: ProviderCreds): Provider[] {
  const out: Provider[] = [];
  if (p.alloggiati_ws_user && p.alloggiati_ws_password) out.push("alloggiati_web");
  if (p.ros1000_ws_user && p.ros1000_ws_password && p.ros1000_structure_code) out.push("ros1000");
  return out;
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run src/lib/checkin/__tests__/compliance-gate.test.ts`
Expected: PASS (4 tests).

- [ ] **Step 5: Commit**

```bash
git add src/lib/checkin/compliance-gate.ts src/lib/checkin/__tests__/compliance-gate.test.ts
git commit -m "feat(checkin): pure required-providers gate helper (#216)"
```

---

## Task 3: Submit clients return a typed outcome

**Files:**
- Modify: `src/lib/compliance/alloggiati-api.ts` (the `submitAlloggiatiForBooking` signature + return sites)
- Modify: `src/lib/compliance/ros1000-api.ts` (same for `submitRos1000ForBooking`)

- [ ] **Step 1: Change Alloggiati return type + return sites**

In `src/lib/compliance/alloggiati-api.ts`, import the shared type and change the signature:

```ts
import type { SubmitResult } from "@/lib/checkin/compliance-gate";
```

Change `submitAlloggiatiForBooking(...): Promise<void>` → `: Promise<SubmitResult>`. Update every exit:
- idempotent short-circuit (already-submitted): `return { ok: true };`
- IT-born skip branch: `return { ok: false, needsManual: true, error: "Ospiti nati in Italia: invio manuale richiesto (comune ISTAT)" };`
- fetch-booking error branch: keep `recordFailure(...)`, then `return { ok: false, error: "Could not fetch booking" };` (remove the `throw`)
- success (after `recordSubmission(... ref ...)`): `return { ok: true, ref };`
- wrap the SOAP `generaToken`/`sendSchedule` calls in try/catch: on error `await recordFailure(bookingId, propertyId, msg, admin); return { ok: false, error: msg };`

- [ ] **Step 2: Mirror in ROS 1000**

In `src/lib/compliance/ros1000-api.ts`, change `submitRos1000ForBooking(...): Promise<void>` → `: Promise<SubmitResult>` with the same return shape at each exit (idempotent → `{ok:true}`, success → `{ok:true, ref}`, failure → record + `{ok:false, error}`).

- [ ] **Step 3: Typecheck**

Run: `npx tsc --noEmit`
Expected: errors ONLY at the call sites in `release-access.ts` (the old fire-and-forget helpers ignore the return) — those are fixed in Task 4. If errors appear elsewhere, reconcile.

- [ ] **Step 4: Commit**

```bash
git add src/lib/compliance/alloggiati-api.ts src/lib/compliance/ros1000-api.ts
git commit -m "feat(compliance): submit clients return typed SubmitResult (#216)"
```

---

## Task 4: Invert the gate in releaseAccessCodeIfReady

**Files:**
- Modify: `src/lib/checkin/release-access.ts` (replace the fire-and-forget tail with an awaited gate BEFORE the stamp)
- Test: `src/lib/checkin/__tests__/release-access.test.ts`

- [ ] **Step 1: Write the failing integration test**

```ts
import { describe, it, expect, vi, beforeEach } from "vitest";

const submitAlloggiati = vi.fn();
const submitRos1000 = vi.fn();
vi.mock("@/lib/compliance/alloggiati-api", () => ({ submitAlloggiatiForBooking: submitAlloggiati }));
vi.mock("@/lib/compliance/ros1000-api", () => ({ submitRos1000ForBooking: submitRos1000 }));
vi.mock("@/lib/notifications/send", () => ({ sendNotification: vi.fn().mockResolvedValue(undefined) }));
const alertHost = vi.fn().mockResolvedValue(undefined);
vi.mock("@/lib/checkin/compliance-alert", () => ({ alertHostComplianceFailure: alertHost }));

import { releaseAccessCodeIfReady } from "../release-access";

// Minimal chainable admin mock. `booking` is the row returned by the first select.
function makeAdmin(booking: Record<string, unknown>) {
  const updates: Array<Record<string, unknown>> = [];
  const admin = {
    from(table: string) {
      if (table === "bookings") {
        return {
          select: () => ({ eq: () => ({ maybeSingle: () => Promise.resolve({ data: booking, error: null }) }) }),
          update: (patch: Record<string, unknown>) => { updates.push(patch); return { eq: () => ({ is: () => Promise.resolve({ error: null }) }) }; },
        };
      }
      return { select: () => ({ eq: () => ({ eq: () => ({ eq: () => Promise.resolve({ count: 0 }) }) }) }) };
    },
    __updates: updates,
  };
  return admin;
}

const baseBooking = {
  id: "bk1", booking_ref: "CS-1", check_in: "2026-07-01", check_out: "2026-07-03",
  checkin_status: "pending", access_info_sent_at: null,
  guests: { name: "G", email: "g@x.com", language: "it" },
  rooms: { name: "R", access_info: null, properties: {
    id: "p1", name: "P", checkin_type: "self", access_info: { code: "1234", instructions: "door" },
    alloggiati_ws_user: "u", alloggiati_ws_password: "p",
    ros1000_ws_user: null, ros1000_ws_password: null, ros1000_structure_code: null,
  } },
};

beforeEach(() => { vi.clearAllMocks(); });

describe("releaseAccessCodeIfReady — compliance gate", () => {
  it("releases when the only required provider succeeds", async () => {
    submitAlloggiati.mockResolvedValue({ ok: true, ref: "PROTO-A" });
    const admin = makeAdmin(structuredClone(baseBooking));
    const r = await releaseAccessCodeIfReady("bk1", admin as never);
    expect(r.released).toBe(true);
    expect(admin.__updates.some((u) => u.access_info_sent_at)).toBe(true);
    expect(alertHost).not.toHaveBeenCalled();
  });

  it("does NOT release and alerts when a required provider fails", async () => {
    submitAlloggiati.mockResolvedValue({ ok: false, error: "SOAP down" });
    const admin = makeAdmin(structuredClone(baseBooking));
    const r = await releaseAccessCodeIfReady("bk1", admin as never);
    expect(r.released).toBe(false);
    expect(r.reason).toBe("compliance_pending");
    expect(admin.__updates.some((u) => u.access_info_sent_at)).toBe(false);
    expect(alertHost).toHaveBeenCalledTimes(1);
  });

  it("releases immediately when no provider is configured", async () => {
    const b = structuredClone(baseBooking);
    b.rooms.properties.alloggiati_ws_user = null;
    b.rooms.properties.alloggiati_ws_password = null;
    const admin = makeAdmin(b);
    const r = await releaseAccessCodeIfReady("bk1", admin as never);
    expect(r.released).toBe(true);
    expect(submitAlloggiati).not.toHaveBeenCalled();
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/lib/checkin/__tests__/release-access.test.ts`
Expected: FAIL — current code releases before submitting / fire-and-forget; `compliance-alert` module not found.

- [ ] **Step 3: Implement the inverted gate**

In `src/lib/checkin/release-access.ts`:
1. Add imports near the top:

```ts
import { requiredProviders } from "@/lib/checkin/compliance-gate";
import { submitAlloggiatiForBooking } from "@/lib/compliance/alloggiati-api";
import { submitRos1000ForBooking } from "@/lib/compliance/ros1000-api";
import { alertHostComplianceFailure } from "@/lib/checkin/compliance-alert";
```

2. After the existing pre-checks (`effectiveAccessInfo`, `guest.email`) and BEFORE the `bookings.update({ access_info_sent_at })` block, insert the gate. `property` is the resolved properties object already in scope (the variable used for `property.checkin_type`); it carries the `*_ws_*` fields from the select.

```ts
  // ── Compliance gate (#216): register with the authority BEFORE releasing
  // the code. Properties with no provider configured fall through unchanged.
  const providers = requiredProviders(property);
  if (providers.length > 0) {
    const results: Array<{ provider: string; res: { ok: boolean; error?: string; needsManual?: boolean } }> = [];
    if (providers.includes("alloggiati_web")) {
      results.push({ provider: "alloggiati_web",
        res: await submitAlloggiatiForBooking(bookingId, property.id, property.alloggiati_ws_user!, property.alloggiati_ws_password!, admin) });
    }
    if (providers.includes("ros1000")) {
      results.push({ provider: "ros1000",
        res: await submitRos1000ForBooking(bookingId, property.id, property.ros1000_ws_user!, property.ros1000_ws_password!, property.ros1000_structure_code!, admin) });
    }
    const failures = results.filter((r) => !r.res.ok);
    if (failures.length > 0) {
      await alertHostComplianceFailure(
        { id: bookingId, ref: booking.booking_ref as string, propertyId: property.id, propertyName: property.name },
        failures.map((f) => ({ provider: f.provider, error: f.res.error, needsManual: f.res.needsManual })),
        admin,
      );
      return { released: false, reason: "compliance_pending" };
    }
  }
```

3. Delete the old `submitAlloggiatiAsync` / `submitRos1000Async` fire-and-forget calls AND their helper function definitions at the bottom of the file.

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run src/lib/checkin/__tests__/release-access.test.ts`
Expected: the no-provider + success tests PASS; the failure test PASSES once Task 5 provides `compliance-alert` (the vi.mock already stubs it, so it passes now).

- [ ] **Step 5: Typecheck + commit**

Run: `npx tsc --noEmit` (expect: missing `@/lib/checkin/compliance-alert` until Task 5 — if so, do Task 5 first then return). To keep commits clean, implement Task 5 before committing Task 4.

```bash
git add src/lib/checkin/release-access.ts src/lib/checkin/__tests__/release-access.test.ts
git commit -m "feat(checkin): gate access-code release on compliance submission (#216)"
```

---

## Task 5: Host alert on compliance failure (deduplicated)

**Files:**
- Create: `src/lib/checkin/compliance-alert.ts`
- Test: covered by Task 4's failure test (alert called once); add a dedup unit test here.

- [ ] **Step 1: Write the failing dedup test**

Create `src/lib/checkin/__tests__/compliance-alert.test.ts`:

```ts
import { describe, it, expect, vi, beforeEach } from "vitest";
const postSlack = vi.fn().mockResolvedValue(undefined);
vi.mock("@/lib/slack", () => ({ sendSlackForProperty: postSlack }));
vi.mock("@/lib/notifications/send", () => ({ sendNotification: vi.fn().mockResolvedValue(undefined) }));
import { alertHostComplianceFailure } from "../compliance-alert";

function adminWithAlertStamp(stamp: string | null) {
  const updates: Record<string, unknown>[] = [];
  return {
    from() {
      return {
        select: () => ({ eq: () => ({ maybeSingle: () => Promise.resolve({ data: { compliance_alert_sent_at: stamp } }) }) }),
        update: (p: Record<string, unknown>) => { updates.push(p); return { eq: () => Promise.resolve({ error: null }) }; },
      };
    },
    __updates: updates,
  };
}

beforeEach(() => vi.clearAllMocks());

it("alerts and stamps on first failure", async () => {
  const admin = adminWithAlertStamp(null);
  await alertHostComplianceFailure({ id: "b", ref: "R", propertyId: "p", propertyName: "P" }, [{ provider: "alloggiati_web", error: "x" }], admin as never);
  expect(postSlack).toHaveBeenCalledTimes(1);
  expect(admin.__updates.some((u) => u.compliance_alert_sent_at)).toBe(true);
});

it("does not re-alert when already stamped", async () => {
  const admin = adminWithAlertStamp("2026-06-04T00:00:00Z");
  await alertHostComplianceFailure({ id: "b", ref: "R", propertyId: "p", propertyName: "P" }, [{ provider: "alloggiati_web", error: "x" }], admin as never);
  expect(postSlack).not.toHaveBeenCalled();
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/lib/checkin/__tests__/compliance-alert.test.ts`
Expected: FAIL — module `../compliance-alert` not found. (Confirm the exported Slack helper name in `src/lib/slack.ts`; if it differs from `sendSlackForProperty`, use the real name in both the mock and the import.)

- [ ] **Step 3: Implement**

```ts
// src/lib/checkin/compliance-alert.ts
import { sendSlackForProperty } from "@/lib/slack";
import type { SupabaseClient } from "@supabase/supabase-js";

export interface AlertBooking { id: string; ref: string; propertyId: string; propertyName: string; }
export interface AlertFailure { provider: string; error?: string; needsManual?: boolean; }

/** Notify the host that a compliance submission failed, exactly once per booking
 *  (dedup via bookings.compliance_alert_sent_at). The booking stays eligible for
 *  the hourly retry; this just surfaces the failure so the host can act. */
export async function alertHostComplianceFailure(
  booking: AlertBooking,
  failures: AlertFailure[],
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  admin: SupabaseClient<any, any, any>,
): Promise<void> {
  const { data } = await admin.from("bookings").select("compliance_alert_sent_at").eq("id", booking.id).maybeSingle();
  if (data?.compliance_alert_sent_at) return; // already alerted

  const lines = failures.map((f) =>
    `• ${f.provider}: ${f.needsManual ? "invio manuale richiesto" : (f.error ?? "errore sconosciuto")}`).join("\n");
  const text = `:warning: Registrazione ospiti non riuscita per *${booking.propertyName}* (prenotazione ${booking.ref}).\n${lines}\nIl codice d'accesso NON è stato rilasciato. Verrà ritentato automaticamente; oppure rilascia manualmente dal dettaglio prenotazione.`;

  try { await sendSlackForProperty(booking.propertyId, text); }
  catch (err) { console.error("[compliance-alert] slack failed:", err); }

  await admin.from("bookings").update({ compliance_alert_sent_at: new Date().toISOString() }).eq("id", booking.id);
}
```

> If `src/lib/slack.ts` has no per-property sender, add a thin wrapper there that resolves the host webhook via `findPilotHost` (`src/lib/pilot-hosts.ts`) and falls back to `SLACK_WEBHOOK_URL`. Keep that wrapper change in this task.

- [ ] **Step 4: Run tests to verify they pass**

Run: `npx vitest run src/lib/checkin/__tests__/compliance-alert.test.ts src/lib/checkin/__tests__/release-access.test.ts`
Expected: PASS (dedup + gate integration).

- [ ] **Step 5: Commit (with Task 4)**

```bash
git add src/lib/checkin/compliance-alert.ts src/lib/checkin/__tests__/compliance-alert.test.ts src/lib/slack.ts
git commit -m "feat(checkin): deduplicated host alert on compliance failure (#216)"
```

---

## Task 6: Hourly retry cron

**Files:**
- Modify: `vercel.json` (the `access-info-send` cron entry)

- [ ] **Step 1: Change the schedule**

In `vercel.json`, change the `access-info-send` entry:

```json
{ "path": "/api/cron/access-info-send", "schedule": "0 * * * *" }
```

- [ ] **Step 2: Verify the reminder throttle survives hourly ticks**

Read `maybeSendManifestReminder` in `src/app/api/cron/access-info-send/route.ts` (or its helper module). Confirm it only sends if the last reminder was > ~20h ago (or tracks a per-booking timestamp). If it has NO throttle, add one (a `last_manifest_reminder_at` check) so hourly ticks don't send 24 reminders/day. If a throttle already exists, no change.

- [ ] **Step 3: Sanity-run the cron logic test if present**

Run: `npx vitest run src/app/api/cron/access-info-send`
Expected: existing tests PASS (no behavior change beyond schedule).

- [ ] **Step 4: Commit**

```bash
git add vercel.json src/app/api/cron/access-info-send
git commit -m "feat(cron): run access-info-send hourly for compliance retry (#216)"
```

---

## Task 7: Manual override endpoint

**Files:**
- Create: `src/app/api/manager/bookings/[id]/release-access/route.ts`
- Test: `src/app/api/manager/bookings/[id]/release-access/__tests__/route.test.ts`

- [ ] **Step 1: Write the failing test**

```ts
import { describe, it, expect, vi, beforeEach } from "vitest";
const release = vi.fn().mockResolvedValue({ released: true });
vi.mock("@/lib/checkin/release-access", () => ({ releaseAccessCodeIfReady: release }));
const requireAuth = vi.fn();
vi.mock("@/lib/auth/require-auth", () => ({ requireAuth: () => requireAuth() }));
const inserts: Record<string, Record<string, unknown>[]> = { compliance_submissions: [], audit_logs: [] };
vi.mock("@/lib/supabase/admin", () => ({ createAdminClient: () => ({
  from: (t: string) => ({ insert: (row: Record<string, unknown>) => { (inserts[t] ??= []).push(row); return Promise.resolve({ error: null }); } }),
}) }));
import { POST } from "../route";

beforeEach(() => { vi.clearAllMocks(); inserts.compliance_submissions = []; inserts.audit_logs = []; });

it("rejects when reason is missing", async () => {
  requireAuth.mockResolvedValue({ user: { id: "u1" }, error: null });
  const req = new Request("http://x", { method: "POST", body: JSON.stringify({}) });
  const res = await POST(req as never, { params: Promise.resolve({ id: "bk1" }) } as never);
  expect(res.status).toBe(400);
});

it("writes manual_override success row + audit + releases", async () => {
  requireAuth.mockResolvedValue({ user: { id: "u1" }, error: null });
  const req = new Request("http://x", { method: "POST", body: JSON.stringify({ reason: "registro io a mano" }) });
  const res = await POST(req as never, { params: Promise.resolve({ id: "bk1" }) } as never);
  expect(res.status).toBe(200);
  expect(inserts.compliance_submissions[0]).toMatchObject({ authority: "manual_override", success: true, booking_id: "bk1" });
  expect(inserts.audit_logs[0]).toMatchObject({ action: "compliance.manual_override" });
  expect(release).toHaveBeenCalledWith("bk1", expect.anything(), expect.objectContaining({ bypassCompliance: true }));
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/app/api/manager/bookings/[id]/release-access`
Expected: FAIL — route module not found.

- [ ] **Step 3: Implement the route**

```ts
// src/app/api/manager/bookings/[id]/release-access/route.ts
import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAuth } from "@/lib/auth/require-auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { releaseAccessCodeIfReady } from "@/lib/checkin/release-access";

const bodySchema = z.object({ reason: z.string().trim().min(3).max(500) });

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const auth = await requireAuth({ requireMfa: true });
  if (auth.error) return auth.error;

  const parsed = bodySchema.safeParse(await request.json().catch(() => ({})));
  if (!parsed.success) return NextResponse.json({ error: "Motivo obbligatorio" }, { status: 400 });

  const admin = createAdminClient();
  // Mark compliance as manually handled so the gate is satisfied + the hourly
  // cron stops retrying. The host takes responsibility for registering by hand.
  await admin.from("compliance_submissions").insert({
    booking_id: id, authority: "manual_override", success: true,
    submission_ref: `manual:${auth.user.id}`,
  });
  await admin.from("audit_logs").insert({
    action: "compliance.manual_override", actor_id: auth.user.id,
    entity_type: "booking", entity_id: id, metadata: { reason: parsed.data.reason },
  });

  const result = await releaseAccessCodeIfReady(id, admin, { bypassCompliance: true });
  return NextResponse.json({ released: result.released, reason: result.reason });
}
```

> Confirm the real shapes of `requireAuth` (path + return) and the `audit_logs` columns against `src/app/api/manager/bookings/[id]/send-receipt/route.ts:103` and `src/lib/audit-log.ts`. Match their exact field names (e.g. `actor_id` vs `user_id`, `action` vs `event`).

- [ ] **Step 4: Add the `bypassCompliance` option to releaseAccessCodeIfReady**

In `src/lib/checkin/release-access.ts`, change the signature to accept an options arg and skip the gate when set:

```ts
export async function releaseAccessCodeIfReady(
  bookingId: string,
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  admin: SupabaseClient<any, any, any>,
  opts: { bypassCompliance?: boolean } = {},
): Promise<ReleaseResult> {
```

Guard the gate block: `if (!opts.bypassCompliance && providers.length > 0) { ... }`. Existing callers (cron, guest-doc) pass no opts → unchanged behavior.

- [ ] **Step 5: Run tests to verify they pass**

Run: `npx vitest run src/app/api/manager/bookings/[id]/release-access src/lib/checkin/__tests__/release-access.test.ts`
Expected: PASS.

- [ ] **Step 6: Commit**

```bash
git add "src/app/api/manager/bookings/[id]/release-access" src/lib/checkin/release-access.ts
git commit -m "feat(manager): manual compliance override endpoint with audit (#216)"
```

---

## Task 8: Manual override UI button

**Files:**
- Modify: `src/components/manager/CompliancePanel.tsx` (created in Task 9 — if doing Task 9 first, add the button there; otherwise create the panel here and extend in Task 9)

- [ ] **Step 1: Add an override action to the compliance panel**

When the panel's status (Task 9) shows any required provider not yet successful AND manifest is complete AND `checkin_type==='self'`, render a destructive-style DS `Button` "Rilascia manualmente". On click open a DS `Dialog` (or `AlertDialog`) with a required textarea (`reason`) and a confirm button. Use only `src/components/ui/*` components (no custom UI — see project DS rules).

- [ ] **Step 2: Wire the POST**

```tsx
async function confirmOverride(bookingId: string, reason: string) {
  const res = await fetch(`/api/manager/bookings/${bookingId}/release-access`, {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ reason }),
  });
  if (!res.ok) { toast.error("Rilascio non riuscito"); return; }
  toast.success("Codice rilasciato"); // then refresh the panel data
}
```

- [ ] **Step 3: Manual verification**

Run `pnpm dev`, open a booking on the manager dashboard whose property has Alloggiati creds but no successful submission. Confirm the button appears, the dialog requires a reason, and on confirm the code releases + panel updates.

- [ ] **Step 4: Commit**

```bash
git add src/components/manager/CompliancePanel.tsx
git commit -m "feat(manager): manual override button + confirm dialog (#216)"
```

---

## Task 9: Per-authority observability

**Files:**
- Create: `src/app/api/manager/bookings/[id]/compliance/route.ts` (GET)
- Create: `src/components/manager/CompliancePanel.tsx`
- Modify: `src/components/manager/BookingGuestsSection.tsx` (mount the panel)

- [ ] **Step 1: GET endpoint returning compliance_submissions for the booking**

```ts
// src/app/api/manager/bookings/[id]/compliance/route.ts
import { NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth/require-auth";
import { createAdminClient } from "@/lib/supabase/admin";

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const auth = await requireAuth();
  if (auth.error) return auth.error;
  const admin = createAdminClient();
  const { data } = await admin
    .from("compliance_submissions")
    .select("authority, success, submission_ref, error_message, created_at")
    .eq("booking_id", id)
    .order("created_at", { ascending: false });
  return NextResponse.json({ submissions: data ?? [] });
}
```

- [ ] **Step 2: CompliancePanel renders per-authority status**

Group `submissions` by `authority`, take the latest per authority. For each, show a DS `Badge`: success → "✅ Inviato · prot. {submission_ref}", failure → "❌ {error_message}", none → "⏳ In sospeso". Label authorities: `alloggiati_web` → "Questura (Alloggiati Web)", `ros1000` → "ROS 1000 (Regione Toscana)", `manual_override` → "Registrazione manuale". Fetch from the Task-1 endpoint on mount. Use `src/components/ui/*` only.

- [ ] **Step 3: Mount in BookingGuestsSection**

Render `<CompliancePanel bookingId={...} checkinType={...} manifestComplete={...} />` in `src/components/manager/BookingGuestsSection.tsx` near the compliance/action area (around line 517 collapsible content).

- [ ] **Step 4: Manual verification**

Run `pnpm dev`, open a booking with at least one `compliance_submissions` row. Confirm the panel shows the protocol number on success and the error on failure.

- [ ] **Step 5: Commit**

```bash
git add "src/app/api/manager/bookings/[id]/compliance" src/components/manager/CompliancePanel.tsx src/components/manager/BookingGuestsSection.tsx
git commit -m "feat(manager): per-authority compliance status panel (#216)"
```

---

## Task 10: Dry-run test submission (Alloggiati `Test`)

**Files:**
- Modify: `src/lib/compliance/alloggiati-api.ts` (add `testAlloggiatiSubmission`)
- Create: `src/app/api/manager/bookings/[id]/compliance-test/route.ts`
- Modify: `src/components/manager/CompliancePanel.tsx` (add "Prova invio" button)

- [ ] **Step 1: Implement the SOAP `Test` call**

In `alloggiati-api.ts`, add a `testSchedule(wsKey, content)` helper that calls `soapCall("Test", ...)` (same envelope as `SendSchedule` but action `Test`; the WCF op validates without registering and returns per-row `Esito`/`ErroreDettaglio`). Then:

```ts
export async function testAlloggiatiSubmission(
  bookingId: string, wsUser: string, wsPassword: string,
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  admin: SupabaseClient<any, any, any>,
): Promise<{ ok: boolean; rowErrors: string[]; error?: string }> {
  try {
    // reuse the same booking → txt build path as submit (extract the shared
    // "build txt for booking" code into a helper if it is currently inline)
    const content = await buildTxtForBooking(bookingId, admin); // Buffer
    const wsKey = await generaToken(wsUser, wsPassword);
    const xml = await testSchedule(wsKey, content);
    const rowErrors = extractAllTags(xml, "ErroreDettaglio").filter(Boolean);
    return { ok: rowErrors.length === 0, rowErrors };
  } catch (err) {
    return { ok: false, rowErrors: [], error: err instanceof Error ? err.message : String(err) };
  }
}
```

Extract the existing inline "fetch booking + generate `.txt`" logic from `submitAlloggiatiForBooking` into a private `buildTxtForBooking(bookingId, admin)` so both submit and test share it (DRY). Add `extractAllTags` (a global-match variant of `extractTag`).

- [ ] **Step 2: Test endpoint (no DB writes)**

```ts
// src/app/api/manager/bookings/[id]/compliance-test/route.ts
import { NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth/require-auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { testAlloggiatiSubmission } from "@/lib/compliance/alloggiati-api";

export async function POST(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const auth = await requireAuth();
  if (auth.error) return auth.error;
  const admin = createAdminClient();
  const { data: b } = await admin.from("bookings").select(
    "rooms!inner(properties!inner(alloggiati_ws_user, alloggiati_ws_password))").eq("id", id).maybeSingle();
  // unwrap nested property creds (mirror the unwrap style used elsewhere)
  const prop = ((Array.isArray(b?.rooms) ? b?.rooms[0] : b?.rooms) as { properties?: { alloggiati_ws_user?: string; alloggiati_ws_password?: string } } | null)?.properties;
  if (!prop?.alloggiati_ws_user || !prop?.alloggiati_ws_password)
    return NextResponse.json({ error: "Credenziali Alloggiati non configurate" }, { status: 400 });
  const result = await testAlloggiatiSubmission(id, prop.alloggiati_ws_user, prop.alloggiati_ws_password, admin);
  return NextResponse.json(result);
}
```

- [ ] **Step 3: "Prova invio" button in CompliancePanel**

Add a secondary DS `Button` "Prova invio (test)" that POSTs to `compliance-test` and renders `ok` (green "Validazione OK — nessun errore") or the `rowErrors`/`error` list. Show only when Alloggiati creds are configured. Note in the UI copy: "Non registra nulla — valida solo i dati."

- [ ] **Step 4: ROS 1000 dry-run check**

Inspect the ROS 1000 WSDL for a validation/test op. If present, mirror Steps 1-3 for ROS. If absent, render a note in the panel: "ROS 1000: test invio non disponibile — usa Verifica connessione (credenziali)." Do NOT fake a ROS test.

- [ ] **Step 5: Typecheck + manual verification + commit**

Run: `npx tsc --noEmit` (expect clean). Then `pnpm dev` and click "Prova invio" on a booking with Alloggiati creds (use the staging test credentials) — confirm it returns a validation result without creating a `compliance_submissions` success row.

```bash
git add src/lib/compliance/alloggiati-api.ts "src/app/api/manager/bookings/[id]/compliance-test" src/components/manager/CompliancePanel.tsx
git commit -m "feat(compliance): Alloggiati dry-run test submission + Prova invio UI (#216)"
```

---

## Task 11: Remove the manifest_strict toggle

**Files:**
- Modify: `src/app/manager/settings/property/page.tsx` (remove the toggle UI + state)

- [ ] **Step 1: Find all references**

Run: `grep -rn "manifest_strict" src/`
Expected: references in `src/app/manager/settings/property/page.tsx` (UI/state) and possibly a comment in the cron. List them.

- [ ] **Step 2: Remove the toggle**

Delete the `manifest_strict` form control, its state, and its read/write in the settings save handler in `property/page.tsx`. Remove any stale comments referencing it in the cron.

- [ ] **Step 3: Verify no reads remain**

Run: `grep -rn "manifest_strict" src/`
Expected: NO matches (migration 094 can now safely drop the column on staging+prod at promote time).

- [ ] **Step 4: Typecheck + commit**

Run: `npx tsc --noEmit` (expect clean).

```bash
git add src/app/manager/settings/property/page.tsx src/app/api/cron/access-info-send
git commit -m "chore(settings): remove legacy manifest_strict toggle (#216)"
```

---

## Task 12: Full suite, docs, and issue closure

**Files:**
- Modify: `CLAUDE.md`

- [ ] **Step 1: Run the full test suite + lint + typecheck**

Run: `npx vitest run && npx tsc --noEmit && npx eslint src/lib/checkin src/lib/compliance "src/app/api/manager/bookings/[id]"`
Expected: all green, lint clean.

- [ ] **Step 2: Update CLAUDE.md**

In the check-in/compliance section, document: access code now gates on compliance submission success (hard-gate) per configured provider; hourly retry; manual override (`POST /api/manager/bookings/[id]/release-access`) writes a `manual_override` row + audit; per-authority panel + dry-run "Prova invio"; `manifest_strict` removed. Add the new tables/columns note (092-094).

- [ ] **Step 3: Update docs/architecture.html if needed**

Add the new endpoints (`release-access`, `compliance`, `compliance-test`) to the API layer in `docs/architecture.html` per the CLAUDE.md maintenance rule.

- [ ] **Step 4: Commit + push to staging**

```bash
git add CLAUDE.md docs/architecture.html
git commit -m "docs: automated check-in compliance gate (#216)"
git push origin main
```

- [ ] **Step 5: Apply migration 094 to staging, smoke-test, then close #216**

Apply 094 (drop manifest_strict) to staging now that no code reads it. Smoke-test on staging: a booking with Alloggiati test creds + complete manifest → cron/portal release blocked until a successful (test-credential) submission, panel shows protocol, override releases + audits. Then comment results on #216 and close. Production migrations (092-094) apply at promote time.

---

## Self-Review notes (author)

- **Spec coverage:** §1 submit-outcome→T3; §2 gate→T4; §3 cron→T6; §4 migrations→T1; §5 alert→T5; §6 override→T7+T8; §7 cleanup→T11; §8 observability→T9; §9 dry-run→T10; §10 tests/docs→T2,T4,T5,T7 + T12. All covered.
- **Cross-task type consistency:** `SubmitResult` defined in T2 (`compliance-gate.ts`), consumed in T3/T4; `releaseAccessCodeIfReady` opts arg added in T7 and used by T7's endpoint; `alertHostComplianceFailure` signature defined in T5, called in T4.
- **Verify-against-real-code flags (do at execution):** exact `requireAuth` import path + return shape; `audit_logs` column names; the Slack per-property sender name in `src/lib/slack.ts`; whether `maybeSendManifestReminder` already throttles; the ROS 1000 WSDL test op.
