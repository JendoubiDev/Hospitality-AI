# Unified List-Page Toolbar + Responsive List — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development. Steps use checkbox (`- [ ]`) syntax.

**Goal:** One `ListPageToolbar` (search · filters · view-toggle · primary action, mobile filters in a bottom-sheet) used by every manager list page, plus a `ResponsiveList` primitive (desktop table / mobile cards) adopted where it removes duplication or adds a missing mobile view.

**Architecture:** Both are **app-level compositions** in `src/components/manager/*` (built from DS primitives `Input`/`Button`/`Select`/`Table`/`ResponsiveDialog`/`Badge`) — NOT DS primitives (per owner decision; nothing goes into the synced `src/components/ui/*`). Pages keep their own filter/data state and pass rendered controls in; the components are presentational.

**Tech Stack:** Next.js client components, DS components, Vitest.

**Spec:** `docs/superpowers/specs/2026-06-05-list-page-toolbar-design.md`

**Reality note (verify-at-exec):** the recon was imperfect (e.g. Bookings already has a `hidden sm:block` desktop table → a mobile variant already exists). So per-page migration MUST start by reading the page and **preserving working behavior** — adopt `ResponsiveList` only where it genuinely reduces duplication or adds a missing mobile card. The always-true win is migrating the filter row to `ListPageToolbar`.

---

## Task 1: `ListPageToolbar` component

**Files:** Create `src/components/manager/ListPageToolbar.tsx` + `__tests__/ListPageToolbar.test.tsx`.

Read `src/components/ui/responsive-dialog.tsx` (for the mobile sheet), `input.tsx`, `button.tsx` first to match prop names.

- [ ] **Step 1: failing test**
```tsx
import { render, screen, fireEvent } from "@testing-library/react";
import { describe, it, expect, vi } from "vitest";
import { ListPageToolbar } from "../ListPageToolbar";

describe("ListPageToolbar", () => {
  it("renders search + action and fires search onChange", () => {
    const onChange = vi.fn();
    render(<ListPageToolbar search={{ value: "", onChange, placeholder: "Cerca" }} action={<button>New</button>} />);
    fireEvent.change(screen.getByPlaceholderText("Cerca"), { target: { value: "x" } });
    expect(onChange).toHaveBeenCalledWith("x");
    expect(screen.getByText("New")).toBeInTheDocument();
  });
  it("shows the mobile Filtri trigger with an active-count badge", () => {
    render(<ListPageToolbar filters={<div>F</div>} activeFilterCount={2} filtersLabel="Filtri" />);
    // the mobile trigger renders the label + count (desktop inline filters also render)
    expect(screen.getAllByText("Filtri").length).toBeGreaterThan(0);
    expect(screen.getByText("2")).toBeInTheDocument();
  });
});
```
(If the repo's test setup lacks `@testing-library/react`, check an existing component test for the pattern; if components are tested differently, mirror that. If there are NO React component tests in the repo, make this a lighter render-smoke using the existing harness, or test the pure bits only — match the repo.)

- [ ] **Step 2: run RED.** `npx vitest run src/components/manager/__tests__/ListPageToolbar.test.tsx`

- [ ] **Step 3: implement**
```tsx
"use client";
import { useState, type ReactNode } from "react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  ResponsiveDialog, ResponsiveDialogContent, ResponsiveDialogHeader, ResponsiveDialogTitle,
} from "@/components/ui/responsive-dialog";
import { Search, SlidersHorizontal } from "lucide-react";

export interface ToolbarViewOption { value: string; icon: ReactNode; label: string }
export interface ListPageToolbarProps {
  search?: { value: string; onChange: (v: string) => void; placeholder?: string; ariaLabel?: string };
  /** Filter controls. Rendered inline on desktop, inside the mobile "Filtri" sheet on mobile. */
  filters?: ReactNode;
  activeFilterCount?: number;
  filtersLabel?: string;          // localized "Filtri"
  view?: { value: string; onChange: (v: string) => void; options: ToolbarViewOption[] };
  action?: ReactNode;             // primary CTA
}

export function ListPageToolbar({ search, filters, activeFilterCount = 0, filtersLabel = "Filtri", view, action }: ListPageToolbarProps) {
  const [sheetOpen, setSheetOpen] = useState(false);
  const viewToggle = view && view.options.length > 0 ? (
    <div className="inline-flex rounded-full border border-input overflow-hidden shrink-0">
      {view.options.map((o) => (
        <button
          key={o.value}
          type="button"
          aria-label={o.label}
          aria-pressed={view.value === o.value}
          onClick={() => view.onChange(o.value)}
          className={
            "px-2.5 py-1.5 text-sm transition-colors " +
            (view.value === o.value ? "bg-foreground text-background" : "text-muted-foreground hover:text-foreground")
          }
        >
          {o.icon}
        </button>
      ))}
    </div>
  ) : null;

  return (
    <div className="flex items-center gap-2 flex-wrap">
      {search && (
        <div className="relative flex-1 min-w-[200px]">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground pointer-events-none" />
          <Input
            value={search.value}
            onChange={(e) => search.onChange(e.target.value)}
            placeholder={search.placeholder}
            aria-label={search.ariaLabel ?? search.placeholder}
            className="pl-9 rounded-full"
          />
        </div>
      )}

      {/* Desktop inline filters */}
      {filters && <div className="hidden lg:flex items-center gap-2">{filters}</div>}

      {/* Mobile filters trigger → sheet */}
      {filters && (
        <div className="lg:hidden">
          <Button type="button" variant="outline" size="sm" className="rounded-full" onClick={() => setSheetOpen(true)}>
            <SlidersHorizontal size={15} />
            {filtersLabel}
            {activeFilterCount > 0 && <Badge variant="secondary" className="ml-1">{activeFilterCount}</Badge>}
          </Button>
          <ResponsiveDialog open={sheetOpen} onOpenChange={setSheetOpen}>
            <ResponsiveDialogContent>
              <ResponsiveDialogHeader><ResponsiveDialogTitle>{filtersLabel}</ResponsiveDialogTitle></ResponsiveDialogHeader>
              <div className="px-4 pb-4 space-y-3 [&_button]:w-full [&_[role=combobox]]:w-full">{filters}</div>
            </ResponsiveDialogContent>
          </ResponsiveDialog>
        </div>
      )}

      {viewToggle}
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
}
```
(If `Badge` count rendering differs, adapt. The desktop-inline + mobile-sheet duplication of `filters` is intentional — same node, two placements via CSS visibility.)

- [ ] **Step 4: run GREEN.** `npx tsc --noEmit` + the test.
- [ ] **Step 5: commit** `git commit -m "feat(manager): ListPageToolbar (search/filters/view/action, mobile filter sheet)"`

---

## Task 2: `ResponsiveList` component

**Files:** Create `src/components/manager/ResponsiveList.tsx` + test.

Read `src/components/ui/table.tsx` for the table primitives + an existing page's striping/hover classes to match.

- [ ] **Step 1: failing test**
```tsx
import { render, screen } from "@testing-library/react";
import { describe, it, expect } from "vitest";
import { ResponsiveList } from "../ResponsiveList";

const items = [{ id: "1", name: "A" }, { id: "2", name: "B" }];
describe("ResponsiveList", () => {
  it("renders a table (desktop) and cards (mobile) from the same data", () => {
    render(
      <ResponsiveList
        items={items}
        rowKey={(i) => i.id}
        columns={[{ key: "name", header: "Name", cell: (i) => <span>{i.name}</span> }]}
        renderCard={(i) => <div>card-{i.name}</div>}
      />
    );
    expect(screen.getByText("A")).toBeInTheDocument();      // table cell
    expect(screen.getByText("card-A")).toBeInTheDocument(); // mobile card
  });
  it("renders the empty node when items is empty", () => {
    render(<ResponsiveList items={[]} rowKey={() => "x"} columns={[]} renderCard={() => null} empty={<div>nothing</div>} />);
    expect(screen.getByText("nothing")).toBeInTheDocument();
  });
});
```

- [ ] **Step 2: run RED.**

- [ ] **Step 3: implement**
```tsx
"use client";
import type { ReactNode } from "react";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { cn } from "@/lib/utils";

export interface ResponsiveColumn<T> {
  key: string;
  header: ReactNode;
  cell: (item: T) => ReactNode;
  hideBelow?: "md" | "lg";
  align?: "left" | "right";
}
export interface ResponsiveListProps<T> {
  items: T[];
  columns: ResponsiveColumn<T>[];
  renderCard: (item: T) => ReactNode;
  rowKey: (item: T) => string;
  onRowClick?: (item: T) => void;
  empty?: ReactNode;
}

const hideCls = { md: "hidden md:table-cell", lg: "hidden lg:table-cell" } as const;

export function ResponsiveList<T>({ items, columns, renderCard, rowKey, onRowClick, empty }: ResponsiveListProps<T>) {
  if (items.length === 0 && empty) return <>{empty}</>;
  return (
    <>
      {/* Desktop table */}
      <div className="hidden sm:block">
        <Table>
          <TableHeader>
            <TableRow>
              {columns.map((c) => (
                <TableHead key={c.key} className={cn(c.hideBelow && hideCls[c.hideBelow], c.align === "right" && "text-right")}>
                  {c.header}
                </TableHead>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody>
            {items.map((item, i) => (
              <TableRow
                key={rowKey(item)}
                onClick={onRowClick ? () => onRowClick(item) : undefined}
                className={cn(onRowClick && "cursor-pointer", "hover:bg-primary/5", i % 2 === 1 && "bg-muted/30")}
              >
                {columns.map((c) => (
                  <TableCell key={c.key} className={cn(c.hideBelow && hideCls[c.hideBelow], c.align === "right" && "text-right")}>
                    {c.cell(item)}
                  </TableCell>
                ))}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
      {/* Mobile cards */}
      <div className="sm:hidden space-y-2">
        {items.map((item) => (
          <div
            key={rowKey(item)}
            onClick={onRowClick ? () => onRowClick(item) : undefined}
            className={cn("rounded-xl border border-border p-3", onRowClick && "cursor-pointer active:bg-muted/40")}
          >
            {renderCard(item)}
          </div>
        ))}
      </div>
    </>
  );
}
```

- [ ] **Step 4: GREEN + tsc.**
- [ ] **Step 5: commit** `git commit -m "feat(manager): ResponsiveList (desktop table / mobile cards)"`

---

## Task 3: Migrate Guests (clearest ResponsiveList win)

**Files:** `src/app/manager/guests/page.tsx` + `src/lib/i18n/translations.ts`.

Guests today: search + a desktop table with responsive-hidden columns (email `hidden md`, phone `hidden lg`) and NO real mobile card. Best candidate to adopt BOTH components.

- [ ] **Step 1:** Read the page. Replace the filter row (the search `Input` block ~line 146-155 + the Download button) with `<ListPageToolbar search={{...}} action={<Button…>Download</Button>} />`, wiring the existing `search` state.
- [ ] **Step 2:** Replace the `<Table>…</Table>` with `<ResponsiveList items={paged} columns={[…]} renderCard={(g)=>…} rowKey={g=>g.id} />` — desktop columns mirror today (name, email `hideBelow:"md"`, phone `hideBelow:"lg"`, visits, last-stay); the mobile card shows name + email + visits/last-stay compactly. Preserve the loading skeleton + pagination as-is (outside ResponsiveList) and the empty state via `empty`.
- [ ] **Step 3:** Add `common.filters` i18n key if `ListPageToolbar` needs the label (en "Filters"/it "Filtri"/de "Filter"/fr "Filtres") — only if not present.
- [ ] **Step 4:** `npx tsc --noEmit` + `npx eslint` clean; `npx vitest run` green. Manual: guests list looks the same on desktop, gains real cards on mobile.
- [ ] **Step 5:** commit `git commit -m "refactor(guests): adopt ListPageToolbar + ResponsiveList"`

---

## Task 4: Migrate Bookings toolbar (keep existing table/mobile)

**Files:** `src/app/manager/bookings/page.tsx`.

Bookings already has `hidden sm:block` table (+ a mobile variant) + Tabs for status + a List/Calendar view toggle. Goal: move the **status filter + view toggle + New-booking action** into `ListPageToolbar` for consistency; do NOT rip out the working table/mobile rendering unless it cleanly maps to `ResponsiveList` (optional — only if low-risk).

- [ ] **Step 1:** Read the page. Replace the Tabs-based status filter with `ListPageToolbar`:
  - `filters` = a status `Select` (or pill group) bound to the existing status-filter state (map the current Tabs values → Select options: all/pending/confirmed/checked-in/cancelled/archived as today).
  - `view` = the existing List/Calendar toggle.
  - `action` = the existing "+ Nuova prenotazione" button (keep it the single pink primary).
  - `search` if the page has a search; if not, omit.
- [ ] **Step 2:** Keep the existing desktop table + mobile rendering. (Adopting `ResponsiveList` here is OPTIONAL — only if the current table maps cleanly and it reduces code without risk; otherwise leave the table as-is and just unify the toolbar.) State which you chose in the report.
- [ ] **Step 3:** Preserve bulk-select behavior on cancelled/archived + pagination + the calendar view branch.
- [ ] **Step 4:** tsc + eslint + suite green. Manual: status filtering + view toggle + new-booking still work; one pink primary.
- [ ] **Step 5:** commit `git commit -m "refactor(bookings): unify filter row via ListPageToolbar"`

---

## Task 5: Migrate Rooms toolbar

**Files:** `src/app/manager/rooms/page.tsx`.

Rooms today: search + type Select + status Select + grid/list view toggle + Add-room. Map directly to `ListPageToolbar` (`search`, `filters` = the two Selects, `view` = grid/list, `action` = Add room). Keep the grid/list BODY rendering as-is (grid view isn't a table; `ResponsiveList` not applicable to the grid). The list-view body MAY adopt `ResponsiveList` if it's currently a table — implementer's call, low-risk only.

- [ ] **Step 1:** Read; wire the toolbar with the existing filter state. The grid/list view toggle options already exist (with the aria-labels added in the a11y pass) — feed them as `view.options`.
- [ ] **Step 2:** Keep grid/list bodies. tsc + eslint + suite green.
- [ ] **Step 3:** commit `git commit -m "refactor(rooms): unify filter row via ListPageToolbar"`

---

## Task 6: Migrate Tasks toolbar

**Files:** `src/app/manager/tasks/page.tsx`.

Tasks today: show-completed toggle + priority/section grouping + New-task. Move the **show-completed (and any priority filter) + New-task** into `ListPageToolbar` (`filters` + `action`). KEEP the grouped-by-section body (it's not a flat list — `ResponsiveList` does NOT apply). No search unless the page has one.

- [ ] **Step 1:** Read; wire toolbar `filters` (show-completed Switch/Checkbox + any filter) + `action` (New task, single pink primary). Leave the section-grouped task body untouched.
- [ ] **Step 2:** tsc + eslint + suite green.
- [ ] **Step 3:** commit `git commit -m "refactor(tasks): unify filter row via ListPageToolbar"`

---

## Task 7: Verify + docs

- [ ] **Step 1:** `rm -rf .next/dev/types .next/types && npx vitest run && npx tsc --noEmit && npx eslint src/components/manager/ListPageToolbar.tsx src/components/manager/ResponsiveList.tsx src/app/manager/{guests,bookings,rooms,tasks}/page.tsx` → green.
- [ ] **Step 2:** `CLAUDE.md`: note the new `ListPageToolbar` + `ResponsiveList` manager components + that the 4 list pages share them. `docs/architecture.html`: add the two components to the component family if tracked.
- [ ] **Step 3:** commit `git commit -m "docs: unified list-page toolbar + responsive list"`

---

## Self-Review notes
- **Spec coverage:** toolbar → T1; responsive list → T2; Guests (both) → T3; Bookings/Rooms/Tasks (toolbar, list where it fits) → T4-T6; verify/docs → T7.
- **App-level only:** both components in `src/components/manager/*`; NO `src/components/ui/*` edits (DS sync boundary).
- **Behavior-preserving:** each migration reads the real page first and preserves filtering/pagination/bulk/view behavior; `ResponsiveList` adopted only where low-risk (Guests certain; Bookings/Rooms optional). The toolbar unification is the guaranteed win.
- **Verify-at-exec:** repo's React-component test harness (testing-library present?); exact filter state per page; whether each page's table maps cleanly to ResponsiveList; the `common.filters` key.
