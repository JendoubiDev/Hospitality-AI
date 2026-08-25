# Multi-guest Check-in Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the broken pre-Consent StepShare with a post-Consent "Gestione ospiti" dashboard that lets the booker share companion links, fill data for minors and (with disclaimer) adults, while companions complete their own mini-wizard at /guest-doc/[token].

**Architecture:** Wizard ends at Consent; a new `/stay/[id]/guests` route is the source of truth for group progress. Backend adds `link_opened_at`, `submitted_by`, `booker_notified_at`, `manual_consent_at` columns to `booking_guests`. A pure `deriveGuestState()` helper centralises the state machine. Compliance gating + cron reminders read derived state.

**Tech Stack:** Next.js 14 App Router, Supabase Postgres (migrations via `supabase/migrations/`), Vitest, Tailwind+DS, Resend for email, existing HMAC booking token + guest doc token.

**Spec:** `docs/superpowers/specs/2026-06-02-multi-guest-checkin-design.md`

---

## File Structure

**New files:**
- `supabase/migrations/091_booking_guests_companion_state.sql`
- `src/lib/booking-guests/state.ts`
- `src/lib/booking-guests/__tests__/state.test.ts`
- `src/app/api/stay/[bookingId]/guests/route.ts`
- `src/app/api/stay/[bookingId]/guests/__tests__/route.test.ts`
- `src/app/api/stay/[bookingId]/guests/[guestId]/fill/route.ts`
- `src/app/api/stay/[bookingId]/guests/[guestId]/fill/__tests__/route.test.ts`
- `src/app/api/stay/[bookingId]/guests/[guestId]/resend/route.ts`
- `src/app/api/stay/[bookingId]/guests/[guestId]/resend/__tests__/route.test.ts`
- `src/app/api/cron/companion-reminders/route.ts`
- `src/app/api/cron/companion-reminders/__tests__/route.test.ts`
- `src/lib/email/companion-reminder.ts`
- `src/lib/email/booker-companion-missing.ts`
- `src/app/stay/[bookingId]/guests/page.tsx`
- `src/components/stay/guests/GuestDashboard.tsx`
- `src/components/stay/guests/BookerCard.tsx`
- `src/components/stay/guests/CompanionCard.tsx`
- `src/components/stay/guests/MinorCard.tsx`
- `src/components/stay/guests/CompileSelfModal.tsx`

**Modified:**
- `src/lib/supabase/database.types.ts` (regen)
- `src/app/api/stay/[bookingId]/route.ts` (replace `isManifestComplete` call, add derived state for portal banner)
- `src/app/guest-doc/[token]/route.ts` and/or `src/app/api/guest-doc/[token]/route.ts` (link_opened_at + submitted_by='self')
- `src/app/stay/[bookingId]/check-in/types.ts` (`STEP_ORDER` drops `share`)
- `src/app/stay/[bookingId]/check-in/page.tsx` (drop `share` rendering + post-Consent redirect to dashboard)
- `src/app/stay/[bookingId]/page.tsx` (banner button targets dashboard route)
- `src/lib/i18n/translations.ts` (new keys for dashboard + modal + reminder copy)
- `src/lib/booking-guests/placeholders.ts` (no change to behaviour, just used)
- `src/app/api/stay/[bookingId]/guest-links/route.ts` (deprecation warning log)
- `src/app/api/cron/access-info-send/route.ts` or wherever `isManifestComplete` lives — switch to `isBookingFullyReady`
- `vercel.json` (new cron entry for companion-reminders)

---

## Task 1: Migration 091 — companion state columns

**Files:**
- Create: `supabase/migrations/091_booking_guests_companion_state.sql`

- [ ] **Step 1: Write the migration**

```sql
-- supabase/migrations/091_booking_guests_companion_state.sql
-- Multi-guest check-in redesign (spec
-- docs/superpowers/specs/2026-06-02-multi-guest-checkin-design.md).
-- Four columns drive the new state machine + audit trail.

alter table public.booking_guests
  add column if not exists link_opened_at timestamptz,
  add column if not exists submitted_by text,
  add column if not exists booker_notified_at timestamptz,
  add column if not exists manual_consent_at timestamptz;

alter table public.booking_guests
  add constraint booking_guests_submitted_by_check
  check (submitted_by in ('self', 'booker', 'booker_minor'));

comment on column public.booking_guests.link_opened_at is
  'First time the companion accessed /guest-doc/[token]. Idempotent — set once. '
  'Drives the "opened but not finished" badge in the booker dashboard.';
comment on column public.booking_guests.submitted_by is
  'Path of data entry: ''self'' (companion via mini-wizard), ''booker'' (booker '
  'via Compila io for an adult), ''booker_minor'' (booker for a minor). Source '
  'of truth for the manager review confidence display.';
comment on column public.booking_guests.booker_notified_at is
  'Last time we emailed the booker about this row being incomplete. At most '
  'one email per booking_guests row per booking lifetime.';
comment on column public.booking_guests.manual_consent_at is
  'Set when the booker confirms the Compila io disclaimer for an adult. Paired '
  'with an audit_logs entry (event=''guest.compiled_by_booker'').';
```

- [ ] **Step 2: Apply to staging**

Use the Supabase MCP `mcp__claude_ai_Supabase__apply_migration` with project_id `agtahelcbqaqhwaqqius`, name `091_booking_guests_companion_state`, and the SQL above.

- [ ] **Step 3: Verify**

```sql
select column_name, data_type
  from information_schema.columns
 where table_schema='public' and table_name='booking_guests'
   and column_name in ('link_opened_at','submitted_by','booker_notified_at','manual_consent_at');
```

Expected: 4 rows, types as declared.

```sql
select conname, pg_get_constraintdef(oid)
  from pg_constraint
 where conrelid='public.booking_guests'::regclass
   and conname='booking_guests_submitted_by_check';
```

Expected: 1 row with the CHECK clause.

- [ ] **Step 4: Commit + push**

```bash
git add supabase/migrations/091_booking_guests_companion_state.sql
git commit -m "feat(db): booking_guests companion state columns (migration 091)

Co-Authored-By: Claude Opus 4.7 (1M context) <noreply@anthropic.com>"
git push
```

---

## Task 2: Regen Supabase database types

**Files:**
- Modify: `src/lib/supabase/database.types.ts`

- [ ] **Step 1: Run generator**

Use `mcp__claude_ai_Supabase__generate_typescript_types` with project_id `agtahelcbqaqhwaqqius` and overwrite `src/lib/supabase/database.types.ts` via the Write tool.

- [ ] **Step 2: Verify new columns**

```bash
grep -E "link_opened_at|submitted_by|booker_notified_at|manual_consent_at" src/lib/supabase/database.types.ts | head -12
```

Expected: each column appears 3 times (Row, Insert, Update).

- [ ] **Step 3: Typecheck**

```bash
npx tsc --noEmit
```

Expected: 0 errors.

- [ ] **Step 4: Commit + push**

```bash
git add src/lib/supabase/database.types.ts
git commit -m "chore(types): regen for booking_guests companion state columns

Co-Authored-By: Claude Opus 4.7 (1M context) <noreply@anthropic.com>"
git push
```

---

## Task 3: deriveGuestState helper + tests

**Files:**
- Create: `src/lib/booking-guests/state.ts`
- Create: `src/lib/booking-guests/__tests__/state.test.ts`

- [ ] **Step 1: Write the test**

```ts
// src/lib/booking-guests/__tests__/state.test.ts
import { describe, it, expect } from "vitest";
import { deriveGuestState, type GuestStateInput } from "../state";

function row(overrides: Partial<GuestStateInput> = {}): GuestStateInput {
  return {
    doc_upload_token: null,
    link_opened_at: null,
    document_id: null,
    submitted_by: null,
    is_minor: false,
    ...overrides,
  };
}

describe("deriveGuestState", () => {
  it("returns 'pending' for a freshly created placeholder", () => {
    expect(deriveGuestState(row())).toBe("pending");
  });

  it("returns 'link_sent' when token is set but link never opened", () => {
    expect(deriveGuestState(row({ doc_upload_token: "tok" }))).toBe("link_sent");
  });

  it("returns 'opened' when link_opened_at is set but no document", () => {
    expect(
      deriveGuestState(
        row({ doc_upload_token: "tok", link_opened_at: "2026-06-02T10:00:00Z" }),
      ),
    ).toBe("opened");
  });

  it("returns 'self_done' when companion submitted via mini-wizard", () => {
    expect(deriveGuestState(row({ submitted_by: "self" }))).toBe("self_done");
  });

  it("returns 'manual_done' when booker submitted via Compila io", () => {
    expect(deriveGuestState(row({ submitted_by: "booker" }))).toBe("manual_done");
  });

  it("returns 'minor_done' when booker submitted for a minor", () => {
    expect(deriveGuestState(row({ submitted_by: "booker_minor", is_minor: true }))).toBe(
      "minor_done",
    );
  });
});
```

- [ ] **Step 2: Run — FAIL**

```bash
pnpm vitest run src/lib/booking-guests/__tests__/state.test.ts
```

Expected: module not found.

- [ ] **Step 3: Implement**

```ts
// src/lib/booking-guests/state.ts

/** All states the dashboard renders. Drives badge tone and available actions. */
export type GuestState =
  | "pending"
  | "link_sent"
  | "opened"
  | "self_done"
  | "manual_done"
  | "minor_done";

/** Minimal shape needed to compute state. Aligns with booking_guests row fields
 *  used in the SELECT statements that feed dashboards and crons. */
export interface GuestStateInput {
  doc_upload_token: string | null;
  link_opened_at: string | null;
  document_id: string | null;
  submitted_by: string | null;
  is_minor: boolean;
}

/**
 * Single source of truth for "where is this guest in the funnel". Pure
 * function — input is what we already SELECT, no DB call. Used by:
 *   - GET /api/stay/[bookingId]/guests (dashboard data)
 *   - the BookerCard / CompanionCard / MinorCard UI
 *   - companion-reminders cron (only sends to rows in 'pending'/'link_sent'/'opened')
 *   - isBookingFullyReady() (all rows in *_done before access-info release)
 *
 * The order of checks matters: submitted_by wins over link_opened_at wins over
 * doc_upload_token wins over default 'pending'.
 */
export function deriveGuestState(input: GuestStateInput): GuestState {
  if (input.submitted_by === "self") return "self_done";
  if (input.submitted_by === "booker") return "manual_done";
  if (input.submitted_by === "booker_minor") return "minor_done";
  if (input.link_opened_at && !input.document_id) return "opened";
  if (input.doc_upload_token) return "link_sent";
  return "pending";
}

/**
 * Convenience: a row is "done" once any of the terminal *_done states is set.
 * Used by isBookingFullyReady() and the dashboard progress counter.
 */
export function isGuestDone(state: GuestState): boolean {
  return state === "self_done" || state === "manual_done" || state === "minor_done";
}
```

- [ ] **Step 4: Run — PASS**

```bash
pnpm vitest run src/lib/booking-guests/__tests__/state.test.ts
```

Expected: 6 tests pass.

- [ ] **Step 5: Lint + typecheck**

```bash
pnpm lint 2>&1 | grep "error" | head -5
npx tsc --noEmit 2>&1 | head -5
```

Expected: 0 errors.

- [ ] **Step 6: Commit + push**

```bash
git add src/lib/booking-guests/state.ts src/lib/booking-guests/__tests__/state.test.ts
git commit -m "feat(booking-guests): deriveGuestState helper + 7-state machine

Co-Authored-By: Claude Opus 4.7 (1M context) <noreply@anthropic.com>"
git push
```

---

## Task 4: GET /api/stay/[bookingId]/guests

**Files:**
- Create: `src/app/api/stay/[bookingId]/guests/route.ts`
- Create: `src/app/api/stay/[bookingId]/guests/__tests__/route.test.ts`

- [ ] **Step 1: Write the test**

```ts
// src/app/api/stay/[bookingId]/guests/__tests__/route.test.ts
import { describe, it, expect, vi, beforeEach } from "vitest";
import { NextRequest } from "next/server";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/database.types";

vi.mock("@/lib/guide-token", () => ({ validateGuideToken: vi.fn() }));
vi.mock("@/lib/supabase/admin", () => ({ createAdminClient: vi.fn() }));
vi.mock("@/lib/rate-limit", () => ({
  rateLimit: vi.fn().mockResolvedValue({ success: true }),
}));
vi.mock("@/lib/booking-guests/placeholders", () => ({
  ensureCompanionPlaceholders: vi.fn().mockResolvedValue(undefined),
}));

import { GET } from "../route";
import { validateGuideToken } from "@/lib/guide-token";
import { createAdminClient } from "@/lib/supabase/admin";

beforeEach(() => vi.clearAllMocks());

type GuestRow = {
  id: string;
  full_name: string;
  is_minor: boolean;
  email: string | null;
  doc_upload_token: string | null;
  doc_upload_token_expires_at: string | null;
  link_opened_at: string | null;
  document_id: string | null;
  submitted_by: string | null;
  face_match_score: number | null;
  liveness_score: number | null;
  consent_given_at: string | null;
};

function admin({
  booking = { id: "b1", adults: 2, guest_id: "g-booker" },
  guests = [] as GuestRow[],
}: {
  booking?: { id: string; adults: number; guest_id: string | null };
  guests?: GuestRow[];
} = {}): SupabaseClient<Database> {
  return {
    from: vi.fn().mockImplementation((table: string) => {
      if (table === "bookings") {
        return {
          select: vi.fn().mockReturnThis(),
          eq: vi.fn().mockReturnThis(),
          maybeSingle: vi.fn().mockResolvedValue({ data: booking, error: null }),
        };
      }
      if (table === "booking_guests") {
        return {
          select: vi.fn().mockReturnThis(),
          eq: vi.fn().mockReturnThis(),
          order: vi.fn().mockResolvedValue({ data: guests, error: null }),
        };
      }
      return {};
    }),
  } as unknown as SupabaseClient<Database>;
}

function req(bookingId = "b1", token = "tok") {
  return new NextRequest(
    `http://localhost/api/stay/${bookingId}/guests?token=${token}`,
  );
}

describe("GET /api/stay/[bookingId]/guests", () => {
  it("returns 401 when token validation fails", async () => {
    vi.mocked(validateGuideToken).mockReturnValue(false);
    const res = await GET(req(), { params: Promise.resolve({ bookingId: "b1" }) });
    expect(res.status).toBe(401);
  });

  it("returns booker + companions with derived state", async () => {
    vi.mocked(validateGuideToken).mockReturnValue(true);
    vi.mocked(createAdminClient).mockReturnValue(
      admin({
        guests: [
          {
            id: "guest-booker",
            full_name: "Giuseppe Galati",
            is_minor: false,
            email: null,
            doc_upload_token: null,
            doc_upload_token_expires_at: null,
            link_opened_at: null,
            document_id: "doc-1",
            submitted_by: "self",
            face_match_score: 0.92,
            liveness_score: null,
            consent_given_at: "2026-06-02T15:00:00Z",
          },
          {
            id: "guest-companion",
            full_name: "Guest 2",
            is_minor: false,
            email: null,
            doc_upload_token: "tok-companion",
            doc_upload_token_expires_at: "2026-06-16T00:00:00Z",
            link_opened_at: null,
            document_id: null,
            submitted_by: null,
            face_match_score: null,
            liveness_score: null,
            consent_given_at: null,
          },
        ],
      }),
    );
    const res = await GET(req(), { params: Promise.resolve({ bookingId: "b1" }) });
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.booker.state).toBe("self_done");
    expect(body.companions).toHaveLength(1);
    expect(body.companions[0].state).toBe("link_sent");
    expect(body.companions[0].link).toContain("/guest-doc/tok-companion");
    expect(body.allComplete).toBe(false);
  });

  it("returns allComplete=true when every row is terminal", async () => {
    vi.mocked(validateGuideToken).mockReturnValue(true);
    vi.mocked(createAdminClient).mockReturnValue(
      admin({
        booking: { id: "b1", adults: 2, guest_id: "g-booker" },
        guests: [
          {
            id: "g1",
            full_name: "Booker",
            is_minor: false,
            email: null,
            doc_upload_token: null,
            doc_upload_token_expires_at: null,
            link_opened_at: null,
            document_id: "d1",
            submitted_by: "self",
            face_match_score: 0.9,
            liveness_score: null,
            consent_given_at: "2026-06-02T15:00:00Z",
          },
          {
            id: "g2",
            full_name: "Adulto 2",
            is_minor: false,
            email: null,
            doc_upload_token: "tok2",
            doc_upload_token_expires_at: "2026-06-16T00:00:00Z",
            link_opened_at: "2026-06-02T16:00:00Z",
            document_id: "d2",
            submitted_by: "self",
            face_match_score: 0.85,
            liveness_score: null,
            consent_given_at: "2026-06-02T16:30:00Z",
          },
        ],
      }),
    );
    const res = await GET(req(), { params: Promise.resolve({ bookingId: "b1" }) });
    const body = await res.json();
    expect(body.allComplete).toBe(true);
  });
});
```

- [ ] **Step 2: Run — FAIL**

```bash
pnpm vitest run src/app/api/stay/[bookingId]/guests/__tests__/route.test.ts
```

Expected: module not found.

- [ ] **Step 3: Implement**

```ts
// src/app/api/stay/[bookingId]/guests/route.ts
import { NextRequest, NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { validateGuideToken } from "@/lib/guide-token";
import { rateLimit } from "@/lib/rate-limit";
import { ensureCompanionPlaceholders } from "@/lib/booking-guests/placeholders";
import {
  deriveGuestState,
  isGuestDone,
  type GuestState,
} from "@/lib/booking-guests/state";

type DashboardGuest = {
  id: string;
  name: string;
  isMinor: boolean;
  state: GuestState;
  link: string | null;
  linkExpiresAt: string | null;
  openedAt: string | null;
  completedAt: string | null;
  faceScore: number | null;
  livenessScore: number | null;
};

function absLink(host: string, token: string | null): string | null {
  if (!token) return null;
  return `${host}/guest-doc/${token}`;
}

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ bookingId: string }> },
) {
  const { bookingId } = await params;
  const token = request.nextUrl.searchParams.get("token");
  if (!token || !validateGuideToken(bookingId, token)) {
    return NextResponse.json(
      { error: "Invalid or expired stay portal link" },
      { status: 401 },
    );
  }

  const ip = request.headers.get("x-forwarded-for")?.split(",")[0] || "unknown";
  const rl = await rateLimit(`guests-dashboard:${bookingId}:${ip}`, 60, 60 * 60 * 1000);
  if (!rl.success) {
    return NextResponse.json({ error: "Too many requests" }, { status: 429 });
  }

  const admin = createAdminClient();

  const { data: booking } = await admin
    .from("bookings")
    .select("id, adults, guest_id")
    .eq("id", bookingId)
    .maybeSingle();
  if (!booking) {
    return NextResponse.json({ error: "Booking not found" }, { status: 404 });
  }

  const expectedAdults = Math.max(1, (booking.adults as number) ?? 1);
  if (expectedAdults > 1) {
    await ensureCompanionPlaceholders(admin, bookingId, expectedAdults);
  }

  const { data: rows } = await admin
    .from("booking_guests")
    .select(
      "id, full_name, is_minor, email, doc_upload_token, doc_upload_token_expires_at, link_opened_at, document_id, submitted_by, face_match_score, liveness_score, consent_given_at",
    )
    .eq("booking_id", bookingId)
    .order("is_minor", { ascending: true })
    .order("created_at", { ascending: true });

  const all = rows ?? [];

  // Origin used for absolute share links.
  const origin = (() => {
    const proto = request.headers.get("x-forwarded-proto") ?? "https";
    const host = request.headers.get("host") ?? "staging.bedly.io";
    return `${proto}://${host}`;
  })();

  const allGuests: DashboardGuest[] = all.map((r) => ({
    id: r.id as string,
    name: (r.full_name as string) ?? "",
    isMinor: !!r.is_minor,
    state: deriveGuestState({
      doc_upload_token: r.doc_upload_token as string | null,
      link_opened_at: r.link_opened_at as string | null,
      document_id: r.document_id as string | null,
      submitted_by: r.submitted_by as string | null,
      is_minor: !!r.is_minor,
    }),
    link: absLink(origin, r.doc_upload_token as string | null),
    linkExpiresAt: (r.doc_upload_token_expires_at as string | null) ?? null,
    openedAt: (r.link_opened_at as string | null) ?? null,
    completedAt: (r.consent_given_at as string | null) ?? null,
    faceScore: (r.face_match_score as number | null) ?? null,
    livenessScore: (r.liveness_score as number | null) ?? null,
  }));

  // Booker is the row without doc_upload_token (the booker authenticates with
  // the booking-level HMAC, never gets a per-guest token). Companions are
  // every other adult row. Minors are companion-grouped under booker but
  // rendered separately by the UI.
  const booker = allGuests.find((g) => !g.isMinor && !g.link) ?? null;
  const companions = allGuests.filter((g) => g !== booker);

  const allComplete =
    allGuests.length > 0 &&
    allGuests.every((g) => isGuestDone(g.state));

  return NextResponse.json(
    {
      booker,
      companions,
      allComplete,
    },
    { headers: { "Cache-Control": "private, no-store" } },
  );
}
```

- [ ] **Step 4: Run — PASS**

```bash
pnpm vitest run src/app/api/stay/[bookingId]/guests/__tests__/route.test.ts
```

Expected: 3 tests pass.

- [ ] **Step 5: Lint + typecheck**

```bash
pnpm lint 2>&1 | grep "error" | head -5
npx tsc --noEmit 2>&1 | head -5
```

Expected: 0 errors.

- [ ] **Step 6: Commit + push**

```bash
git add src/app/api/stay/[bookingId]/guests/
git commit -m "feat(api): GET /stay/[id]/guests — single source of truth for the booker dashboard

Co-Authored-By: Claude Opus 4.7 (1M context) <noreply@anthropic.com>"
git push
```

---

## Task 5: POST /api/stay/[bookingId]/guests/[guestId]/fill

**Files:**
- Create: `src/app/api/stay/[bookingId]/guests/[guestId]/fill/route.ts`
- Create: `src/app/api/stay/[bookingId]/guests/[guestId]/fill/__tests__/route.test.ts`

- [ ] **Step 1: Write the test**

```ts
// src/app/api/stay/[bookingId]/guests/[guestId]/fill/__tests__/route.test.ts
import { describe, it, expect, vi, beforeEach } from "vitest";
import { NextRequest } from "next/server";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/database.types";

vi.mock("@/lib/guide-token", () => ({ validateGuideToken: vi.fn() }));
vi.mock("@/lib/supabase/admin", () => ({ createAdminClient: vi.fn() }));

import { POST } from "../route";
import { validateGuideToken } from "@/lib/guide-token";
import { createAdminClient } from "@/lib/supabase/admin";

beforeEach(() => vi.clearAllMocks());

function admin({
  guest = {
    id: "g2",
    booking_id: "b1",
    is_minor: false,
    submitted_by: null,
  },
  updateErr = null as { message: string } | null,
}: {
  guest?: {
    id: string;
    booking_id: string;
    is_minor: boolean;
    submitted_by: string | null;
  } | null;
  updateErr?: { message: string } | null;
} = {}): SupabaseClient<Database> {
  const updateMock = vi
    .fn()
    .mockReturnValue({
      eq: vi.fn().mockResolvedValue({ data: null, error: updateErr }),
    });
  const insertMock = vi.fn().mockResolvedValue({ data: null, error: null });
  return {
    from: vi.fn().mockImplementation((table: string) => {
      if (table === "booking_guests") {
        return {
          select: vi.fn().mockReturnThis(),
          eq: vi.fn().mockReturnThis(),
          maybeSingle: vi.fn().mockResolvedValue({ data: guest, error: null }),
          update: updateMock,
        };
      }
      if (table === "audit_logs") {
        return { insert: insertMock };
      }
      return {};
    }),
  } as unknown as SupabaseClient<Database>;
}

function req(body: unknown, token = "tok") {
  return new NextRequest(
    `http://localhost/api/stay/b1/guests/g2/fill?token=${token}`,
    { method: "POST", body: JSON.stringify(body) },
  );
}

const VALID_GUEST = {
  firstName: "Maria",
  lastName: "Rossi",
  birthDate: "1990-01-01",
  nationality: "IT",
  sex: "F",
  birthPlaceCountry: "IT",
  residenceCountry: "IT",
  docType: "passport",
  docNumber: "AB1234567",
  docIssuingCountry: "IT",
};

describe("POST /api/stay/[bookingId]/guests/[guestId]/fill", () => {
  it("returns 401 on bad token", async () => {
    vi.mocked(validateGuideToken).mockReturnValue(false);
    const res = await POST(
      req({ guest: VALID_GUEST, disclaimerAccepted: true }),
      { params: Promise.resolve({ bookingId: "b1", guestId: "g2" }) },
    );
    expect(res.status).toBe(401);
  });

  it("returns 400 when adult fill is missing disclaimer", async () => {
    vi.mocked(validateGuideToken).mockReturnValue(true);
    vi.mocked(createAdminClient).mockReturnValue(admin());
    const res = await POST(
      req({ guest: VALID_GUEST }),
      { params: Promise.resolve({ bookingId: "b1", guestId: "g2" }) },
    );
    expect(res.status).toBe(400);
  });

  it("returns 409 when guest is already submitted", async () => {
    vi.mocked(validateGuideToken).mockReturnValue(true);
    vi.mocked(createAdminClient).mockReturnValue(
      admin({ guest: { id: "g2", booking_id: "b1", is_minor: false, submitted_by: "self" } }),
    );
    const res = await POST(
      req({ guest: VALID_GUEST, disclaimerAccepted: true }),
      { params: Promise.resolve({ bookingId: "b1", guestId: "g2" }) },
    );
    expect(res.status).toBe(409);
  });

  it("fills an adult with disclaimer; writes audit + manual_consent_at", async () => {
    vi.mocked(validateGuideToken).mockReturnValue(true);
    const a = admin();
    vi.mocked(createAdminClient).mockReturnValue(a);
    const res = await POST(
      req({ guest: VALID_GUEST, disclaimerAccepted: true }),
      { params: Promise.resolve({ bookingId: "b1", guestId: "g2" }) },
    );
    expect(res.status).toBe(200);
    expect(a.from).toHaveBeenCalledWith("audit_logs");
  });

  it("fills a minor without requiring disclaimer", async () => {
    vi.mocked(validateGuideToken).mockReturnValue(true);
    vi.mocked(createAdminClient).mockReturnValue(
      admin({ guest: { id: "g3", booking_id: "b1", is_minor: true, submitted_by: null } }),
    );
    const res = await POST(
      req({
        guest: { ...VALID_GUEST, docType: undefined, docNumber: undefined, docIssuingCountry: undefined },
      }),
      { params: Promise.resolve({ bookingId: "b1", guestId: "g3" }) },
    );
    expect(res.status).toBe(200);
  });
});
```

- [ ] **Step 2: Run — FAIL**

```bash
pnpm vitest run "src/app/api/stay/[bookingId]/guests/[guestId]/fill/"
```

Expected: module not found.

- [ ] **Step 3: Implement**

```ts
// src/app/api/stay/[bookingId]/guests/[guestId]/fill/route.ts
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { createAdminClient } from "@/lib/supabase/admin";
import { validateGuideToken } from "@/lib/guide-token";

const guestFieldsSchema = z.object({
  firstName: z.string().min(1).max(200),
  lastName: z.string().min(1).max(200),
  birthDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  nationality: z.string().length(2),
  sex: z.enum(["M", "F"]).optional(),
  birthPlaceCountry: z.string().length(2).optional(),
  residenceCountry: z.string().length(2).optional(),
  docType: z
    .enum(["passport", "identity_card", "drivers_license", "residence_permit"])
    .optional(),
  docNumber: z.string().max(50).optional(),
  docIssuingCountry: z.string().length(2).optional(),
});

const bodySchema = z.object({
  guest: guestFieldsSchema,
  disclaimerAccepted: z.boolean().optional(),
});

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ bookingId: string; guestId: string }> },
) {
  const { bookingId, guestId } = await params;

  const token = request.nextUrl.searchParams.get("token");
  if (!token || !validateGuideToken(bookingId, token)) {
    return NextResponse.json(
      { error: "Invalid or expired stay portal link" },
      { status: 401 },
    );
  }

  const parsed = bodySchema.safeParse(await request.json().catch(() => ({})));
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid input" },
      { status: 400 },
    );
  }
  const { guest, disclaimerAccepted } = parsed.data;

  const admin = createAdminClient();

  const { data: target } = await admin
    .from("booking_guests")
    .select("id, booking_id, is_minor, submitted_by")
    .eq("id", guestId)
    .maybeSingle();
  if (!target || target.booking_id !== bookingId) {
    return NextResponse.json({ error: "Guest not found in this booking" }, { status: 404 });
  }
  if (target.submitted_by) {
    return NextResponse.json(
      { error: "Guest already completed" },
      { status: 409 },
    );
  }

  const isMinor = !!target.is_minor;

  if (!isMinor && disclaimerAccepted !== true) {
    return NextResponse.json(
      { error: "disclaimerAccepted is required when filling an adult companion" },
      { status: 400 },
    );
  }

  const now = new Date().toISOString();
  const submittedBy = isMinor ? "booker_minor" : "booker";

  const update: Record<string, unknown> = {
    first_name: guest.firstName,
    last_name: guest.lastName,
    full_name: `${guest.firstName} ${guest.lastName}`.trim(),
    birth_date: guest.birthDate,
    nationality: guest.nationality.toUpperCase(),
    sex: guest.sex ?? null,
    birth_place_country: guest.birthPlaceCountry?.toUpperCase() ?? null,
    residence_country: guest.residenceCountry?.toUpperCase() ?? null,
    doc_type: isMinor ? null : guest.docType ?? null,
    doc_number: isMinor ? null : guest.docNumber ?? null,
    doc_issuing_country: isMinor ? null : guest.docIssuingCountry?.toUpperCase() ?? null,
    submitted_by: submittedBy,
    consent_given_at: now,
  };
  if (!isMinor) {
    update.manual_consent_at = now;
  }

  const { error: updateErr } = await admin
    .from("booking_guests")
    .update(update)
    .eq("id", guestId);
  if (updateErr) {
    console.error("[stay guests fill] update failed", updateErr);
    return NextResponse.json({ error: "Could not save guest" }, { status: 500 });
  }

  // Audit log — disclaimer trail for the manual adult path. Skipped for
  // minors (parental authority is implicit; data still tracked on the row).
  if (!isMinor) {
    const ip =
      request.headers.get("x-forwarded-for")?.split(",")[0] ?? "unknown";
    const ua = request.headers.get("user-agent") ?? "unknown";
    await admin.from("audit_logs").insert({
      event: "guest.compiled_by_booker",
      target_id: guestId,
      metadata: {
        booking_id: bookingId,
        ip,
        user_agent: ua,
        disclaimer_text_version: "v1",
      },
    });
  }

  return NextResponse.json({ ok: true, submittedBy });
}
```

- [ ] **Step 4: Run — PASS**

```bash
pnpm vitest run "src/app/api/stay/[bookingId]/guests/[guestId]/fill/"
```

Expected: 5 tests pass.

- [ ] **Step 5: Lint + typecheck**

```bash
pnpm lint 2>&1 | grep "error" | head -5
npx tsc --noEmit 2>&1 | head -5
```

Expected: 0 errors.

- [ ] **Step 6: Commit + push**

```bash
git add src/app/api/stay/[bookingId]/guests/[guestId]/fill/
git commit -m "feat(api): POST /stay/[id]/guests/[guestId]/fill — Compila io for minors and adults

Adult path requires disclaimerAccepted: true and writes a
guest.compiled_by_booker entry to audit_logs with IP + UA +
disclaimer text version. Minor path skips the disclaimer
(parental authority is implicit) and the audit row.

Co-Authored-By: Claude Opus 4.7 (1M context) <noreply@anthropic.com>"
git push
```

---

## Task 6: POST /api/stay/[bookingId]/guests/[guestId]/resend

**Files:**
- Create: `src/app/api/stay/[bookingId]/guests/[guestId]/resend/route.ts`
- Create: `src/app/api/stay/[bookingId]/guests/[guestId]/resend/__tests__/route.test.ts`

- [ ] **Step 1: Write the test**

```ts
import { describe, it, expect, vi, beforeEach } from "vitest";
import { NextRequest } from "next/server";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/database.types";

vi.mock("@/lib/guide-token", () => ({ validateGuideToken: vi.fn() }));
vi.mock("@/lib/supabase/admin", () => ({ createAdminClient: vi.fn() }));

import { POST } from "../route";
import { validateGuideToken } from "@/lib/guide-token";
import { createAdminClient } from "@/lib/supabase/admin";

beforeEach(() => vi.clearAllMocks());

function admin({
  guest = { id: "g2", booking_id: "b1", email: null, is_minor: false },
}: {
  guest?: { id: string; booking_id: string; email: string | null; is_minor: boolean } | null;
} = {}): SupabaseClient<Database> {
  const update = vi.fn().mockReturnValue({
    eq: vi.fn().mockResolvedValue({ data: null, error: null }),
  });
  return {
    from: vi.fn().mockReturnValue({
      select: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      maybeSingle: vi.fn().mockResolvedValue({ data: guest, error: null }),
      update,
    }),
  } as unknown as SupabaseClient<Database>;
}

describe("POST /stay/[id]/guests/[guestId]/resend", () => {
  it("returns 401 on bad token", async () => {
    vi.mocked(validateGuideToken).mockReturnValue(false);
    const res = await POST(
      new NextRequest("http://localhost/api/stay/b1/guests/g2/resend?token=bad", {
        method: "POST",
      }),
      { params: Promise.resolve({ bookingId: "b1", guestId: "g2" }) },
    );
    expect(res.status).toBe(401);
  });

  it("rotates token and returns the new one", async () => {
    vi.mocked(validateGuideToken).mockReturnValue(true);
    vi.mocked(createAdminClient).mockReturnValue(admin());
    const res = await POST(
      new NextRequest("http://localhost/api/stay/b1/guests/g2/resend?token=ok", {
        method: "POST",
      }),
      { params: Promise.resolve({ bookingId: "b1", guestId: "g2" }) },
    );
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(typeof body.token).toBe("string");
    expect(body.token.length).toBeGreaterThan(10);
  });

  it("returns 404 when guest is not in this booking", async () => {
    vi.mocked(validateGuideToken).mockReturnValue(true);
    vi.mocked(createAdminClient).mockReturnValue(
      admin({ guest: { id: "g2", booking_id: "other", email: null, is_minor: false } }),
    );
    const res = await POST(
      new NextRequest("http://localhost/api/stay/b1/guests/g2/resend?token=ok", {
        method: "POST",
      }),
      { params: Promise.resolve({ bookingId: "b1", guestId: "g2" }) },
    );
    expect(res.status).toBe(404);
  });
});
```

- [ ] **Step 2: Run — FAIL**

```bash
pnpm vitest run "src/app/api/stay/[bookingId]/guests/[guestId]/resend/"
```

Expected: module not found.

- [ ] **Step 3: Implement**

```ts
// src/app/api/stay/[bookingId]/guests/[guestId]/resend/route.ts
import { NextRequest, NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { validateGuideToken } from "@/lib/guide-token";
import { generateBookingGuestToken } from "@/lib/booking-guests/token";

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ bookingId: string; guestId: string }> },
) {
  const { bookingId, guestId } = await params;

  const token = request.nextUrl.searchParams.get("token");
  if (!token || !validateGuideToken(bookingId, token)) {
    return NextResponse.json(
      { error: "Invalid or expired stay portal link" },
      { status: 401 },
    );
  }

  const admin = createAdminClient();

  const { data: target } = await admin
    .from("booking_guests")
    .select("id, booking_id, email, is_minor")
    .eq("id", guestId)
    .maybeSingle();
  if (!target || target.booking_id !== bookingId) {
    return NextResponse.json({ error: "Guest not found in this booking" }, { status: 404 });
  }
  if (target.is_minor) {
    return NextResponse.json(
      { error: "Minors are filled by the booker — no upload link to send" },
      { status: 400 },
    );
  }

  const { token: newToken, expiresAt } = generateBookingGuestToken(guestId);
  const { error: updateErr } = await admin
    .from("booking_guests")
    .update({
      doc_upload_token: newToken,
      doc_upload_token_expires_at: expiresAt.toISOString(),
      // Reset booker_notified_at so the cron may email again if needed.
      booker_notified_at: null,
    })
    .eq("id", guestId);
  if (updateErr) {
    return NextResponse.json({ error: updateErr.message }, { status: 500 });
  }

  // Email side-effect is intentionally not awaited inline here — the
  // companion-reminders cron picks up rows with reminder_*_sent_at NULL and
  // sends. For an immediate send-on-demand, surface row.email + the new
  // token to the UI; the UI can drop a mailto/wa.me link OR call a small
  // dedicated helper. Keeping the route focused on token rotation.

  return NextResponse.json({
    ok: true,
    token: newToken,
    expiresAt: expiresAt.toISOString(),
  });
}
```

- [ ] **Step 4: Run — PASS**

```bash
pnpm vitest run "src/app/api/stay/[bookingId]/guests/[guestId]/resend/"
```

Expected: 3 tests pass.

- [ ] **Step 5: Lint + typecheck**

Expected: 0 errors.

- [ ] **Step 6: Commit + push**

```bash
git add src/app/api/stay/[bookingId]/guests/[guestId]/resend/
git commit -m "feat(api): POST /stay/[id]/guests/[guestId]/resend — booker-side token rotation

Co-Authored-By: Claude Opus 4.7 (1M context) <noreply@anthropic.com>"
git push
```

---

## Task 7: Guest-doc route — submitted_by='self' + link_opened_at

**Files:**
- Modify: `src/app/guest-doc/[token]/route.ts` (or wherever submit lives) — locate first

- [ ] **Step 1: Locate submit + open handlers**

```bash
grep -rln "submitted_by\|consent_given_at" src/app/guest-doc src/app/api/guest-doc 2>/dev/null | head -5
ls src/app/guest-doc src/app/api/guest-doc 2>/dev/null
```

Identify two endpoints: one that the mini-wizard hits on submit (PATCH or POST), one that the mini-wizard mount touches (GET or load).

- [ ] **Step 2: Update submit handler**

In the submit handler, after the successful manifest write block, set `submitted_by='self'` and `consent_given_at` (latter probably already set). Example:

```ts
const { error: updateErr } = await admin
  .from("booking_guests")
  .update({
    ...existingFields,
    submitted_by: "self",
    consent_given_at: existingFields.consent_given_at ?? new Date().toISOString(),
  })
  .eq("id", guestId);
```

- [ ] **Step 3: Update GET / mount handler**

In the handler that the page hits on first mount, set `link_opened_at = now()` idempotently:

```ts
await admin
  .from("booking_guests")
  .update({ link_opened_at: new Date().toISOString() })
  .eq("id", guestId)
  .is("link_opened_at", null);
```

This is a no-op on subsequent loads (the `.is("link_opened_at", null)` filter prevents overwrites).

- [ ] **Step 4: Existing tests — re-run**

```bash
pnpm vitest run src/app/guest-doc src/app/api/guest-doc
```

Expected: existing tests still pass; if any fail because they don't expect the new field, update mock assertions to allow them.

- [ ] **Step 5: Lint + typecheck**

Expected: 0 errors.

- [ ] **Step 6: Commit + push**

```bash
git add src/app/guest-doc src/app/api/guest-doc
git commit -m "feat(guest-doc): set submitted_by='self' on submit + link_opened_at on mount

Co-Authored-By: Claude Opus 4.7 (1M context) <noreply@anthropic.com>"
git push
```

---

## Task 8: Helper isBookingFullyReady + access-info-send update

**Files:**
- Modify: `src/lib/booking-guests/state.ts` (add helper)
- Modify: callers of `isManifestComplete` (find via grep)

- [ ] **Step 1: Append helper to state.ts**

Add to the bottom of `src/lib/booking-guests/state.ts`:

```ts
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/database.types";

/**
 * Compliance gate: every booking_guests row must be in a terminal *_done
 * state for the booking to be considered "ready" — i.e. access code
 * release, Alloggiati submission, host check-in flagging.
 */
export async function isBookingFullyReady(
  admin: SupabaseClient<Database>,
  bookingId: string,
): Promise<boolean> {
  const { data: rows } = await admin
    .from("booking_guests")
    .select("doc_upload_token, link_opened_at, document_id, submitted_by, is_minor")
    .eq("booking_id", bookingId);
  const all = rows ?? [];
  if (all.length === 0) return false;
  return all.every((r) =>
    isGuestDone(
      deriveGuestState({
        doc_upload_token: r.doc_upload_token as string | null,
        link_opened_at: r.link_opened_at as string | null,
        document_id: r.document_id as string | null,
        submitted_by: r.submitted_by as string | null,
        is_minor: !!r.is_minor,
      }),
    ),
  );
}
```

- [ ] **Step 2: Find legacy callers**

```bash
grep -rn "isManifestComplete\b" src/ --include="*.ts"
```

Note every file that uses it.

- [ ] **Step 3: Update access-info-send + any other cron**

For each legacy caller (likely `src/app/api/cron/access-info-send/route.ts`):

Replace:
```ts
const ready = await isManifestComplete(admin, bookingId);
```
With:
```ts
const ready = await isBookingFullyReady(admin, bookingId);
```

And update the import:
```ts
import { isBookingFullyReady } from "@/lib/booking-guests/state";
```

Remove the import of `isManifestComplete` from those files.

Note: keep the legacy `isManifestComplete` helper in place (in its current file) for the `BookingGuestsSection` host UI which uses it for the per-guest "Dati completi" badge — that's about *anagraphic completeness*, not the new derived state. Same name, different semantic. Add a comment to that file noting the rename concern was avoided intentionally.

- [ ] **Step 4: Test**

```bash
pnpm vitest run src/lib/booking-guests/ src/app/api/cron/
```

Expected: existing tests pass; if `isManifestComplete` mocks change, update them.

- [ ] **Step 5: Lint + typecheck**

Expected: 0 errors.

- [ ] **Step 6: Commit + push**

```bash
git add -A src/lib/booking-guests/ src/app/api/cron/
git commit -m "feat(booking-guests): isBookingFullyReady + wire to access-info-send cron

Co-Authored-By: Claude Opus 4.7 (1M context) <noreply@anthropic.com>"
git push
```

---

## Task 9: Cron — companion-reminders

**Files:**
- Create: `src/app/api/cron/companion-reminders/route.ts`
- Create: `src/app/api/cron/companion-reminders/__tests__/route.test.ts`
- Create: `src/lib/email/companion-reminder.ts`
- Create: `src/lib/email/booker-companion-missing.ts`
- Modify: `vercel.json`

- [ ] **Step 1: Write the email templates**

```ts
// src/lib/email/companion-reminder.ts
import { sendEmail } from "@/lib/email/send"; // existing helper

export async function sendCompanionReminder(opts: {
  to: string;
  uploadUrl: string;
  propertyName: string;
  checkInDate: string;
  guestName: string;
  daysToCheckIn: number;
}) {
  const subject =
    opts.daysToCheckIn === 0
      ? `Oggi è il check-in a ${opts.propertyName} — completa la registrazione`
      : `Promemoria: completa la registrazione per ${opts.propertyName}`;
  const body = `
Ciao ${opts.guestName},

Per il tuo soggiorno a ${opts.propertyName} (check-in ${opts.checkInDate}) ti chiediamo di completare la registrazione documenti.

Apri il link: ${opts.uploadUrl}

Il link scade in 14 giorni dall'emissione.

Grazie,
Bedly
  `.trim();
  await sendEmail({ to: opts.to, subject, body });
}
```

```ts
// src/lib/email/booker-companion-missing.ts
import { sendEmail } from "@/lib/email/send";

export async function sendBookerCompanionMissing(opts: {
  to: string;
  bookerName: string;
  propertyName: string;
  checkInDate: string;
  missingCount: number;
  dashboardUrl: string;
}) {
  const subject = `Mancano ${opts.missingCount} ospite/i per ${opts.propertyName}`;
  const body = `
Ciao ${opts.bookerName},

A un giorno dal check-in (${opts.checkInDate}) non tutti i tuoi ospiti hanno completato la registrazione documenti per ${opts.propertyName}.

Apri il pannello per condividere il link mancante: ${opts.dashboardUrl}

Grazie,
Bedly
  `.trim();
  await sendEmail({ to: opts.to, subject, body });
}
```

(If `sendEmail` helper signature differs, adapt to the project's pattern by reading `src/lib/email/send.ts` first.)

- [ ] **Step 2: Write the cron route + test**

The test:

```ts
// src/app/api/cron/companion-reminders/__tests__/route.test.ts
import { describe, it, expect, vi, beforeEach } from "vitest";
import { NextRequest } from "next/server";

vi.mock("@/lib/supabase/admin", () => ({ createAdminClient: vi.fn() }));
vi.mock("@/lib/email/companion-reminder", () => ({
  sendCompanionReminder: vi.fn().mockResolvedValue(undefined),
}));
vi.mock("@/lib/email/booker-companion-missing", () => ({
  sendBookerCompanionMissing: vi.fn().mockResolvedValue(undefined),
}));

import { GET } from "../route";
import { createAdminClient } from "@/lib/supabase/admin";
import { sendCompanionReminder } from "@/lib/email/companion-reminder";

beforeEach(() => vi.clearAllMocks());

function mockAdminForBookings(bookings: any[]) {
  return {
    from: vi.fn().mockImplementation(() => ({
      select: vi.fn().mockReturnThis(),
      gte: vi.fn().mockReturnThis(),
      lte: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      order: vi.fn().mockResolvedValue({ data: bookings, error: null }),
      update: vi.fn().mockReturnValue({
        eq: vi.fn().mockResolvedValue({ data: null, error: null }),
      }),
    })),
  } as any;
}

describe("GET /api/cron/companion-reminders", () => {
  it("returns 401 without cron auth header", async () => {
    const res = await GET(new NextRequest("http://localhost/api/cron/companion-reminders"));
    expect(res.status).toBe(401);
  });

  it("returns 200 with the cron secret", async () => {
    process.env.CRON_SECRET = "test-secret";
    vi.mocked(createAdminClient).mockReturnValue(mockAdminForBookings([]));
    const res = await GET(
      new NextRequest("http://localhost/api/cron/companion-reminders", {
        headers: { authorization: "Bearer test-secret" },
      }),
    );
    expect(res.status).toBe(200);
  });
});
```

The implementation:

```ts
// src/app/api/cron/companion-reminders/route.ts
import { NextRequest, NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { sendCompanionReminder } from "@/lib/email/companion-reminder";
import { sendBookerCompanionMissing } from "@/lib/email/booker-companion-missing";
import { deriveGuestState, isGuestDone } from "@/lib/booking-guests/state";

function isCronAuthorized(request: NextRequest): boolean {
  const secret = process.env.CRON_SECRET;
  if (!secret) return false;
  const auth = request.headers.get("authorization");
  return auth === `Bearer ${secret}`;
}

function daysBetween(a: Date, b: Date): number {
  const ms = b.getTime() - a.getTime();
  return Math.round(ms / (1000 * 60 * 60 * 24));
}

export async function GET(request: NextRequest) {
  if (!isCronAuthorized(request)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const admin = createAdminClient();
  const now = new Date();

  // Bookings whose check_in is within the next 4 days (T-3 to T-0).
  const start = new Date(now); start.setUTCHours(0, 0, 0, 0);
  const end = new Date(now); end.setUTCDate(end.getUTCDate() + 4);

  const { data: bookings } = await admin
    .from("bookings")
    .select(
      "id, check_in, guest_id, rooms!inner(property_id, properties!inner(name)), guests!bookings_guest_id_fkey(email, name)",
    )
    .gte("check_in", start.toISOString().slice(0, 10))
    .lte("check_in", end.toISOString().slice(0, 10))
    .order("check_in", { ascending: true });

  let processed = 0;
  let sentToGuests = 0;
  let sentToBookers = 0;

  for (const booking of bookings ?? []) {
    processed++;
    const checkIn = new Date(`${booking.check_in}T00:00:00Z`);
    const days = daysBetween(now, checkIn);
    if (days < 0 || days > 3) continue;

    const { data: rows } = await admin
      .from("booking_guests")
      .select(
        "id, full_name, email, is_minor, doc_upload_token, link_opened_at, document_id, submitted_by, reminder_t3_sent_at, reminder_t1_sent_at, reminder_d0_sent_at, booker_notified_at",
      )
      .eq("booking_id", booking.id);

    let bookingHasIncompleteAdult = false;

    for (const row of rows ?? []) {
      const state = deriveGuestState({
        doc_upload_token: row.doc_upload_token as string | null,
        link_opened_at: row.link_opened_at as string | null,
        document_id: row.document_id as string | null,
        submitted_by: row.submitted_by as string | null,
        is_minor: !!row.is_minor,
      });
      if (isGuestDone(state)) continue;
      if (row.is_minor) continue; // booker fills minors directly

      bookingHasIncompleteAdult = true;

      // Decide which reminder to fire based on days-to-check-in + existing
      // _sent_at columns (idempotency).
      const email = row.email as string | null;
      if (!email) continue;
      const propertyName =
        (booking.rooms as any)?.properties?.name ?? "your stay";
      const uploadUrl = `https://staging.bedly.io/guest-doc/${row.doc_upload_token}`;
      const guestName = (row.full_name as string) ?? "ospite";

      const fire = async (column: "reminder_t3_sent_at" | "reminder_t1_sent_at" | "reminder_d0_sent_at") => {
        await sendCompanionReminder({
          to: email,
          uploadUrl,
          propertyName,
          checkInDate: booking.check_in as string,
          guestName,
          daysToCheckIn: days,
        });
        await admin
          .from("booking_guests")
          .update({ [column]: now.toISOString() })
          .eq("id", row.id);
        sentToGuests++;
      };

      if (days === 3 && !row.reminder_t3_sent_at) await fire("reminder_t3_sent_at");
      else if (days === 1 && !row.reminder_t1_sent_at) await fire("reminder_t1_sent_at");
      else if (days === 0 && !row.reminder_d0_sent_at) await fire("reminder_d0_sent_at");
    }

    // Booker email at T-1 if any adult is still incomplete.
    if (days === 1 && bookingHasIncompleteAdult) {
      const bookerGuest = (rows ?? []).find(
        (r) => !r.is_minor && !r.doc_upload_token,
      );
      const bookerEmail =
        (booking.guests as any)?.email ?? null;
      const bookerName = (booking.guests as any)?.name ?? "ospite";
      const propertyName =
        (booking.rooms as any)?.properties?.name ?? "your stay";

      if (bookerEmail && bookerGuest && !bookerGuest.booker_notified_at) {
        const missing = (rows ?? []).filter((r) => {
          const s = deriveGuestState({
            doc_upload_token: r.doc_upload_token as string | null,
            link_opened_at: r.link_opened_at as string | null,
            document_id: r.document_id as string | null,
            submitted_by: r.submitted_by as string | null,
            is_minor: !!r.is_minor,
          });
          return !isGuestDone(s) && !r.is_minor;
        }).length;

        await sendBookerCompanionMissing({
          to: bookerEmail,
          bookerName,
          propertyName,
          checkInDate: booking.check_in as string,
          missingCount: missing,
          dashboardUrl: `https://staging.bedly.io/stay/${booking.id}/guests`,
        });
        await admin
          .from("booking_guests")
          .update({ booker_notified_at: now.toISOString() })
          .eq("id", bookerGuest.id);
        sentToBookers++;
      }
    }
  }

  return NextResponse.json({ processed, sentToGuests, sentToBookers });
}
```

- [ ] **Step 3: Add cron entry to vercel.json**

Open `vercel.json`. Add inside the `crons` array:

```json
{
  "path": "/api/cron/companion-reminders",
  "schedule": "0 8 * * *"
}
```

(Daily at 08:00 UTC.)

- [ ] **Step 4: Run + verify**

```bash
pnpm vitest run src/app/api/cron/companion-reminders/
pnpm lint 2>&1 | grep "error" | head -5
npx tsc --noEmit 2>&1 | head -5
```

Expected: 2 tests pass, 0 errors.

- [ ] **Step 5: Commit + push**

```bash
git add -A src/app/api/cron/companion-reminders/ src/lib/email/companion-reminder.ts src/lib/email/booker-companion-missing.ts vercel.json
git commit -m "feat(cron): companion-reminders — T-3/T-1/T-0 to guest, T-1 exception to booker

Co-Authored-By: Claude Opus 4.7 (1M context) <noreply@anthropic.com>"
git push
```

---

## Task 10: Wizard — drop "share" step + redirect to dashboard after Consent

**Files:**
- Modify: `src/app/stay/[bookingId]/check-in/types.ts`
- Modify: `src/app/stay/[bookingId]/check-in/page.tsx`

- [ ] **Step 1: Update STEP_ORDER**

In `src/app/stay/[bookingId]/check-in/types.ts`:

```ts
export const STEP_ORDER: StepId[] = [
  "upload",
  "selfie",
  "verify",
  // "share" removed — now a destination at /stay/[id]/guests (multi-guest only)
  "consent",
  "save",
  "success",
];
```

Keep the `StepId` type union including `"share"` for backward URL compat (a `?step=share` query just falls back to "upload").

- [ ] **Step 2: Drop StepShare rendering and reroute Consent post-submit**

In `src/app/stay/[bookingId]/check-in/page.tsx`:

Find the `{step === "share" && (...)}` block and remove it.

Find the `goToStep` call in `Step2Verify.onContinue`. Replace:

```ts
if (totalGuests > 1) {
  goToStep("share");
} else {
  goToStep("consent");
}
```

With:

```ts
goToStep("consent");
```

After Step5Save completes (or directly from Step4Consent.onSubmitted if save is skipped in edit mode), redirect: for multi-guest bookings, navigate to `/stay/[bookingId]/guests?token=...`. For single-guest, render `Step5Success`.

```ts
onSubmitted={() => {
  const expectedHeadcount = data?.expectedHeadcount ?? 1;
  if (expectedHeadcount > 1) {
    router.push(`/stay/${bookingId}/guests?token=${encodeURIComponent(token)}`);
    return;
  }
  goToStep(editMode || !docFiles ? "success" : "save");
}}
```

- [ ] **Step 3: Update visibleSteps (Task 5 of previous fix-pipeline)**

In the same page, find:

```ts
const visibleSteps: StepId[] = isMultiGuest
  ? ["upload", "selfie", "verify", "share", "consent"]
  : ["upload", "selfie", "verify", "consent"];
```

Replace with:

```ts
const visibleSteps: StepId[] = ["upload", "selfie", "verify", "consent"];
```

(Share is no longer a wizard step regardless of guest count.)

- [ ] **Step 4: Lint + typecheck + run wizard tests**

```bash
pnpm vitest run src/app/stay/
pnpm lint 2>&1 | grep "error" | head -5
npx tsc --noEmit 2>&1 | head -5
```

Expected: 0 errors. Existing wizard tests pass (Step2Verify continue now goes straight to consent regardless of guest count).

- [ ] **Step 5: Commit + push**

```bash
git add src/app/stay/[bookingId]/check-in/
git commit -m "refactor(check-in): drop Share wizard step; redirect to /guests dashboard for multi-guest

Co-Authored-By: Claude Opus 4.7 (1M context) <noreply@anthropic.com>"
git push
```

---

## Task 11: i18n — dashboard + modal + reminder keys

**Files:**
- Modify: `src/lib/i18n/translations.ts`

- [ ] **Step 1: Add the new keys (EN/IT/DE/FR)**

Add in the appropriate section of `src/lib/i18n/translations.ts`:

```
"guests.dashboard.title":             "Gestione ospiti" / "Guest management" / "Gästeverwaltung" / "Gestion des invités"
"guests.dashboard.progress":          "{n} di {total} ospiti completi" / "{n} of {total} guests complete" / ...
"guests.dashboard.allCompleteHint":   "Tutti gli ospiti hanno completato. Puoi chiudere questa pagina." / ...
"guests.dashboard.footerHint":        "Aggiornato in tempo reale. Riceverai email se qualcuno è in ritardo." / ...
"guests.dashboard.backToPortal":      "Torna al portale" / "Back to stay portal" / ...

"guests.card.you":                    "Tu (booker)" / "You (booker)"
"guests.card.adult":                  "Adulto" / "Adult"
"guests.card.minor":                  "Minore" / "Minor"

"guests.badge.verified":              "Verificato" / "Verified"
"guests.badge.toDo":                  "Da fare" / "To do"
"guests.badge.opened":                "Aperto" / "Opened"
"guests.badge.toFillByGuardian":      "Da compilare come tutore" / "Fill as guardian"
"guests.badge.manualBadge":           "Manuale" / "Manual"
"guests.badge.guardianBadge":         "Tutore" / "Guardian"

"guests.action.whatsapp":             "WhatsApp"
"guests.action.copyLink":             "Copia link"
"guests.action.compileSelf":          "Compila io"
"guests.action.resendLink":           "Rimanda link"
"guests.action.viewData":             "Vedi dati"
"guests.action.editMine":             "Modifica"
"guests.action.viewSelfie":           "Vedi selfie"
"guests.action.fillNow":              "Compila ora"

"guests.fill.title.adult":            "Compila per {name}"
"guests.fill.title.minor":            "Compila per il minore {name}"
"guests.fill.subtitle.adult":         "Inserisci i dati di {name} e carica il documento se disponibile."
"guests.fill.subtitle.minor":         "Solo dati anagrafici. Come tutore legale rappresenti {name}."
"guests.fill.disclaimer":             "Confermo che {name} è presente e ha autorizzato la trasmissione dei suoi dati alle autorità di pubblica sicurezza ai sensi dell'art. 109 TULPS. Mi assumo la responsabilità di questa dichiarazione."
"guests.fill.cancel":                 "Annulla"
"guests.fill.save":                   "Salva"
"guests.fill.savedToast":             "Dati salvati"
"guests.fill.errorToast":             "Errore. Riprova."

"guests.linkShareText":               "Ciao! Per il check-in a {propertyName} carica il documento al volo da qui: {link}"
```

Translate all four languages following the existing IT/DE/FR style in the file. Use IT as primary.

- [ ] **Step 2: Verify typecheck**

```bash
npx tsc --noEmit 2>&1 | head -5
```

Expected: 0 errors (i18n keys are untyped, but `t()` calls won't compile-fail since the type is a union string).

- [ ] **Step 3: Commit + push**

```bash
git add src/lib/i18n/translations.ts
git commit -m "feat(i18n): dashboard + Compila io modal + reminder keys (EN/IT/DE/FR)

Co-Authored-By: Claude Opus 4.7 (1M context) <noreply@anthropic.com>"
git push
```

---

## Task 12: Dashboard page + card components

**Files:**
- Create: `src/app/stay/[bookingId]/guests/page.tsx`
- Create: `src/components/stay/guests/GuestDashboard.tsx`
- Create: `src/components/stay/guests/BookerCard.tsx`
- Create: `src/components/stay/guests/CompanionCard.tsx`
- Create: `src/components/stay/guests/MinorCard.tsx`
- Create: `src/components/stay/guests/CompileSelfModal.tsx`

This task is large by necessity. Each file is small and focused. Follow the design mockup in `docs/superpowers/specs/2026-06-02-multi-guest-checkin-design.md` (Section "UI — dashboard").

- [ ] **Step 1: Page route**

```tsx
// src/app/stay/[bookingId]/guests/page.tsx
"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { GuestDashboard } from "@/components/stay/guests/GuestDashboard";

type DashboardData = {
  booker: {
    id: string; name: string; state: string; editable: boolean;
    faceScore: number | null; livenessScore: number | null;
  } | null;
  companions: Array<{
    id: string; name: string; isMinor: boolean; state: string;
    link: string | null; linkExpiresAt: string | null;
    openedAt: string | null; completedAt: string | null;
    faceScore: number | null; livenessScore: number | null;
  }>;
  allComplete: boolean;
};

export default function GuestsDashboardPage() {
  const params = useParams();
  const router = useRouter();
  const bookingId = params.bookingId as string;
  const [data, setData] = useState<DashboardData | null>(null);
  const [error, setError] = useState(false);
  const [token, setToken] = useState("");

  async function load(tok: string) {
    const res = await fetch(
      `/api/stay/${bookingId}/guests?token=${encodeURIComponent(tok)}`,
    );
    if (!res.ok) { setError(true); return; }
    setData(await res.json());
  }

  useEffect(() => {
    const tok = new URLSearchParams(window.location.search).get("token") ?? "";
    setToken(tok);
    void load(tok);
    const id = setInterval(() => void load(tok), 15_000);
    return () => clearInterval(id);
  }, [bookingId]);

  if (error) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center p-6">
        <p className="text-sm text-muted-foreground">Link non valido o scaduto.</p>
      </div>
    );
  }
  if (!data) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center p-6">
        <p className="text-sm text-muted-foreground">Caricamento…</p>
      </div>
    );
  }

  return (
    <GuestDashboard
      bookingId={bookingId}
      token={token}
      data={data}
      onRefresh={() => void load(token)}
      onBackToPortal={() =>
        router.push(`/stay/${bookingId}?token=${encodeURIComponent(token)}`)
      }
    />
  );
}
```

- [ ] **Step 2: Main dashboard container**

```tsx
// src/components/stay/guests/GuestDashboard.tsx
"use client";

import { useMemo } from "react";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { useI18n } from "@/lib/i18n/context";
import { BookerCard } from "./BookerCard";
import { CompanionCard } from "./CompanionCard";
import { MinorCard } from "./MinorCard";

type DashboardGuest = {
  id: string; name: string; state: string;
  link: string | null; linkExpiresAt: string | null;
  openedAt: string | null; completedAt: string | null;
  faceScore: number | null; livenessScore: number | null;
};

interface Props {
  bookingId: string;
  token: string;
  data: {
    booker: DashboardGuest | null;
    companions: Array<DashboardGuest & { isMinor: boolean }>;
    allComplete: boolean;
  };
  onRefresh: () => void;
  onBackToPortal: () => void;
}

const TERMINAL_STATES = new Set(["self_done", "manual_done", "minor_done"]);

export function GuestDashboard({ bookingId, token, data, onRefresh, onBackToPortal }: Props) {
  const { t } = useI18n();
  const total = (data.booker ? 1 : 0) + data.companions.length;
  const doneCount =
    (data.booker && TERMINAL_STATES.has(data.booker.state) ? 1 : 0) +
    data.companions.filter((c) => TERMINAL_STATES.has(c.state)).length;
  const progress = total === 0 ? 0 : Math.round((doneCount / total) * 100);

  return (
    <div className="min-h-screen bg-background">
      <div className="mx-auto max-w-2xl px-4 py-6 space-y-4">
        <div className="rounded-xl border border-border bg-card p-4">
          <div className="flex justify-between items-center mb-2">
            <strong className="text-sm">
              {t("guests.dashboard.progress")
                .replace("{n}", String(doneCount))
                .replace("{total}", String(total))}
            </strong>
            <span className="text-xs text-muted-foreground">{bookingId.slice(0, 8).toUpperCase()}</span>
          </div>
          <Progress value={progress} />
        </div>

        {data.booker && (
          <BookerCard
            bookingId={bookingId}
            token={token}
            guest={data.booker}
          />
        )}

        {data.companions.map((c) =>
          c.isMinor ? (
            <MinorCard
              key={c.id}
              bookingId={bookingId}
              token={token}
              guest={c}
              onAfterSubmit={onRefresh}
            />
          ) : (
            <CompanionCard
              key={c.id}
              bookingId={bookingId}
              token={token}
              guest={c}
              onAfterSubmit={onRefresh}
            />
          ),
        )}

        <div className="space-y-2">
          <Button variant="outline" className="w-full" onClick={onBackToPortal}>
            {t("guests.dashboard.backToPortal")}
          </Button>
          <p className="text-xs text-muted-foreground text-center">
            {t("guests.dashboard.footerHint")}
          </p>
        </div>
      </div>
    </div>
  );
}
```

- [ ] **Step 3: BookerCard component**

```tsx
// src/components/stay/guests/BookerCard.tsx
"use client";

import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { CheckCircle2 } from "lucide-react";
import { useI18n } from "@/lib/i18n/context";

interface Props {
  bookingId: string;
  token: string;
  guest: {
    id: string;
    name: string;
    state: string;
    faceScore: number | null;
    livenessScore: number | null;
  };
}

export function BookerCard({ bookingId, token, guest }: Props) {
  const { t } = useI18n();
  return (
    <Card className="border-emerald-200 bg-emerald-50">
      <CardContent className="py-4 space-y-2">
        <div className="flex items-center justify-between">
          <div>
            <strong className="text-foreground">{guest.name}</strong>
            <div className="text-xs text-emerald-700">{t("guests.card.you")}</div>
          </div>
          <Badge>
            <CheckCircle2 size={12} />
            {t("guests.badge.verified")}
          </Badge>
        </div>
        {guest.faceScore !== null && (
          <div className="text-xs text-emerald-700 border-t border-emerald-200 pt-2">
            Face {Math.round(guest.faceScore * 100)}%
            {guest.livenessScore !== null
              ? ` · Liveness ${Math.round(guest.livenessScore * 100)}%`
              : ""}
          </div>
        )}
        <div className="flex gap-2">
          <Button
            size="sm"
            variant="outline"
            asChild
          >
            <a href={`/stay/${bookingId}/check-in?token=${encodeURIComponent(token)}`}>
              {t("guests.action.editMine")}
            </a>
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
```

- [ ] **Step 4: CompanionCard component**

```tsx
// src/components/stay/guests/CompanionCard.tsx
"use client";

import { useState } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { CheckCircle2, Clock, MessageCircle, Copy, Send, Edit } from "lucide-react";
import { toast } from "sonner";
import { useI18n } from "@/lib/i18n/context";
import { CompileSelfModal } from "./CompileSelfModal";

interface Props {
  bookingId: string;
  token: string;
  guest: {
    id: string;
    name: string;
    state: string;
    link: string | null;
    openedAt: string | null;
    faceScore: number | null;
    livenessScore: number | null;
  };
  onAfterSubmit: () => void;
}

const DONE = new Set(["self_done", "manual_done", "minor_done"]);
const PENDING = new Set(["link_sent", "opened", "pending"]);

export function CompanionCard({ bookingId, token, guest, onAfterSubmit }: Props) {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);

  const isDone = DONE.has(guest.state);
  const isPending = PENDING.has(guest.state);

  async function copy() {
    if (!guest.link) return;
    await navigator.clipboard.writeText(guest.link);
    toast.success(t("guests.fill.savedToast"));
  }

  function whatsapp() {
    if (!guest.link) return;
    const text = t("guests.linkShareText")
      .replace("{propertyName}", "this stay")
      .replace("{link}", guest.link);
    window.open(
      `https://wa.me/?text=${encodeURIComponent(text)}`,
      "_blank",
      "noopener,noreferrer",
    );
  }

  async function resend() {
    const res = await fetch(
      `/api/stay/${bookingId}/guests/${guest.id}/resend?token=${encodeURIComponent(token)}`,
      { method: "POST" },
    );
    if (!res.ok) { toast.error(t("guests.fill.errorToast")); return; }
    toast.success(t("guests.fill.savedToast"));
    onAfterSubmit();
  }

  return (
    <>
      <Card
        className={
          isDone
            ? "border-emerald-200 bg-emerald-50"
            : "border-amber-200 bg-amber-50"
        }
      >
        <CardContent className="py-4 space-y-2">
          <div className="flex items-center justify-between">
            <div>
              <strong className="text-foreground">{guest.name}</strong>
              <div className="text-xs text-muted-foreground">{t("guests.card.adult")}</div>
            </div>
            <Badge variant={isDone ? "default" : "secondary"}>
              {isDone ? <CheckCircle2 size={12} /> : <Clock size={12} />}
              {isDone ? t("guests.badge.verified") : t("guests.badge.toDo")}
            </Badge>
          </div>
          {isPending && guest.openedAt && (
            <div className="text-xs text-amber-700">Aperto · in corso</div>
          )}
          {isDone && (
            <div className="text-xs text-emerald-700">
              {guest.faceScore !== null
                ? `Face ${Math.round(guest.faceScore * 100)}%`
                : "Compilato manualmente"}
            </div>
          )}
          {isPending && (
            <div className="flex flex-wrap gap-2 pt-2">
              <Button size="sm" onClick={whatsapp} className="bg-green-600 hover:bg-green-700">
                <MessageCircle size={12} /> {t("guests.action.whatsapp")}
              </Button>
              <Button size="sm" variant="outline" onClick={copy}>
                <Copy size={12} /> {t("guests.action.copyLink")}
              </Button>
              <Button size="sm" variant="outline" onClick={() => setOpen(true)}>
                <Edit size={12} /> {t("guests.action.compileSelf")}
              </Button>
              <Button size="sm" variant="ghost" onClick={resend}>
                <Send size={12} /> {t("guests.action.resendLink")}
              </Button>
            </div>
          )}
        </CardContent>
      </Card>
      {open && (
        <CompileSelfModal
          bookingId={bookingId}
          token={token}
          guest={guest}
          isMinor={false}
          onClose={() => setOpen(false)}
          onSubmitted={() => {
            setOpen(false);
            onAfterSubmit();
          }}
        />
      )}
    </>
  );
}
```

- [ ] **Step 5: MinorCard component**

```tsx
// src/components/stay/guests/MinorCard.tsx
"use client";

import { useState } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Edit } from "lucide-react";
import { useI18n } from "@/lib/i18n/context";
import { CompileSelfModal } from "./CompileSelfModal";

interface Props {
  bookingId: string;
  token: string;
  guest: {
    id: string;
    name: string;
    state: string;
  };
  onAfterSubmit: () => void;
}

const DONE = new Set(["minor_done"]);

export function MinorCard({ bookingId, token, guest, onAfterSubmit }: Props) {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  const isDone = DONE.has(guest.state);

  return (
    <>
      <Card className={isDone ? "border-emerald-200 bg-emerald-50" : "border-blue-200 bg-blue-50"}>
        <CardContent className="py-4 space-y-2">
          <div className="flex items-center justify-between">
            <div>
              <strong className="text-foreground">{guest.name}</strong>
              <div className="text-xs text-muted-foreground">{t("guests.card.minor")}</div>
            </div>
            <Badge variant={isDone ? "default" : "secondary"}>
              {isDone ? t("guests.badge.verified") : t("guests.badge.toFillByGuardian")}
            </Badge>
          </div>
          {!isDone && (
            <Button size="sm" onClick={() => setOpen(true)}>
              <Edit size={12} /> {t("guests.action.fillNow")}
            </Button>
          )}
        </CardContent>
      </Card>
      {open && (
        <CompileSelfModal
          bookingId={bookingId}
          token={token}
          guest={guest}
          isMinor
          onClose={() => setOpen(false)}
          onSubmitted={() => { setOpen(false); onAfterSubmit(); }}
        />
      )}
    </>
  );
}
```

- [ ] **Step 6: CompileSelfModal**

```tsx
// src/components/stay/guests/CompileSelfModal.tsx
"use client";

import { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { useI18n } from "@/lib/i18n/context";

interface Props {
  bookingId: string;
  token: string;
  guest: { id: string; name: string };
  isMinor: boolean;
  onClose: () => void;
  onSubmitted: () => void;
}

export function CompileSelfModal({ bookingId, token, guest, isMinor, onClose, onSubmitted }: Props) {
  const { t } = useI18n();
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [birthDate, setBirthDate] = useState("");
  const [nationality, setNationality] = useState("IT");
  const [sex, setSex] = useState<"M" | "F" | "">("");
  const [docNumber, setDocNumber] = useState("");
  const [docType, setDocType] = useState<string>("passport");
  const [docCountry, setDocCountry] = useState("IT");
  const [disclaimer, setDisclaimer] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const canSubmit =
    firstName && lastName && birthDate && nationality && (isMinor || disclaimer);

  async function handleSubmit() {
    if (!canSubmit) return;
    setSubmitting(true);
    try {
      const body: Record<string, unknown> = {
        guest: {
          firstName,
          lastName,
          birthDate,
          nationality,
          sex: sex || undefined,
        },
      };
      if (!isMinor) {
        body.disclaimerAccepted = true;
        (body.guest as Record<string, unknown>).docType = docType;
        (body.guest as Record<string, unknown>).docNumber = docNumber;
        (body.guest as Record<string, unknown>).docIssuingCountry = docCountry;
      }
      const res = await fetch(
        `/api/stay/${bookingId}/guests/${guest.id}/fill?token=${encodeURIComponent(token)}`,
        { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) },
      );
      if (!res.ok) {
        const json = await res.json();
        toast.error(json.error ?? t("guests.fill.errorToast"));
        return;
      }
      toast.success(t("guests.fill.savedToast"));
      onSubmitted();
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>
            {(isMinor ? t("guests.fill.title.minor") : t("guests.fill.title.adult"))
              .replace("{name}", guest.name)}
          </DialogTitle>
        </DialogHeader>
        <p className="text-sm text-muted-foreground">
          {(isMinor ? t("guests.fill.subtitle.minor") : t("guests.fill.subtitle.adult"))
            .replace("{name}", guest.name)}
        </p>
        <div className="space-y-3 mt-2">
          <div className="grid grid-cols-2 gap-2">
            <div><Label>Nome</Label><Input value={firstName} onChange={(e) => setFirstName(e.target.value)} /></div>
            <div><Label>Cognome</Label><Input value={lastName} onChange={(e) => setLastName(e.target.value)} /></div>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div><Label>Data di nascita</Label><Input type="date" value={birthDate} onChange={(e) => setBirthDate(e.target.value)} /></div>
            <div><Label>Nazionalità (ISO-2)</Label><Input value={nationality} onChange={(e) => setNationality(e.target.value.toUpperCase())} maxLength={2} /></div>
          </div>
          {!isMinor && (
            <>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <Label>Tipo documento</Label>
                  <select
                    value={docType}
                    onChange={(e) => setDocType(e.target.value)}
                    className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm"
                  >
                    <option value="passport">Passaporto</option>
                    <option value="identity_card">Carta d&apos;identità</option>
                    <option value="drivers_license">Patente</option>
                    <option value="residence_permit">Permesso di soggiorno</option>
                  </select>
                </div>
                <div>
                  <Label>Numero documento</Label>
                  <Input value={docNumber} onChange={(e) => setDocNumber(e.target.value)} />
                </div>
              </div>
              <div><Label>Paese emissione (ISO-2)</Label><Input value={docCountry} onChange={(e) => setDocCountry(e.target.value.toUpperCase())} maxLength={2} /></div>
              <label className="flex items-start gap-2 text-xs text-muted-foreground">
                <input type="checkbox" checked={disclaimer} onChange={(e) => setDisclaimer(e.target.checked)} />
                <span>{t("guests.fill.disclaimer").replace("{name}", guest.name)}</span>
              </label>
            </>
          )}
        </div>
        <DialogFooter className="mt-4">
          <Button variant="outline" onClick={onClose} disabled={submitting}>
            {t("guests.fill.cancel")}
          </Button>
          <Button disabled={!canSubmit || submitting} onClick={handleSubmit}>
            {t("guests.fill.save")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
```

- [ ] **Step 7: Lint + typecheck**

```bash
pnpm lint 2>&1 | grep "error" | head -10
npx tsc --noEmit 2>&1 | head -10
```

Expected: 0 errors.

- [ ] **Step 8: Smoke test locally**

```bash
pnpm dev > /tmp/dev.log 2>&1 &
sleep 8
# Use existing staging-token magic link to test the path (won't auth locally
# but the page should render the loading + error screens cleanly).
kill %1 2>/dev/null
```

(Full E2E happens in Task 16.)

- [ ] **Step 9: Commit + push**

```bash
git add src/app/stay/[bookingId]/guests/ src/components/stay/guests/
git commit -m "feat(stay-portal): /stay/[id]/guests dashboard + Booker/Companion/Minor cards + CompileSelfModal

Co-Authored-By: Claude Opus 4.7 (1M context) <noreply@anthropic.com>"
git push
```

---

## Task 13: Portal banner — link to dashboard

**Files:**
- Modify: `src/app/stay/[bookingId]/page.tsx`

- [ ] **Step 1: Update banner CTA target**

Find the StatusBanner block (after commit `ae19c4c`). The "Manage guest links" button currently rewrites the URL with `?manage=guests` on the wizard route. Replace with a direct link to the new dashboard:

```tsx
{manifestLink && (
  <Button asChild variant="outline" className="w-full">
    <a
      href={
        missingCount > 0
          ? `/stay/${encodeURIComponent(bookingId)}/guests?token=${encodeURIComponent(token)}`
          : manifestLink
      }
    >
      <ClipboardList size={16} />
      {missingCount > 0
        ? tt("stay.manageGuestLinks")
        : tt("stay.editCheckin")}
    </a>
  </Button>
)}
```

- [ ] **Step 2: Lint + typecheck**

Expected: 0 errors.

- [ ] **Step 3: Commit + push**

```bash
git add src/app/stay/[bookingId]/page.tsx
git commit -m "refactor(stay-portal): banner CTA links to /guests dashboard route directly

Co-Authored-By: Claude Opus 4.7 (1M context) <noreply@anthropic.com>"
git push
```

---

## Task 14: Deprecate /guest-links endpoint

**Files:**
- Modify: `src/app/api/stay/[bookingId]/guest-links/route.ts`

- [ ] **Step 1: Add deprecation log + comment**

At the top of the GET handler:

```ts
console.warn(
  "[guest-links] DEPRECATED endpoint used. Use GET /api/stay/[bookingId]/guests. " +
    "Removal scheduled after the dashboard is stable on prod.",
);
```

Add an inline comment above the route describing the replacement. Keep the endpoint responding for one release so any cached frontend builds don't 404.

- [ ] **Step 2: Lint + typecheck + commit**

```bash
pnpm lint 2>&1 | grep "error" | head -5
git add src/app/api/stay/[bookingId]/guest-links/route.ts
git commit -m "chore(api): mark /guest-links deprecated; will remove after dashboard stable"
git push
```

---

## Task 15: Cleanup + E2E on staging

**Files:**
- N/A (verification only)

- [ ] **Step 1: Full test suite**

```bash
pnpm vitest run
pnpm lint 2>&1 | grep "error"
npx tsc --noEmit
```

Expected: all green, 0 errors.

- [ ] **Step 2: Manual E2E on staging**

After deploy completes, walk through the spec's E2E section step by step:

1. Generate a magic link for a 4-guest booking (use `node scripts/gen-stay-token.mjs <bookingId>` if a 4-guest booking is on staging, else create one via manager UI).
2. Open in incognito → complete the booker's own wizard (Upload / Selfie / Verify / Consent).
3. After Consent → confirm redirect to `/stay/[id]/guests` showing 4 guests (1 booker complete, 3 companions to manage).
4. Click WhatsApp on Adulto 2 → confirm `wa.me` opens with pre-populated text.
5. Click "Compila io" on Minore 1 → form without disclaimer → submit → card flips green with "Tutore" badge. Counter 2/4.
6. Click "Compila io" on Adulto 3 → form WITH disclaimer → tick it → submit → card flips green with "Manuale" badge. Counter 3/4.
7. From another browser/incognito, open Adulto 2's link → complete mini-wizard → submit. Within 15s the booker's dashboard auto-refreshes to 4/4 with allComplete=true.
8. Close dashboard tab → reopen portal `/stay/[id]?token=...` → banner says green "Check-in completato" with only "Modifica il mio check-in" CTA.

- [ ] **Step 3: Verify audit log entries**

Via Supabase MCP:

```sql
select event, target_id, metadata, created_at
  from audit_logs
 where event='guest.compiled_by_booker'
   and metadata->>'booking_id'='<test bookingId>'
 order by created_at;
```

Expected: 1 row for the adult "Compila io" (no minor entry).

- [ ] **Step 4: Final report**

If any divergence from the spec is found, log it as a follow-up issue. Otherwise the design is implemented.

---

## Self-Review Notes

Spec coverage check:
- Architecture (post-Consent dashboard, mini-wizard unchanged) → Tasks 10, 12
- Data model (4 columns + check + comments + reuse audit_logs) → Tasks 1, 2, 5
- Derived state helper → Task 3
- API surface (5 endpoints described) → Tasks 4, 5, 6, 7
- Cron new + cron updated → Tasks 8, 9
- UI dashboard (booker, companion, minor, modal) → Task 12
- Portal banner → Task 13
- Deprecation → Task 14
- i18n keys → Task 11
- Manual E2E + DB verification → Task 15

Placeholder scan: each step has actual code, expected commands, expected output. No "TBD". No "implement later".

Type consistency: `GuestState` enum used identically in Tasks 3, 4, 8, 9, 12. `submitted_by` values used identically in Tasks 1, 3, 5, 7. `disclaimerAccepted` field name same in Task 5 (route) and Task 12 (modal client).
