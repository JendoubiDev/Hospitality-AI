"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { BedDouble, ChevronLeft, ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";
import { useI18n } from "@/lib/i18n/context";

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

// Room color palette (cycles through rooms)
const ROOM_COLORS = [
  "bg-primary",
  "bg-blue-500",
  "bg-amber-500",
  "bg-rose-500",
  "bg-violet-500",
  "bg-teal-500",
];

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

  useEffect(() => {
    Promise.all([
      fetch("/api/rooms").then((r) => r.json()),
      fetch("/api/bookings-list").then((r) => r.json()),
    ]).then(([r, b]) => {
      setRooms(Array.isArray(r) ? r : []);
      setBookings(Array.isArray(b) ? b : []);
    });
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
    if (booking) return { booked: true, guest: booking.guests?.name };
    return { booked: false, guest: null };
  }

  // --- Month helpers ---
  function getRoomDotsForDay(date: Date): number[] {
    // Returns indices of rooms that have a booking on this date
    const dateStr = date.toISOString().split("T")[0];
    return rooms.reduce<number[]>((acc, room, idx) => {
      const hasBooking = bookings.some(
        (b) =>
          b.room_id === room.id &&
          b.status !== "cancelled" &&
          dateStr >= b.check_in &&
          dateStr < b.check_out
      );
      if (hasBooking) acc.push(idx);
      return acc;
    }, []);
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
              <CardContent className="p-4 overflow-x-auto lg:overflow-x-visible">
                <div className="min-w-[600px] lg:min-w-0">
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
                      <div className="flex items-center gap-1.5 text-sm font-medium text-card-foreground pr-2">
                        {room.photos?.[0] ? (
                          <div className="h-6 w-6 rounded overflow-hidden shrink-0">
                            <img src={room.photos[0]} alt={room.name} className="w-full h-full object-cover" />
                          </div>
                        ) : (
                          <div className="h-6 w-6 rounded bg-muted flex items-center justify-center shrink-0">
                            <BedDouble size={14} className="text-muted-foreground" />
                          </div>
                        )}
                        <span className="truncate">{room.name}</span>
                      </div>
                      {days.map((d, i) => {
                        const cell = getCellStatus(room.id, d);
                        return (
                          <div
                            key={i}
                            className={cn(
                              "rounded-lg h-14 flex items-center justify-center text-xs font-medium",
                              cell.booked
                                ? "bg-primary/15 text-primary border border-primary/20"
                                : "bg-muted/30 border border-transparent"
                            )}
                          >
                            {cell.booked && (
                              <span className="truncate px-1">{cell.guest?.split(" ")[0]}</span>
                            )}
                          </div>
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
                <div className="grid grid-cols-7 gap-px bg-border rounded-xl overflow-hidden">
                  {monthGrid.map((date, idx) => {
                    if (!date) {
                      return (
                        <div key={idx} className="bg-muted/20 min-h-[60px] p-1" />
                      );
                    }

                    const dateStr = date.toISOString().split("T")[0];
                    const isToday = dateStr === todayStr;
                    const isCurrentMonth = date.getMonth() === monthYear.month;
                    const roomDots = getRoomDotsForDay(date);

                    return (
                      <button
                        key={idx}
                        onClick={() => handleDayClick(date)}
                        className={cn(
                          "bg-background min-h-[60px] p-1.5 text-left flex flex-col gap-1 transition-colors hover:bg-muted/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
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

                        {/* Booking dots */}
                        {roomDots.length > 0 && (
                          <div className="flex flex-wrap gap-0.5">
                            {roomDots.slice(0, 5).map((roomIdx) => (
                              <span
                                key={roomIdx}
                                className={cn(
                                  "h-1.5 w-1.5 rounded-full shrink-0",
                                  ROOM_COLORS[roomIdx % ROOM_COLORS.length],
                                  "opacity-70"
                                )}
                                title={rooms[roomIdx]?.name}
                              />
                            ))}
                            {roomDots.length > 5 && (
                              <span className="text-[9px] text-muted-foreground leading-none">
                                +{roomDots.length - 5}
                              </span>
                            )}
                          </div>
                        )}
                      </button>
                    );
                  })}
                </div>

                {/* Room legend */}
                {rooms.length > 0 && (
                  <div className="mt-3 flex flex-wrap gap-3">
                    {rooms.map((room, idx) => (
                      <div key={room.id} className="flex items-center gap-1.5 text-xs text-muted-foreground">
                        <span
                          className={cn(
                            "h-2 w-2 rounded-full shrink-0 opacity-70",
                            ROOM_COLORS[idx % ROOM_COLORS.length]
                          )}
                        />
                        {room.name}
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
}
