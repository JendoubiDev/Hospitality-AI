"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import StatusBadge from "@/components/manager/StatusBadge";
import { Skeleton } from "@/components/ui/skeleton";
import type { BookingStatus } from "@/lib/supabase/types";
import { BookOpen, BedDouble } from "lucide-react";

type BookingRow = {
  id: string;
  booking_ref: string;
  room_id: string;
  check_in: string;
  check_out: string;
  status: BookingStatus;
  total: number;
  channel: string;
  rooms: { name: string; emoji: string; type: string; photos: string[] } | null;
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

function formatDate(dateStr: string) {
  return new Date(dateStr).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
  });
}

function BookingRow({ b }: { b: BookingRow }) {
  const nights = Math.round(
    (new Date(b.check_out).getTime() - new Date(b.check_in).getTime()) / 86400000
  );

  return (
    <Link
      href={`/manager/bookings/${b.id}`}
      className="flex items-center gap-4 px-4 py-3 hover:bg-muted/50 transition-colors rounded-lg group"
    >
      {/* Room thumbnail */}
      {b.rooms?.photos?.[0] ? (
        <div className="h-10 w-10 rounded-lg overflow-hidden shrink-0">
          <img src={b.rooms.photos[0]} alt={b.rooms?.name || "Room"} className="w-full h-full object-cover" />
        </div>
      ) : (
        <div className="h-10 w-10 rounded-lg bg-muted flex items-center justify-center shrink-0">
          <BedDouble size={18} className="text-muted-foreground" />
        </div>
      )}

      {/* Guest + Room */}
      <div className="flex-1 min-w-0">
        <div className="font-medium text-foreground text-sm">{b.guests?.name || "Guest"}</div>
        <div className="text-xs text-muted-foreground">
          {b.rooms?.name} · {nights} night{nights !== 1 ? "s" : ""}
        </div>
      </div>

      {/* Dates - hidden on mobile */}
      <div className="hidden md:block text-sm text-muted-foreground min-w-[140px]">
        {formatDate(b.check_in)} → {formatDate(b.check_out)}
      </div>

      {/* Channel - hidden on mobile */}
      <div className="hidden lg:block min-w-[80px]">
        <Badge variant="secondary" className="text-xs capitalize">
          {b.channel}
        </Badge>
      </div>

      {/* Amount */}
      <div className="text-sm font-semibold text-foreground min-w-[60px] text-right">
        €{Number(b.total)}
      </div>

      {/* Status */}
      <div className="min-w-[90px] flex justify-end">
        <StatusBadge status={b.status} />
      </div>

      {/* Ref - hidden on mobile */}
      <div className="hidden lg:block text-xs text-muted-foreground min-w-[70px] text-right">
        #{b.booking_ref}
      </div>
    </Link>
  );
}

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
    <div className="p-4 lg:p-0 space-y-4">
      <Tabs defaultValue="all">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <BookOpen size={20} className="text-primary" />
            <h2 className="text-lg font-semibold text-foreground">Bookings</h2>
            <Badge variant="secondary" className="ml-1">{bookings.length}</Badge>
          </div>
        </div>

        <TabsList>
          {filters.map((f) => (
            <TabsTrigger key={f.value} value={f.value}>
              {f.label}
            </TabsTrigger>
          ))}
        </TabsList>

        {loading ? (
          <Card className="mt-4">
            <CardContent className="p-0">
              <div className="divide-y divide-border">
                {Array.from({ length: 4 }).map((_, i) => (
                  <div key={i} className="flex items-center gap-4 px-4 py-3">
                    <Skeleton className="h-10 w-10 rounded-full shrink-0" />
                    <div className="flex-1 space-y-2">
                      <Skeleton className="h-4 w-32" />
                      <Skeleton className="h-3 w-24" />
                    </div>
                    <Skeleton className="h-4 w-16" />
                    <Skeleton className="h-6 w-20 rounded-full" />
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        ) : (
          filters.map((f) => (
            <TabsContent key={f.value} value={f.value}>
              <Card>
                {/* Table header - desktop only */}
                <div className="hidden md:flex items-center gap-4 px-4 py-2 text-xs font-medium uppercase tracking-wider text-muted-foreground border-b border-border">
                  <span className="w-8" />
                  <span className="flex-1">Guest</span>
                  <span className="min-w-[140px]">Dates</span>
                  <span className="hidden lg:block min-w-[80px]">Channel</span>
                  <span className="min-w-[60px] text-right">Amount</span>
                  <span className="min-w-[90px] text-right">Status</span>
                  <span className="hidden lg:block min-w-[70px] text-right">Ref</span>
                </div>

                <CardContent className="p-0">
                  {(() => {
                    const filtered =
                      f.value === "all"
                        ? bookings
                        : bookings.filter((b) => b.status === f.value);
                    return filtered.length === 0 ? (
                      <div className="py-12 text-center text-muted-foreground text-sm">
                        No bookings found
                      </div>
                    ) : (
                      <div className="divide-y divide-border">
                        {filtered.map((b) => (
                          <BookingRow key={b.id} b={b} />
                        ))}
                      </div>
                    );
                  })()}
                </CardContent>
              </Card>
            </TabsContent>
          ))
        )}
      </Tabs>
    </div>
  );
}
