"use client";

import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import StatusBadge from "@/components/manager/StatusBadge";
import { checkInGuest, checkOutGuest, cancelBooking } from "@/lib/actions/manager";
import { Card, CardHeader, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { ArrowLeft } from "lucide-react";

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
  const [cancelDialogOpen, setCancelDialogOpen] = useState(false);
  const [checkinDialogOpen, setCheckinDialogOpen] = useState(false);
  const [checkoutDialogOpen, setCheckoutDialogOpen] = useState(false);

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
    <div className="p-4 lg:p-0 space-y-4">
      <Button variant="ghost" onClick={() => router.push("/manager/bookings")} className="text-primary px-0">
        <ArrowLeft size={16} /> Back to Bookings
      </Button>

      <div className="flex items-center justify-between">
        <h2 className="text-lg font-bold text-foreground">#{booking.booking_ref}</h2>
        <StatusBadge status={booking.status} />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Left column: Guest + Payment + Actions */}
        <div className="space-y-4">
          <Card>
            <CardHeader className="pb-2">
              <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Guest</h3>
            </CardHeader>
            <CardContent className="space-y-1">
              <div className="font-semibold text-card-foreground">{booking.guests?.name}</div>
              <div className="text-sm text-muted-foreground">{booking.guests?.email}</div>
              <div className="text-sm text-muted-foreground">{booking.guests?.phone}</div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-2">
              <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Payment</h3>
            </CardHeader>
            <CardContent className="space-y-2">
              <div className="flex justify-between">
                <span className="text-muted-foreground">Total</span>
                <span className="text-lg font-bold text-card-foreground">&euro;{booking.total}</span>
              </div>
              <Separator />
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground">Paid</span>
                <span className={Number(booking.paid) >= Number(booking.total) ? "text-green-600 font-medium" : "text-yellow-600 font-medium"}>
                  &euro;{booking.paid}
                </span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground">Channel</span>
                <span className="text-card-foreground capitalize">{booking.channel}</span>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Right column: Stay + Extras */}
        <div className="lg:col-span-2 space-y-4">
          <Card>
            <CardHeader className="pb-2">
              <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Stay</h3>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="flex items-center gap-3">
                <span className="text-3xl">{booking.rooms?.emoji || "🏠"}</span>
                <div>
                  <div className="font-semibold text-card-foreground">{booking.rooms?.name}</div>
                  <div className="text-sm text-muted-foreground">{nights} night{nights !== 1 ? "s" : ""}</div>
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
            </CardContent>
          </Card>

          {/* Extras */}
          {Array.isArray(booking.extras) && booking.extras.length > 0 && (
            <Card>
              <CardHeader className="pb-2">
                <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Extras</h3>
              </CardHeader>
              <CardContent className="space-y-2">
                {booking.extras.map((extra) => (
                  <div key={extra.id} className="flex justify-between text-sm">
                    <span className="text-card-foreground">{extra.name}</span>
                    <span className="font-semibold text-card-foreground">&euro;{extra.price}</span>
                  </div>
                ))}
              </CardContent>
            </Card>
          )}
        </div>
      </div>

      {/* Actions */}
      <div className="flex flex-col sm:flex-row gap-2 pt-2">
        {booking.status === "confirmed" && (
          <Button
            disabled={acting}
            onClick={() => setCheckinDialogOpen(true)}
            className="flex-1 sm:flex-none"
          >
            {acting ? "Processing..." : "Check In Guest"}
          </Button>
        )}
        {booking.status === "checked-in" && (
          <Button
            disabled={acting}
            onClick={() => setCheckoutDialogOpen(true)}
            className="flex-1 sm:flex-none"
          >
            {acting ? "Processing..." : "Check Out Guest"}
          </Button>
        )}
        {booking.status !== "cancelled" && booking.status !== "checked-out" && (
          <Button
            variant="destructive"
            disabled={acting}
            onClick={() => setCancelDialogOpen(true)}
            className="flex-1 sm:flex-none"
          >
            {acting ? "Processing..." : "Cancel Booking"}
          </Button>
        )}
      </div>

      {/* Cancel confirmation dialog */}
      <Dialog open={cancelDialogOpen} onOpenChange={setCancelDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Cancel this booking?</DialogTitle>
            <DialogDescription>
              This action cannot be undone. The room will become available for other guests.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2 sm:gap-0">
            <Button variant="outline" onClick={() => setCancelDialogOpen(false)}>
              Keep booking
            </Button>
            <Button
              variant="destructive"
              disabled={acting}
              onClick={() => {
                setCancelDialogOpen(false);
                handleAction(cancelBooking);
              }}
            >
              Cancel booking
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Check-in confirmation dialog */}
      <Dialog open={checkinDialogOpen} onOpenChange={setCheckinDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Check in {booking.guests?.name}?</DialogTitle>
            <DialogDescription>
              The guest will be marked as checked in.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2 sm:gap-0">
            <Button variant="outline" onClick={() => setCheckinDialogOpen(false)}>
              Cancel
            </Button>
            <Button
              disabled={acting}
              onClick={() => {
                setCheckinDialogOpen(false);
                handleAction(checkInGuest);
              }}
            >
              Check in
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Check-out confirmation dialog */}
      <Dialog open={checkoutDialogOpen} onOpenChange={setCheckoutDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Check out {booking.guests?.name}?</DialogTitle>
            <DialogDescription>
              The guest will be marked as checked out.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2 sm:gap-0">
            <Button variant="outline" onClick={() => setCheckoutDialogOpen(false)}>
              Cancel
            </Button>
            <Button
              disabled={acting}
              onClick={() => {
                setCheckoutDialogOpen(false);
                handleAction(checkOutGuest);
              }}
            >
              Check out
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
