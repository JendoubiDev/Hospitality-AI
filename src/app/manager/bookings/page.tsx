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
import { cn } from "@/lib/utils";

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

function BookingRow({ b, index }: { b: BookingRow; index: number }) {
  const nights = Math.round(
    (new Date(b.check_out).getTime() - new Date(b.check_in).getTime()) / 86400000
  );
  const checkInDate = new Date(b.check_in);
  const isToday = b.check_in === new Date().toISOString().split("T")[0];
  const isPast = checkInDate < new Date();

  return (
    <Link
      href={`/manager/bookings/${b.id}`}
      className={cn(
        "flex items-center gap-4 px-4 py-4 hover:bg-primary/5 transition-colors group",
        index % 2 === 1 && "bg-muted/30"
      )}
    >
      {/* Check-in date — most scannable info */}
      <div className={cn(
        "w-14 shrink-0 text-center",
        isToday && "text-primary",
        isPast && b.status !== "checked-in" && "text-muted-foreground"
      )}>
        <div className="text-lg font-bold leading-none">{checkInDate.getDate()}</div>
        <div className="text-xs uppercase">{checkInDate.toLocaleDateString("en", { month: "short" })}</div>
      </div>

      {/* Separator line */}
      <div className={cn("w-px h-10 shrink-0", isToday ? "bg-primary" : "bg-border")} />

      {/* Guest + Room + Nights */}
      <div className="flex-1 min-w-0">
        <div className="font-medium text-foreground text-base">{b.guests?.name || "Guest"}</div>
        <div className="text-sm text-muted-foreground">
          {b.rooms?.name} · {nights} night{nights !== 1 ? "s" : ""}
        </div>
      </div>

      {/* Channel - hidden on mobile */}
      <div className="hidden lg:block">
        <Badge variant="secondary" className="text-sm capitalize">
          {b.channel}
        </Badge>
      </div>

      {/* Amount */}
      <div className="text-sm font-bold text-foreground min-w-[60px] text-right">
        €{Number(b.total)}
      </div>

      {/* Status */}
      <div className="min-w-[90px] flex justify-end">
        <StatusBadge status={b.status} />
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
    <div className="p-4 lg:p-0 space-y-6">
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
                  <span className="w-14">Date</span>
                  <span className="w-px" />
                  <span className="flex-1">Guest</span>
                  <span className="hidden lg:block">Channel</span>
                  <span className="min-w-[60px] text-right">Amount</span>
                  <span className="min-w-[90px] text-right">Status</span>
                </div>

                <CardContent className="p-0">
                  {(() => {
                    const filtered =
                      f.value === "all"
                        ? bookings
                        : bookings.filter((b) => b.status === f.value);
                    return filtered.length === 0 ? (
                      <div className="py-12 text-center text-muted-foreground text-base">
                        No bookings found
                      </div>
                    ) : (
                      <div>
                        {filtered.map((b, i) => (
                          <BookingRow key={b.id} b={b} index={i} />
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
