"use client";

import { useState } from "react";
import { MOCK_BOOKINGS, MOCK_ROOMS } from "@/lib/mock-data";

function getWeekDays(startDate: Date) {
  const days = [];
  for (let i = 0; i < 7; i++) {
    const d = new Date(startDate);
    d.setDate(d.getDate() + i);
    days.push(d);
  }
  return days;
}

function getMonday(d: Date) {
  const date = new Date(d);
  const day = date.getDay();
  const diff = date.getDate() - day + (day === 0 ? -6 : 1);
  date.setDate(diff);
  return date;
}

const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

export default function CalendarPage() {
  const [weekStart, setWeekStart] = useState(getMonday(new Date()));
  const days = getWeekDays(weekStart);
  const todayStr = new Date().toISOString().split("T")[0];

  const prevWeek = () => {
    const d = new Date(weekStart);
    d.setDate(d.getDate() - 7);
    setWeekStart(d);
  };
  const nextWeek = () => {
    const d = new Date(weekStart);
    d.setDate(d.getDate() + 7);
    setWeekStart(d);
  };

  function getCellStatus(roomId: string, date: Date) {
    const dateStr = date.toISOString().split("T")[0];
    const booking = MOCK_BOOKINGS.find(
      (b) =>
        b.room_id === roomId &&
        b.status !== "cancelled" &&
        dateStr >= b.check_in &&
        dateStr < b.check_out
    );
    if (booking) return { booked: true, ref: booking.booking_ref, guest: booking.guest_name };
    return { booked: false };
  }

  return (
    <div className="p-4 space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-semibold text-foreground">Calendar</h2>
        <div className="flex items-center gap-2">
          <button onClick={prevWeek} className="h-9 w-9 rounded-xl border border-border flex items-center justify-center text-muted-foreground hover:bg-muted">
            ‹
          </button>
          <span className="text-sm font-medium text-foreground min-w-[100px] text-center">
            {days[0].toLocaleDateString("en", { month: "short", day: "numeric" })} – {days[6].toLocaleDateString("en", { month: "short", day: "numeric" })}
          </span>
          <button onClick={nextWeek} className="h-9 w-9 rounded-xl border border-border flex items-center justify-center text-muted-foreground hover:bg-muted">
            ›
          </button>
        </div>
      </div>

      <div className="overflow-x-auto -mx-4 px-4">
        <div className="min-w-[600px]">
          {/* Header */}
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

          {/* Rows */}
          {MOCK_ROOMS.map((room) => (
            <div key={room.id} className="grid grid-cols-[100px_repeat(7,1fr)] gap-1 mb-1">
              <div className="flex items-center gap-1.5 text-sm font-medium text-card-foreground pr-2">
                <span>{room.emoji}</span>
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
      </div>

      {/* Legend */}
      <div className="flex gap-4 text-xs text-muted-foreground">
        <div className="flex items-center gap-1.5">
          <div className="h-3 w-3 rounded bg-primary/15 border border-primary/20" />
          Booked
        </div>
        <div className="flex items-center gap-1.5">
          <div className="h-3 w-3 rounded bg-muted/30" />
          Available
        </div>
      </div>
    </div>
  );
}
