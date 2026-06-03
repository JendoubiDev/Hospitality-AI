# Pending Reviews Widget Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Surface failed-or-borderline biometric verifications on `/manager/home` so the host can jump straight into the booking detail page to triage them.

**Architecture:** One new API route (`GET /api/manager/pending-reviews`) returns up to 10 rows ordered by check-in date. One new client component (`PendingReviewsWidget`) lives at the top of `/manager/home`, hides itself when there's nothing to show, and routes clicks back to the booking detail page where the existing BiometricPanel handles the actual decision.

**Tech Stack:** Next.js 14 App Router, TypeScript, Supabase (PostgreSQL), Vitest + @testing-library/react, Tailwind v4 with DS tokens, lucide-react icons, existing `useI18n` hook.

**Spec:** `docs/superpowers/specs/2026-06-03-pending-reviews-widget-design.md`

**Critical constraint (user rule, memorised):** UI work goes to staging ONLY after the user verifies on localhost. Task 6 ends with "wait for user approval". Task 7 (push to main) is gated on that approval.

---

## File structure

### New files
```
src/app/api/manager/pending-reviews/route.ts
src/app/api/manager/pending-reviews/__tests__/route.test.ts
src/components/manager/PendingReviewsWidget.tsx
src/components/manager/__tests__/PendingReviewsWidget.test.tsx
```

### Modified files
```
src/lib/i18n/translations.ts                    (7 new keys)
src/app/manager/home/page.tsx                   (mount the new widget)
```

---

## Task 1: i18n keys

**Files:**
- Modify: `src/lib/i18n/translations.ts`

- [ ] **Step 1: Add the new keys**

Open `src/lib/i18n/translations.ts` and search for the line containing `"home.welcomeBack"` (or any other `"home.*"` key — the goal is to keep `home.*` keys colocated). Insert these 7 keys directly below the last existing `home.*` key:

```ts
  "home.pendingReviews.title":          { en: "Verifications to review",   it: "Verifiche da revisionare",       de: "Zu prüfende Verifikationen",  fr: "Vérifications à examiner" },
  "home.pendingReviews.itemHintFuture": { en: "Check-in in {n} days",      it: "Check-in fra {n} giorni",         de: "Check-in in {n} Tagen",         fr: "Check-in dans {n} jours" },
  "home.pendingReviews.itemHintToday":  { en: "Check-in today",            it: "Check-in oggi",                    de: "Check-in heute",                fr: "Check-in aujourd'hui" },
  "home.pendingReviews.itemHintPast":   { en: "Check-in {n} days ago",     it: "Check-in {n} giorni fa",          de: "Check-in vor {n} Tagen",        fr: "Check-in il y a {n} jours" },
  "home.pendingReviews.faceScore":      { en: "Face {n}%",                 it: "Face {n}%",                        de: "Face {n}%",                     fr: "Face {n}%" },
  "home.pendingReviews.livenessReview": { en: "Liveness needs review",     it: "Liveness da rivedere",             de: "Liveness prüfen",               fr: "Liveness à vérifier" },
  "home.pendingReviews.truncatedHint":  { en: "Showing the 10 most urgent. Open the bookings list to see more.", it: "Vengono mostrati i 10 più urgenti. Apri la lista prenotazioni per vederli tutti.", de: "Es werden die 10 dringendsten angezeigt. Öffne die Buchungsliste, um mehr zu sehen.", fr: "Les 10 plus urgents sont affichés. Ouvre la liste des réservations pour en voir plus." },
```

- [ ] **Step 2: Typecheck**

Run: `npx tsc --noEmit`

Expected: no output (clean).

- [ ] **Step 3: Commit**

```bash
git add src/lib/i18n/translations.ts
git commit -m "i18n: add keys for pending reviews widget (#305)"
```

---

## Task 2: API route — implementation

**Files:**
- Create: `src/app/api/manager/pending-reviews/route.ts`

- [ ] **Step 1: Create the route file**

Create `src/app/api/manager/pending-reviews/route.ts` with this exact content:

```ts
import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/supabase/auth-guard";
import { createAdminClient } from "@/lib/supabase/admin";
import { getOwnedPropertyIds } from "@/lib/supabase/get-property-id";
import { rateLimit } from "@/lib/rate-limit";

/**
 * Returns up to 10 failed-or-borderline biometric verifications across
 * properties the host owns. Sorted by check_in ASC so the most imminent
 * triage decisions surface first.
 *
 * Filter rules:
 *   - face_verified = false (AI rejected the match outright), OR
 *   - ai_verification_status in (manual_review, rejected), OR
 *   - face_match_score < 0.8 (borderline below the hardcoded threshold)
 *
 * Booking-level gate: only confirmed/pending bookings whose check_in is
 * within the last 7 days (already-past) through any future date.
 */
const FACE_MATCH_THRESHOLD = 0.8;
const LOOKBACK_DAYS = 7;
const MAX_ITEMS = 10;

interface PendingReviewItem {
  bookingId: string;
  bookingRef: string;
  guestId: string;
  guestName: string;
  propertyName: string;
  checkIn: string;
  daysUntilCheckIn: number;
  faceMatchScore: number | null;
  livenessVerdict: "pass" | "fail" | "review" | null;
  aiVerificationStatus: string;
  isMinor: boolean;
}

export async function GET(request: NextRequest) {
  const auth = await requireAuth();
  if (auth.error) return auth.error;

  const ip = request.headers.get("x-forwarded-for")?.split(",")[0] || "unknown";
  const rl = await rateLimit(`pending-reviews:${auth.user.id}:${ip}`, 30, 60_000);
  if (!rl.success) {
    return NextResponse.json({ error: "Too many requests" }, { status: 429 });
  }

  const ownedPropertyIds = await getOwnedPropertyIds(auth.user.id);
  if (ownedPropertyIds.length === 0) {
    return NextResponse.json({ items: [] satisfies PendingReviewItem[] });
  }

  const admin = createAdminClient();

  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const lookbackDate = new Date(today.getTime() - LOOKBACK_DAYS * 86_400_000)
    .toISOString()
    .slice(0, 10);

  const { data, error } = await admin
    .from("booking_guests")
    .select(`
      id, first_name, last_name, full_name, is_minor,
      face_match_score, liveness_verdict, ai_verification_status,
      bookings!inner(
        id, booking_ref, status, check_in,
        rooms!inner(property_id, properties!inner(name))
      )
    `)
    .or(
      "face_verified.eq.false," +
        "ai_verification_status.in.(manual_review,rejected)," +
        `face_match_score.lt.${FACE_MATCH_THRESHOLD}`,
    )
    .in("bookings.rooms.property_id", ownedPropertyIds)
    .in("bookings.status", ["confirmed", "pending"])
    .gte("bookings.check_in", lookbackDate)
    .order("check_in", { foreignTable: "bookings", ascending: true })
    .limit(MAX_ITEMS);

  if (error) {
    console.error("[pending-reviews] query failed", error);
    return NextResponse.json({ error: "Failed to load reviews" }, { status: 500 });
  }

  type GuestRow = {
    id: string;
    first_name: string | null;
    last_name: string | null;
    full_name: string | null;
    is_minor: boolean;
    face_match_score: number | null;
    liveness_verdict: string | null;
    ai_verification_status: string;
    bookings: unknown;
  };

  const items: PendingReviewItem[] = (data as GuestRow[] | null ?? [])
    .map((row): PendingReviewItem | null => {
      const bookingNode = Array.isArray(row.bookings) ? row.bookings[0] : row.bookings;
      const booking = bookingNode as
        | {
            id: string;
            booking_ref: string;
            check_in: string;
            rooms: unknown;
          }
        | null;
      if (!booking) return null;
      const roomNode = Array.isArray(booking.rooms) ? booking.rooms[0] : booking.rooms;
      const room = roomNode as
        | { property_id: string; properties: { name?: string } | { name?: string }[] }
        | null;
      const propertyNode = room?.properties;
      const property = (Array.isArray(propertyNode) ? propertyNode[0] : propertyNode) as
        | { name?: string }
        | null;

      const guestName =
        (row.first_name && row.last_name && `${row.first_name} ${row.last_name}`) ||
        row.full_name ||
        "Guest";

      const checkInDate = new Date(`${booking.check_in}T00:00:00`);
      const daysUntilCheckIn = Math.round(
        (checkInDate.getTime() - today.getTime()) / 86_400_000,
      );

      const verdict = row.liveness_verdict;
      const livenessVerdict =
        verdict === "pass" || verdict === "fail" || verdict === "review" ? verdict : null;

      return {
        bookingId: booking.id,
        bookingRef: booking.booking_ref,
        guestId: row.id,
        guestName,
        propertyName: property?.name ?? "Property",
        checkIn: booking.check_in,
        daysUntilCheckIn,
        faceMatchScore: row.face_match_score,
        livenessVerdict,
        aiVerificationStatus: row.ai_verification_status,
        isMinor: row.is_minor,
      };
    })
    .filter((x): x is PendingReviewItem => x !== null);

  return NextResponse.json({ items });
}
```

- [ ] **Step 2: Typecheck**

Run: `npx tsc --noEmit`

Expected: clean.

- [ ] **Step 3: Lint**

Run: `npx eslint src/app/api/manager/pending-reviews/route.ts`

Expected: clean.

- [ ] **Step 4: Commit**

```bash
git add src/app/api/manager/pending-reviews/route.ts
git commit -m "feat(api): GET /api/manager/pending-reviews (#305)"
```

---

## Task 3: API route — tests

**Files:**
- Create: `src/app/api/manager/pending-reviews/__tests__/route.test.ts`

- [ ] **Step 1: Write the tests**

Create `src/app/api/manager/pending-reviews/__tests__/route.test.ts`:

```ts
import { describe, expect, it, vi, beforeEach } from "vitest";

const requireAuthMock = vi.fn();
const getOwnedPropertyIdsMock = vi.fn();
const rateLimitMock = vi.fn();

const fromMock = vi.fn();

vi.mock("@/lib/supabase/auth-guard", () => ({
  requireAuth: (...args: unknown[]) => requireAuthMock(...args),
}));
vi.mock("@/lib/supabase/get-property-id", () => ({
  getOwnedPropertyIds: (...args: unknown[]) => getOwnedPropertyIdsMock(...args),
}));
vi.mock("@/lib/rate-limit", () => ({
  rateLimit: (...args: unknown[]) => rateLimitMock(...args),
}));
vi.mock("@/lib/supabase/admin", () => ({
  createAdminClient: () => ({ from: (table: string) => fromMock(table) }),
}));

import { GET } from "../route";

function makeRequest(): import("next/server").NextRequest {
  return {
    headers: { get: () => "127.0.0.1" },
  } as unknown as import("next/server").NextRequest;
}

function buildQueryChain(rows: unknown[]) {
  // Each chained method returns the same proxy. The terminal `limit` is
  // awaited via `.then` since the Supabase client is thenable.
  const chain: Record<string, unknown> = {};
  const proxy = new Proxy(chain, {
    get(_, prop: string) {
      if (prop === "then") {
        return (resolve: (v: { data: unknown[]; error: null }) => void) =>
          resolve({ data: rows, error: null });
      }
      return () => proxy;
    },
  });
  return proxy;
}

beforeEach(() => {
  requireAuthMock.mockReset().mockResolvedValue({ user: { id: "host-1" }, error: null });
  getOwnedPropertyIdsMock.mockReset().mockResolvedValue(["prop-1"]);
  rateLimitMock.mockReset().mockResolvedValue({ success: true });
  fromMock.mockReset();
});

describe("GET /api/manager/pending-reviews", () => {
  it("returns 401 when auth fails", async () => {
    requireAuthMock.mockResolvedValueOnce({
      error: new Response(null, { status: 401 }),
    });
    const res = await GET(makeRequest());
    expect(res.status).toBe(401);
  });

  it("returns 429 when rate-limited", async () => {
    rateLimitMock.mockResolvedValueOnce({ success: false });
    const res = await GET(makeRequest());
    expect(res.status).toBe(429);
  });

  it("returns empty items when host owns no properties", async () => {
    getOwnedPropertyIdsMock.mockResolvedValueOnce([]);
    const res = await GET(makeRequest());
    const body = await res.json();
    expect(res.status).toBe(200);
    expect(body.items).toEqual([]);
  });

  it("maps DB rows into the response shape", async () => {
    fromMock.mockImplementation(() =>
      buildQueryChain([
        {
          id: "g-1",
          first_name: "Giuseppe",
          last_name: "Galati",
          full_name: "Giuseppe Galati",
          is_minor: false,
          face_match_score: 0.68,
          liveness_verdict: "review",
          ai_verification_status: "manual_review",
          bookings: {
            id: "b-1",
            booking_ref: "CG-X3F9",
            check_in: new Date(Date.now() + 3 * 86_400_000).toISOString().slice(0, 10),
            rooms: { property_id: "prop-1", properties: { name: "Casa Galati" } },
          },
        },
      ]),
    );

    const res = await GET(makeRequest());
    const body = await res.json();
    expect(res.status).toBe(200);
    expect(body.items).toHaveLength(1);
    expect(body.items[0]).toMatchObject({
      bookingId: "b-1",
      bookingRef: "CG-X3F9",
      guestId: "g-1",
      guestName: "Giuseppe Galati",
      propertyName: "Casa Galati",
      faceMatchScore: 0.68,
      livenessVerdict: "review",
      aiVerificationStatus: "manual_review",
      isMinor: false,
    });
    expect(body.items[0].daysUntilCheckIn).toBe(3);
  });

  it("falls back to full_name when first/last are null", async () => {
    fromMock.mockImplementation(() =>
      buildQueryChain([
        {
          id: "g-2",
          first_name: null,
          last_name: null,
          full_name: "Adulto 2",
          is_minor: false,
          face_match_score: 0.5,
          liveness_verdict: null,
          ai_verification_status: "pending",
          bookings: {
            id: "b-2",
            booking_ref: "CG-Y4G0",
            check_in: new Date().toISOString().slice(0, 10),
            rooms: { property_id: "prop-1", properties: { name: "Casa Galati" } },
          },
        },
      ]),
    );

    const res = await GET(makeRequest());
    const body = await res.json();
    expect(body.items[0].guestName).toBe("Adulto 2");
  });
});
```

- [ ] **Step 2: Run tests**

Run: `npx vitest run src/app/api/manager/pending-reviews/__tests__/route.test.ts`

Expected: PASS, 4/4.

- [ ] **Step 3: Commit**

```bash
git add src/app/api/manager/pending-reviews/__tests__/route.test.ts
git commit -m "test(api): cover pending-reviews route (#305)"
```

---

## Task 4: PendingReviewsWidget component

**Files:**
- Create: `src/components/manager/PendingReviewsWidget.tsx`
- Test: `src/components/manager/__tests__/PendingReviewsWidget.test.tsx`

- [ ] **Step 1: Write the failing test**

Create `src/components/manager/__tests__/PendingReviewsWidget.test.tsx`:

```tsx
import { describe, expect, it, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { PendingReviewsWidget } from "../PendingReviewsWidget";

const pushMock = vi.fn();

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: pushMock }),
}));

vi.mock("@/lib/i18n/context", () => ({
  useI18n: () => ({
    t: (k: string, vars?: Record<string, string | number>) => {
      const m: Record<string, string> = {
        "home.pendingReviews.title": "Verifiche da revisionare",
        "home.pendingReviews.itemHintFuture": "Check-in fra {n} giorni",
        "home.pendingReviews.itemHintToday": "Check-in oggi",
        "home.pendingReviews.itemHintPast": "Check-in {n} giorni fa",
        "home.pendingReviews.faceScore": "Face {n}%",
        "home.pendingReviews.livenessReview": "Liveness da rivedere",
        "home.pendingReviews.truncatedHint": "Vengono mostrati i 10 più urgenti.",
      };
      let s = m[k] ?? k;
      if (vars) for (const [k2, v] of Object.entries(vars)) s = s.replace(`{${k2}}`, String(v));
      return s;
    },
    locale: "it",
    setLocale: () => {},
  }),
}));

const fetchMock = vi.fn();
vi.stubGlobal("fetch", fetchMock);

beforeEach(() => {
  pushMock.mockReset();
  fetchMock.mockReset();
});

describe("PendingReviewsWidget", () => {
  it("renders nothing while loading", () => {
    fetchMock.mockReturnValue(new Promise(() => {})); // never resolves
    const { container } = render(<PendingReviewsWidget />);
    expect(container.firstChild).toBeNull();
  });

  it("renders nothing when items is empty", async () => {
    fetchMock.mockResolvedValue({
      ok: true,
      json: async () => ({ items: [] }),
    });
    const { container } = render(<PendingReviewsWidget />);
    await waitFor(() => expect(fetchMock).toHaveBeenCalled());
    expect(container.firstChild).toBeNull();
  });

  it("renders one row per item with guest name and property", async () => {
    fetchMock.mockResolvedValue({
      ok: true,
      json: async () => ({
        items: [
          {
            bookingId: "b-1",
            bookingRef: "CG-X3F9",
            guestId: "g-1",
            guestName: "Giuseppe Galati",
            propertyName: "Casa Galati",
            checkIn: "2026-06-07",
            daysUntilCheckIn: 3,
            faceMatchScore: 0.68,
            livenessVerdict: "review",
            aiVerificationStatus: "manual_review",
            isMinor: false,
          },
        ],
      }),
    });
    render(<PendingReviewsWidget />);
    expect(await screen.findByText("Giuseppe Galati")).toBeInTheDocument();
    expect(screen.getByText(/Casa Galati/)).toBeInTheDocument();
    expect(screen.getByText("Check-in fra 3 giorni")).toBeInTheDocument();
    expect(screen.getByText("Face 68%")).toBeInTheDocument();
  });

  it("navigates to booking detail on row click", async () => {
    fetchMock.mockResolvedValue({
      ok: true,
      json: async () => ({
        items: [
          {
            bookingId: "b-1",
            bookingRef: "CG-X3F9",
            guestId: "g-1",
            guestName: "Giuseppe Galati",
            propertyName: "Casa Galati",
            checkIn: "2026-06-07",
            daysUntilCheckIn: 3,
            faceMatchScore: 0.68,
            livenessVerdict: "review",
            aiVerificationStatus: "manual_review",
            isMinor: false,
          },
        ],
      }),
    });
    render(<PendingReviewsWidget />);
    const row = await screen.findByRole("button", { name: /Giuseppe Galati/i });
    fireEvent.click(row);
    expect(pushMock).toHaveBeenCalledWith("/manager/bookings/b-1");
  });

  it("shows the truncated hint when items.length === 10", async () => {
    const items = Array.from({ length: 10 }).map((_, i) => ({
      bookingId: `b-${i}`,
      bookingRef: `CG-${i}`,
      guestId: `g-${i}`,
      guestName: `Guest ${i}`,
      propertyName: "Casa Galati",
      checkIn: "2026-06-07",
      daysUntilCheckIn: 1,
      faceMatchScore: 0.5,
      livenessVerdict: null,
      aiVerificationStatus: "manual_review",
      isMinor: false,
    }));
    fetchMock.mockResolvedValue({ ok: true, json: async () => ({ items }) });
    render(<PendingReviewsWidget />);
    expect(await screen.findByText(/10 più urgenti/)).toBeInTheDocument();
  });
});
```

- [ ] **Step 2: Run test, verify it fails**

Run: `npx vitest run src/components/manager/__tests__/PendingReviewsWidget.test.tsx`

Expected: FAIL — `Cannot find module '../PendingReviewsWidget'`.

- [ ] **Step 3: Write the component**

Create `src/components/manager/PendingReviewsWidget.tsx`:

```tsx
"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Card, CardContent } from "@/components/ui/card";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { ChevronRight, AlertTriangle } from "lucide-react";
import { useI18n } from "@/lib/i18n/context";

interface PendingReviewItem {
  bookingId: string;
  bookingRef: string;
  guestId: string;
  guestName: string;
  propertyName: string;
  checkIn: string;
  daysUntilCheckIn: number;
  faceMatchScore: number | null;
  livenessVerdict: "pass" | "fail" | "review" | null;
  aiVerificationStatus: string;
  isMinor: boolean;
}

function initials(name: string): string {
  if (!name) return "?";
  const parts = name.trim().split(/\s+/);
  const first = parts[0]?.[0] ?? "";
  const last = parts.length > 1 ? parts[parts.length - 1][0] : "";
  return (first + last).toUpperCase() || "?";
}

const POLL_INTERVAL_MS = 60_000;

/**
 * Surfaces failed-or-borderline biometric verifications on the manager
 * home page so the host doesn't have to walk every booking to find the
 * ones that need triage. Click a row → booking detail page where the
 * existing BiometricPanel handles Accept/Reject.
 *
 * Hides itself completely when the queue is empty — the home page stays
 * clean for hosts whose AI passes everything.
 */
export function PendingReviewsWidget() {
  const { t } = useI18n();
  const router = useRouter();
  const [items, setItems] = useState<PendingReviewItem[] | null>(null);

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      try {
        const res = await fetch("/api/manager/pending-reviews");
        if (!res.ok) {
          if (!cancelled) setItems([]);
          return;
        }
        const body = (await res.json()) as { items: PendingReviewItem[] };
        if (!cancelled) setItems(body.items);
      } catch {
        if (!cancelled) setItems([]);
      }
    };
    void load();
    const id = setInterval(() => void load(), POLL_INTERVAL_MS);
    return () => {
      cancelled = true;
      clearInterval(id);
    };
  }, []);

  if (items === null || items.length === 0) return null;

  const hintFor = (n: number): string => {
    if (n === 0) return t("home.pendingReviews.itemHintToday");
    if (n > 0) return t("home.pendingReviews.itemHintFuture").replace("{n}", String(n));
    return t("home.pendingReviews.itemHintPast").replace("{n}", String(Math.abs(n)));
  };

  return (
    <Card className="border-warning-foreground/30 bg-warning/40">
      <CardContent className="space-y-3">
        <div className="flex items-center gap-2">
          <AlertTriangle size={16} className="text-warning-foreground" />
          <h3 className="text-sm font-semibold text-foreground">
            {t("home.pendingReviews.title")}
          </h3>
        </div>
        <div className="space-y-2">
          {items.map((item) => {
            const facePct =
              typeof item.faceMatchScore === "number"
                ? Math.round(item.faceMatchScore * 100)
                : null;
            const subline = [
              hintFor(item.daysUntilCheckIn),
              facePct !== null
                ? t("home.pendingReviews.faceScore").replace("{n}", String(facePct))
                : item.livenessVerdict === "review"
                  ? t("home.pendingReviews.livenessReview")
                  : null,
            ]
              .filter(Boolean)
              .join(" · ");
            const ariaLabel = `${item.guestName} — ${item.propertyName} — ${subline}`;
            return (
              <button
                key={item.guestId}
                type="button"
                onClick={() => router.push(`/manager/bookings/${item.bookingId}`)}
                aria-label={ariaLabel}
                className="flex w-full items-center gap-3 rounded-lg bg-card p-2 text-left hover:bg-accent transition-colors"
              >
                <Avatar className="h-8 w-8 shrink-0">
                  <AvatarFallback className="bg-foreground/10 text-xs font-semibold text-foreground">
                    {initials(item.guestName)}
                  </AvatarFallback>
                </Avatar>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold text-foreground">
                    {item.guestName}
                    <span className="ml-1 text-xs font-normal text-muted-foreground">
                      · {item.propertyName}
                    </span>
                  </p>
                  <p className="truncate text-xs text-muted-foreground">{subline}</p>
                </div>
                <ChevronRight
                  size={16}
                  aria-hidden="true"
                  className="shrink-0 text-muted-foreground"
                />
              </button>
            );
          })}
        </div>
        {items.length >= 10 && (
          <p className="text-xs text-muted-foreground">
            {t("home.pendingReviews.truncatedHint")}
          </p>
        )}
      </CardContent>
    </Card>
  );
}
```

- [ ] **Step 4: Run tests, verify they pass**

Run: `npx vitest run src/components/manager/__tests__/PendingReviewsWidget.test.tsx`

Expected: PASS, 5/5.

- [ ] **Step 5: Commit**

```bash
git add src/components/manager/PendingReviewsWidget.tsx src/components/manager/__tests__/PendingReviewsWidget.test.tsx
git commit -m "feat(home): PendingReviewsWidget component (#305)"
```

---

## Task 5: Mount the widget on /manager/home

**Files:**
- Modify: `src/app/manager/home/page.tsx`

- [ ] **Step 1: Read the current page structure**

Open `src/app/manager/home/page.tsx`. Find the existing imports at the top and the `return (...)` block. We need to add the new widget at the top of the rendered output (immediately after any breadcrumb / page header, before existing widgets like KPI cards or daily briefing).

- [ ] **Step 2: Add the import**

Add to the imports near the other `@/components/manager/*` imports:

```ts
import { PendingReviewsWidget } from "@/components/manager/PendingReviewsWidget";
```

- [ ] **Step 3: Mount the component**

In the JSX `return` block, locate the first child of the main content container (after any page header). Insert `<PendingReviewsWidget />` as the first child:

```tsx
<PendingReviewsWidget />
{/* existing content unchanged */}
```

The widget self-hides when empty, so it never disturbs the layout for hosts who don't have anything to triage.

- [ ] **Step 4: Typecheck + lint**

```bash
npx tsc --noEmit
npx eslint src/app/manager/home/page.tsx
```

Expected: both clean.

- [ ] **Step 5: Run the full test suite**

```bash
pnpm test 2>&1 | tail -8
```

Expected: all green.

- [ ] **Step 6: Commit**

```bash
git add src/app/manager/home/page.tsx
git commit -m "feat(home): mount PendingReviewsWidget on manager home (#305)"
```

---

## Task 6: Local verification — wait for the user

**The user's rule (memorised):** UI work goes to staging ONLY after they verify on localhost. Do not skip this step.

- [ ] **Step 1: Make sure the dev server is running**

If the dev server isn't already running in the background (from earlier in the session), start it:

```bash
pnpm dev
```

Expected: `Ready in NNNms` on `http://localhost:3000`.

- [ ] **Step 2: Tell the user what to open**

Direct the user to `http://localhost:3000/manager/home`. The widget should appear at the top with the GIUSEPPE GALATI manual_review row (already in the seeded DB from earlier testing). Click the row → should navigate to the booking detail page with the accordion smart-opened on the failed guest.

If the user has no manual_review rows in staging-DB, also tell them: the widget self-hides on empty, so the home looks the same as before — that's correct behavior.

- [ ] **Step 3: Wait**

Do not push, do not mark the task complete. Stop here and report back.

---

## Task 7: Push to staging (gated)

Only execute after the user has explicitly said the localhost UI is OK.

- [ ] **Step 1: Push**

```bash
git push origin main
```

- [ ] **Step 2: Confirm in chat**

Tell the user the deploy has been kicked off and where to verify (e.g., `https://staging.bedly.io/manager/home`).

---

## Self-review against the spec

Coverage check (every spec section maps to a task):

| Spec section | Covered by |
|---|---|
| Backend route shape + filter rules | Task 2 |
| Property ownership scope via `getOwnedPropertyIds` | Task 2 |
| 80% face_match threshold + 7-day lookback + LIMIT 10 + ORDER BY check_in ASC | Task 2 constants |
| Response shape (`bookingId`, `guestName`, `daysUntilCheckIn`, …) | Task 2 mapping + Task 3 assertions |
| Frontend widget hides on empty / loading | Task 4 component + tests 1-2 |
| Widget click → `/manager/bookings/[id]` | Task 4 router.push + test 4 |
| Avatar with initials + property name + check-in hint + face score | Task 4 + tests 3-5 |
| Truncated hint when items.length === 10 | Task 4 + test 5 |
| 60s poll while mounted | Task 4 `setInterval` + cleanup |
| Mount on `/manager/home` | Task 5 |
| i18n EN/IT/DE/FR for 7 new keys | Task 1 |
| Accessibility: `aria-label` per row, chevron `aria-hidden` | Task 4 |
| Tests: widget RTL + API route | Tasks 3 + 4 |
| Local-first workflow with user gate | Task 6 |
| Push to staging only after user OK | Task 7 |

No spec gap left.

Placeholder scan: clean (every step has concrete code or commands).

Type consistency: `PendingReviewItem` shape declared once in route.ts and once in widget. Both are the same shape — duplicated by design to keep the boundary explicit. If the user prefers a shared type file, that's a follow-up.
