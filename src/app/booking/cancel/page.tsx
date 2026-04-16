"use client";

import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { Suspense, useState, useEffect } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { AlertTriangle, CheckCircle2, XCircle, Clock } from "lucide-react";

interface BookingInfo {
  booking_ref: string;
  room_name: string;
  check_in: string;
  check_out: string;
  total: number;
  status: string;
  guest_name: string;
  cancellation_policy: {
    type: string;
    label: string;
    hours: number;
    refundable: boolean;
  };
  can_cancel_free: boolean;
  hours_until_checkin: number;
}

function CancelContent() {
  const params = useSearchParams();
  const ref = params.get("ref");
  const [booking, setBooking] = useState<BookingInfo | null>(null);
  const [loading, setLoading] = useState(true);
  const [cancelling, setCancelling] = useState(false);
  const [cancelled, setCancelled] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!ref) {
      requestAnimationFrame(() => setLoading(false));
      return;
    }
    fetch(`/api/booking/cancel-info?ref=${ref}`)
      .then((r) => r.json())
      .then((data) => {
        if (data.error) setError(data.error);
        else setBooking(data);
      })
      .catch(() => setError("Failed to load booking"))
      .finally(() => setLoading(false));
  }, [ref]);

  const handleCancel = async () => {
    if (!ref) return;
    setCancelling(true);
    try {
      const res = await fetch("/api/booking/cancel", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ref }),
      });
      const data = await res.json();
      if (res.ok) {
        setCancelled(true);
      } else {
        setError(data.error || "Cancellation failed");
      }
    } catch {
      setError("Cancellation failed");
    }
    setCancelling(false);
  };

  const formatDate = (d: string) =>
    new Date(d).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", year: "numeric" });

  if (loading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center p-6">
        <p className="text-muted-foreground">Loading...</p>
      </div>
    );
  }

  if (cancelled) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center p-6">
        <Card className="max-w-md w-full">
          <CardContent className="pt-8 pb-6 text-center space-y-4">
            <div className="flex justify-center">
              <div className="w-16 h-16 rounded-full bg-green-500 flex items-center justify-center">
                <CheckCircle2 size={32} className="text-white" />
              </div>
            </div>
            <h1 className="text-2xl font-bold text-foreground">Booking Cancelled</h1>
            <p className="text-muted-foreground">
              {booking?.can_cancel_free
                ? "Your booking has been cancelled and a full refund has been processed. It may take 5-10 business days to appear."
                : "Your booking has been cancelled. No refund will be issued as the cancellation is within the non-refundable window."
              }
            </p>
            <Badge variant="secondary" className="px-4 py-2 text-base font-mono">
              #{booking?.booking_ref}
            </Badge>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (error || !booking) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center p-6">
        <Card className="max-w-md w-full">
          <CardContent className="pt-8 pb-6 text-center space-y-4">
            <XCircle size={48} className="text-destructive mx-auto" />
            <h1 className="text-xl font-bold text-foreground">Unable to process</h1>
            <p className="text-muted-foreground">{error || "Booking not found"}</p>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (booking.status === "cancelled") {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center p-6">
        <Card className="max-w-md w-full">
          <CardContent className="pt-8 pb-6 text-center space-y-4">
            <XCircle size={48} className="text-muted-foreground mx-auto" />
            <h1 className="text-xl font-bold text-foreground">Already Cancelled</h1>
            <p className="text-muted-foreground">This booking has already been cancelled.</p>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background flex items-center justify-center p-6">
      <Card className="max-w-md w-full">
        <CardContent className="pt-8 pb-6 space-y-5">
          <div className="text-center">
            <AlertTriangle size={48} className="text-amber-500 mx-auto mb-4" />
            <h1 className="text-2xl font-bold text-foreground">Cancel Booking</h1>
            <p className="text-muted-foreground mt-1">#{booking.booking_ref}</p>
          </div>

          {/* Booking summary */}
          <div className="rounded-xl bg-muted/50 p-4 space-y-2 text-sm">
            <div className="flex justify-between">
              <span className="text-muted-foreground">Room</span>
              <span className="font-medium text-foreground">{booking.room_name}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Check-in</span>
              <span className="font-medium text-foreground">{formatDate(booking.check_in)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Check-out</span>
              <span className="font-medium text-foreground">{formatDate(booking.check_out)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Total paid</span>
              <span className="font-bold text-foreground">&euro;{booking.total}</span>
            </div>
          </div>

          {/* Refund info */}
          {booking.can_cancel_free ? (
            <div className="rounded-xl bg-green-50 border border-green-200 p-4">
              <div className="flex items-start gap-2">
                <CheckCircle2 size={16} className="text-green-600 shrink-0 mt-0.5" />
                <div>
                  <p className="text-sm font-medium text-green-800">Full refund</p>
                  <p className="text-xs text-green-700 mt-0.5">
                    Your check-in is in {Math.round(booking.hours_until_checkin)} hours. You can cancel for free and receive a full refund of &euro;{booking.total}.
                  </p>
                </div>
              </div>
            </div>
          ) : (
            <div className="rounded-xl bg-amber-50 border border-amber-200 p-4">
              <div className="flex items-start gap-2">
                <Clock size={16} className="text-amber-600 shrink-0 mt-0.5" />
                <div>
                  <p className="text-sm font-medium text-amber-800">No refund</p>
                  <p className="text-xs text-amber-700 mt-0.5">
                    {booking.cancellation_policy.type === "non-refundable"
                      ? "This booking is non-refundable."
                      : `The free cancellation window has passed (${booking.cancellation_policy.label}). No refund will be issued.`
                    }
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* Actions */}
          <div className="space-y-2">
            <Button
              className="w-full"
              variant={booking.can_cancel_free ? "destructive" : "outline"}
              onClick={handleCancel}
              disabled={cancelling}
            >
              {cancelling
                ? "Cancelling..."
                : booking.can_cancel_free
                  ? "Cancel & get full refund"
                  : "Cancel without refund"
              }
            </Button>
            <Button className="w-full" variant="ghost" asChild>
              <Link href="/">Keep my booking</Link>
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

export default function CancelBookingPage() {
  return (
    <Suspense>
      <CancelContent />
    </Suspense>
  );
}
