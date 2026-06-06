import Link from "next/link";
import StatusBadge from "./StatusBadge";
import { Card, CardContent } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import type { BookingStatus } from "@/lib/supabase/types";
import { formatMoney, type BookingCurrency } from "@/lib/currency";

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
  currency = "EUR",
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
  currency?: BookingCurrency;
}) {
  return (
    <Card className="transition-colors hover:bg-muted/50 active:bg-muted">
      <Link href={`/manager/bookings/${id}`} className="block">
        <CardContent>
          <div className="flex items-start justify-between">
            <div className="space-y-1">
              <div className="font-semibold text-card-foreground">{guestName}</div>
              <div className="text-sm text-muted-foreground">
                {roomEmoji} {roomName}
              </div>
              <div className="text-sm text-muted-foreground">
                {checkIn} &rarr; {checkOut}
              </div>
            </div>
            <div className="text-right space-y-1.5">
              <StatusBadge status={status} />
              <div className="text-sm font-bold text-card-foreground">{formatMoney(total, currency)}</div>
              <div className="text-sm text-muted-foreground">#{bookingRef}</div>
            </div>
          </div>
        </CardContent>
      </Link>
    </Card>
  );
}
