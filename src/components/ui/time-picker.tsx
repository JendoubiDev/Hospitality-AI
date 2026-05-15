"use client"

import * as React from "react"
import { Clock } from "lucide-react"
import { cn } from "@/lib/utils"
import { Popover, PopoverContent, PopoverTrigger } from "./popover"

/**
 * 24-hour time picker with two-column hour/minute selection.
 *
 * - Mouse / keyboard: trigger button + popover with two side-by-side
 *   scrollable columns (Hours | Minutes). Mirrors the Airbnb booking-flow
 *   time picker. Selecting a row in one column updates that half; the
 *   other half is preserved. Selected rows auto-scroll to center on open.
 * - Touch (`pointer: coarse`): native `<input type="time">` for the best
 *   OS-level UX (iOS spinner, Android clock).
 *
 * **Keyboard navigation** (desktop popover):
 * - Tab: enter the picker → focuses the selected hour (or first hour).
 * - Arrow Down / Arrow Up: move within the focused column.
 * - Arrow Right / Arrow Left: switch between Hours and Minutes columns,
 *   landing on the selected row in the other column.
 * - Home / End: jump to first / last option in the column.
 * - Enter / Space: commit the focused row (also auto-fires on click).
 * - Escape: close the popover (Radix default).
 *
 * Always pair with a `<Label>` via `htmlFor` / `id`.
 *
 * @example
 * <div className="flex flex-col gap-1.5">
 *   <Label htmlFor="checkin-time">Check-in time</Label>
 *   <TimePicker id="checkin-time" value={value} onValueChange={setValue} />
 * </div>
 */
export interface TimePickerProps {
  /** Current value as `HH:MM` (24h). Empty string means "no selection". */
  value: string
  /** Called with the new `HH:MM` value when the user picks an option. */
  onValueChange: (value: string) => void
  /** Minutes between options. Default: 15. Common values: 5, 10, 15, 30. */
  minuteStep?: number
  /** Earliest selectable hour (0–23). Default: 0. */
  minHour?: number
  /** Latest selectable hour (0–23). Default: 23. */
  maxHour?: number
  /** Placeholder text shown when value is empty. */
  placeholder?: string
  /** Disable the picker. */
  disabled?: boolean
  /** Forwarded to both desktop trigger and mobile native input. */
  id?: string
  /** Forwarded to the trigger / input for layout. */
  className?: string
  /** Aria label when no `<Label>` is paired. */
  "aria-label"?: string
}

/**
 * Returns true on touch-only devices (phones, tablets without trackpads).
 * Uses `pointer: coarse` instead of viewport width so a narrow desktop
 * window or Storybook iframe still gets the rich custom dropdown.
 */
function useIsCoarsePointer(): boolean {
  const [coarse, setCoarse] = React.useState(false)
  React.useEffect(() => {
    if (typeof window === "undefined" || !window.matchMedia) return
    const mql = window.matchMedia("(pointer: coarse)")
    const update = () => setCoarse(mql.matches)
    update()
    mql.addEventListener("change", update)
    return () => mql.removeEventListener("change", update)
  }, [])
  return coarse
}

function pad(n: number): string {
  return String(n).padStart(2, "0")
}

/** Splits "15:30" into [15, 30]. Returns [null, null] for empty input. */
function parseTime(value: string): [number | null, number | null] {
  if (!value || !/^\d{1,2}:\d{1,2}$/.test(value)) return [null, null]
  const [h, m] = value.split(":").map(Number)
  return [h ?? null, m ?? null]
}

type Column = "h" | "m"

const TimePicker = React.forwardRef<HTMLButtonElement, TimePickerProps>(
  (
    {
      value,
      onValueChange,
      minuteStep = 15,
      minHour = 0,
      maxHour = 23,
      placeholder = "Select time",
      disabled,
      id,
      className,
      "aria-label": ariaLabel,
    },
    ref,
  ) => {
    const [open, setOpen] = React.useState(false)
    const isTouch = useIsCoarsePointer()

    const hours = React.useMemo(() => {
      const arr: number[] = []
      for (let h = minHour; h <= maxHour; h++) arr.push(h)
      return arr
    }, [minHour, maxHour])
    const minutes = React.useMemo(() => {
      const arr: number[] = []
      for (let m = 0; m < 60; m += minuteStep) arr.push(m)
      return arr
    }, [minuteStep])

    const [selH, selM] = parseTime(value)
    const hoursRef = React.useRef<HTMLDivElement>(null)
    const minutesRef = React.useRef<HTMLDivElement>(null)

    // Roving tabindex: only one item per column is focusable. We track the
    // "active" value separately from the committed value so users can move
    // focus with arrows without committing on every step.
    const [focusH, setFocusH] = React.useState<number>(selH ?? minHour)
    const [focusM, setFocusM] = React.useState<number>(selM ?? 0)
    const [activeColumn, setActiveColumn] = React.useState<Column>("h")

    // Auto-scroll + auto-focus on open. Two layers of rAF for React commit
    // and Radix portal mount.
    React.useEffect(() => {
      if (!open) return
      // Reset focus state to the selected value (or sensible default) every
      // time the popover opens, so reopening always lands on the current
      // selection rather than the last position the user navigated to.
      setFocusH(selH ?? minHour)
      setFocusM(selM ?? 0)
      setActiveColumn("h")
      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          const hNode = hoursRef.current?.querySelector<HTMLElement>(
            `[data-h="${selH ?? minHour}"]`,
          )
          const mNode = minutesRef.current?.querySelector<HTMLElement>(
            `[data-m="${selM ?? 0}"]`,
          )
          hNode?.scrollIntoView({ block: "center", behavior: "instant" as ScrollBehavior })
          mNode?.scrollIntoView({ block: "center", behavior: "instant" as ScrollBehavior })
          // Move keyboard focus into the popover so arrow-keys work
          // immediately without an extra Tab press.
          hNode?.focus()
        })
      })
      // selH / selM are intentionally omitted — we only want this to run
      // when the popover transitions open → so the focus reset is bound to
      // the open event, not to value changes that happen while it's open.
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [open])

    const setHour = (h: number) => {
      const m = selM ?? 0
      onValueChange(`${pad(h)}:${pad(m)}`)
    }
    const setMinute = (m: number) => {
      const h = selH ?? minHour
      onValueChange(`${pad(h)}:${pad(m)}`)
    }

    /** Move focus to a specific row within a column and scroll into view. */
    const focusItem = (col: Column, val: number) => {
      const root = (col === "h" ? hoursRef : minutesRef).current
      const node = root?.querySelector<HTMLElement>(
        `[${col === "h" ? "data-h" : "data-m"}="${val}"]`,
      )
      node?.focus()
      node?.scrollIntoView({ block: "nearest" })
    }

    const onKeyNav = (col: Column, e: React.KeyboardEvent) => {
      const items = col === "h" ? hours : minutes
      const current = col === "h" ? focusH : focusM
      const setFocus = col === "h" ? setFocusH : setFocusM
      const idx = items.indexOf(current)
      if (idx < 0) return

      switch (e.key) {
        case "ArrowDown": {
          e.preventDefault()
          const next = items[Math.min(idx + 1, items.length - 1)]
          if (next !== undefined) {
            setFocus(next)
            focusItem(col, next)
          }
          break
        }
        case "ArrowUp": {
          e.preventDefault()
          const prev = items[Math.max(idx - 1, 0)]
          if (prev !== undefined) {
            setFocus(prev)
            focusItem(col, prev)
          }
          break
        }
        case "Home": {
          e.preventDefault()
          const first = items[0]
          if (first !== undefined) {
            setFocus(first)
            focusItem(col, first)
          }
          break
        }
        case "End": {
          e.preventDefault()
          const last = items[items.length - 1]
          if (last !== undefined) {
            setFocus(last)
            focusItem(col, last)
          }
          break
        }
        case "ArrowRight": {
          if (col === "h") {
            e.preventDefault()
            setActiveColumn("m")
            focusItem("m", focusM)
          }
          break
        }
        case "ArrowLeft": {
          if (col === "m") {
            e.preventDefault()
            setActiveColumn("h")
            focusItem("h", focusH)
          }
          break
        }
      }
    }

    if (isTouch) {
      return (
        <input
          type="time"
          id={id}
          value={value}
          onChange={(e) => onValueChange(e.target.value)}
          step={minuteStep * 60}
          disabled={disabled}
          aria-label={ariaLabel}
          className={cn(
            "flex h-input-h w-full rounded-lg border border-input bg-background px-4 py-3 text-base ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50",
            className,
          )}
        />
      )
    }

    return (
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <button
            ref={ref}
            type="button"
            id={id}
            disabled={disabled}
            aria-label={ariaLabel}
            aria-haspopup="dialog"
            aria-expanded={open}
            className={cn(
              // Mirror SelectTrigger so a TimePicker visually matches sibling
              // Select / Input fields. Clock icon is always on the right.
              "flex h-input-h w-full items-center justify-between whitespace-nowrap rounded-lg border border-input bg-transparent px-3 py-2 text-sm shadow-sm ring-offset-background focus:outline-none focus:ring-1 focus:ring-ring disabled:cursor-not-allowed disabled:opacity-50",
              !value && "text-muted-foreground",
              className,
            )}
          >
            <span>{value || placeholder}</span>
            <Clock className="h-4 w-4 opacity-50 shrink-0 ml-2" aria-hidden="true" />
          </button>
        </PopoverTrigger>
        <PopoverContent
          // Inline width: Radix exposes the trigger width as a CSS var on
          // the content element. `style` is more reliable than Tailwind
          // arbitrary `w-[var(...)]` (which can be tree-shaken).
          style={{ width: "var(--radix-popover-trigger-width)", minWidth: "12rem" }}
          className="p-0 rounded-lg border bg-popover text-popover-foreground shadow-md overflow-hidden"
          align="start"
          sideOffset={4}
        >
          <div className="grid grid-cols-2 divide-x divide-border">
            <ColumnList
              ref={hoursRef}
              ariaLabel="Hours"
              items={hours}
              selected={selH}
              focusItem={focusH}
              format={pad}
              column="h"
              onPick={setHour}
              onKeyDown={(e) => onKeyNav("h", e)}
              onItemFocus={(n) => {
                setFocusH(n)
                setActiveColumn("h")
              }}
            />
            <ColumnList
              ref={minutesRef}
              ariaLabel="Minutes"
              items={minutes}
              selected={selM}
              focusItem={focusM}
              format={pad}
              column="m"
              onPick={setMinute}
              onKeyDown={(e) => onKeyNav("m", e)}
              onItemFocus={(n) => {
                setFocusM(n)
                setActiveColumn("m")
              }}
            />
          </div>
        </PopoverContent>
      </Popover>
    )
  },
)
TimePicker.displayName = "TimePicker"

interface ColumnListProps {
  ariaLabel: string
  items: number[]
  selected: number | null
  focusItem: number
  format: (n: number) => string
  column: Column
  onPick: (n: number) => void
  onKeyDown: (e: React.KeyboardEvent) => void
  onItemFocus: (n: number) => void
}
const ColumnList = React.forwardRef<HTMLDivElement, ColumnListProps>(
  ({ ariaLabel, items, selected, focusItem, format, column, onPick, onKeyDown, onItemFocus }, ref) => (
    <div
      ref={ref}
      role="listbox"
      aria-label={ariaLabel}
      style={{ maxHeight: "15rem", overflowY: "auto" }}
      className="py-1"
      onKeyDown={onKeyDown}
    >
      {items.map((n) => {
        const isSelected = n === selected
        const isFocusable = n === focusItem
        const dataProps = column === "h" ? { "data-h": n } : { "data-m": n }
        return (
          <button
            key={n}
            type="button"
            role="option"
            aria-selected={isSelected}
            // Roving tabindex: only one item per column is in the tab order
            // at a time. Pressing Tab into the column lands on the focused
            // (or selected) item; arrow keys move focus from there.
            tabIndex={isFocusable ? 0 : -1}
            onFocus={() => onItemFocus(n)}
            {...dataProps}
            onClick={() => onPick(n)}
            className={cn(
              "block w-full text-center cursor-default select-none py-1.5 text-sm outline-none rounded-md mx-1",
              // Hover (mouse) and focus (keyboard) get the same subtle bg —
              // they don't double up because outline:none + focus-visible
              // styling is applied by the ring offset only when needed.
              "hover:bg-accent hover:text-accent-foreground",
              "focus-visible:ring-2 focus-visible:ring-ring",
              // Selected = the brand primary, so the committed value is
              // unmistakable against unselected rows. Mirrors how the
              // Calendar component highlights the selected day.
              isSelected
                ? "bg-primary text-primary-foreground font-semibold hover:bg-primary hover:text-primary-foreground"
                : "text-foreground",
            )}
          >
            {format(n)}
          </button>
        )
      })}
    </div>
  ),
)
ColumnList.displayName = "ColumnList"

export { TimePicker }
