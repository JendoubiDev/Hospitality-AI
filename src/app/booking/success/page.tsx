"use client";

import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { Spinner } from "@/components/ui/spinner";
import { CalendarPlus, Share2, MapPin, Mail } from "lucide-react";
import { analytics } from "@/lib/analytics/events";
import { SuccessCheck } from "@/components/manager/SuccessCheck";
import { Confetti } from "@/components/manager/Confetti";
import { formatMoney, normalizeCurrency, type BookingCurrency } from "@/lib/currency";

interface BookingDetails {
  booking_ref: string;
  room_name: string;
  check_in: string;
  check_out: string;
  guest_name: string;
  guest_email: string;
  total: number;
  nights: number;
  vat_rate: number;
  currency?: BookingCurrency;
}

function formatDate(dateStr: string): string {
  const d = new Date(dateStr + "T12:00:00");
  return d.toLocaleDateString("en-GB", {
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function SuccessContent() {
  const params = useSearchParams();
  const ref = params.get("ref");
  const sessionId = params.get("session_id");
  const [booking, setBooking] = useState<BookingDetails | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!ref || ref === "pending") {
      requestAnimationFrame(() => setLoading(false));
      return;
    }

    // Reconcile the booking with Stripe before reading its status. Webhooks
    // are best-effort (signing-secret rotation, endpoint mismatch, transient
    // failures); the success page is the only place we know for sure that
    // payment completed, because Stripe redirected the guest here. The
    // reconcile endpoint is idempotent — if the webhook already landed it's
    // a no-op. Always fall through to the status fetch even if reconcile
    // fails, so the page degrades gracefully.
    const reconcile = sessionId
      ? fetch(`/api/bookings/${encodeURIComponent(ref)}/reconcile-stripe`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ sessionId }),
        }).catch(() => null)
      : Promise.resolve(null);

    reconcile
      .then(() => fetch(`/api/bookings/status?ref=${ref}`))
      .then((r) => r.json())
      .then((data) => {
        if (data && !data.error) {
          setBooking(data);
        }
      })
      .catch(() => {})
      .finally(() => setLoading(false));

    // Track successful payment
    if (ref && ref !== "pending") {
      requestAnimationFrame(() => analytics.bookingPaymentCompleted(0, ref));
    }
  }, [ref, sessionId]);

  const bookingRef = booking?.booking_ref || ref || "—";
  const displayRef = bookingRef === "pending" ? "—" : bookingRef;

  return (
    <div className="min-h-screen bg-background flex items-center justify-center p-6">
      <Card className="max-w-md w-full">
        <CardContent className="pt-8 pb-6 text-center space-y-5">
          {/* Success animation */}
          <Confetti active={!loading} />
          <div className="flex justify-center">
            <SuccessCheck size={72} />
          </div>

          <div>
            <h1 className="text-2xl font-bold text-foreground">Booking Confirmed!</h1>
            <p className="text-muted-foreground mt-1">Thank you for your reservation</p>
          </div>

          {loading ? (
            <div className="flex items-center justify-center py-4">
              <Spinner className="h-5 w-5" />
            </div>
          ) : booking ? (
            <>
              {/* Booking ref */}
              <Badge variant="secondary" className="px-4 py-2 text-base font-mono font-bold tracking-wider">
                {displayRef}
              </Badge>

              {/* Booking details */}
              <div className="text-left rounded-xl bg-muted/50 p-4 space-y-3">
                <div className="flex items-center justify-between text-sm">
                  <span className="text-muted-foreground">Room</span>
                  <span className="font-medium text-foreground">{booking.room_name}</span>
                </div>
                <Separator />
                <div className="flex items-center justify-between text-sm">
                  <span className="text-muted-foreground">Check-in</span>
                  <span className="font-medium text-foreground">{formatDate(booking.check_in)}</span>
                </div>
                <div className="flex items-center justify-between text-sm">
                  <span className="text-muted-foreground">Check-out</span>
                  <span className="font-medium text-foreground">{formatDate(booking.check_out)}</span>
                </div>
                <Separator />
                {booking.vat_rate > 0 ? (
                  <>
                    <div className="flex items-center justify-between text-sm">
                      <span className="text-muted-foreground">Subtotal (excl. VAT)</span>
                      <span className="font-medium text-foreground">{formatMoney(booking.total / (1 + booking.vat_rate / 100), booking.currency ?? "EUR", { decimals: 2 })}</span>
                    </div>
                    <div className="flex items-center justify-between text-sm">
                      <span className="text-muted-foreground">VAT ({booking.vat_rate}%)</span>
                      <span className="font-medium text-foreground">{formatMoney(booking.total - booking.total / (1 + booking.vat_rate / 100), booking.currency ?? "EUR", { decimals: 2 })}</span>
                    </div>
                    <Separator />
                  </>
                ) : null}
                <div className="flex items-center justify-between text-sm">
                  <span className="text-muted-foreground">Total paid</span>
                  <span className="font-bold text-foreground text-base">{formatMoney(booking.total, booking.currency ?? "EUR", { decimals: 2 })}</span>
                </div>
              </div>
            </>
          ) : (
            <Badge variant="secondary" className="px-4 py-2 text-base font-mono font-bold tracking-wider">
              {displayRef}
            </Badge>
          )}

          <div className="flex items-center gap-2 justify-center text-sm text-muted-foreground">
            <Mail size={14} />
            <span>Confirmation email sent to {booking?.guest_email || "your email"}</span>
          </div>

          {/* Actions */}
          <div className="space-y-3 pt-2">
            {booking && (
              <Button variant="outline" className="w-full" asChild>
                <a
                  href={`https://calendar.google.com/calendar/render?action=TEMPLATE&text=${encodeURIComponent(`Stay at ${booking.room_name}`)}&dates=${booking.check_in.replace(/-/g, "")}/${booking.check_out.replace(/-/g, "")}&details=${encodeURIComponent(`Booking ref: ${displayRef}`)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  <CalendarPlus size={16} /> Add to Calendar
                </a>
              </Button>
            )}
            {typeof navigator !== "undefined" && navigator.share && booking && (
              <Button
                variant="outline"
                className="w-full"
                onClick={() => {
                  navigator.share({
                    title: "My Booking",
                    text: `I booked ${booking.room_name} from ${formatDate(booking.check_in)} to ${formatDate(booking.check_out)}. Ref: ${displayRef}`,
                  }).catch(() => {});
                }}
              >
                <Share2 size={16} /> Share Booking
              </Button>
            )}
          </div>

          <p className="text-xs text-muted-foreground pt-4">
            Powered by Bedly
          </p>
        </CardContent>
      </Card>
    </div>
  );
}

export default function BookingSuccessPage() {
  return (
    <Suspense>
      <SuccessContent />
    </Suspense>
  );
}
