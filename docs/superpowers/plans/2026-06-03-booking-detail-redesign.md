# Booking Detail Redesign Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Refactor `/manager/bookings/[id]` (`src/app/manager/bookings/[id]/page.tsx`, 627 lines) into a sticky-header + focused-cards layout, replacing four isolated buttons-per-section with one share-icon + overflow pattern, and decomposing the monolithic page into eight presentational components.

**Architecture:** Each new card is a small client component owning one concern. The page stays the orchestrator (fetch + dialog state + handlers) and threads props down. State-driven styling uses DS tokens (`bg-success`, `bg-destructive`, `bg-warning`, `bg-muted`) — no hardcoded Tailwind colors. All icon-only buttons get `aria-label`.

**Tech Stack:** Next.js 14 App Router, React 19, TypeScript, Vitest + @testing-library/react, Tailwind v4 with DS tokens, lucide-react icons, sonner toasts, existing `useI18n` hook.

**Spec:** `docs/superpowers/specs/2026-06-03-booking-detail-redesign-design.md`

**Critical constraint (user rule, memorised):** UI work goes to staging ONLY after the user verifies on localhost. Task 13 ends with "wait for user approval". Task 14 (push to main) is gated on that approval.

---

## File structure

### New files
```
src/components/manager/BookingBackLink.tsx
src/components/manager/BookingStickyHeader.tsx
src/components/manager/BookingIdentityCard.tsx
src/components/manager/BookingPaymentCard.tsx
src/components/manager/BookingDatesCard.tsx
src/components/manager/BookingSection.tsx
src/components/manager/StripeReconcileAlert.tsx
src/components/manager/__tests__/BookingBackLink.test.tsx
src/components/manager/__tests__/BookingStickyHeader.test.tsx
src/components/manager/__tests__/BookingIdentityCard.test.tsx
src/components/manager/__tests__/BookingPaymentCard.test.tsx
src/components/manager/__tests__/BookingDatesCard.test.tsx
src/components/manager/__tests__/BookingSection.test.tsx
```

### Modified files
```
src/lib/i18n/translations.ts                          (new keys)
src/components/manager/BookerCheckinShare.tsx         (icon-only + visibility)
src/components/stay/guests/CompanionCard.tsx          (icon-only share)
src/components/manager/BookingGuestsSection.tsx       (drop internal header)
src/app/manager/bookings/[id]/page.tsx                (orchestrate new components, remove footer actions)
```

---

## Task 1: i18n keys

**Files:**
- Modify: `src/lib/i18n/translations.ts`

- [ ] **Step 1: Add the new keys**

Open `src/lib/i18n/translations.ts` and search for the existing `"bookingDetail.fullyPaid"` line. Insert these keys directly below it:

```ts
  "bookingDetail.toPay":             { en: "To collect",               it: "Da incassare",                  de: "Einzuziehen",                  fr: "À encaisser" },
  "bookingDetail.refundedOn":        { en: "−€{amount} refunded on {date}", it: "−€{amount} rimborsato il {date}", de: "−€{amount} erstattet am {date}", fr: "−€{amount} remboursé le {date}" },
  "bookingDetail.openStayPortal":    { en: "Open guest portal",        it: "Apri portale ospite",           de: "Gästeportal öffnen",           fr: "Ouvrir le portail invité" },
  "bookingDetail.returningGuestNth": { en: "{n} stay",                 it: "{n} visita",                    de: "{n}. Aufenthalt",              fr: "{n} séjour" },
  "bookingDetail.dateArrow":         { en: " → ",                      it: " → ",                           de: " → ",                          fr: " → " },
  "bookingDetail.bookerShareNotSent":{ en: "Not yet sent",              it: "Da inviare al cliente",         de: "Noch nicht gesendet",          fr: "Pas encore envoyé" },
  "bookingDetail.bookerShareCardTitle":{ en: "Self check-in link",     it: "Link self check-in",            de: "Self-Check-in-Link",           fr: "Lien self check-in" },
  "bookingDetail.backToBookings":    { en: "Bookings",                 it: "Prenotazioni",                  de: "Buchungen",                    fr: "Réservations" },
  "bookingDetail.bookingLabel":      { en: "Booking",                  it: "Prenotazione",                  de: "Buchung",                      fr: "Réservation" },
  "bookingDetail.openOverflowAria":  { en: "More actions",             it: "Altre azioni",                  de: "Weitere Aktionen",             fr: "Plus d'actions" },
```

- [ ] **Step 2: Typecheck**

```bash
npx tsc --noEmit
```

Expected: no output (clean).

- [ ] **Step 3: Commit**

```bash
git add src/lib/i18n/translations.ts
git commit -m "i18n: add keys for booking detail redesign"
```

---

## Task 2: BookingBackLink component

**Files:**
- Create: `src/components/manager/BookingBackLink.tsx`
- Test: `src/components/manager/__tests__/BookingBackLink.test.tsx`

- [ ] **Step 1: Write the failing test**

Create `src/components/manager/__tests__/BookingBackLink.test.tsx`:

```tsx
import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { BookingBackLink } from "../BookingBackLink";

vi.mock("@/lib/i18n/context", () => ({
  useI18n: () => ({
    t: (k: string) => (k === "bookingDetail.backToBookings" ? "Prenotazioni" : k),
    locale: "it",
    setLocale: () => {},
  }),
}));

describe("BookingBackLink", () => {
  it("renders a localised label inside a link to /manager/bookings", () => {
    render(<BookingBackLink />);
    const link = screen.getByRole("link", { name: /prenotazioni/i });
    expect(link).toHaveAttribute("href", "/manager/bookings");
  });

  it("renders a chevron-left icon for affordance", () => {
    const { container } = render(<BookingBackLink />);
    // Lucide renders an SVG; we check the chevron is present.
    expect(container.querySelector("svg")).not.toBeNull();
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

```bash
npx vitest run src/components/manager/__tests__/BookingBackLink.test.tsx
```

Expected: FAIL — `Cannot find module '../BookingBackLink'`.

- [ ] **Step 3: Write minimal implementation**

Create `src/components/manager/BookingBackLink.tsx`:

```tsx
"use client";

import Link from "next/link";
import { ChevronLeft } from "lucide-react";
import { useI18n } from "@/lib/i18n/context";

/**
 * Back link above the sticky header. Replaces the
 * "Prenotazioni › #{ref}" breadcrumb (the ref appeared twice).
 * Iso-style: chevron + label, 38px tall touch target.
 */
export function BookingBackLink() {
  const { t } = useI18n();
  return (
    <Link
      href="/manager/bookings"
      className="inline-flex items-center gap-1 px-2 py-2 text-sm text-muted-foreground hover:text-foreground transition-colors"
    >
      <ChevronLeft size={16} />
      {t("bookingDetail.backToBookings")}
    </Link>
  );
}
```

- [ ] **Step 4: Run test to verify it passes**

```bash
npx vitest run src/components/manager/__tests__/BookingBackLink.test.tsx
```

Expected: PASS, 2/2 tests.

- [ ] **Step 5: Commit**

```bash
git add src/components/manager/BookingBackLink.tsx src/components/manager/__tests__/BookingBackLink.test.tsx
git commit -m "feat(manager): add BookingBackLink component"
```

---

## Task 3: BookingIdentityCard component

**Files:**
- Create: `src/components/manager/BookingIdentityCard.tsx`
- Test: `src/components/manager/__tests__/BookingIdentityCard.test.tsx`

- [ ] **Step 1: Write the failing test**

Create `src/components/manager/__tests__/BookingIdentityCard.test.tsx`:

```tsx
import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { BookingIdentityCard } from "../BookingIdentityCard";

vi.mock("@/lib/i18n/context", () => ({
  useI18n: () => ({
    t: (k: string, vars?: Record<string, string | number>) => {
      const m: Record<string, string> = {
        "bookingDetail.returningGuestNth": "{n}ª visita",
        "bookingDetail.verifiedEmail": "Email verificata",
        "bookingDetail.verifiedPhone": "Telefono verificato",
      };
      let s = m[k] ?? k;
      if (vars) for (const [k2, v] of Object.entries(vars)) s = s.replace(`{${k2}}`, String(v));
      return s;
    },
    locale: "it",
    setLocale: () => {},
  }),
}));

describe("BookingIdentityCard", () => {
  const baseGuest = {
    name: "Giuseppe Galati",
    email: "giuseppe@example.com",
    phone: "+39 123 4567890",
    email_verified: true,
    phone_verified: false,
    visits_count: 3,
  };

  it("renders the avatar initials, name, email and phone", () => {
    render(<BookingIdentityCard guest={baseGuest} />);
    expect(screen.getByText("Giuseppe Galati")).toBeInTheDocument();
    expect(screen.getByText("giuseppe@example.com")).toBeInTheDocument();
    expect(screen.getByText("+39 123 4567890")).toBeInTheDocument();
    expect(screen.getByText("GG")).toBeInTheDocument();
  });

  it("shows a check mark on verified email but not on unverified phone", () => {
    render(<BookingIdentityCard guest={baseGuest} />);
    expect(screen.getByLabelText("Email verificata")).toBeInTheDocument();
    expect(screen.queryByLabelText("Telefono verificato")).toBeNull();
  });

  it("shows '3ª visita' pill when visits_count > 1", () => {
    render(<BookingIdentityCard guest={baseGuest} />);
    expect(screen.getByText("3ª visita")).toBeInTheDocument();
  });

  it("hides the returning pill when visits_count = 1", () => {
    render(<BookingIdentityCard guest={{ ...baseGuest, visits_count: 1 }} />);
    expect(screen.queryByText(/visita/)).toBeNull();
  });

  it("handles single-word names by taking the first letter only", () => {
    render(<BookingIdentityCard guest={{ ...baseGuest, name: "Madonna" }} />);
    expect(screen.getByText("M")).toBeInTheDocument();
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

```bash
npx vitest run src/components/manager/__tests__/BookingIdentityCard.test.tsx
```

Expected: FAIL — `Cannot find module '../BookingIdentityCard'`.

- [ ] **Step 3: Write minimal implementation**

Create `src/components/manager/BookingIdentityCard.tsx`:

```tsx
"use client";

import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Check } from "lucide-react";
import { useI18n } from "@/lib/i18n/context";

interface GuestData {
  name: string;
  email: string;
  phone?: string | null;
  email_verified?: boolean;
  phone_verified?: boolean;
  visits_count?: number;
}

interface Props {
  guest: GuestData;
}

function initials(displayName: string): string {
  if (!displayName) return "?";
  const parts = displayName.trim().split(/\s+/);
  const first = parts[0]?.[0] ?? "";
  const last = parts.length > 1 ? parts[parts.length - 1][0] : "";
  return (first + last).toUpperCase() || "?";
}

/**
 * Booker identity card on the booking detail page. Avatar + contacts
 * + returning-guest pill when applicable. The visits_count > 1 surfaces
 * a localised "{n}ª visita" pill instead of the old hardcoded "Stay #N".
 */
export function BookingIdentityCard({ guest }: Props) {
  const { t } = useI18n();
  return (
    <Card>
      <CardContent className="space-y-2">
        <div className="flex items-center gap-3">
          <Avatar className="h-10 w-10 shrink-0">
            <AvatarFallback className="bg-foreground/10 text-sm font-semibold text-foreground">
              {initials(guest.name)}
            </AvatarFallback>
          </Avatar>
          <div className="min-w-0 flex-1">
            <p className="truncate font-semibold text-foreground">{guest.name}</p>
            <div className="text-sm text-muted-foreground flex items-center gap-1.5 break-all">
              <span>{guest.email}</span>
              {guest.email_verified && (
                <Check
                  size={12}
                  className="shrink-0 text-success-foreground"
                  aria-label={t("bookingDetail.verifiedEmail")}
                />
              )}
            </div>
            {guest.phone && (
              <div className="text-sm text-muted-foreground flex items-center gap-1.5">
                <span>{guest.phone}</span>
                {guest.phone_verified && (
                  <Check
                    size={12}
                    className="shrink-0 text-success-foreground"
                    aria-label={t("bookingDetail.verifiedPhone")}
                  />
                )}
              </div>
            )}
          </div>
        </div>
        {(guest.visits_count ?? 0) > 1 && (
          <div>
            <Badge variant="outline" className="text-xs">
              {t("bookingDetail.returningGuestNth").replace("{n}", String(guest.visits_count))}
            </Badge>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
```

- [ ] **Step 4: Run test to verify it passes**

```bash
npx vitest run src/components/manager/__tests__/BookingIdentityCard.test.tsx
```

Expected: PASS, 5/5 tests.

- [ ] **Step 5: Commit**

```bash
git add src/components/manager/BookingIdentityCard.tsx src/components/manager/__tests__/BookingIdentityCard.test.tsx
git commit -m "feat(manager): add BookingIdentityCard component"
```

---

## Task 4: BookingPaymentCard component

**Files:**
- Create: `src/components/manager/BookingPaymentCard.tsx`
- Test: `src/components/manager/__tests__/BookingPaymentCard.test.tsx`

- [ ] **Step 1: Write the failing test**

Create `src/components/manager/__tests__/BookingPaymentCard.test.tsx`:

```tsx
import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { BookingPaymentCard } from "../BookingPaymentCard";

vi.mock("@/lib/i18n/context", () => ({
  useI18n: () => ({
    t: (k: string, vars?: Record<string, string | number>) => {
      const m: Record<string, string> = {
        "bookingDetail.toPay": "Da incassare",
        "bookingDetail.fullyPaid": "Pagamento completo",
        "bookingDetail.paidOf": "€{paid} pagati di €{total}",
        "bookingDetail.refundedOn": "−€{amount} rimborsato il {date}",
      };
      let s = m[k] ?? k;
      if (vars) for (const [k2, v] of Object.entries(vars)) s = s.replace(`{${k2}}`, String(v));
      return s;
    },
    locale: "it",
    setLocale: () => {},
  }),
}));

describe("BookingPaymentCard", () => {
  it("renders the unpaid variant when paid=0", () => {
    render(<BookingPaymentCard total={110} paid={0} refunded={0} />);
    expect(screen.getByText("€110")).toBeInTheDocument();
    expect(screen.getByText("Da incassare")).toBeInTheDocument();
  });

  it("renders the partial variant when 0 < paid < total", () => {
    render(<BookingPaymentCard total={200} paid={50} refunded={0} />);
    expect(screen.getByText("€200")).toBeInTheDocument();
    expect(screen.getByText(/€50 pagati di €200/)).toBeInTheDocument();
  });

  it("renders the paid variant when paid >= total", () => {
    render(<BookingPaymentCard total={150} paid={150} refunded={0} />);
    expect(screen.getByText("€150")).toBeInTheDocument();
    expect(screen.getByText("Pagamento completo")).toBeInTheDocument();
  });

  it("renders the refunded variant when refunded > 0", () => {
    render(
      <BookingPaymentCard
        total={180}
        paid={180}
        refunded={180}
        refundedAt="2026-06-02"
      />,
    );
    expect(screen.getByText(/−€180 rimborsato il/)).toBeInTheDocument();
  });

  it("clamps negative refunded to 0 (defensive)", () => {
    render(<BookingPaymentCard total={100} paid={100} refunded={-50} />);
    expect(screen.queryByText(/rimborsato/)).toBeNull();
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

```bash
npx vitest run src/components/manager/__tests__/BookingPaymentCard.test.tsx
```

Expected: FAIL — module not found.

- [ ] **Step 3: Write minimal implementation**

Create `src/components/manager/BookingPaymentCard.tsx`:

```tsx
"use client";

import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { useI18n } from "@/lib/i18n/context";
import type { Locale } from "@/lib/i18n/translations";

interface Props {
  total: number;
  paid: number;
  refunded?: number;
  refundedAt?: string | null;
}

const LOCALE_BCP47: Record<Locale, string> = {
  en: "en-GB",
  it: "it-IT",
  de: "de-DE",
  fr: "fr-FR",
};

type Variant = "unpaid" | "partial" | "paid" | "refunded";

function deriveVariant(total: number, paid: number, refunded: number): Variant {
  if (refunded > 0) return "refunded";
  if (paid >= total) return "paid";
  if (paid > 0) return "partial";
  return "unpaid";
}

/**
 * State-driven payment block on the booking detail page. Replaces the
 * "Paid badge sitting next to a price" pattern with a card whose tone
 * communicates the financial state at a glance.
 */
export function BookingPaymentCard({ total, paid, refunded = 0, refundedAt }: Props) {
  const { t, locale } = useI18n();
  const safeTotal = Math.max(0, Number(total) || 0);
  const safePaid = Math.max(0, Number(paid) || 0);
  const safeRefunded = Math.max(0, Number(refunded) || 0);
  const variant = deriveVariant(safeTotal, safePaid, safeRefunded);

  const tone =
    variant === "unpaid"
      ? "bg-destructive/10 border-destructive/30"
      : variant === "partial"
        ? "bg-warning/40 border-warning-foreground/30"
        : variant === "paid"
          ? "bg-success/40 border-success-foreground/30"
          : "bg-muted border-border";

  const formattedDate = refundedAt
    ? new Date(refundedAt).toLocaleDateString(LOCALE_BCP47[locale], {
        day: "numeric",
        month: "short",
      })
    : "";

  return (
    <Card className={tone}>
      <CardContent className="space-y-2">
        <div className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
          {t("bookingDetail.total")}
        </div>
        <div className="flex items-end justify-between gap-2">
          <div
            className={
              "text-2xl font-bold " +
              (variant === "refunded" ? "line-through text-muted-foreground" : "text-foreground")
            }
          >
            €{safeTotal}
          </div>
          {variant === "unpaid" && (
            <Badge variant="destructive">{t("bookingDetail.toPay")}</Badge>
          )}
          {variant === "paid" && (
            <Badge variant="success">{t("bookingDetail.fullyPaid")}</Badge>
          )}
          {variant === "partial" && (
            <Badge variant="warning">
              {t("bookingDetail.paidOf")
                .replace("{paid}", String(safePaid))
                .replace("{total}", String(safeTotal))}
            </Badge>
          )}
          {variant === "refunded" && (
            <Badge variant="outline">{t("bookingDetail.refunded").replace("{amount}", String(safeRefunded))}</Badge>
          )}
        </div>
        {variant === "partial" && (
          <Progress value={Math.round((safePaid / safeTotal) * 100)} />
        )}
        {variant === "refunded" && safeRefunded > 0 && (
          <p className="text-xs text-muted-foreground">
            {t("bookingDetail.refundedOn")
              .replace("{amount}", String(safeRefunded))
              .replace("{date}", formattedDate)}
          </p>
        )}
      </CardContent>
    </Card>
  );
}
```

- [ ] **Step 4: Add `bookingDetail.total` key (small i18n add)**

Open `src/lib/i18n/translations.ts` and add directly below `bookingDetail.fullyPaid`:

```ts
  "bookingDetail.total":             { en: "Total",                    it: "Totale",                        de: "Gesamt",                       fr: "Total" },
```

- [ ] **Step 5: Run test to verify it passes**

```bash
npx vitest run src/components/manager/__tests__/BookingPaymentCard.test.tsx
```

Expected: PASS, 5/5 tests.

- [ ] **Step 6: Commit**

```bash
git add src/components/manager/BookingPaymentCard.tsx src/components/manager/__tests__/BookingPaymentCard.test.tsx src/lib/i18n/translations.ts
git commit -m "feat(manager): add BookingPaymentCard with 4 state variants"
```

---

## Task 5: BookingDatesCard component

**Files:**
- Create: `src/components/manager/BookingDatesCard.tsx`
- Test: `src/components/manager/__tests__/BookingDatesCard.test.tsx`

- [ ] **Step 1: Write the failing test**

Create `src/components/manager/__tests__/BookingDatesCard.test.tsx`:

```tsx
import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { BookingDatesCard } from "../BookingDatesCard";

vi.mock("@/lib/i18n/context", () => ({
  useI18n: () => ({
    t: (k: string) => {
      const m: Record<string, string> = {
        "bookingDetail.checkIn": "Check-in",
        "bookingDetail.checkOut": "Check-out",
      };
      return m[k] ?? k;
    },
    locale: "it",
    setLocale: () => {},
  }),
}));

describe("BookingDatesCard", () => {
  const props = {
    checkInDate: "2026-06-04",
    checkInTime: "15:00",
    checkOutDate: "2026-06-05",
    checkOutTime: "11:00",
    metaLine: "Tripla · 1 notte · 3 adulti + 1 minore · Diretto",
  };

  it("renders both date headers and times", () => {
    render(<BookingDatesCard {...props} />);
    expect(screen.getByText("Check-in")).toBeInTheDocument();
    expect(screen.getByText("Check-out")).toBeInTheDocument();
    expect(screen.getByText(/15:00/)).toBeInTheDocument();
    expect(screen.getByText(/11:00/)).toBeInTheDocument();
  });

  it("renders the meta line below the divider", () => {
    render(<BookingDatesCard {...props} />);
    expect(
      screen.getByText("Tripla · 1 notte · 3 adulti + 1 minore · Diretto"),
    ).toBeInTheDocument();
  });

  it("formats the dates in the active locale (Italian)", () => {
    render(<BookingDatesCard {...props} />);
    // it-IT short weekday + day + month for 2026-06-04 is "gio 4 giu"
    // (case may vary across ICU versions; check substring lower-case).
    expect(screen.getByText(/giu/i)).toBeInTheDocument();
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

```bash
npx vitest run src/components/manager/__tests__/BookingDatesCard.test.tsx
```

Expected: FAIL — module not found.

- [ ] **Step 3: Write minimal implementation**

Create `src/components/manager/BookingDatesCard.tsx`:

```tsx
"use client";

import { Card, CardContent } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { useI18n } from "@/lib/i18n/context";
import type { Locale } from "@/lib/i18n/translations";

interface Props {
  checkInDate: string;       // ISO YYYY-MM-DD
  checkInTime?: string | null;  // "15:00"
  checkOutDate: string;
  checkOutTime?: string | null;
  metaLine: string;
}

const LOCALE_BCP47: Record<Locale, string> = {
  en: "en-GB",
  it: "it-IT",
  de: "de-DE",
  fr: "fr-FR",
};

function formatShort(date: string, locale: Locale): string {
  try {
    return new Date(`${date}T00:00:00`).toLocaleDateString(LOCALE_BCP47[locale], {
      weekday: "short",
      day: "numeric",
      month: "short",
    });
  } catch {
    return date;
  }
}

/**
 * Compact dates card. Locale-aware weekday + day + month, with the
 * default check-in/out times from the property. Below the divider,
 * the meta line (room name · nights · guests · channel).
 */
export function BookingDatesCard({
  checkInDate,
  checkInTime,
  checkOutDate,
  checkOutTime,
  metaLine,
}: Props) {
  const { t, locale } = useI18n();
  return (
    <Card>
      <CardContent className="space-y-3">
        <div className="flex items-center gap-2">
          <div className="flex-1">
            <div className="text-[10px] uppercase tracking-wider font-medium text-muted-foreground">
              {t("bookingDetail.checkIn")}
            </div>
            <div className="text-sm font-semibold text-foreground">
              {formatShort(checkInDate, locale)}
              {checkInTime ? ` · ${checkInTime}` : ""}
            </div>
          </div>
          <div className="text-muted-foreground text-lg" aria-hidden="true">
            →
          </div>
          <div className="flex-1 text-right">
            <div className="text-[10px] uppercase tracking-wider font-medium text-muted-foreground">
              {t("bookingDetail.checkOut")}
            </div>
            <div className="text-sm font-semibold text-foreground">
              {formatShort(checkOutDate, locale)}
              {checkOutTime ? ` · ${checkOutTime}` : ""}
            </div>
          </div>
        </div>
        <Separator />
        <div className="text-sm text-muted-foreground">{metaLine}</div>
      </CardContent>
    </Card>
  );
}
```

- [ ] **Step 4: Run test to verify it passes**

```bash
npx vitest run src/components/manager/__tests__/BookingDatesCard.test.tsx
```

Expected: PASS, 3/3 tests.

- [ ] **Step 5: Commit**

```bash
git add src/components/manager/BookingDatesCard.tsx src/components/manager/__tests__/BookingDatesCard.test.tsx
git commit -m "feat(manager): add BookingDatesCard component"
```

---

## Task 6: BookingSection wrapper

**Files:**
- Create: `src/components/manager/BookingSection.tsx`
- Test: `src/components/manager/__tests__/BookingSection.test.tsx`

- [ ] **Step 1: Write the failing test**

Create `src/components/manager/__tests__/BookingSection.test.tsx`:

```tsx
import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import { BookingSection } from "../BookingSection";

describe("BookingSection", () => {
  it("renders the title as an h3 with the slot content below", () => {
    render(
      <BookingSection title="Contratto">
        <p>child content</p>
      </BookingSection>,
    );
    expect(screen.getByRole("heading", { level: 3, name: /contratto/i })).toBeInTheDocument();
    expect(screen.getByText("child content")).toBeInTheDocument();
  });

  it("renders an optional aside slot to the right of the title", () => {
    render(
      <BookingSection title="Check-in dati" aside={<span data-testid="counter">2/5</span>}>
        <div />
      </BookingSection>,
    );
    expect(screen.getByTestId("counter")).toBeInTheDocument();
  });

  it("uses section semantics with aria-labelledby", () => {
    render(
      <BookingSection title="Pagamento">
        <div />
      </BookingSection>,
    );
    const section = screen.getByRole("region", { name: /pagamento/i });
    expect(section).toBeInTheDocument();
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

```bash
npx vitest run src/components/manager/__tests__/BookingSection.test.tsx
```

Expected: FAIL — module not found.

- [ ] **Step 3: Write minimal implementation**

Create `src/components/manager/BookingSection.tsx`:

```tsx
"use client";

import { useId, type ReactNode } from "react";

interface Props {
  title: string;
  aside?: ReactNode;     // pills, counters
  children: ReactNode;
}

/**
 * Section wrapper: a small uppercase title with optional aside slot
 * for status pills / counters, followed by the children. Replaces the
 * inline section headers that used to live inside individual
 * components (BookingGuestsSection had its own; the section wrapper
 * lifts it out so all four below-fold blocks share rhythm).
 */
export function BookingSection({ title, aside, children }: Props) {
  const id = useId();
  return (
    <section aria-labelledby={id} className="space-y-2">
      <div className="flex items-center gap-2 flex-wrap px-1">
        <h3
          id={id}
          className="text-xs uppercase tracking-wider font-semibold text-foreground"
        >
          {title}
        </h3>
        {aside}
      </div>
      {children}
    </section>
  );
}
```

- [ ] **Step 4: Run test to verify it passes**

```bash
npx vitest run src/components/manager/__tests__/BookingSection.test.tsx
```

Expected: PASS, 3/3 tests.

- [ ] **Step 5: Commit**

```bash
git add src/components/manager/BookingSection.tsx src/components/manager/__tests__/BookingSection.test.tsx
git commit -m "feat(manager): add BookingSection wrapper"
```

---

## Task 7: BookingStickyHeader component

**Files:**
- Create: `src/components/manager/BookingStickyHeader.tsx`
- Test: `src/components/manager/__tests__/BookingStickyHeader.test.tsx`

- [ ] **Step 1: Write the failing test**

Create `src/components/manager/__tests__/BookingStickyHeader.test.tsx`:

```tsx
import { describe, expect, it, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { BookingStickyHeader } from "../BookingStickyHeader";

vi.mock("@/lib/i18n/context", () => ({
  useI18n: () => ({
    t: (k: string) => {
      const m: Record<string, string> = {
        "bookingDetail.bookingLabel": "Prenotazione",
        "bookingDetail.openOverflowAria": "Altre azioni",
      };
      return m[k] ?? k;
    },
    locale: "it",
    setLocale: () => {},
  }),
}));

vi.mock("@/components/manager/StatusBadge", () => ({
  default: ({ status }: { status: string }) => <span data-testid="status-badge">{status}</span>,
}));

describe("BookingStickyHeader", () => {
  const base = {
    bookingRef: "CG-F4A2CBC7",
    status: "confirmed" as const,
    primaryAction: null,
    overflow: [] as Array<{ label: string; onClick: () => void; destructive?: boolean }>,
  };

  it("renders the booking label, ref and status badge in row 1", () => {
    render(<BookingStickyHeader {...base} />);
    expect(screen.getByText("Prenotazione")).toBeInTheDocument();
    expect(screen.getByText("#CG-F4A2CBC7")).toBeInTheDocument();
    expect(screen.getByTestId("status-badge")).toHaveTextContent("confirmed");
  });

  it("hides row 2 when there is no primary action and no overflow", () => {
    render(<BookingStickyHeader {...base} />);
    expect(screen.queryByRole("button")).toBeNull();
  });

  it("renders primary CTA full-width when provided", () => {
    const handler = vi.fn();
    render(
      <BookingStickyHeader
        {...base}
        primaryAction={{ label: "Check-in ospite", onClick: handler, disabled: false }}
      />,
    );
    const btn = screen.getByRole("button", { name: /check-in ospite/i });
    fireEvent.click(btn);
    expect(handler).toHaveBeenCalled();
  });

  it("renders overflow menu with provided items", async () => {
    const cancelHandler = vi.fn();
    render(
      <BookingStickyHeader
        {...base}
        overflow={[{ label: "Cancella", onClick: cancelHandler, destructive: true }]}
      />,
    );
    const trigger = screen.getByRole("button", { name: "Altre azioni" });
    fireEvent.click(trigger);
    const item = await screen.findByText("Cancella");
    fireEvent.click(item);
    expect(cancelHandler).toHaveBeenCalled();
  });

  it("disables the primary CTA when disabled=true", () => {
    render(
      <BookingStickyHeader
        {...base}
        primaryAction={{ label: "Check-in ospite", onClick: vi.fn(), disabled: true }}
      />,
    );
    const btn = screen.getByRole("button", { name: /check-in ospite/i });
    expect(btn).toBeDisabled();
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

```bash
npx vitest run src/components/manager/__tests__/BookingStickyHeader.test.tsx
```

Expected: FAIL — module not found.

- [ ] **Step 3: Write minimal implementation**

Create `src/components/manager/BookingStickyHeader.tsx`:

```tsx
"use client";

import { type ReactNode } from "react";
import StatusBadge from "@/components/manager/StatusBadge";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { MoreHorizontal } from "lucide-react";
import { useI18n } from "@/lib/i18n/context";

type BookingStatus = "pending" | "confirmed" | "checked-in" | "checked-out" | "cancelled";

interface PrimaryAction {
  label: string;
  onClick: () => void;
  disabled?: boolean;
  icon?: ReactNode;
}

interface OverflowAction {
  label: string;
  icon?: ReactNode;
  onClick: () => void;
  destructive?: boolean;
}

interface Props {
  bookingRef: string;
  status: BookingStatus;
  primaryAction: PrimaryAction | null;
  overflow: OverflowAction[];
}

/**
 * Sticky 2-row header. Row 1 = "PRENOTAZIONE" + ref + status badge.
 * Row 2 (conditional) = primary CTA flex-1 + ⋯ icon button.
 * Sits inside a sticky container so it stays visible while the rest
 * of the page scrolls.
 */
export function BookingStickyHeader({
  bookingRef,
  status,
  primaryAction,
  overflow,
}: Props) {
  const { t } = useI18n();
  const showRow2 = !!primaryAction || overflow.length > 0;

  return (
    <div className="sticky top-0 z-30 bg-background border-b border-border">
      <div className="flex items-center justify-between gap-2 px-3 py-2">
        <div className="min-w-0 flex-1">
          <div className="text-[10px] uppercase tracking-wider font-medium text-muted-foreground">
            {t("bookingDetail.bookingLabel")}
          </div>
          <div className="text-sm font-bold text-foreground truncate">
            #{bookingRef}
          </div>
        </div>
        <StatusBadge status={status} />
      </div>
      {showRow2 && (
        <div className="flex items-center gap-2 px-3 pb-2">
          {primaryAction && (
            <Button
              onClick={primaryAction.onClick}
              disabled={primaryAction.disabled}
              className="flex-1"
            >
              {primaryAction.icon}
              {primaryAction.label}
            </Button>
          )}
          {overflow.length > 0 && (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  size="sm"
                  variant="ghost"
                  className="h-10 w-10 p-0 shrink-0"
                  aria-label={t("bookingDetail.openOverflowAria")}
                >
                  <MoreHorizontal size={18} />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                {overflow.map((item) => (
                  <DropdownMenuItem
                    key={item.label}
                    onClick={item.onClick}
                    className={item.destructive ? "text-destructive" : ""}
                  >
                    {item.icon}
                    {item.label}
                  </DropdownMenuItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>
          )}
        </div>
      )}
    </div>
  );
}
```

- [ ] **Step 4: Run test to verify it passes**

```bash
npx vitest run src/components/manager/__tests__/BookingStickyHeader.test.tsx
```

Expected: PASS, 5/5 tests.

- [ ] **Step 5: Commit**

```bash
git add src/components/manager/BookingStickyHeader.tsx src/components/manager/__tests__/BookingStickyHeader.test.tsx
git commit -m "feat(manager): add BookingStickyHeader with overflow menu"
```

---

## Task 8: StripeReconcileAlert extraction

**Files:**
- Create: `src/components/manager/StripeReconcileAlert.tsx`

- [ ] **Step 1: Write the component (no test — wraps an Alert with no logic)**

Create `src/components/manager/StripeReconcileAlert.tsx`:

```tsx
"use client";

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { useI18n } from "@/lib/i18n/context";

interface Props {
  visible: boolean;
  reconciling: boolean;
  onReconcile: () => void;
}

/**
 * Pending-payment Stripe-fallback Alert extracted from
 * src/app/manager/bookings/[id]/page.tsx. Same copy, same handler,
 * just isolated so the page orchestrator stays slim.
 */
export function StripeReconcileAlert({ visible, reconciling, onReconcile }: Props) {
  const { t } = useI18n();
  if (!visible) return null;
  return (
    <Alert>
      <AlertTitle>{t("bookingDetail.paymentPending")}</AlertTitle>
      <AlertDescription>
        {t("bookingDetail.paymentPendingDesc")}
        <div className="mt-3">
          <Button size="sm" variant="outline" disabled={reconciling} onClick={onReconcile}>
            {reconciling ? "Verifying…" : "Verify with Stripe"}
          </Button>
        </div>
      </AlertDescription>
    </Alert>
  );
}
```

- [ ] **Step 2: Typecheck**

```bash
npx tsc --noEmit
```

Expected: clean.

- [ ] **Step 3: Commit**

```bash
git add src/components/manager/StripeReconcileAlert.tsx
git commit -m "refactor(manager): extract StripeReconcileAlert"
```

---

## Task 9: BookerCheckinShare — icon-only + warning tone + conditional visibility

**Files:**
- Modify: `src/components/manager/BookerCheckinShare.tsx`

- [ ] **Step 1: Update i18n keys for the card title and sub**

Open `src/lib/i18n/translations.ts`. Find `bookerShare.label` and `bookerShare.hint`. Add an alias `bookerShare.shareCtaAria` near them:

```ts
  "bookerShare.shareCtaAria":        { en: "Share self check-in link", it: "Condividi link self check-in", de: "Self-Check-in-Link teilen",      fr: "Partager le lien self check-in" },
```

- [ ] **Step 2: Rewrite the component to icon-only + warning tint**

Replace the body of `src/components/manager/BookerCheckinShare.tsx` with:

```tsx
"use client";

import { useState } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Share2, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { useI18n } from "@/lib/i18n/context";

interface Props {
  bookingId: string;
  guestName: string | null;
  /** Best-effort property name fallback. Server response is authoritative. */
  propertyName?: string | null;
  /** When true (booker has completed pre-check-in) the card is hidden. */
  precheckinCompleted: boolean;
}

/**
 * Manual-booking gap: host has the customer on the phone, needs to
 * send them the self check-in magic link. One-tap Share opens the OS
 * share sheet → WhatsApp / Mail / Messages / Copy. Falls back to
 * clipboard + toast on platforms without Web Share API.
 *
 * Visibility: hidden once the booker submits pre-check-in (the link
 * is no longer actionable). The compliance section below remains the
 * surface for tracking companion progress.
 */
export function BookerCheckinShare({
  bookingId,
  guestName,
  propertyName,
  precheckinCompleted,
}: Props) {
  const { t } = useI18n();
  const [loading, setLoading] = useState(false);

  if (precheckinCompleted) return null;

  async function handleShare() {
    setLoading(true);
    try {
      const res = await fetch(`/api/manager/bookings/${bookingId}/booker-link`);
      if (!res.ok) {
        toast.error(t("bookerShare.errorToast"));
        return;
      }
      const { wizardUrl, propertyName: serverProperty } = (await res.json()) as {
        wizardUrl: string;
        propertyName: string | null;
      };
      const resolvedProperty = serverProperty ?? propertyName ?? "";
      const shareText = t("bookerShare.message")
        .replace("{name}", guestName ?? "")
        .replace("{property}", resolvedProperty);
      const title = resolvedProperty
        ? t("bookerShare.titleWithProperty").replace("{property}", resolvedProperty)
        : t("bookerShare.title");
      if (typeof navigator !== "undefined" && navigator.share) {
        try {
          await navigator.share({ title, text: shareText, url: wizardUrl });
          return;
        } catch (err) {
          if ((err as { name?: string }).name === "AbortError") return;
        }
      }
      await navigator.clipboard.writeText(wizardUrl);
      toast.success(t("bookerShare.copiedToast"));
    } finally {
      setLoading(false);
    }
  }

  return (
    <Card className="bg-warning/40 border-warning-foreground/30">
      <CardContent className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="font-semibold text-foreground">
            {t("bookingDetail.bookerShareCardTitle")}
          </p>
          <p className="text-sm text-muted-foreground">
            {t("bookingDetail.bookerShareNotSent")}
          </p>
        </div>
        <Button
          onClick={handleShare}
          disabled={loading}
          size="icon"
          className="h-10 w-10 shrink-0 rounded-full"
          aria-label={t("bookerShare.shareCtaAria")}
        >
          {loading ? <Loader2 size={16} className="animate-spin" /> : <Share2 size={16} />}
        </Button>
      </CardContent>
    </Card>
  );
}
```

- [ ] **Step 3: Typecheck**

```bash
npx tsc --noEmit
```

Expected: clean.

- [ ] **Step 4: Run any related tests**

```bash
npx vitest run src/components/manager 2>&1 | tail -10
```

Expected: pass for components touched so far.

- [ ] **Step 5: Commit**

```bash
git add src/components/manager/BookerCheckinShare.tsx src/lib/i18n/translations.ts
git commit -m "feat(manager): BookerCheckinShare icon-only + warning tint + hide when booker done"
```

---

## Task 10: CompanionCard share button icon-only

**Files:**
- Modify: `src/components/stay/guests/CompanionCard.tsx`

- [ ] **Step 1: Find the existing share button and convert it to icon-only**

Open `src/components/stay/guests/CompanionCard.tsx`. Find the pending-state JSX block with `<Button size="sm" onClick={share} ...>`. Replace it with:

```tsx
          {isPending && (
            <Button
              size="icon"
              onClick={share}
              disabled={!guest.link}
              className="h-9 w-9 rounded-full"
              aria-label={tt("guests.action.share")}
            >
              <Share2 size={16} />
            </Button>
          )}
```

(`tt` is the locally-aliased translate fn already imported in this file.)

- [ ] **Step 2: Typecheck**

```bash
npx tsc --noEmit
```

Expected: clean.

- [ ] **Step 3: Run companion-card-affected tests if any**

```bash
npx vitest run src/components/stay 2>&1 | tail -10
```

Expected: pass.

- [ ] **Step 4: Commit**

```bash
git add src/components/stay/guests/CompanionCard.tsx
git commit -m "feat(stay): CompanionCard share button icon-only for consistency"
```

---

## Task 11: BookingGuestsSection — drop internal header

**Files:**
- Modify: `src/components/manager/BookingGuestsSection.tsx`

The wrapping `BookingSection` in `page.tsx` will provide the section header (title + status pill + counter). The component's internal header becomes a duplicate.

- [ ] **Step 1: Remove the internal header JSX**

Open `src/components/manager/BookingGuestsSection.tsx`. Find the block starting with `<div className="flex items-center gap-2 flex-wrap">` that contains the `<Users size={16} />` + label + `<CheckinStatusBadge>` + completeCount `<Badge>`. Delete that whole div.

Below the deleted div, the existing comment about "Export Alloggiati Web" can stay.

- [ ] **Step 2: Expose status to the page via callback prop**

Replace the props type at the top of `BookingGuestsSection`:

```ts
export function BookingGuestsSection({
  bookingId,
  onStatusChange,
}: {
  bookingId: string;
  /** Lifted-up callback so the page can render the section header pill + counter. */
  onStatusChange?: (status: CheckinAggregateStatus, completeCount: number, total: number) => void;
}) {
```

Inside `fetchManifest`'s success handler, after `setGuests(...)` + `setCheckinStatus(...)`, add:

```tsx
        onStatusChange?.(
          (json.checkinStatus as CheckinAggregateStatus | undefined) ?? "pending",
          (json.guests as BookingGuestRow[]).filter(isManifestComplete).length,
          (json.guests as BookingGuestRow[]).length,
        );
```

Remove unused imports (`Users` icon, possibly `CheckinStatusBadge` if no other use) — Vitest + ESLint will flag them.

- [ ] **Step 3: Typecheck + lint**

```bash
npx tsc --noEmit
npx eslint src/components/manager/BookingGuestsSection.tsx
```

Expected: both clean.

- [ ] **Step 4: Run tests**

```bash
npx vitest run 2>&1 | tail -10
```

Expected: pass.

- [ ] **Step 5: Commit**

```bash
git add src/components/manager/BookingGuestsSection.tsx
git commit -m "refactor(manager): drop internal header from BookingGuestsSection (lifted to page)"
```

---

## Task 12: page.tsx orchestration

**Files:**
- Modify: `src/app/manager/bookings/[id]/page.tsx`

This task replaces the existing JSX in the page's `return (...)` block. State, fetch and handler logic stay unchanged. The new layout uses every component we built.

- [ ] **Step 1: Update imports at the top of the file**

Add these imports near the existing manager component imports (around line 5-18):

```ts
import { BookingBackLink } from "@/components/manager/BookingBackLink";
import { BookingStickyHeader } from "@/components/manager/BookingStickyHeader";
import { BookingIdentityCard } from "@/components/manager/BookingIdentityCard";
import { BookingPaymentCard } from "@/components/manager/BookingPaymentCard";
import { BookingDatesCard } from "@/components/manager/BookingDatesCard";
import { BookingSection } from "@/components/manager/BookingSection";
import { StripeReconcileAlert } from "@/components/manager/StripeReconcileAlert";
import { CheckinStatusBadge, type CheckinAggregateStatus } from "@/components/manager/CheckinStatusBadge";
import { Badge } from "@/components/ui/badge";
import { ExternalLink, Trash2, Archive, ArchiveRestore } from "lucide-react";
import { generateGuideToken } from "@/lib/guide-token";
```

Remove now-unused imports: `ChevronRight`, `Check`, `StatusBadge` (still used by BookingStickyHeader internally — keep if anywhere else, otherwise drop).

- [ ] **Step 2: Add state for the lifted check-in section status**

Inside the component, near the other useState declarations:

```ts
const [checkinSectionStatus, setCheckinSectionStatus] = useState<{
  status: CheckinAggregateStatus;
  complete: number;
  total: number;
}>({ status: "pending", complete: 0, total: 0 });
```

- [ ] **Step 3: Build the primary action + overflow arrays**

Above the `return (...)`:

```ts
const primaryAction =
  booking.status === "confirmed"
    ? {
        label: t("bookingDetail.checkInGuest"),
        onClick: () => setCheckinDialogOpen(true),
        disabled: acting,
      }
    : booking.status === "checked-in"
      ? {
          label: t("bookingDetail.checkOutGuest"),
          onClick: () => setCheckoutDialogOpen(true),
          disabled: acting,
        }
      : null;

const overflow: Array<{
  label: string;
  icon?: ReactNode;
  onClick: () => void;
  destructive?: boolean;
}> = [];

if (booking.status !== "cancelled" && booking.status !== "checked-out") {
  overflow.push({
    label: t("bookingDetail.cancelBooking"),
    icon: <Trash2 size={14} />,
    onClick: () => setCancelDialogOpen(true),
    destructive: true,
  });
}
if (booking.status === "cancelled" || booking.archived_at) {
  overflow.push({
    label: booking.archived_at
      ? t("bookings.actions.unarchive")
      : t("bookings.actions.archive"),
    icon: booking.archived_at ? <ArchiveRestore size={14} /> : <Archive size={14} />,
    onClick: () => setArchiveDialogOpen(true),
  });
}
try {
  const stayToken = generateGuideToken(booking.id);
  overflow.push({
    label: t("bookingDetail.openStayPortal"),
    icon: <ExternalLink size={14} />,
    onClick: () => window.open(
      `/stay/${booking.id}?token=${encodeURIComponent(stayToken)}`,
      "_blank",
      "noopener,noreferrer",
    ),
  });
} catch {
  // Token mint failed (missing GUIDE_TOKEN_SECRET in env). Skip the menu
  // item so the host doesn't see a non-functional action.
}
```

Add `import type { ReactNode } from "react";` if not already present.

- [ ] **Step 4: Replace the `return (...)` JSX**

The existing return covers ~300 lines (175-470). Replace it with:

```tsx
return (
  <div className="p-2 lg:p-0 max-w-2xl space-y-4">
    <BookingBackLink />

    <BookingStickyHeader
      bookingRef={booking.booking_ref}
      status={booking.status}
      primaryAction={primaryAction}
      overflow={overflow}
    />

    <StripeReconcileAlert
      visible={booking.status === "pending" && !!booking.stripe_checkout_session_id}
      reconciling={reconciling}
      onReconcile={handleReconcileStripe}
    />

    {booking.guests && <BookingIdentityCard guest={booking.guests} />}

    <BookingPaymentCard
      total={Number(booking.total) || 0}
      paid={Number(booking.paid) || 0}
      refunded={Math.max(0, Number((booking as { total_refunded?: number }).total_refunded) || 0)}
      refundedAt={(booking as { refunded_at?: string }).refunded_at ?? null}
    />

    <BookingDatesCard
      checkInDate={booking.check_in}
      checkInTime={null}
      checkOutDate={booking.check_out}
      checkOutTime={null}
      metaLine={[
        booking.rooms?.name,
        `${nights} ${nights !== 1 ? t("bookings.nights") : t("bookings.night")}`,
        booking.adults !== undefined && booking.adults !== null
          ? (booking.children ?? 0) > 0
            ? t("guests.summary")
                .replace("{adults}", String(booking.adults))
                .replace("{children}", String(booking.children))
            : t("guests.summaryAdultsOnly").replace("{adults}", String(booking.adults))
          : null,
        (() => {
          const ch = (booking.channel || "").toLowerCase().replace(/[\s.]/g, "_");
          const key = `channel.${ch === "walk_in" ? "walkIn" : ch}` as Parameters<typeof t>[0];
          const translated = t(key);
          return translated && !translated.startsWith("channel.")
            ? translated
            : (booking.channel || "").charAt(0).toUpperCase() + (booking.channel || "").slice(1);
        })(),
      ].filter(Boolean).join(" · ")}
    />

    <BookerCheckinShare
      bookingId={booking.id}
      guestName={booking.guests?.name ?? null}
      propertyName={booking.rooms?.name ?? null}
      precheckinCompleted={!!(booking as { precheckin_completed_at?: string | null }).precheckin_completed_at}
    />

    <BankTransferPending bookingId={params.id as string} />
    <AgreementCard bookingId={params.id as string} />
    <PaymentSchedule bookingId={params.id as string} />

    {booking.status !== "cancelled" && (
      <BookingSection
        title={t("bookingDetail.checkinInfo")}
        aside={
          <>
            <CheckinStatusBadge status={checkinSectionStatus.status} />
            <Badge variant="outline" className="text-xs">
              {checkinSectionStatus.complete}/{checkinSectionStatus.total}
            </Badge>
          </>
        }
      >
        <BookingGuestsSection
          bookingId={params.id as string}
          onStatusChange={(status, complete, total) =>
            setCheckinSectionStatus({ status, complete, total })
          }
        />
      </BookingSection>
    )}

    {/* Existing dialogs (Cancel / Check-in / Check-out / Archive) stay
        as-is — they're triggered now from the sticky bar overflow/CTA. */}
    {/* DIALOG JSX BELOW PRESERVED FROM CURRENT FILE */}
  </div>
);
```

Keep the existing dialog JSX (cancel/checkin/checkout/archive) below this block — they're triggered by handlers, not rendered visibly until opened.

- [ ] **Step 5: Delete the footer actions block**

Find and delete the block in the old return that starts with:
```
{/* Actions */}
<Separator />
<div className="flex gap-2">
  ...check-in / checkout / cancel / archive buttons...
</div>
```

(All those actions now live in the sticky bar or its overflow.)

- [ ] **Step 6: Typecheck + lint**

```bash
npx tsc --noEmit
npx eslint src/app/manager/bookings/\[id\]/page.tsx
```

Expected: both clean. (You may need to remove now-unused imports like `Separator` if it isn't used elsewhere in the file, and adjust.)

- [ ] **Step 7: Run the full test suite**

```bash
pnpm test 2>&1 | tail -10
```

Expected: all green.

- [ ] **Step 8: Commit**

```bash
git add src/app/manager/bookings/\[id\]/page.tsx
git commit -m "feat(manager): orchestrate booking detail with new components"
```

---

## Task 13: Local verification — wait for the user

**The user's rule (memorised):** UI work goes to staging ONLY after they verify on localhost. Do not skip this step.

- [ ] **Step 1: Start the dev server**

```bash
pnpm dev
```

Expected: `Ready in NNNms` on `http://localhost:3000`.

- [ ] **Step 2: Tell the user exactly what to open**

Use a real booking with multiple states for coverage:
- Confirmed + unpaid + booker incomplete: get a fresh booking from Supabase or use one already on staging that fits.
- Verified-paid: any booking with `paid = total`.
- Cancelled: pick from history.

If no local auth (Google OAuth, see memory), tell the user:
> "Dev server up on http://localhost:3000. Verifica /manager/bookings/{id} per ognuno dei tre stati (confermata-da-pagare / confermata-pagata / cancellata). Aspetto il tuo OK prima di pushare."

- [ ] **Step 3: Wait**

Do not push, do not mark the task complete. Stop here.

---

## Task 14: Push to staging (gated)

Only execute after the user has explicitly said the localhost UI is OK.

- [ ] **Step 1: Push**

```bash
git push origin main
```

- [ ] **Step 2: Confirm in chat**

Tell the user the deploy has been kicked off and where to verify (e.g., `https://staging.bedly.io/manager/bookings/{id}`).

---

## Self-review against the spec

Coverage check (every spec section maps to a task):

| Spec section | Covered by |
|---|---|
| BookingBackLink contract | Task 2 |
| BookingStickyHeader contract + behaviour + status mapping + overflow rules | Task 7 + Task 12 (status/overflow logic in page.tsx) |
| BookingIdentityCard contract | Task 3 |
| BookingPaymentCard 4 variants + breakdown expandable | Task 4 (breakdown expandable left for follow-up task if not in v1 — see Open follow-up below) |
| BookingDatesCard | Task 5 |
| BookerCheckinShare icon-only + warning + conditional | Task 9 |
| CompanionCard icon-only | Task 10 |
| BookingSection wrapper | Task 6 |
| BookingGuestsSection coordination (drop internal header) | Task 11 |
| StripeReconcileAlert extraction | Task 8 |
| Removed elements (footer row, "BUCHUNG" label, breadcrumb, "Stay #N", "en-GB" hardcoded date) | Task 12 deletes footer row + breadcrumb; Task 3 replaces "Stay #N"; Task 5 replaces "en-GB" hardcoded date |
| New i18n keys | Task 1 + Task 4 (`bookingDetail.total`) + Task 9 (`bookerShare.shareCtaAria`) |
| Accessibility (aria-label on icon-only, semantic section, ≥38px) | Task 2 / 6 / 7 / 9 / 10 |
| Performance | Implicit (CSS sticky, no scroll listener) — Task 7 |
| Error handling | Token-failed branch in Task 12; payment defensive clamps in Task 4 |
| Tests | Tasks 2–7 each ship their own .test.tsx |
| Migration notes (BookerCheckinShare `propertyName` becomes optional) | Task 9 |

**Open follow-up:** the spec mentions an expandable breakdown row inside the payment card (chevron toggling the existing tiered pricing block). That row isn't in v1 — Task 4 implements only the four-variant top row. Add a follow-up task post-v1 if the host asks for it. Documented here to avoid surprise.

---

Plan complete and saved to `docs/superpowers/plans/2026-06-03-booking-detail-redesign.md`. Two execution options:

**1. Subagent-Driven (recommended)** — I dispatch a fresh subagent per task, review between tasks, fast iteration.

**2. Inline Execution** — Execute tasks in this session using executing-plans, batch execution with checkpoints.

Which approach?
