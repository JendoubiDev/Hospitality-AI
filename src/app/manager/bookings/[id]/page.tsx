"use client";

import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import StatusBadge from "@/components/manager/StatusBadge";
import { checkInGuest, checkOutGuest, cancelBooking } from "@/lib/actions/manager";

type BookingDetail = {
  id: string;
  booking_ref: string;
  check_in: string;
  check_out: string;
  status: "pending" | "confirmed" | "checked-in" | "checked-out" | "cancelled";
  total: number;
  paid: number;
  extras: Array<{ id: string; name: string; price: number }>;
  channel: string;
  rooms: { name: string; emoji: string; type: string; price: number; size_sqm: number } | null;
  guests: { name: string; email: string; phone: string } | null;
};

export default function BookingDetailPage() {
  const params = useParams();
  const router = useRouter();
  const [booking, setBooking] = useState<BookingDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [acting, setActing] = useState(false);

  useEffect(() => {
    fetch(`/api/bookings-list`)
      .then((r) => r.json())
      .then((data) => {
        const found = data.find((b: BookingDetail) => b.id === params.id);
        setBooking(found || null);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [params.id]);

  const handleAction = async (action: (id: string) => Promise<void>) => {
    if (!booking) return;
    setActing(true);
    await action(booking.id);
    router.push("/manager/bookings");
  };

  if (loading) return <div className="p-4 text-center text-muted-foreground py-20">Loading...</div>;
  if (!booking) return <div className="p-4 text-center text-muted-foreground py-20">Booking not found</div>;

  const nights = Math.round(
    (new Date(booking.check_out).getTime() - new Date(booking.check_in).getTime()) / 86400000
  );

  return (
    <div className="p-4 space-y-4">
      <button onClick={() => router.back()} className="text-primary text-sm font-medium">
        ← Back
      </button>

      <div className="flex items-center justify-between">
        <h2 className="text-lg font-bold text-foreground">#{booking.booking_ref}</h2>
        <StatusBadge status={booking.status} />
      </div>

      {/* Guest Info */}
      <div className="rounded-2xl border border-border bg-card p-4 space-y-2">
        <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Guest</h3>
        <div className="font-semibold text-card-foreground">{booking.guests?.name}</div>
        <div className="text-sm text-muted-foreground">{booking.guests?.email}</div>
        <div className="text-sm text-muted-foreground">{booking.guests?.phone}</div>
      </div>

      {/* Stay Details */}
      <div className="rounded-2xl border border-border bg-card p-4 space-y-3">
        <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Stay</h3>
        <div className="flex items-center gap-3">
          <span className="text-3xl">{booking.rooms?.emoji || "🏠"}</span>
          <div>
            <div className="font-semibold text-card-foreground">{booking.rooms?.name}</div>
            <div className="text-sm text-muted-foreground">{nights} nights</div>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div className="rounded-xl bg-muted/50 p-3">
            <div className="text-xs text-muted-foreground uppercase font-medium">Check-in</div>
            <div className="font-semibold text-card-foreground mt-1">{booking.check_in}</div>
            <div className="text-xs text-muted-foreground">after 3:00 PM</div>
          </div>
          <div className="rounded-xl bg-muted/50 p-3">
            <div className="text-xs text-muted-foreground uppercase font-medium">Check-out</div>
            <div className="font-semibold text-card-foreground mt-1">{booking.check_out}</div>
            <div className="text-xs text-muted-foreground">before 11:00 AM</div>
          </div>
        </div>
      </div>

      {/* Extras */}
      {Array.isArray(booking.extras) && booking.extras.length > 0 && (
        <div className="rounded-2xl border border-border bg-card p-4 space-y-2">
          <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Extras</h3>
          {booking.extras.map((extra) => (
            <div key={extra.id} className="flex justify-between text-sm">
              <span className="text-card-foreground">{extra.name}</span>
              <span className="font-semibold text-card-foreground">€{extra.price}</span>
            </div>
          ))}
        </div>
      )}

      {/* Payment */}
      <div className="rounded-2xl border border-border bg-card p-4 space-y-2">
        <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Payment</h3>
        <div className="flex justify-between">
          <span className="text-muted-foreground">Total</span>
          <span className="text-lg font-bold text-card-foreground">€{booking.total}</span>
        </div>
        <div className="flex justify-between text-sm">
          <span className="text-muted-foreground">Paid</span>
          <span className={Number(booking.paid) >= Number(booking.total) ? "text-green-600 font-medium" : "text-yellow-600 font-medium"}>
            €{booking.paid}
          </span>
        </div>
        <div className="flex justify-between text-sm">
          <span className="text-muted-foreground">Channel</span>
          <span className="text-card-foreground capitalize">{booking.channel}</span>
        </div>
      </div>

      {/* Actions */}
      <div className="space-y-2 pt-2">
        {booking.status === "confirmed" && (
          <button
            disabled={acting}
            onClick={() => handleAction(checkInGuest)}
            className="w-full rounded-xl bg-primary py-3.5 text-sm font-semibold text-primary-foreground disabled:opacity-50"
          >
            {acting ? "Processing..." : "Check In Guest"}
          </button>
        )}
        {booking.status === "checked-in" && (
          <button
            disabled={acting}
            onClick={() => handleAction(checkOutGuest)}
            className="w-full rounded-xl bg-primary py-3.5 text-sm font-semibold text-primary-foreground disabled:opacity-50"
          >
            {acting ? "Processing..." : "Check Out Guest"}
          </button>
        )}
        {booking.status !== "cancelled" && booking.status !== "checked-out" && (
          <button
            disabled={acting}
            onClick={() => handleAction(cancelBooking)}
            className="w-full rounded-xl border border-destructive py-3.5 text-sm font-semibold text-destructive disabled:opacity-50"
          >
            {acting ? "Processing..." : "Cancel Booking"}
          </button>
        )}
      </div>
    </div>
  );
}
