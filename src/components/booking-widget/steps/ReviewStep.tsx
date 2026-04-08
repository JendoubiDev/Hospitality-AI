"use client";

import { useState } from "react";
import { useBookingStore, saveReturningGuest } from "../store";
import { EXTRAS, type Extra } from "../data";

function formatDate(d: Date | null): string {
  if (!d) return "---";
  return d.toLocaleDateString("en-GB", {
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function calcExtraPrice(extra: Extra, nights: number): number {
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
    selectedExtras,
    guestInfo,
    paymentMethod,
    setPaymentMethod,
    goTo,
    confirmBooking,
  } = useBookingStore();

  const [isProcessing, setIsProcessing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const roomTotal = selectedRoom ? selectedRoom.pricePerNight * nights : 0;

  const selectedExtrasData = EXTRAS.filter((e) =>
    selectedExtras.includes(e.id)
  );
  const extrasTotal = selectedExtrasData.reduce(
    (sum, e) => sum + calcExtraPrice(e, nights),
    0
  );

  const grandTotal = roomTotal + extrasTotal;

  const handlePay = async () => {
    if (!paymentMethod) return;
    setIsProcessing(true);
    setError(null);

    try {
      saveReturningGuest(guestInfo);
      await confirmBooking();
    } catch {
      setError("Payment failed. Please try again or use a different method.");
    } finally {
      setIsProcessing(false);
    }
  };

  const paymentMethods = [
    { id: "apple-pay" as const, label: "Apple Pay", icon: "\uF8FF" },
    { id: "google-pay" as const, label: "Google Pay", icon: "G" },
    { id: "card" as const, label: "Credit Card", icon: "\uD83D\uDCB3" },
  ];

  return (
    <div className="flex flex-col h-full">
      <div className="flex-1 overflow-y-auto px-6 pt-4 pb-4">
        <h2 className="text-xl font-bold text-foreground mb-5">
          Review &amp; Pay
        </h2>

        {/* Room & Dates — tappable */}
        <button
          type="button"
          onClick={() => goTo("dates")}
          className="w-full text-left rounded-2xl border border-border bg-card p-4 mb-3 hover:bg-muted/50 transition-colors"
        >
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Dates
            </span>
            <span className="text-xs text-primary font-medium">Edit</span>
          </div>
          <div className="text-sm text-foreground">
            {formatDate(checkIn)} &rarr; {formatDate(checkOut)}
          </div>
          <div className="text-xs text-muted-foreground mt-0.5">
            {nights} night{nights !== 1 ? "s" : ""}
          </div>
        </button>

        {/* Room — tappable */}
        <button
          type="button"
          onClick={() => goTo("rooms")}
          className="w-full text-left rounded-2xl border border-border bg-card p-4 mb-3 hover:bg-muted/50 transition-colors"
        >
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Room
            </span>
            <span className="text-xs text-primary font-medium">Edit</span>
          </div>
          {selectedRoom && (
            <div className="flex items-center gap-2">
              <span className="text-xl">{selectedRoom.emoji}</span>
              <div>
                <div className="text-sm font-semibold text-foreground">
                  {selectedRoom.name}
                </div>
                <div className="text-xs text-muted-foreground">
                  &euro;{selectedRoom.pricePerNight}/night &times; {nights} ={" "}
                  &euro;{roomTotal}
                </div>
              </div>
            </div>
          )}
        </button>

        {/* Extras — tappable */}
        <button
          type="button"
          onClick={() => goTo("extras")}
          className="w-full text-left rounded-2xl border border-border bg-card p-4 mb-3 hover:bg-muted/50 transition-colors"
        >
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Extras
            </span>
            <span className="text-xs text-primary font-medium">Edit</span>
          </div>
          {selectedExtrasData.length > 0 ? (
            <div className="space-y-1">
              {selectedExtrasData.map((e) => (
                <div
                  key={e.id}
                  className="flex items-center justify-between text-sm"
                >
                  <span className="text-foreground">
                    {e.icon} {e.name}
                  </span>
                  <span className="text-muted-foreground">
                    &euro;{calcExtraPrice(e, nights)}
                  </span>
                </div>
              ))}
            </div>
          ) : (
            <div className="text-sm text-muted-foreground">No extras</div>
          )}
        </button>

        {/* Guest info — tappable */}
        <button
          type="button"
          onClick={() => goTo("guest-info")}
          className="w-full text-left rounded-2xl border border-border bg-card p-4 mb-3 hover:bg-muted/50 transition-colors"
        >
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Guest
            </span>
            <span className="text-xs text-primary font-medium">Edit</span>
          </div>
          <div className="text-sm text-foreground">{guestInfo.name}</div>
          <div className="text-xs text-muted-foreground">
            {guestInfo.email} &middot; {guestInfo.phone}
          </div>
        </button>

        {/* Total */}
        <div className="rounded-2xl border-2 border-primary/20 bg-primary/5 p-4 mb-5">
          <div className="flex items-center justify-between">
            <span className="text-sm font-semibold text-foreground">Total</span>
            <span className="text-2xl font-bold text-foreground">
              &euro;{grandTotal}
            </span>
          </div>
        </div>

        {/* Payment method */}
        <div className="mb-4">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-3">
            Payment Method
          </h3>
          <div className="space-y-2">
            {paymentMethods.map((pm) => (
              <button
                key={pm.id}
                type="button"
                onClick={() => setPaymentMethod(pm.id)}
                className={`w-full flex items-center gap-3 rounded-xl border-2 px-4 py-3 transition-all ${
                  paymentMethod === pm.id
                    ? "border-primary bg-primary/5"
                    : "border-border bg-card hover:border-primary/30"
                }`}
              >
                <span className="text-lg w-6 text-center">{pm.icon}</span>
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
              </button>
            ))}
          </div>
        </div>

        {error && (
          <div className="rounded-xl bg-destructive/10 px-4 py-3 text-sm text-destructive mb-4">
            {error}
          </div>
        )}
      </div>

      {/* Bottom bar */}
      <div className="border-t border-border px-6 py-4 bg-card">
        <button
          type="button"
          disabled={!paymentMethod || isProcessing}
          onClick={handlePay}
          className="w-full rounded-xl bg-primary py-3.5 text-sm font-semibold text-primary-foreground disabled:opacity-40 disabled:cursor-not-allowed hover:opacity-90 transition-opacity"
        >
          {isProcessing ? "Processing..." : `Pay \u20AC${grandTotal}`}
        </button>
      </div>
    </div>
  );
}
