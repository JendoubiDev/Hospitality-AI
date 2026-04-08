"use client";

import { useState, useEffect } from "react";
import BookingCard from "@/components/manager/BookingCard";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import type { BookingStatus } from "@/lib/supabase/types";

type BookingRow = {
  id: string;
  booking_ref: string;
  room_id: string;
  check_in: string;
  check_out: string;
  status: BookingStatus;
  total: number;
  channel: string;
  rooms: { name: string; emoji: string; type: string } | null;
  guests: { name: string; email: string; phone: string } | null;
};

const filters: { label: string; value: BookingStatus | "all" }[] = [
  { label: "All", value: "all" },
  { label: "Confirmed", value: "confirmed" },
  { label: "Checked-in", value: "checked-in" },
  { label: "Checked-out", value: "checked-out" },
  { label: "Pending", value: "pending" },
  { label: "Cancelled", value: "cancelled" },
];

export default function BookingsPage() {
  const [bookings, setBookings] = useState<BookingRow[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/bookings-list")
      .then((r) => r.json())
      .then((data) => setBookings(Array.isArray(data) ? data : []))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="p-4 space-y-4">
      <h2 className="text-lg font-semibold text-foreground">Bookings</h2>

      <Tabs defaultValue="all">
        <TabsList className="w-full overflow-x-auto">
          {filters.map((f) => (
            <TabsTrigger key={f.value} value={f.value}>
              {f.label}
            </TabsTrigger>
          ))}
        </TabsList>

        {loading ? (
          <div className="text-center text-muted-foreground py-12 text-sm">
            Loading...
          </div>
        ) : (
          filters.map((f) => (
            <TabsContent key={f.value} value={f.value}>
              {(() => {
                const filtered =
                  f.value === "all"
                    ? bookings
                    : bookings.filter((b) => b.status === f.value);
                return filtered.length === 0 ? (
                  <div className="text-center text-muted-foreground py-12 text-sm">
                    No bookings found
                  </div>
                ) : (
                  <div className="space-y-3">
                    {filtered.map((b) => (
                      <BookingCard
                        key={b.id}
                        id={b.id}
                        bookingRef={b.booking_ref}
                        guestName={b.guests?.name || "Guest"}
                        roomName={b.rooms?.name || "Room"}
                        roomEmoji={b.rooms?.emoji || "🏠"}
                        checkIn={b.check_in}
                        checkOut={b.check_out}
                        status={b.status}
                        total={Number(b.total)}
                      />
                    ))}
                  </div>
                );
              })()}
            </TabsContent>
          ))
        )}
      </Tabs>
    </div>
  );
}
