"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { BedDouble, ChevronLeft, ChevronRight, Plus, Minus } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { useI18n } from "@/lib/i18n/context";
import { Skeleton } from "@/components/ui/skeleton";

type Room = { id: string; name: string; emoji: string; photos: string[] };
type Booking = {
  id: string;
  room_id: string;
  check_in: string;
  check_out: string;
  status: string;
  guests: { name: string } | null;
};

// --- Week helpers ---
function getWeekDays(startDate: Date) {
  return Array.from({ length: 7 }, (_, i) => {
    const d = new Date(startDate);
    d.setDate(d.getDate() + i);
    return d;
  });
}

function getMonday(d: Date) {
  const date = new Date(d);
  const day = date.getDay();
  date.setDate(date.getDate() - day + (day === 0 ? -6 : 1));
  return date;
}

// --- Month helpers ---
function getMonthGrid(year: number, month: number): (Date | null)[] {
  // Returns a flat array of 42 cells (6 rows × 7 cols), Mon-first
  const firstDay = new Date(year, month, 1);
  const lastDay = new Date(year, month + 1, 0);
  // getDay() → 0=Sun…6=Sat; convert to Mon-first offset
  const startOffset = (firstDay.getDay() + 6) % 7;
  const cells: (Date | null)[] = [];
  for (let i = 0; i < startOffset; i++) cells.push(null);
  for (let d = 1; d <= lastDay.getDate(); d++) {
    cells.push(new Date(year, month, d));
  }
  while (cells.length % 7 !== 0) cells.push(null);
  return cells;
}

const WEEK_DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const MONTH_NAMES = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

// Get bookings for a specific day
function getBookingsForDay(date: Date, bookings: Booking[], rooms: Room[]): Array<{ guest: string; room: string }> {
  const dateStr = date.toISOString().split("T")[0];
  const results: Array<{ guest: string; room: string }> = [];
  for (const b of bookings) {
    if (b.status !== "cancelled" && dateStr >= b.check_in && dateStr < b.check_out) {
      const room = rooms.find((r) => r.id === b.room_id);
      results.push({ guest: b.guests?.name?.split(" ")[0] || "", room: room?.name || "" });
    }
  }
  return results;
}

export default function CalendarPage() {
  const router = useRouter();
  const { t } = useI18n();

  // Week state
  const [weekStart, setWeekStart] = useState(getMonday(new Date()));

  // Month state
  const today = new Date();
  const [monthYear, setMonthYear] = useState({ year: today.getFullYear(), month: today.getMonth() });

  const [rooms, setRooms] = useState<Room[]>([]);
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      fetch("/api/rooms").then((r) => r.json()),
      fetch("/api/bookings-list").then((r) => r.json()),
    ]).then(([r, b]) => {
      setRooms(Array.isArray(r) ? r : []);
      setBookings(Array.isArray(b) ? b : []);
    }).finally(() => setLoading(false));
  }, []);

  const days = getWeekDays(weekStart);
  const todayStr = new Date().toISOString().split("T")[0];

  // --- Week helpers ---
  function getCellStatus(roomId: string, date: Date) {
    const dateStr = date.toISOString().split("T")[0];
    const booking = bookings.find(
      (b) =>
        b.room_id === roomId &&
        b.status !== "cancelled" &&
        dateStr >= b.check_in &&
        dateStr < b.check_out
    );
    if (booking) {
      const nights = Math.round((new Date(booking.check_out).getTime() - new Date(booking.check_in).getTime()) / 86400000);
      return { booked: true, guest: booking.guests?.name, bookingId: booking.id, checkIn: booking.check_in, checkOut: booking.check_out, nights };
    }
    return { booked: false, guest: null, bookingId: null, checkIn: null, checkOut: null, nights: 0 };
  }

  async function extendBooking(bookingId: string, currentCheckOut: string, days: number) {
    const newDate = new Date(currentCheckOut);
    newDate.setDate(newDate.getDate() + days);
    const newCheckOut = newDate.toISOString().split("T")[0];

    // Optimistic update
    setBookings((prev) => prev.map((b) => b.id === bookingId ? { ...b, check_out: newCheckOut } : b));

    try {
      const res = await fetch("/api/bookings/status", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: bookingId, check_out: newCheckOut }),
      });
      if (!res.ok) throw new Error();
      toast.success(days > 0 ? "Extended +1 night" : "Shortened -1 night");
    } catch {
      // Revert
      setBookings((prev) => prev.map((b) => b.id === bookingId ? { ...b, check_out: currentCheckOut } : b));
      toast.error("Failed to update");
    }
  }

  const monthGrid = getMonthGrid(monthYear.year, monthYear.month);

  function prevMonth() {
    setMonthYear(({ year, month }) =>
      month === 0 ? { year: year - 1, month: 11 } : { year, month: month - 1 }
    );
  }
  function nextMonth() {
    setMonthYear(({ year, month }) =>
      month === 11 ? { year: year + 1, month: 0 } : { year, month: month + 1 }
    );
  }

  function handleDayClick(date: Date) {
    const dateStr = date.toISOString().split("T")[0];
    router.push(`/manager/bookings/new?checkIn=${dateStr}`);
  }

  // --- Empty state ---
  const emptyState = (
    <Card>
      <CardContent className="py-12 flex flex-col items-center text-center gap-3">
        <BedDouble size={40} className="text-muted-foreground" />
        <h3 className="font-semibold text-foreground">No rooms added yet</h3>
        <p className="text-sm text-muted-foreground">Add rooms to see the calendar.</p>
      </CardContent>
    </Card>
  );

  if (loading) {
    return (
      <div className="p-4 space-y-4">
        <div className="flex items-center justify-between">
          <Skeleton className="h-6 w-32" />
          <Skeleton className="h-9 w-40" />
        </div>
        <Skeleton className="h-8 w-48" />
        <Card>
          <CardContent className="p-4 space-y-2">
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="grid grid-cols-[100px_repeat(7,1fr)] gap-1">
                <Skeleton className="h-14 w-full" />
                {Array.from({ length: 7 }).map((_, j) => (
                  <Skeleton key={j} className="h-14 w-full rounded-lg" />
                ))}
              </div>
            ))}
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="p-4 space-y-4">
      <Tabs defaultValue="week">
        {/* ── Header row: title + nav + tabs ── */}
        <div className="flex items-center justify-between gap-3 flex-wrap">
          <h2 className="text-lg font-semibold text-foreground">{t("calendar.title")}</h2>
          <TabsList>
            <TabsTrigger value="week">{t("calendar.week")}</TabsTrigger>
            <TabsTrigger value="month">{t("calendar.month")}</TabsTrigger>
          </TabsList>
        </div>

        {/* ══════════════════ WEEK VIEW ══════════════════ */}
        <TabsContent value="week" className="space-y-4 mt-2">
          {/* Week navigation */}
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="icon"
                onClick={() => {
                  const d = new Date(weekStart);
                  d.setDate(d.getDate() - 7);
                  setWeekStart(d);
                }}
              >
                <ChevronLeft size={16} />
              </Button>
              <span className="text-sm font-medium text-foreground min-w-[130px] text-center">
                {days[0].toLocaleDateString("en", { month: "short", day: "numeric" })} –{" "}
                {days[6].toLocaleDateString("en", { month: "short", day: "numeric" })}
              </span>
              <Button
                variant="outline"
                size="icon"
                onClick={() => {
                  const d = new Date(weekStart);
                  d.setDate(d.getDate() + 7);
                  setWeekStart(d);
                }}
              >
                <ChevronRight size={16} />
              </Button>
            </div>
          </div>

          {rooms.length === 0 ? emptyState : (
            <Card>
              <CardContent className="p-2 sm:p-4 overflow-x-auto lg:overflow-x-visible">
                <div className="min-w-[480px] sm:min-w-[600px] lg:min-w-0">
                  <div className="grid grid-cols-[100px_repeat(7,1fr)] gap-1 mb-1">
                    <div />
                    {days.map((d, i) => {
                      const isToday = d.toISOString().split("T")[0] === todayStr;
                      return (
                        <div
                          key={i}
                          className={cn(
                            "text-center py-2 rounded-xl text-xs font-medium",
                            isToday
                              ? "bg-primary text-primary-foreground"
                              : "text-muted-foreground"
                          )}
                        >
                          <div>{WEEK_DAYS[i]}</div>
                          <div className="text-base font-bold">{d.getDate()}</div>
                        </div>
                      );
                    })}
                  </div>

                  {rooms.map((room) => (
                    <div key={room.id} className="grid grid-cols-[100px_repeat(7,1fr)] gap-1 mb-1">
                      <div className="flex items-center text-sm font-medium text-card-foreground pr-2">
                        <span className="truncate">{room.name}</span>
                      </div>
                      {days.map((d, i) => {
                        const cell = getCellStatus(room.id, d);
                        const dateStr = d.toISOString().split("T")[0];

                        if (cell.booked && cell.bookingId) {
                          return (
                            <Popover key={i}>
                              <PopoverTrigger asChild>
                                <button
                                  className="rounded-lg h-14 flex items-center justify-center text-xs font-medium cursor-pointer transition-colors bg-primary/15 text-primary border border-primary/20 hover:bg-primary/25"
                                >
                                  <span className="truncate px-1">{cell.guest?.split(" ")[0]}</span>
                                </button>
                              </PopoverTrigger>
                              <PopoverContent className="w-56 p-3" align="center">
                                <div className="space-y-3">
                                  <div>
                                    <div className="font-medium text-foreground text-sm">{cell.guest}</div>
                                    <div className="text-xs text-muted-foreground">{cell.checkIn} → {cell.checkOut}</div>
                                    <Badge variant="secondary" className="mt-1 text-xs">{cell.nights} night{cell.nights !== 1 ? "s" : ""}</Badge>
                                  </div>
                                  <div className="flex gap-2">
                                    <Button
                                      variant="outline"
                                      size="sm"
                                      className="flex-1"
                                      disabled={cell.nights <= 1}
                                      onClick={() => extendBooking(cell.bookingId!, cell.checkOut!, -1)}
                                    >
                                      <Minus size={14} /> 1 night
                                    </Button>
                                    <Button
                                      variant="outline"
                                      size="sm"
                                      className="flex-1"
                                      onClick={() => extendBooking(cell.bookingId!, cell.checkOut!, 1)}
                                    >
                                      <Plus size={14} /> 1 night
                                    </Button>
                                  </div>
                                  <Button
                                    variant="ghost"
                                    size="sm"
                                    className="w-full text-xs"
                                    onClick={() => router.push(`/manager/bookings/${cell.bookingId}`)}
                                  >
                                    View booking details
                                  </Button>
                                </div>
                              </PopoverContent>
                            </Popover>
                          );
                        }

                        return (
                          <button
                            key={i}
                            onClick={() => router.push(`/manager/bookings/new?checkIn=${dateStr}`)}
                            className="rounded-lg h-14 flex items-center justify-center text-xs font-medium cursor-pointer transition-colors bg-muted/30 border border-transparent hover:bg-muted/60"
                          />
                        );
                      })}
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          )}

          <div className="flex gap-4 text-xs text-muted-foreground">
            <div className="flex items-center gap-1.5">
              <div className="h-3 w-3 rounded bg-primary/15 border border-primary/20" />
              {t("calendar.booked")}
            </div>
            <div className="flex items-center gap-1.5">
              <div className="h-3 w-3 rounded bg-muted/30" />
              {t("calendar.available")}
            </div>
          </div>
        </TabsContent>

        {/* ══════════════════ MONTH VIEW ══════════════════ */}
        <TabsContent value="month" className="space-y-4 mt-2">
          {/* Month navigation */}
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Button variant="outline" size="icon" onClick={prevMonth}>
                <ChevronLeft size={16} />
              </Button>
              <span className="text-sm font-medium text-foreground min-w-[130px] text-center">
                {MONTH_NAMES[monthYear.month]} {monthYear.year}
              </span>
              <Button variant="outline" size="icon" onClick={nextMonth}>
                <ChevronRight size={16} />
              </Button>
            </div>
          </div>

          {rooms.length === 0 ? emptyState : (
            <Card>
              <CardContent className="p-3">
                {/* Day-of-week header */}
                <div className="grid grid-cols-7 mb-1">
                  {WEEK_DAYS.map((d) => (
                    <div
                      key={d}
                      className="text-center text-xs font-semibold text-muted-foreground py-2"
                    >
                      {d}
                    </div>
                  ))}
                </div>

                {/* Calendar grid */}
                <div className="grid grid-cols-7 gap-1">
                  {monthGrid.map((date, idx) => {
                    if (!date) {
                      return (
                        <div key={idx} className="min-h-[72px] p-1" />
                      );
                    }

                    const dateStr = date.toISOString().split("T")[0];
                    const isToday = dateStr === todayStr;
                    const isCurrentMonth = date.getMonth() === monthYear.month;
                    const dayBookings = getBookingsForDay(date, bookings, rooms);

                    return (
                      <button
                        key={idx}
                        onClick={() => handleDayClick(date)}
                        className={cn(
                          "min-h-[72px] p-1.5 text-left flex flex-col gap-1 rounded-lg transition-colors hover:bg-muted/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                          !isCurrentMonth && "opacity-40"
                        )}
                      >
                        {/* Day number */}
                        <span
                          className={cn(
                            "text-xs font-semibold w-6 h-6 flex items-center justify-center rounded-full shrink-0",
                            isToday
                              ? "bg-primary text-primary-foreground"
                              : "text-foreground"
                          )}
                        >
                          {date.getDate()}
                        </span>

                        {/* Bookings — same style as week view */}
                        {dayBookings.slice(0, 2).map((b, i) => (
                          <div
                            key={i}
                            className="w-full rounded bg-primary/15 text-primary border border-primary/20 px-1 py-0.5 text-[10px] font-medium truncate leading-tight"
                          >
                            {b.guest}
                          </div>
                        ))}
                        {dayBookings.length > 2 && (
                          <span className="text-[10px] text-muted-foreground">+{dayBookings.length - 2}</span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </CardContent>
            </Card>
          )}

          <div className="flex gap-4 text-xs text-muted-foreground">
            <div className="flex items-center gap-1.5">
              <div className="h-3 w-3 rounded bg-primary/15 border border-primary/20" />
              {t("calendar.booked")}
            </div>
            <div className="flex items-center gap-1.5">
              <div className="h-3 w-3 rounded bg-muted/30" />
              {t("calendar.available")}
            </div>
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}
