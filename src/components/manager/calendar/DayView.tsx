"use client";

import React from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ChevronRight } from "lucide-react";
import { localISODate } from "@/lib/utils/local-date";
import { t as translate, type Locale } from "@/lib/i18n/translations";
import { cn } from "@/lib/utils";

// ── Shared types (mirror src/app/manager/calendar/page.tsx — do NOT redefine
// the canonical shapes elsewhere; these are the same fields the page fetches) ──
type Room = {
  id: string;
  name: string;
  emoji: string;
  photos: string[];
  price: number;
  property_id?: string;
  properties?: { id: string; name: string } | null;
};
type Booking = {
  id: string;
  room_id: string;
  check_in: string;
  check_out: string;
  status: string;
  guests: { name: string } | null;
};
// OTA-imported availability blocks. Same half-open [check_in, check_out)
// semantics as bookings — when one covers a day the room is unavailable.
type Block = {
  id: string;
  room_id: string;
  check_in: string;
  check_out: string;
  channel: string;
  summary: string | null;
};

const LOCALE_MAP: Record<string, string> = {
  en: "en-GB",
  it: "it-IT",
  de: "de-DE",
  fr: "fr-FR",
};

// Booking covering a room on a day — replicated inline from the calendar page's
// private getBookingForCell(): half-open [check_in, check_out), ISO-string
// compare (lexicographic === chronological for YYYY-MM-DD), excludes cancelled.
function bookingForCell(roomId: string, dayISO: string, bookings: Booking[]): Booking | null {
  return (
    bookings.find(
      (b) =>
        b.room_id === roomId &&
        b.status !== "cancelled" &&
        dayISO >= b.check_in &&
        dayISO < b.check_out
    ) ?? null
  );
}

// OTA block covering a room on a day — same half-open membership as the page's
// getBlockForCell(). Marks the room as unavailable (OTA owns the reservation).
function blockForCell(roomId: string, dayISO: string, blocks: Block[]): Block | null {
  return (
    blocks.find(
      (b) => b.room_id === roomId && dayISO >= b.check_in && dayISO < b.check_out
    ) ?? null
  );
}

// Status → DS feedback colour. A small dot beside the guest name is the
// secondary cue (no status label text — those i18n keys live on the booking
// detail page, not here; a token-coloured dot avoids untranslated strings).
function statusDotClass(status: string): string {
  if (status === "confirmed" || status === "checked_in") return "bg-success";
  if (status === "pending") return "bg-warning";
  return "bg-muted-foreground";
}

export function DayView({
  days,
  rooms,
  bookings,
  blocks = [],
  onOpenBooking,
  locale,
}: {
  days: Date[];
  rooms: Room[];
  bookings: Booking[];
  blocks?: Block[];
  onOpenBooking: (booking: Booking) => void;
  locale: Locale;
}) {
  const dateLocale = LOCALE_MAP[locale] || "en-GB";
  const todayISO = localISODate(new Date());

  // Default selected = today if it's in the visible week, else the first day.
  const defaultISO =
    days.find((d) => localISODate(d) === todayISO) != null
      ? todayISO
      : days.length > 0
        ? localISODate(days[0])
        : todayISO;
  const [selectedISO, setSelectedISO] = React.useState(defaultISO);

  return (
    <div className="space-y-4">
      {/* Day-chip switcher — horizontal scroll row; selected chip is filled */}
      <div
        role="tablist"
        aria-label={translate("calendar.title", locale)}
        className="flex gap-2 overflow-x-auto pb-1"
      >
        {days.map((d) => {
          const dayISO = localISODate(d);
          const active = dayISO === selectedISO;
          return (
            <Button
              key={dayISO}
              type="button"
              role="tab"
              aria-selected={active}
              variant={active ? "default" : "outline"}
              size="sm"
              onClick={() => setSelectedISO(dayISO)}
              className="h-auto shrink-0 flex-col gap-0.5 px-3 py-2"
            >
              <span className="text-xs font-medium capitalize">
                {d.toLocaleDateString(dateLocale, { weekday: "short" })}
              </span>
              <span className="text-base font-bold leading-none">{d.getDate()}</span>
            </Button>
          );
        })}
      </div>

      {/* Per-room occupancy for the selected day */}
      <Card>
        <CardContent className="p-2 space-y-2">
          {rooms.map((room) => {
            const booking = bookingForCell(room.id, selectedISO, bookings);
            const block = booking ? null : blockForCell(room.id, selectedISO, blocks);

            if (booking) {
              const guestName = booking.guests?.name || "Guest";
              return (
                <button
                  key={room.id}
                  type="button"
                  onClick={() => onOpenBooking(booking)}
                  className="w-full flex items-center gap-3 rounded-xl border border-border p-3 text-left transition-colors hover:bg-muted/50"
                >
                  <div className="flex-1 min-w-0 space-y-1">
                    <div className="text-xs text-muted-foreground truncate">{room.name}</div>
                    <div className="flex items-center gap-2">
                      <span
                        aria-hidden="true"
                        className={cn("h-2 w-2 rounded-full shrink-0", statusDotClass(booking.status))}
                      />
                      <span className="font-medium text-foreground text-sm truncate">
                        {guestName}
                      </span>
                    </div>
                  </div>
                  <ChevronRight size={16} className="text-muted-foreground shrink-0" />
                </button>
              );
            }

            return (
              <div
                key={room.id}
                className="w-full flex items-center gap-3 rounded-xl border border-border p-3"
              >
                <div className="flex-1 min-w-0">
                  <div className="text-xs text-muted-foreground truncate">{room.name}</div>
                </div>
                <Badge variant={block ? "secondary" : "success"} className="shrink-0 text-xs">
                  {block
                    ? translate("calendar.blocked", locale)
                    : translate("calendar.free", locale)}
                </Badge>
              </div>
            );
          })}
        </CardContent>
      </Card>
    </div>
  );
}
