"use client";

import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { Suspense, useState, useEffect } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { AlertTriangle, CheckCircle2, XCircle, Clock, Mail } from "lucide-react";
import { formatMoney, normalizeCurrency } from "@/lib/currency";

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
    preset: string;
    tiers: Array<{ days_before_checkin: number; refund_percent: number }>;
    custom_text: string | null;
  };
  tiers_breakdown: string[];
  refund: {
    amount: number;
    percent: number;
    reason: "tier_matched" | "outside_all_tiers" | "no_payment";
  };
  can_cancel_free: boolean;
  days_until_checkin: number;
  hours_until_checkin: number;
  currency?: string;
}

function CancelContent() {
  const params = useSearchParams();
  const ref = params.get("ref");
  const [booking, setBooking] = useState<BookingInfo | null>(null);
  const [loading, setLoading] = useState(true);
  const [cancelling, setCancelling] = useState(false);
  const [cancelled, setCancelled] = useState(false);
  const [refundResult, setRefundResult] = useState<{ amount: number; percent: number; failed: boolean } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [email, setEmail] = useState("");
  const emailValid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);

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
    if (!ref || !emailValid) return;
    setCancelling(true);
    setError(null);
    try {
      const res = await fetch("/api/booking/cancel", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ref, email: email.trim() }),
      });
      const data = await res.json();
      if (res.ok) {
        setRefundResult({
          amount: data.refund_amount || 0,
          percent: data.refund_percent || 0,
          failed: !!data.refund_failed,
        });
        setCancelled(true);
      } else if (res.status === 404) {
        setError("The email you entered doesn't match this booking. Check the address used at booking time.");
      } else {
        setError(data.error || "Cancellation failed");
      }
    } catch {
      setError("Cancellation failed");
    }
    setCancelling(false);
  };

  const cur = normalizeCurrency(booking?.currency);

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
    const message = refundResult?.failed
      ? "Your booking has been cancelled, but the refund could not be processed automatically. Our team has been notified and will contact you shortly."
      : refundResult && refundResult.amount > 0
        ? refundResult.percent === 100
          ? `Your booking has been cancelled and a full refund of ${formatMoney(refundResult.amount, cur, { decimals: 2 })} has been processed. It may take 5-10 business days to appear.`
          : `Your booking has been cancelled and a partial refund of ${formatMoney(refundResult.amount, cur, { decimals: 2 })} (${refundResult.percent}%) has been processed. It may take 5-10 business days to appear.`
        : "Your booking has been cancelled. No refund will be issued as the cancellation is outside the refund window.";
    return (
      <div className="min-h-screen bg-background flex items-center justify-center p-6">
        <Card className="max-w-md w-full">
          <CardContent className="pt-8 pb-6 text-center space-y-4">
            <div className="flex justify-center">
              <div className="w-16 h-16 rounded-full bg-success flex items-center justify-center">
                <CheckCircle2 size={32} className="text-white" />
              </div>
            </div>
            <h1 className="text-2xl font-bold text-foreground">Booking Cancelled</h1>
            <p className="text-muted-foreground">{message}</p>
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

  const refundIsFull = booking.refund.percent === 100;
  const refundIsPartial = booking.refund.percent > 0 && booking.refund.percent < 100;
  const refundIsZero = booking.refund.percent === 0;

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
              <span className="font-bold text-foreground">{formatMoney(booking.total, cur, { decimals: 2 })}</span>
            </div>
          </div>

          {/* Refund info */}
          {refundIsFull && (
            <div className="rounded-xl bg-success border border-success-foreground/20 p-4">
              <div className="flex items-start gap-2">
                <CheckCircle2 size={16} className="text-success-foreground shrink-0 mt-0.5" />
                <div>
                  <p className="text-sm font-medium text-success-foreground">Full refund: {formatMoney(booking.refund.amount, cur, { decimals: 2 })}</p>
                  <p className="text-xs text-success-foreground mt-0.5">
                    Cancel now to receive a full refund.
                  </p>
                </div>
              </div>
            </div>
          )}
          {refundIsPartial && (
            <div className="rounded-xl bg-warning border border-warning-foreground/20 p-4">
              <div className="flex items-start gap-2">
                <Clock size={16} className="text-warning-foreground shrink-0 mt-0.5" />
                <div>
                  <p className="text-sm font-medium text-warning-foreground">
                    Partial refund: {formatMoney(booking.refund.amount, cur, { decimals: 2 })} ({booking.refund.percent}%)
                  </p>
                  <p className="text-xs text-warning-foreground mt-0.5">
                    The free cancellation window has passed but you&apos;re still within a partial refund tier.
                  </p>
                </div>
              </div>
            </div>
          )}
          {refundIsZero && (
            <div className="rounded-xl bg-warning border border-warning-foreground/20 p-4">
              <div className="flex items-start gap-2">
                <Clock size={16} className="text-warning-foreground shrink-0 mt-0.5" />
                <div>
                  <p className="text-sm font-medium text-warning-foreground">No refund</p>
                  <p className="text-xs text-warning-foreground mt-0.5">
                    {booking.cancellation_policy.preset === "non-refundable"
                      ? "This booking is non-refundable."
                      : "The cancellation window has passed. No refund will be issued."}
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* Tier breakdown */}
          {booking.tiers_breakdown && booking.tiers_breakdown.length > 1 && (
            <div className="rounded-xl border border-border p-4 space-y-2">
              <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Cancellation policy
              </p>
              <ul className="space-y-1.5 text-xs text-muted-foreground">
                {booking.tiers_breakdown.map((line, i) => (
                  <li key={i} className="flex items-start gap-2">
                    <span className="text-foreground/60">•</span>
                    <span>{line}</span>
                  </li>
                ))}
              </ul>
              {booking.cancellation_policy.custom_text && (
                <p className="text-xs text-muted-foreground italic border-t border-border pt-2">
                  {booking.cancellation_policy.custom_text}
                </p>
              )}
            </div>
          )}

          {/* Email verification */}
          <div className="space-y-2 rounded-xl border border-border p-4">
            <Label htmlFor="cancel-email" className="text-sm font-medium flex items-center gap-2">
              <Mail size={14} className="text-muted-foreground" />
              Verify your email to cancel
            </Label>
            <Input
              id="cancel-email"
              type="email"
              autoComplete="email"
              placeholder="The email used at booking time"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              disabled={cancelling}
            />
            <p className="text-xs text-muted-foreground">
              We confirm it&apos;s really you before cancelling.
            </p>
          </div>

          {/* Inline error */}
          {error && (
            <div className="rounded-xl bg-destructive/10 border border-destructive/30 p-3">
              <p className="text-sm text-destructive">{error}</p>
            </div>
          )}

          {/* Actions */}
          <div className="space-y-2">
            <Button
              className="w-full"
              variant={refundIsFull ? "destructive" : "outline"}
              onClick={handleCancel}
              disabled={cancelling || !emailValid}
            >
              {cancelling
                ? "Cancelling..."
                : refundIsFull
                  ? `Cancel & get ${formatMoney(booking.refund.amount, cur, { decimals: 2 })} refund`
                  : refundIsPartial
                    ? `Cancel & get ${formatMoney(booking.refund.amount, cur, { decimals: 2 })} refund`
                    : "Cancel without refund"}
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
