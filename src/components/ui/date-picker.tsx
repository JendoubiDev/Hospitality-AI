"use client";

import * as React from "react";
import { Calendar as CalendarIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { cn } from "@/lib/utils";

type DatePickerProps = {
  /** Controlled value. ISO date string (`YYYY-MM-DD`) or empty. */
  value: string;
  /** Called with a new ISO date string (`YYYY-MM-DD`) or empty on clear. */
  onChange: (value: string) => void;
  placeholder?: string;
  disabled?: boolean;
  /** BCP-47 locale for the rendered label. Defaults to `en-GB`. */
  locale?: string;
  /** Block dates before this (inclusive boundary belongs to the matcher). */
  minDate?: Date;
  /** Block dates after this. */
  maxDate?: Date;
  className?: string;
  id?: string;
  "aria-invalid"?: boolean;
  "aria-describedby"?: string;
};

function toISODate(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function fromISODate(iso: string): Date | undefined {
  if (!iso) return undefined;
  const parsed = new Date(`${iso}T12:00:00`);
  return Number.isNaN(parsed.getTime()) ? undefined : parsed;
}

export function DatePicker({
  value,
  onChange,
  placeholder = "Pick a date",
  disabled,
  locale = "en-GB",
  minDate,
  maxDate,
  className,
  id,
  "aria-invalid": ariaInvalid,
  "aria-describedby": ariaDescribedBy,
}: DatePickerProps) {
  const selected = fromISODate(value);
  const label = selected
    ? selected.toLocaleDateString(locale, { day: "numeric", month: "short", year: "numeric" })
    : placeholder;

  const disabledMatcher = React.useMemo(() => {
    const matchers: Array<{ before: Date } | { after: Date }> = [];
    if (minDate) matchers.push({ before: minDate });
    if (maxDate) matchers.push({ after: maxDate });
    return matchers.length > 0 ? matchers : undefined;
  }, [minDate, maxDate]);

  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button
          id={id}
          type="button"
          variant="outline"
          disabled={disabled}
          aria-invalid={ariaInvalid}
          aria-describedby={ariaDescribedBy}
          className={cn(
            // Match the DS <Input> surface so the trigger sits flush with sibling text inputs
            "h-input-h w-full justify-start rounded-lg border border-input bg-background px-4 py-3 text-base font-normal text-foreground hover:bg-background hover:text-foreground",
            !selected && "text-muted-foreground",
            className
          )}
        >
          <CalendarIcon className="mr-2 h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
          <span className="truncate">{label}</span>
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-auto p-0" align="start">
        <Calendar
          mode="single"
          selected={selected}
          onSelect={(date) => {
            if (date) onChange(toISODate(date));
            else onChange("");
          }}
          disabled={disabledMatcher}
          autoFocus
        />
      </PopoverContent>
    </Popover>
  );
}
