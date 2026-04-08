import Link from "next/link";
import StatusBadge from "./StatusBadge";
import type { BookingStatus } from "@/lib/supabase/types";

export default function BookingCard({
  id,
  bookingRef,
  guestName,
  roomName,
  roomEmoji,
  checkIn,
  checkOut,
  status,
  total,
}: {
  id: string;
  bookingRef: string;
  guestName: string;
  roomName: string;
  roomEmoji: string;
  checkIn: string;
  checkOut: string;
  status: BookingStatus;
  total: number;
}) {
  return (
    <Link
      href={`/manager/bookings/${id}`}
      className="block rounded-2xl border border-border bg-card p-4 transition-colors hover:bg-muted/50 active:bg-muted"
    >
      <div className="flex items-start justify-between">
        <div className="space-y-1">
          <div className="font-semibold text-card-foreground">{guestName}</div>
          <div className="text-sm text-muted-foreground">
            {roomEmoji} {roomName}
          </div>
          <div className="text-xs text-muted-foreground">
            {checkIn} → {checkOut}
          </div>
        </div>
        <div className="text-right space-y-1.5">
          <StatusBadge status={status} />
          <div className="text-sm font-bold text-card-foreground">€{total}</div>
          <div className="text-xs text-muted-foreground">#{bookingRef}</div>
        </div>
      </div>
    </Link>
  );
}
