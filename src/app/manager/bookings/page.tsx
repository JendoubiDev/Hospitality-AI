"use client";

import { useState } from "react";
import BookingCard from "@/components/manager/BookingCard";
import { MOCK_BOOKINGS } from "@/lib/mock-data";
import type { BookingStatus } from "@/lib/supabase/types";

const filters: { label: string; value: BookingStatus | "all" }[] = [
  { label: "All", value: "all" },
  { label: "Confirmed", value: "confirmed" },
  { label: "Checked-in", value: "checked-in" },
  { label: "Checked-out", value: "checked-out" },
  { label: "Pending", value: "pending" },
  { label: "Cancelled", value: "cancelled" },
];

export default function BookingsPage() {
  const [filter, setFilter] = useState<BookingStatus | "all">("all");
  const bookings = filter === "all" ? MOCK_BOOKINGS : MOCK_BOOKINGS.filter((b) => b.status === filter);

  return (
    <div className="p-4 space-y-4">
      <h2 className="text-lg font-semibold text-foreground">Bookings</h2>

      <div className="flex gap-2 overflow-x-auto pb-2 -mx-4 px-4">
        {filters.map((f) => (
          <button
            key={f.value}
            onClick={() => setFilter(f.value)}
            className={`shrink-0 rounded-xl px-4 py-2 text-xs font-semibold transition-colors ${
              filter === f.value
                ? "bg-primary text-primary-foreground"
                : "bg-card border border-border text-muted-foreground"
            }`}
          >
            {f.label}
          </button>
        ))}
      </div>

      <div className="space-y-3">
        {bookings.length === 0 ? (
          <div className="text-center text-muted-foreground py-12 text-sm">
            No bookings found
          </div>
        ) : (
          bookings.map((b) => (
            <BookingCard
              key={b.id}
              id={b.id}
              bookingRef={b.booking_ref}
              guestName={b.guest_name}
              roomName={b.room_name}
              roomEmoji={b.room_emoji}
              checkIn={b.check_in}
              checkOut={b.check_out}
              status={b.status}
              total={b.total}
            />
          ))
        )}
      </div>
    </div>
  );
}
