"use client";

import { useState } from "react";
import { useBookingStore, saveReturningGuest } from "../store";
import { useWidgetData, type WidgetExtra } from "../WidgetDataProvider";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { cn } from "@/lib/utils";
import { AlertTriangle, CreditCard, Smartphone } from "lucide-react";

function formatDate(d: Date | null): string {
  if (!d) return "---";
  return d.toLocaleDateString("en-GB", {
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function calcExtraPrice(extra: WidgetExtra, nights: number): number {
  switch (extra.unit) {
    case "person/night":
      return extra.price * nights;
    case "night":
      return extra.price * nights;
    case "one-way":
    case "flat":
      return extra.price;
  }
}

export default function ReviewStep() {
  const {
    checkIn,
    checkOut,
    nights,
    selectedRoom,
    selectedRooms,
    selectRoom,
    selectedExtras,
    guestInfo,
    paymentMethod,
    setPaymentMethod,
    goTo,
    confirmBooking,
  } = useBookingStore();

  const { extras: EXTRAS } = useWidgetData();
  const [isProcessing, setIsProcessing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const roomTotal = selectedRooms.reduce((sum, r) => sum + r.pricePerNight * nights, 0);

  const selectedExtrasData = EXTRAS.filter((e) =>
    selectedExtras.includes(e.id)
  );
  const extrasTotal = selectedExtrasData.reduce(
    (sum, e) => sum + calcExtraPrice(e, nights),
    0
  );

  const grandTotal = roomTotal + extrasTotal;

  const [roomUnavailable, setRoomUnavailable] = useState(false);

  const handlePay = async () => {
    if (!paymentMethod || selectedRooms.length === 0 || !checkIn || !checkOut) return;
    setIsProcessing(true);
    setError(null);
    setRoomUnavailable(false);

    // Re-check availability before payment
    try {
      const ci = checkIn.toISOString().split("T")[0];
      const co = checkOut.toISOString().split("T")[0];
      const res = await fetch(`/api/rooms?checkIn=${ci}&checkOut=${co}`);
      const available = await res.json();
      if (Array.isArray(available)) {
        const availableIds = new Set(available.map((r: { id: string }) => r.id));
        const allAvailable = selectedRooms.every((r) => availableIds.has(r.id));
        if (!allAvailable) {
          setRoomUnavailable(true);
          setIsProcessing(false);
          return;
        }
      }
    } catch {
      // If check fails (offline), proceed anyway
    }

    try {
      saveReturningGuest(guestInfo);
      const extrasForBooking = selectedExtrasData.map((e) => ({
        id: e.id,
        name: e.name,
        price: calcExtraPrice(e, nights),
      }));

      // Create the booking first (status: pending)
      await confirmBooking(extrasForBooking);

      // Then redirect to Stripe Checkout for payment
      const stripeRes = await fetch("/api/stripe/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          roomName: selectedRoom?.name,
          roomPrice: selectedRoom?.pricePerNight,
          nights,
          extras: extrasForBooking,
          guestEmail: guestInfo.email,
          guestName: guestInfo.name,
          bookingRef: "pending", // Will be set by confirmBooking
          checkIn: checkIn?.toISOString().split("T")[0],
          checkOut: checkOut?.toISOString().split("T")[0],
        }),
      });

      const stripeData = await stripeRes.json();

      if (stripeData.url) {
        // Redirect to Stripe Checkout
        window.location.href = stripeData.url;
        return;
      }

      // If Stripe is not configured, fall through to confirmation
    } catch {
      setError("Payment failed. Please try again or use a different method.");
    } finally {
      setIsProcessing(false);
    }
  };

  const paymentMethods = [
    { id: "apple-pay" as const, label: "Apple Pay", icon: <Smartphone size={18} /> },
    { id: "google-pay" as const, label: "Google Pay", icon: <Smartphone size={18} /> },
    { id: "card" as const, label: "Credit Card", icon: <CreditCard size={18} /> },
  ];

  return (
    <div className="flex flex-col h-full">
      <div className="flex-1 overflow-y-auto px-6 pt-4 pb-4">
        <h2 className="text-xl font-bold text-foreground mb-5">
          Review &amp; Pay
        </h2>

        {/* Dates */}
        <Card
          className="mb-3 cursor-pointer hover:bg-muted/50 transition-colors"
          onClick={() => goTo("dates")}
        >
          <CardContent className="p-4">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Dates
              </span>
              <Badge variant="outline" className="text-sm text-primary border-0 px-0">
                Edit
              </Badge>
            </div>
            <div className="text-base text-foreground">
              {formatDate(checkIn)} &rarr; {formatDate(checkOut)}
            </div>
            <div className="text-sm text-muted-foreground mt-0.5">
              {nights} night{nights !== 1 ? "s" : ""}
            </div>
          </CardContent>
        </Card>

        {/* Room(s) */}
        <Card
          className="mb-3 cursor-pointer hover:bg-muted/50 transition-colors"
          onClick={() => goTo("rooms")}
        >
          <CardContent className="p-4">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                {selectedRooms.length > 1 ? `Rooms (${selectedRooms.length})` : "Room"}
              </span>
              <Badge variant="outline" className="text-sm text-primary border-0 px-0">
                Edit
              </Badge>
            </div>
            <div className="space-y-2">
              {selectedRooms.map((room) => (
                <div key={room.id} className="flex items-center gap-2">
                  <span className="text-xl">{room.emoji}</span>
                  <div>
                    <div className="text-base font-semibold text-foreground">
                      {room.name}
                    </div>
                    <div className="text-sm text-muted-foreground">
                      &euro;{room.pricePerNight}/night &times; {nights} ={" "}
                      &euro;{room.pricePerNight * nights}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        {/* Extras */}
        <Card
          className="mb-3 cursor-pointer hover:bg-muted/50 transition-colors"
          onClick={() => goTo("extras")}
        >
          <CardContent className="p-4">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Extras
              </span>
              <Badge variant="outline" className="text-sm text-primary border-0 px-0">
                Edit
              </Badge>
            </div>
            {selectedExtrasData.length > 0 ? (
              <div className="space-y-1">
                {selectedExtrasData.map((e) => (
                  <div
                    key={e.id}
                    className="flex items-center justify-between text-sm"
                  >
                    <span className="text-foreground">
                      {e.icon || "✨"} {e.name}
                    </span>
                    <span className="text-muted-foreground">
                      &euro;{calcExtraPrice(e, nights)}
                    </span>
                  </div>
                ))}
              </div>
            ) : (
              <div className="text-base text-muted-foreground">No extras</div>
            )}
          </CardContent>
        </Card>

        {/* Guest info */}
        <Card
          className="mb-3 cursor-pointer hover:bg-muted/50 transition-colors"
          onClick={() => goTo("guest-info")}
        >
          <CardContent className="p-4">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Guest
              </span>
              <Badge variant="outline" className="text-sm text-primary border-0 px-0">
                Edit
              </Badge>
            </div>
            <div className="text-base text-foreground">{guestInfo.name}</div>
            <div className="text-sm text-muted-foreground">
              {guestInfo.email} &middot; {guestInfo.phone}
            </div>
          </CardContent>
        </Card>

        {/* Total */}
        <Card className="border-2 border-primary/20 bg-primary/5 mb-5">
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <span className="text-sm font-semibold text-foreground">Total</span>
              <span className="text-2xl font-bold text-foreground">
                &euro;{grandTotal}
              </span>
            </div>
          </CardContent>
        </Card>

        <Separator className="mb-4" />

        {/* Payment method */}
        <div className="mb-4">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-3">
            Payment Method
          </h3>
          <div className="space-y-2">
            {paymentMethods.map((pm) => (
              <Button
                key={pm.id}
                variant="outline"
                onClick={() => setPaymentMethod(pm.id)}
                className={cn(
                  "w-full justify-start gap-3 h-auto px-4 py-3 rounded-xl border-2 transition-all",
                  paymentMethod === pm.id
                    ? "border-primary bg-primary/5"
                    : "border-border hover:border-primary/30"
                )}
              >
                <span className="w-6 flex items-center justify-center text-muted-foreground">{pm.icon}</span>
                <span className="text-sm font-medium text-foreground">
                  {pm.label}
                </span>
                {paymentMethod === pm.id && (
                  <div className="ml-auto w-5 h-5 rounded-full bg-primary flex items-center justify-center">
                    <svg
                      width="12"
                      height="12"
                      viewBox="0 0 12 12"
                      fill="none"
                    >
                      <path
                        d="M2.5 6l2.5 2.5 4.5-4.5"
                        stroke="white"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    </svg>
                  </div>
                )}
              </Button>
            ))}
          </div>
        </div>

        {roomUnavailable && (
          <Card className="border-destructive/30 bg-destructive/5 mb-4">
            <CardContent className="p-4 space-y-3">
              <div className="flex items-start gap-3">
                <AlertTriangle size={20} className="text-destructive shrink-0 mt-0.5" />
                <div>
                  <div className="font-semibold text-foreground text-base">
                    Room no longer available
                  </div>
                  <p className="text-sm text-muted-foreground mt-1">
                    Sorry, {selectedRoom?.name} was booked by someone else while you were reviewing.
                  </p>
                </div>
              </div>
              <Button
                variant="outline"
                className="w-full"
                onClick={() => {
                  selectRoom(null);
                  goTo("rooms");
                }}
              >
                Choose another room
              </Button>
            </CardContent>
          </Card>
        )}

        {error && (
          <div className="rounded-xl bg-destructive/10 px-4 py-3 text-base text-destructive mb-4">
            {error}
          </div>
        )}
      </div>

      {/* Bottom bar */}
      <div className="border-t border-border px-6 py-4 bg-card">
        <Button
          disabled={!paymentMethod || isProcessing}
          onClick={handlePay}
          className="w-full rounded-xl py-3.5 h-auto"
        >
          {isProcessing ? "Processing..." : `Pay \u20AC${grandTotal}`}
        </Button>
      </div>
    </div>
  );
}
