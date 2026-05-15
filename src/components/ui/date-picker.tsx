"use client"

import * as React from "react"
import { Calendar as CalendarIcon } from "lucide-react"
import { cn } from "@/lib/utils"
import { Calendar } from "./calendar"
import { Popover, PopoverContent, PopoverTrigger } from "./popover"

/**
 * Single-date picker. Trigger button + popover with the DS Calendar.
 *
 * Trigger styling mirrors `SelectTrigger` and `TimePicker` so date fields
 * sit flush with sibling form controls. Calendar icon is on the right
 * for visual consistency with the rest of the picker family.
 *
 * Always pair with a `<Label>` via `htmlFor` / `id`.
 *
 * @example
 * <div className="flex flex-col gap-1.5">
 *   <Label htmlFor="dob">Date of birth</Label>
 *   <DatePicker id="dob" value={value} onValueChange={setValue} />
 * </div>
 */
export interface DatePickerProps {
  /** Controlled value. ISO date string (`YYYY-MM-DD`) or empty. */
  value: string
  /** Called with a new ISO date string (`YYYY-MM-DD`) or empty on clear. */
  onValueChange: (value: string) => void
  /** Placeholder text shown when value is empty. */
  placeholder?: string
  /** Disable the picker. */
  disabled?: boolean
  /** BCP-47 locale for the rendered label. Defaults to `en-GB`. */
  locale?: string
  /** Block dates before this. */
  minDate?: Date
  /** Block dates after this. */
  maxDate?: Date
  /** Forwarded to both desktop trigger and the underlying Calendar. */
  id?: string
  /** Forwarded to the trigger for layout. */
  className?: string
  /** Aria label when no `<Label>` is paired. */
  "aria-label"?: string
  "aria-invalid"?: boolean
  "aria-describedby"?: string
}

function toISODate(date: Date): string {
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, "0")
  const d = String(date.getDate()).padStart(2, "0")
  return `${y}-${m}-${d}`
}

function fromISODate(iso: string): Date | undefined {
  if (!iso) return undefined
  // Anchor at noon so DST transitions don't shift the date by one day.
  const parsed = new Date(`${iso}T12:00:00`)
  return Number.isNaN(parsed.getTime()) ? undefined : parsed
}

const DatePicker = React.forwardRef<HTMLButtonElement, DatePickerProps>(
  (
    {
      value,
      onValueChange,
      placeholder = "Pick a date",
      disabled,
      locale = "en-GB",
      minDate,
      maxDate,
      id,
      className,
      "aria-label": ariaLabel,
      "aria-invalid": ariaInvalid,
      "aria-describedby": ariaDescribedBy,
    },
    ref,
  ) => {
    const [open, setOpen] = React.useState(false)
    const selected = fromISODate(value)
    const label = selected
      ? selected.toLocaleDateString(locale, {
          day: "numeric",
          month: "short",
          year: "numeric",
        })
      : placeholder

    const disabledMatcher = React.useMemo(() => {
      const matchers: Array<{ before: Date } | { after: Date }> = []
      if (minDate) matchers.push({ before: minDate })
      if (maxDate) matchers.push({ after: maxDate })
      return matchers.length > 0 ? matchers : undefined
    }, [minDate, maxDate])

    return (
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <button
            ref={ref}
            type="button"
            id={id}
            disabled={disabled}
            aria-label={ariaLabel}
            aria-invalid={ariaInvalid}
            aria-describedby={ariaDescribedBy}
            aria-haspopup="dialog"
            aria-expanded={open}
            className={cn(
              // Mirror SelectTrigger / TimePicker exactly so a DatePicker
              // visually matches sibling Select / Input fields.
              "flex h-input-h w-full items-center justify-between whitespace-nowrap rounded-lg border border-input bg-transparent px-3 py-2 text-sm shadow-sm ring-offset-background focus:outline-none focus:ring-1 focus:ring-ring disabled:cursor-not-allowed disabled:opacity-50",
              !selected && "text-muted-foreground",
              className,
            )}
          >
            <span className="truncate">{label}</span>
            <CalendarIcon className="h-4 w-4 opacity-50 shrink-0 ml-2" aria-hidden="true" />
          </button>
        </PopoverTrigger>
        <PopoverContent className="w-auto p-0" align="start" sideOffset={4}>
          <Calendar
            mode="single"
            selected={selected}
            onSelect={(date) => {
              if (date) onValueChange(toISODate(date))
              else onValueChange("")
              setOpen(false)
            }}
            disabled={disabledMatcher}
            autoFocus
            captionLayout="dropdown"
            startMonth={minDate ?? new Date(1900, 0)}
            endMonth={maxDate ?? new Date(new Date().getFullYear() + 10, 11)}
          />
        </PopoverContent>
      </Popover>
    )
  },
)
DatePicker.displayName = "DatePicker"

export { DatePicker }
