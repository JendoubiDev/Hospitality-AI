"use client";

import { useState, useEffect } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { BedDouble } from "lucide-react";

type Room = { id: string; name: string; emoji: string; photos: string[] };
type Booking = {
  id: string;
  room_id: string;
  check_in: string;
  check_out: string;
  status: string;
  guests: { name: string } | null;
};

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

const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

export default function CalendarPage() {
  const [weekStart, setWeekStart] = useState(getMonday(new Date()));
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

  return (
    <div className="p-4 space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-semibold text-foreground">Calendar</h2>
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="icon"
            onClick={() => { const d = new Date(weekStart); d.setDate(d.getDate() - 7); setWeekStart(d); }}
          >
            &lsaquo;
          </Button>
          <span className="text-sm font-medium text-foreground min-w-[100px] text-center">
            {days[0].toLocaleDateString("en", { month: "short", day: "numeric" })} – {days[6].toLocaleDateString("en", { month: "short", day: "numeric" })}
          </span>
          <Button
            variant="outline"
            size="icon"
            onClick={() => { const d = new Date(weekStart); d.setDate(d.getDate() + 7); setWeekStart(d); }}
          >
            &rsaquo;
          </Button>
        </div>
      </div>

      {rooms.length === 0 ? (
        <Card>
          <CardContent className="py-12 flex flex-col items-center text-center gap-3">
            <BedDouble size={40} className="text-muted-foreground" />
            <h3 className="font-semibold text-foreground">No rooms added yet</h3>
            <p className="text-sm text-muted-foreground">Add rooms to see the calendar.</p>
          </CardContent>
        </Card>
      ) : (
      <Card>
        <CardContent className="p-3 overflow-x-auto lg:overflow-x-visible">
          <div className="min-w-[600px] lg:min-w-0">
            <div className="grid grid-cols-[100px_repeat(7,1fr)] gap-1 mb-1">
              <div />
              {days.map((d, i) => {
                const isToday = d.toISOString().split("T")[0] === todayStr;
                return (
                  <div key={i} className={`text-center py-2 rounded-xl text-xs font-medium ${isToday ? "bg-primary text-primary-foreground" : "text-muted-foreground"}`}>
                    <div>{DAYS[i]}</div>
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
                      className={`rounded-lg h-14 flex items-center justify-center text-xs font-medium ${
                        cell.booked
                          ? "bg-primary/15 text-primary border border-primary/20"
                          : "bg-muted/30 border border-transparent"
                      }`}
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
          <div className="h-3 w-3 rounded bg-primary/15 border border-primary/20" />Booked
        </div>
        <div className="flex items-center gap-1.5">
          <div className="h-3 w-3 rounded bg-muted/30" />Available
        </div>
      </div>
    </div>
  );
}
