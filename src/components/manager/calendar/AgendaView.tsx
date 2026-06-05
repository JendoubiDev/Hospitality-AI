"use client";

import React from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { CalendarDays, ChevronRight } from "lucide-react";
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

type DayTag = "arrival" | "departure" | "stay";

/**
 * Classify a day relative to a booking's stay window.
 * check_out is the half-open end → the departure day IS check_out.
 * Compares YYYY-MM-DD strings (lexicographic === chronological for ISO dates).
 */
export function dayTag(dayISO: string, checkInISO: string, checkOutISO: string): DayTag {
  if (dayISO === checkInISO) return "arrival";
  if (dayISO === checkOutISO) return "departure";
  return "stay";
}

// Membership test mirrors getBookingsForDay() on the calendar page: a booking
// occupies a day when [check_in, check_out) contains it, OR on its check_out
// day (the departure). Half-open membership = [check_in, check_out]; the
// check_out day is shown so the host sees the departure in the agenda.
function bookingsForDay(dayISO: string, bookings: Booking[]): Booking[] {
  return bookings.filter(
    (b) =>
      b.status !== "cancelled" &&
      dayISO >= b.check_in &&
      dayISO <= b.check_out
  );
}

function nightsBetween(checkIn: string, checkOut: string): number {
  return Math.round(
    (new Date(checkOut + "T00:00:00").getTime() - new Date(checkIn + "T00:00:00").getTime()) /
      86400000
  );
}

const LOCALE_MAP: Record<string, string> = {
  en: "en-GB",
  it: "it-IT",
  de: "de-DE",
  fr: "fr-FR",
};

const TAG_VARIANT: Record<DayTag, "success" | "warning" | "secondary"> = {
  arrival: "success",
  departure: "warning",
  stay: "secondary",
};

const TAG_KEY: Record<DayTag, "calendar.tagArrival" | "calendar.tagDeparture" | "calendar.tagStay"> = {
  arrival: "calendar.tagArrival",
  departure: "calendar.tagDeparture",
  stay: "calendar.tagStay",
};

export function AgendaView({
  days,
  bookings,
  rooms,
  onOpenBooking,
  locale,
}: {
  days: Date[];
  bookings: Booking[];
  rooms: Room[];
  onOpenBooking: (booking: Booking) => void;
  locale: Locale;
}) {
  const dateLocale = LOCALE_MAP[locale] || "en-GB";

  const sections = days
    .map((day) => {
      const dayISO = localISODate(day);
      return { day, dayISO, dayBookings: bookingsForDay(dayISO, bookings) };
    })
    .filter((s) => s.dayBookings.length > 0);

  if (sections.length === 0) {
    return (
      <Card>
        <CardContent className="py-12 flex flex-col items-center text-center gap-3">
          <CalendarDays size={40} className="text-muted-foreground" />
          <p className="text-sm text-muted-foreground">
            {translate("calendar.agendaEmpty", locale)}
          </p>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-4">
      {sections.map(({ day, dayISO, dayBookings }) => (
        <div key={dayISO} className="space-y-2">
          <h3 className="text-sm font-semibold text-foreground capitalize">
            {day.toLocaleDateString(dateLocale, {
              weekday: "long",
              day: "numeric",
              month: "long",
            })}
          </h3>
          <Card>
            <CardContent className="p-2 space-y-2">
              {dayBookings.map((booking) => {
                const tag = dayTag(dayISO, booking.check_in, booking.check_out);
                const room = rooms.find((r) => r.id === booking.room_id);
                const nights = nightsBetween(booking.check_in, booking.check_out);
                const guestName = booking.guests?.name || "Guest";
                return (
                  <button
                    key={booking.id}
                    type="button"
                    onClick={() => onOpenBooking(booking)}
                    className={cn(
                      "w-full flex items-center gap-3 rounded-xl border border-border p-3 text-left transition-colors hover:bg-muted/50"
                    )}
                  >
                    <div className="flex-1 min-w-0 space-y-1">
                      <div className="flex items-center gap-2">
                        <span className="font-medium text-foreground text-sm truncate">
                          {guestName}
                        </span>
                        <Badge variant={TAG_VARIANT[tag]} className="shrink-0 text-xs">
                          {translate(TAG_KEY[tag], locale)}
                        </Badge>
                      </div>
                      <div className="text-xs text-muted-foreground truncate">
                        {room?.name || ""}
                        {room?.name ? " · " : ""}
                        {nights} {nights === 1
                          ? translate("calendar.night", locale)
                          : translate("calendar.nights", locale)}
                      </div>
                    </div>
                    <ChevronRight size={16} className="text-muted-foreground shrink-0" />
                  </button>
                );
              })}
            </CardContent>
          </Card>
        </div>
      ))}
    </div>
  );
}
