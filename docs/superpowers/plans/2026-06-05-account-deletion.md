# Account Deletion Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Let a host delete their own Bedly account: OTP-confirmed, immediate, adaptive (clean hard-delete when there's no fiscal/compliance data, otherwise anonymize host PII + keep the legally-required records), cancelling Stripe and signing the user out.

**Architecture:** A testable orchestration helper (`src/lib/account/delete-account.ts`) computes `hasRetainedData` and performs the branch (A: delete properties cascade / B: archive + scrub), deletes collaborators, cancels Stripe, writes an audit row, then hard-deletes the auth user. A thin route (`POST /api/account/delete`) authenticates, re-verifies via email OTP, and calls the helper. The Account settings page gets a destructive section + confirmation dialog; a public `/account-deleted` page is the landing after sign-out.

**Tech Stack:** Next.js route handlers, Supabase (server + admin clients), Stripe, Vitest, DS components.

**Spec:** `docs/superpowers/specs/2026-06-05-account-deletion-design.md`

---

## File Structure

- `supabase/migrations/096_properties_archived_at.sql` — **create** — `properties.archived_at`.
- `src/lib/audit-log.ts` — **modify** — add `"account.delete"` to `AuditAction`.
- `src/lib/account/delete-account.ts` — **create** — `hasRetainedData()` + `deleteAccount()`.
- `src/lib/account/__tests__/delete-account.test.ts` — **create**.
- `src/app/api/account/delete/route.ts` — **create** — auth + OTP verify + call helper.
- `src/app/api/account/delete/__tests__/route.test.ts` — **create**.
- `src/lib/i18n/translations.ts` — **modify** — deletion + goodbye keys.
- `src/app/manager/settings/account/page.tsx` — **modify** — destructive section + dialog.
- `src/app/account-deleted/page.tsx` — **create** — public goodbye page.
- `CLAUDE.md`, `docs/architecture.html` — **modify**.

---

## Task 1: Migration — `properties.archived_at`

**Files:** Create `supabase/migrations/096_properties_archived_at.sql`.

- [ ] **Step 1: Create the migration**

```sql
-- 096_properties_archived_at.sql
-- Soft-delete / archive flag for properties. Set when a host deletes their
-- account while fiscal/compliance records must be retained (the property is
-- kept, ownerless + archived, so its legally-required bookings/payments/
-- compliance rows survive). Mirrors bookings.archived_at (migration 083).
ALTER TABLE properties ADD COLUMN IF NOT EXISTS archived_at timestamptz;
```

- [ ] **Step 2: Verify it parses** (no DB apply in this task — the controller applies to staging out-of-band):

Run: `grep -c "archived_at" supabase/migrations/096_properties_archived_at.sql`
Expected: `2`

- [ ] **Step 3: Commit**

```bash
git add supabase/migrations/096_properties_archived_at.sql
git commit -m "feat(db): properties.archived_at for account-deletion archival"
```

---

## Task 2: Deletion orchestration helper + audit action

**Files:**
- Modify: `src/lib/audit-log.ts`
- Create: `src/lib/account/delete-account.ts`
- Test: `src/lib/account/__tests__/delete-account.test.ts`

Read `src/lib/audit-log.ts` first — `AuditAction` is a string union (line 3) and `auditLog()` is a fire-and-forget helper. We do NOT use `auditLog()` here (it would race the user deletion); instead we insert the audit row synchronously via the admin client before deleting the user. But the action string must be a valid `AuditAction`.

- [ ] **Step 1: Add the audit action**

In `src/lib/audit-log.ts`, add to the `AuditAction` union (after `"export.csv"`):
```ts
  | "account.delete"
```

- [ ] **Step 2: Write the failing test** `src/lib/account/__tests__/delete-account.test.ts`

```ts
import { describe, it, expect, vi, beforeEach } from "vitest";
import { hasRetainedData, deleteAccount } from "../delete-account";

// A table-switching recording mock for the Supabase admin client.
function makeAdmin(opts: {
  properties?: Array<{ id: string; settings: Record<string, unknown> }>;
  retained?: Partial<Record<"payments" | "compliance_submissions" | "booking_guests" | "rental_agreements", number>>;
  collaboratorAuthIds?: string[];
}) {
  const calls = {
    propertiesDeleted: false,
    propertyUpdates: [] as Array<Record<string, unknown>>,
    deletedUsers: [] as string[],
    auditInserts: [] as Array<Record<string, unknown>>,
  };
  const props = opts.properties ?? [];
  const propIds = props.map((p) => p.id);

  const admin = {
    from(table: string) {
      return {
        select: (_cols?: string, _o?: unknown) => {
          // properties owned by user
          if (table === "properties") {
            return {
              eq: () => Promise.resolve({ data: props, error: null }),
            };
          }
          // team_members collaborators
          if (table === "team_members") {
            return {
              in: () => ({
                not: () => Promise.resolve({
                  data: (opts.collaboratorAuthIds ?? []).map((id) => ({ auth_user_id: id })),
                  error: null,
                }),
              }),
            };
          }
          // retained-data count probes: .in(...).limit(1) → return rows or []
          const n = opts.retained?.[table as keyof typeof opts.retained] ?? 0;
          const rows = n > 0 ? [{ id: "x" }] : [];
          return {
            in: () => ({ limit: () => Promise.resolve({ data: rows, error: null }) }),
            limit: () => Promise.resolve({ data: rows, error: null }),
          };
        },
        delete: () => ({
          eq: () => {
            if (table === "properties") calls.propertiesDeleted = true;
            return Promise.resolve({ error: null });
          },
        }),
        update: (patch: Record<string, unknown>) => ({
          eq: () => {
            if (table === "properties") calls.propertyUpdates.push(patch);
            return Promise.resolve({ error: null });
          },
        }),
        insert: (row: Record<string, unknown>) => {
          if (table === "audit_logs") calls.auditInserts.push(row);
          return Promise.resolve({ error: null });
        },
      };
    },
    auth: { admin: { deleteUser: (id: string) => { calls.deletedUsers.push(id); return Promise.resolve({ error: null }); } } },
  } as never;

  return { admin, calls, propIds };
}

const noStripe = null; // getStripe() may return null when unconfigured

beforeEach(() => vi.clearAllMocks());

describe("hasRetainedData", () => {
  it("false when no property has any retained rows", async () => {
    const { admin } = makeAdmin({});
    expect(await hasRetainedData(admin, [])).toBe(false);
  });
  it("true when a payment exists", async () => {
    const { admin } = makeAdmin({ retained: { payments: 1 } });
    expect(await hasRetainedData(admin, ["p1"])).toBe(true);
  });
  it("true when a compliance_submission exists", async () => {
    const { admin } = makeAdmin({ retained: { compliance_submissions: 1 } });
    expect(await hasRetainedData(admin, ["p1"])).toBe(true);
  });
});

describe("deleteAccount", () => {
  it("Branch A (no retained data): deletes properties, collaborators, then owner", async () => {
    const { admin, calls } = makeAdmin({
      properties: [{ id: "p1", settings: {} }],
      collaboratorAuthIds: ["collab-1"],
    });
    const res = await deleteAccount(admin, noStripe, { userId: "owner-1", email: "h@x.com" });
    expect(res.branch).toBe("A");
    expect(calls.propertiesDeleted).toBe(true);
    expect(calls.propertyUpdates).toHaveLength(0);
    expect(calls.deletedUsers).toEqual(["collab-1", "owner-1"]); // owner last
    expect(calls.auditInserts[0]).toMatchObject({ action: "account.delete" });
  });

  it("Branch B (retained data): archives + scrubs properties, keeps them, deletes owner last", async () => {
    const { admin, calls } = makeAdmin({
      properties: [{ id: "p1", settings: { hostPhone: "123", emergencyContact: "999", stripe_customer_id: "cus_1" } }],
      retained: { payments: 1 },
      collaboratorAuthIds: [],
    });
    const res = await deleteAccount(admin, noStripe, { userId: "owner-1", email: "h@x.com" });
    expect(res.branch).toBe("B");
    expect(calls.propertiesDeleted).toBe(false);
    expect(calls.propertyUpdates[0]).toMatchObject({ archived_at: expect.any(String), stripe_connect_account_id: null });
    // PII scrubbed out of settings
    const settings = calls.propertyUpdates[0].settings as Record<string, unknown>;
    expect(settings.hostPhone).toBeUndefined();
    expect(settings.emergencyContact).toBeUndefined();
    expect(calls.deletedUsers).toEqual(["owner-1"]);
  });

  it("cancels active Stripe subscriptions when a customer id is present", async () => {
    const cancel = vi.fn().mockResolvedValue({});
    const list = vi.fn().mockResolvedValue({ data: [{ id: "sub_1" }] });
    const stripe = { subscriptions: { list, cancel } } as never;
    const { admin } = makeAdmin({ properties: [{ id: "p1", settings: { stripe_customer_id: "cus_1" } }] });
    await deleteAccount(admin, stripe, { userId: "owner-1", email: "h@x.com" });
    expect(list).toHaveBeenCalledWith(expect.objectContaining({ customer: "cus_1" }));
    expect(cancel).toHaveBeenCalledWith("sub_1");
  });

  it("does not abort when Stripe cancellation throws", async () => {
    const stripe = { subscriptions: { list: vi.fn().mockRejectedValue(new Error("stripe down")), cancel: vi.fn() } } as never;
    const { admin, calls } = makeAdmin({ properties: [{ id: "p1", settings: { stripe_customer_id: "cus_1" } }] });
    const res = await deleteAccount(admin, stripe, { userId: "owner-1", email: "h@x.com" });
    expect(res.branch).toBe("A");
    expect(calls.deletedUsers).toContain("owner-1");
  });
});
```

- [ ] **Step 3: Run, confirm RED.** `npx vitest run src/lib/account/__tests__/delete-account.test.ts`

- [ ] **Step 4: Implement `src/lib/account/delete-account.ts`**

```ts
import type { SupabaseClient } from "@supabase/supabase-js";
import type Stripe from "stripe";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Admin = SupabaseClient<any, any, any>;

const RETAINED_TABLES = [
  { table: "payments", fk: "booking_id", via: "bookings" }, // probed via property→booking join below
] as const;

/**
 * True when the owner's properties have any legally-retained data
 * (fiscal/compliance) that must NOT be hard-deleted: a payment, an Alloggiati/
 * ROS submission, a guest manifest row, or an accepted rental agreement.
 *
 * Each probe is a cheap "exists" (select id, limit 1) scoped to the owner's
 * bookings/properties.
 */
export async function hasRetainedData(admin: Admin, propertyIds: string[]): Promise<boolean> {
  if (propertyIds.length === 0) return false;

  // booking ids for these properties (payments / booking_guests / rental_agreements
  // hang off bookings; compliance_submissions has property_id directly).
  const { data: bookings } = await admin
    .from("bookings")
    .select("id")
    .in("room_id", await roomIdsForProperties(admin, propertyIds));
  const bookingIds = (bookings ?? []).map((b: { id: string }) => b.id);

  // compliance_submissions by property
  const comp = await admin.from("compliance_submissions").select("id").in("property_id", propertyIds).limit(1);
  if ((comp.data ?? []).length > 0) return true;

  if (bookingIds.length > 0) {
    for (const table of ["payments", "booking_guests"]) {
      const r = await admin.from(table).select("id").in("booking_id", bookingIds).limit(1);
      if ((r.data ?? []).length > 0) return true;
    }
    const agr = await admin
      .from("rental_agreements")
      .select("id")
      .in("booking_id", bookingIds)
      .eq("status", "accepted")
      .limit(1);
    if ((agr.data ?? []).length > 0) return true;
  }
  return false;
}

async function roomIdsForProperties(admin: Admin, propertyIds: string[]): Promise<string[]> {
  const { data } = await admin.from("rooms").select("id").in("property_id", propertyIds);
  return (data ?? []).map((r: { id: string }) => r.id);
}

async function cancelStripeForCustomer(stripe: Stripe | null, customerId: string | undefined): Promise<void> {
  if (!stripe || !customerId) return;
  try {
    const subs = await stripe.subscriptions.list({ customer: customerId, status: "active", limit: 100 });
    for (const sub of subs.data) {
      await stripe.subscriptions.cancel(sub.id);
    }
  } catch (err) {
    console.error("[deleteAccount] Stripe cancellation failed (continuing):", err);
  }
}

export interface DeleteAccountResult {
  branch: "A" | "B";
  propertyCount: number;
}

/**
 * Delete a host's account. Adaptive:
 *  A (no retained data) → hard-delete properties (cascade) + collaborators + owner.
 *  B (retained data)    → archive + scrub PII on properties, keep legal records,
 *                          delete collaborators + owner.
 * Owner auth user is deleted LAST (irreversible final step). Stripe subscription
 * cancellation is best-effort.
 */
export async function deleteAccount(
  admin: Admin,
  stripe: Stripe | null,
  { userId, email }: { userId: string; email: string },
): Promise<DeleteAccountResult> {
  // Owned properties (+ settings for stripe customer + PII scrub).
  const { data: propsData } = await admin
    .from("properties")
    .select("id, settings")
    .eq("owner_user_id", userId);
  const properties = (propsData ?? []) as Array<{ id: string; settings: Record<string, unknown> | null }>;
  const propertyIds = properties.map((p) => p.id);

  // Collaborators (their auth users must be removed explicitly — no FK cascade).
  let collaboratorAuthIds: string[] = [];
  if (propertyIds.length > 0) {
    const { data: members } = await admin
      .from("team_members")
      .select("auth_user_id")
      .in("property_id", propertyIds)
      .not("auth_user_id", "is", null);
    collaboratorAuthIds = (members ?? [])
      .map((m: { auth_user_id: string | null }) => m.auth_user_id)
      .filter((x): x is string => !!x);
  }

  // Stripe: cancel subscriptions for the customer id stored on any property.
  const customerId = properties
    .map((p) => (p.settings as { stripe_customer_id?: string } | null)?.stripe_customer_id)
    .find((c): c is string => !!c);
  await cancelStripeForCustomer(stripe, customerId);

  const retained = await hasRetainedData(admin, propertyIds);
  const branch: "A" | "B" = retained ? "B" : "A";

  if (branch === "A") {
    // Hard delete — cascades rooms/bookings/extras/tasks/messages/ical/etc.
    if (propertyIds.length > 0) {
      await admin.from("properties").delete().eq("owner_user_id", userId);
    }
  } else {
    // Archive + scrub host PII; keep the rows (and their legal children).
    for (const p of properties) {
      const settings = { ...(p.settings ?? {}) } as Record<string, unknown>;
      delete settings.hostPhone;
      delete settings.emergencyContact;
      await admin
        .from("properties")
        .update({ archived_at: new Date().toISOString(), settings, stripe_connect_account_id: null })
        .eq("id", p.id);
    }
  }

  // Audit BEFORE deleting the owner (user_id is SET NULL on delete, row survives).
  await admin.from("audit_logs").insert({
    action: "account.delete",
    user_id: userId,
    resource_type: "account",
    resource_id: userId,
    metadata: { branch, property_count: propertyIds.length, email_domain: email.split("@")[1] ?? null },
  });

  // Delete collaborators' auth users, then the owner last.
  for (const id of collaboratorAuthIds) {
    await admin.auth.admin.deleteUser(id);
  }
  await admin.auth.admin.deleteUser(userId);

  return { branch, propertyCount: propertyIds.length };
}
```

NOTE for the implementer: the test's `makeAdmin` mock models `hasRetainedData` via simple `.in().limit()` probes and does NOT model the `rooms`/`bookings` lookups. Align the mock and implementation: the test mock returns `props` for `properties.select().eq()`, returns retained rows for `payments`/`compliance_submissions`/`booking_guests`/`rental_agreements` `.select().in().limit()`, and `[]` for `rooms`/`bookings`. Ensure `roomIdsForProperties` + the bookings lookup degrade gracefully (empty arrays) under the mock so the `payments`/`booking_guests` probes still run via `bookingIds`. **If the mock and implementation drift, prefer adjusting the mock to match this implementation's real call sequence (rooms → bookings → probes), keeping the same assertions.** Run the tests and iterate until green — the assertions (branch A/B, deletedUsers order, scrub, stripe) are the contract.

- [ ] **Step 5: Run GREEN.** `npx vitest run src/lib/account/__tests__/delete-account.test.ts` + `npx tsc --noEmit` clean.

- [ ] **Step 6: Commit**

```bash
git add src/lib/audit-log.ts src/lib/account/delete-account.ts src/lib/account/__tests__/delete-account.test.ts
git commit -m "feat(account): deleteAccount orchestration + hasRetainedData"
```

---

## Task 3: API route — `POST /api/account/delete`

**Files:** Create `src/app/api/account/delete/route.ts` + `__tests__/route.test.ts`.

Read `src/app/api/auth/verify-otp/route.ts` for the OTP verify pattern (`createClient()` server client + `supabase.auth.verifyOtp({ email, token, type: "email" })`) and `src/lib/supabase/auth-guard.ts` for `requireAuth`.

- [ ] **Step 1: Write the failing test** `src/app/api/account/delete/__tests__/route.test.ts`

```ts
import { describe, it, expect, vi, beforeEach } from "vitest";

const requireAuth = vi.fn();
vi.mock("@/lib/supabase/auth-guard", () => ({ requireAuth: () => requireAuth() }));

const verifyOtp = vi.fn();
vi.mock("@/lib/supabase/server", () => ({ createClient: () => Promise.resolve({ auth: { verifyOtp } }) }));

vi.mock("@/lib/supabase/admin", () => ({ createAdminClient: () => ({}) }));
vi.mock("@/lib/stripe", () => ({ getStripe: () => null }));

const deleteAccount = vi.fn();
vi.mock("@/lib/account/delete-account", () => ({ deleteAccount: (...a: unknown[]) => deleteAccount(...a) }));

import { POST } from "../route";
const req = (body: unknown) => new Request("http://x", { method: "POST", body: JSON.stringify(body) }) as never;
beforeEach(() => vi.clearAllMocks());

it("401 when not authenticated", async () => {
  requireAuth.mockResolvedValue({ error: new Response("no", { status: 401 }) });
  const res = await POST(req({ code: "123456" }));
  expect(res.status).toBe(401);
});

it("401 on invalid OTP", async () => {
  requireAuth.mockResolvedValue({ error: null, user: { id: "u1", email: "h@x.com" } });
  verifyOtp.mockResolvedValue({ data: { user: null }, error: { message: "bad" } });
  const res = await POST(req({ code: "000000" }));
  expect(res.status).toBe(401);
  expect(deleteAccount).not.toHaveBeenCalled();
});

it("deletes the account on valid OTP", async () => {
  requireAuth.mockResolvedValue({ error: null, user: { id: "u1", email: "h@x.com" } });
  verifyOtp.mockResolvedValue({ data: { user: { id: "u1" } }, error: null });
  deleteAccount.mockResolvedValue({ branch: "A", propertyCount: 0 });
  const res = await POST(req({ code: "123456" }));
  expect(res.status).toBe(200);
  expect(deleteAccount).toHaveBeenCalledWith(expect.anything(), null, { userId: "u1", email: "h@x.com" });
  const json = await res.json();
  expect(json).toMatchObject({ ok: true, branch: "A" });
});
```

- [ ] **Step 2: Run, confirm RED.** `npx vitest run "src/app/api/account/delete"`

- [ ] **Step 3: Implement `src/app/api/account/delete/route.ts`**

```ts
import { NextResponse } from "next/server";
import { requireAuth } from "@/lib/supabase/auth-guard";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getStripe } from "@/lib/stripe";
import { deleteAccount } from "@/lib/account/delete-account";
import { rateLimit } from "@/lib/rate-limit";

export async function POST(request: Request) {
  const auth = await requireAuth();
  if (auth.error) return auth.error;
  const { user } = auth;
  if (!user.email) {
    return NextResponse.json({ error: "Account has no email" }, { status: 400 });
  }

  const ip = request.headers.get("x-forwarded-for")?.split(",")[0] || "unknown";
  const rl = await rateLimit(`account-delete:${ip}`, 5, 60 * 60 * 1000);
  if (!rl.success) return NextResponse.json({ error: "Too many attempts" }, { status: 429 });

  const body = (await request.json().catch(() => ({}))) as { code?: string };
  const code = (body.code ?? "").trim();
  if (!code) return NextResponse.json({ error: "Missing code" }, { status: 400 });

  // Re-authenticate via the email OTP the user just received.
  const supabase = await createClient();
  const { data, error } = await supabase.auth.verifyOtp({ email: user.email, token: code, type: "email" });
  if (error || !data.user) {
    return NextResponse.json({ error: "Invalid or expired code" }, { status: 401 });
  }

  const admin = createAdminClient();
  const result = await deleteAccount(admin, getStripe(), { userId: user.id, email: user.email });

  return NextResponse.json({ ok: true, branch: result.branch });
}
```

- [ ] **Step 4: Run GREEN (3 tests).** `npx vitest run "src/app/api/account/delete"` + `npx tsc --noEmit` clean.

- [ ] **Step 5: Commit**

```bash
git add "src/app/api/account/delete"
git commit -m "feat(api): POST /api/account/delete (OTP-verified)"
```

---

## Task 4: i18n keys

**Files:** Modify `src/lib/i18n/translations.ts`.

The translations object is flat: `"some.key": { en, it, de, fr }`; `TranslationKey = keyof typeof translations` (auto-derives). Add these keys near the existing `account.*` group. (The typed confirm word is localized via `account.deleteConfirmWord` so the UI compares the input against that value.)

- [ ] **Step 1: Add the keys**

```ts
"account.deleteTitle": { en: "Delete account", it: "Elimina account", de: "Konto löschen", fr: "Supprimer le compte" },
"account.deleteDesc": { en: "Permanently delete your account. This cannot be undone.", it: "Elimina definitivamente il tuo account. L'operazione è irreversibile.", de: "Lösche dein Konto endgültig. Dies kann nicht rückgängig gemacht werden.", fr: "Supprimez définitivement votre compte. Cette action est irréversible." },
"account.deleteButton": { en: "Delete my account", it: "Elimina il mio account", de: "Mein Konto löschen", fr: "Supprimer mon compte" },
"account.deleteDialogTitle": { en: "Delete your account?", it: "Eliminare il tuo account?", de: "Konto wirklich löschen?", fr: "Supprimer votre compte ?" },
"account.deleteDialogDesc": { en: "Your subscription will be cancelled and you'll be signed out. Records required by law (invoices, guest/police registrations) are kept anonymized as required.", it: "L'abbonamento verrà disdetto e verrai disconnesso. I documenti obbligatori per legge (fatture, registrazioni ospiti/autorità) sono conservati in forma anonimizzata come richiesto.", de: "Dein Abonnement wird gekündigt und du wirst abgemeldet. Gesetzlich vorgeschriebene Unterlagen (Rechnungen, Gäste-/Behördenmeldungen) werden anonymisiert aufbewahrt.", fr: "Votre abonnement sera résilié et vous serez déconnecté. Les documents requis par la loi (factures, déclarations clients/autorités) sont conservés de façon anonymisée." },
"account.deleteSendCode": { en: "Send confirmation code", it: "Invia codice di conferma", de: "Bestätigungscode senden", fr: "Envoyer le code de confirmation" },
"account.deleteCodeSent": { en: "We sent a code to your email.", it: "Abbiamo inviato un codice alla tua email.", de: "Wir haben dir einen Code per E-Mail gesendet.", fr: "Nous avons envoyé un code à votre adresse e-mail." },
"account.deleteCodeLabel": { en: "Confirmation code", it: "Codice di conferma", de: "Bestätigungscode", fr: "Code de confirmation" },
"account.deleteConfirmLabel": { en: "Type DELETE to confirm", it: "Digita ELIMINA per confermare", de: "Gib LÖSCHEN ein, um zu bestätigen", fr: "Tapez SUPPRIMER pour confirmer" },
"account.deleteConfirmWord": { en: "DELETE", it: "ELIMINA", de: "LÖSCHEN", fr: "SUPPRIMER" },
"account.deleteConfirmButton": { en: "Delete permanently", it: "Elimina definitivamente", de: "Endgültig löschen", fr: "Supprimer définitivement" },
"account.deleteFailed": { en: "Could not delete the account. Please try again.", it: "Impossibile eliminare l'account. Riprova.", de: "Konto konnte nicht gelöscht werden. Bitte versuche es erneut.", fr: "Impossible de supprimer le compte. Veuillez réessayer." },
"accountDeleted.title": { en: "Your account has been deleted", it: "Il tuo account è stato eliminato", de: "Dein Konto wurde gelöscht", fr: "Votre compte a été supprimé" },
"accountDeleted.body": { en: "Records required by law are retained anonymized. You can sign up again anytime.", it: "I documenti obbligatori per legge sono conservati in forma anonimizzata. Puoi registrarti di nuovo quando vuoi.", de: "Gesetzlich vorgeschriebene Unterlagen werden anonymisiert aufbewahrt. Du kannst dich jederzeit neu registrieren.", fr: "Les documents requis par la loi sont conservés de façon anonymisée. Vous pouvez vous réinscrire à tout moment." },
"accountDeleted.home": { en: "Back to homepage", it: "Torna alla homepage", de: "Zur Startseite", fr: "Retour à l'accueil" },
```

- [ ] **Step 2: Verify** — `npx tsc --noEmit` clean (auto-derived `TranslationKey` picks up the new keys).

- [ ] **Step 3: Commit**

```bash
git add src/lib/i18n/translations.ts
git commit -m "i18n: account deletion + goodbye page keys"
```

---

## Task 5: Account settings — destructive section + dialog

**Files:** Modify `src/app/manager/settings/account/page.tsx`.

The page is a client component using `useI18n()` (`t`, `locale`), `Card`/`CardContent`, `Button`, `Input`, `Label`, `toast`, and DS dialog primitives. Add a SECOND `Card` after the existing settings card (just before the closing `</div>`), plus the dialog. Use `useState` for dialog + flow state. For the OTP send, call the existing `/api/auth/send-otp`. For sign-out after deletion, use the browser Supabase client.

- [ ] **Step 1: Add imports**

At the top of the file, add:
```ts
import {
  ResponsiveDialog, ResponsiveDialogContent, ResponsiveDialogHeader,
  ResponsiveDialogTitle, ResponsiveDialogDescription, ResponsiveDialogFooter,
} from "@/components/ui/responsive-dialog";
import { Trash2 } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { useRouter } from "next/navigation";
```
(Confirm `@/lib/supabase/client` exports a browser `createClient`; if the project's browser client is named differently, use that. `useRouter` from `next/navigation`.)

- [ ] **Step 2: Add state + handlers inside the component**

After the existing state declarations, add:
```ts
  const router = useRouter();
  const [delOpen, setDelOpen] = useState(false);
  const [delCodeSent, setDelCodeSent] = useState(false);
  const [delSending, setDelSending] = useState(false);
  const [delCode, setDelCode] = useState("");
  const [delConfirmWord, setDelConfirmWord] = useState("");
  const [delBusy, setDelBusy] = useState(false);

  const userEmailForDelete = newEmail; // not the target — see Step 3 note

  async function sendDeleteCode(email: string) {
    setDelSending(true);
    try {
      await fetch("/api/auth/send-otp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      setDelCodeSent(true);
      toast.success(t("account.deleteCodeSent"));
    } catch {
      toast.error(t("common.error"));
    }
    setDelSending(false);
  }

  async function confirmDelete() {
    setDelBusy(true);
    try {
      const res = await fetch("/api/account/delete", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code: delCode.trim() }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || t("account.deleteFailed"));
      }
      await createClient().auth.signOut();
      router.push("/account-deleted");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : t("account.deleteFailed"));
      setDelBusy(false);
    }
  }
```

**Note (Step 2→3):** the page needs the *current user's* email to send the OTP. The page already loads the user for MFA/email sections — reuse whatever holds the signed-in user's email (e.g. a `currentEmail` state, or read it via `createClient().auth.getUser()` in an effect). If none exists, add:
```ts
  const [currentEmail, setCurrentEmail] = useState("");
  useEffect(() => { createClient().auth.getUser().then(({ data }) => setCurrentEmail(data.user?.email ?? "")); }, []);
```
and use `currentEmail` (NOT `newEmail`) in `sendDeleteCode`. Remove the placeholder `userEmailForDelete` line above.

- [ ] **Step 3: Add the destructive Card + dialog JSX**

Just before the final `</div>` of the page's return, add:
```tsx
      <Card>
        <CardContent className="space-y-3">
          <div className="flex items-center gap-2">
            <Trash2 size={16} className="text-destructive" />
            <h4 className="text-sm font-medium text-foreground">{t("account.deleteTitle")}</h4>
          </div>
          <p className="text-sm text-muted-foreground">{t("account.deleteDesc")}</p>
          <Button variant="destructive" onClick={() => setDelOpen(true)}>
            {t("account.deleteButton")}
          </Button>
        </CardContent>
      </Card>

      <ResponsiveDialog open={delOpen} onOpenChange={(o) => { if (!delBusy) { setDelOpen(o); if (!o) { setDelCodeSent(false); setDelCode(""); setDelConfirmWord(""); } } }}>
        <ResponsiveDialogContent>
          <ResponsiveDialogHeader>
            <ResponsiveDialogTitle>{t("account.deleteDialogTitle")}</ResponsiveDialogTitle>
            <ResponsiveDialogDescription>{t("account.deleteDialogDesc")}</ResponsiveDialogDescription>
          </ResponsiveDialogHeader>
          <div className="px-4 pb-2 space-y-3">
            {!delCodeSent ? (
              <Button variant="outline" onClick={() => sendDeleteCode(currentEmail)} disabled={delSending || !currentEmail}>
                {delSending ? "..." : t("account.deleteSendCode")}
              </Button>
            ) : (
              <>
                <div className="space-y-1.5">
                  <Label>{t("account.deleteCodeLabel")}</Label>
                  <Input value={delCode} onChange={(e) => setDelCode(e.target.value)} inputMode="numeric" autoComplete="one-time-code" />
                </div>
                <div className="space-y-1.5">
                  <Label>{t("account.deleteConfirmLabel")}</Label>
                  <Input value={delConfirmWord} onChange={(e) => setDelConfirmWord(e.target.value)} />
                </div>
              </>
            )}
          </div>
          <ResponsiveDialogFooter>
            <Button variant="outline" onClick={() => { setDelOpen(false); setDelCodeSent(false); setDelCode(""); setDelConfirmWord(""); }} disabled={delBusy}>
              {t("common.cancel")}
            </Button>
            <Button
              variant="destructive"
              onClick={confirmDelete}
              disabled={delBusy || !delCodeSent || delCode.trim().length === 0 || delConfirmWord.trim().toUpperCase() !== t("account.deleteConfirmWord").toUpperCase()}
            >
              {delBusy ? "..." : t("account.deleteConfirmButton")}
            </Button>
          </ResponsiveDialogFooter>
        </ResponsiveDialogContent>
      </ResponsiveDialog>
```
(If `common.cancel` doesn't exist as a key, reuse an existing cancel/close key the page already uses, or add `common.cancel`.)

- [ ] **Step 4: Verify** — `npx tsc --noEmit` clean; `npx eslint src/app/manager/settings/account/page.tsx` clean (resolve any unused-import). Manual (later, `pnpm dev`): the destructive card appears; "Send code" → email; the Delete button enables only when a code is entered AND the confirm word matches the locale word.

- [ ] **Step 5: Commit**

```bash
git add src/app/manager/settings/account/page.tsx
git commit -m "feat(account): delete-account destructive section + OTP confirm dialog"
```

---

## Task 6: Public goodbye page

**Files:** Create `src/app/account-deleted/page.tsx`.

This sits at the app root (no auth gate — there's no middleware; root pages are public). Keep it a simple client component so it can use `useI18n()`.

- [ ] **Step 1: Create the page**

```tsx
"use client";

import Link from "next/link";
import { useI18n } from "@/lib/i18n/context";
import { Button } from "@/components/ui/button";
import { CheckCircle2 } from "lucide-react";

export default function AccountDeletedPage() {
  const { t } = useI18n();
  return (
    <main className="min-h-[60vh] flex items-center justify-center px-6 py-16">
      <div className="max-w-md text-center space-y-4">
        <CheckCircle2 size={40} className="text-primary mx-auto" />
        <h1 className="text-xl font-semibold text-foreground">{t("accountDeleted.title")}</h1>
        <p className="text-sm text-muted-foreground">{t("accountDeleted.body")}</p>
        <Button asChild>
          <Link href="/">{t("accountDeleted.home")}</Link>
        </Button>
      </div>
    </main>
  );
}
```

- [ ] **Step 2: Verify** — `npx tsc --noEmit` clean. Confirm `useI18n()` works outside the manager layout (the i18n provider is in the root layout — check `src/app/layout.tsx`; if the provider is NOT at root, wrap this page's content in the same provider the other public pages use, or render the English fallback). If `useI18n` requires a provider not present at root, make the page use the same provider wrapper that `/login` uses.

- [ ] **Step 3: Commit**

```bash
git add src/app/account-deleted/page.tsx
git commit -m "feat(account): public account-deleted goodbye page"
```

---

## Task 7: Full verification + docs

- [ ] **Step 1: Full suite + typecheck**

```bash
rm -rf .next/dev/types .next/types
npx vitest run && npx tsc --noEmit && npx eslint src/lib/account src/app/api/account "src/app/account-deleted" src/app/manager/settings/account/page.tsx
```
Expected: all green.

- [ ] **Step 2: Docs**

In `CLAUDE.md`, add a bullet to the latest session block: self-service account deletion shipped — `POST /api/account/delete` (OTP-verified), adaptive (Branch A hard-delete when no fiscal/compliance data; Branch B archive `properties.archived_at` + scrub host PII + keep payments/compliance/booking_guests/rental_agreements), cancels Stripe subscriptions, deletes collaborators + owner auth user, signs out to `/account-deleted`. Migration 096 (`properties.archived_at`). Re-auth via email OTP (no passwords in auth-v2).

In `docs/architecture.html`: add an API node `POST /api/account/delete` (auth + OTP re-auth → deleteAccount helper → cascade/anonymize + Stripe cancel + auth delete); add the `/account-deleted` page node; note `properties.archived_at` on the properties DB node.

- [ ] **Step 3: Commit**

```bash
git add CLAUDE.md docs/architecture.html
git commit -m "docs: account deletion"
```

---

## Self-Review notes (author)

- **Spec coverage:** migration → T1; adaptive deleteAccount + hasRetainedData + audit → T2; OTP-verified route → T3; i18n → T4; destructive UI + OTP/confirm dialog + sign-out → T5; goodbye page → T6; verify + docs → T7. All spec sections covered.
- **Type consistency:** `deleteAccount(admin, stripe, { userId, email }) → { branch, propertyCount }` defined T2, called identically in T3. `hasRetainedData(admin, propertyIds)` T2. `"account.delete"` audit action added T2, used in T2's insert. i18n keys added T4, consumed T5/T6.
- **Branch correctness:** A = no retained data → `properties.delete()` (cascade); B = retained → archive + scrub, keep rows. Owner deleted LAST in both. Stripe best-effort.
- **Verify-at-exec flags:** (1) the `delete-account.test.ts` mock must match the real call sequence in `hasRetainedData` (rooms → bookings → probes) — the implementer aligns mock↔impl, keeping the documented assertions; (2) browser Supabase client import path for sign-out; (3) current-user email source on the account page; (4) `useI18n` availability on the root-level `/account-deleted` page; (5) `common.cancel` key existence.
- **Migration ordering:** 096 must be applied to staging before the Branch-B archive path runs there; controller applies it (staging now, prod at promote) — same discipline as 094/095.
