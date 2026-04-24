"use client";

import { useBookingStore } from "./store";
import { WidgetDataProvider, useWidgetData } from "./WidgetDataProvider";
import ProgressBar from "./components/ProgressBar";
import OfflineBanner from "./components/OfflineBanner";
import NotAcceptingOverlay from "./components/NotAcceptingOverlay";
import DateStep from "./steps/DateStep";
import RoomStep from "./steps/RoomStep";
import ExtrasStep from "./steps/ExtrasStep";
import GuestInfoStep from "./steps/GuestInfoStep";
import ReviewStep from "./steps/ReviewStep";
import ConfirmationStep from "./steps/ConfirmationStep";
import { analytics } from "@/lib/analytics/events";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { ChevronLeft, X } from "lucide-react";

function StepContent() {
  const step = useBookingStore((s) => s.step);
  const direction = useBookingStore((s) => s.direction);
  const { loading, stripeChargesEnabled, allowPayAtProperty, allowBankTransfer, demoMode, propertyName } = useWidgetData();

  const animation =
    direction === "forward"
      ? "animate-[slide-up_0.25s_ease-out]"
      : "animate-[slide-down_0.25s_ease-out]";

  // Gate: the property has no way to collect payment. Demo widgets bypass
  // the gate since they're not real bookings to begin with.
  const canAcceptBookings =
    demoMode || stripeChargesEnabled || allowPayAtProperty || allowBankTransfer;

  if (!loading && !canAcceptBookings) {
    return (
      <div className="flex-1 flex flex-col min-h-0">
        <NotAcceptingOverlay propertyName={propertyName} />
      </div>
    );
  }

  return (
    <div key={step} className={`flex-1 flex flex-col min-h-0 ${animation}`}>
      {step === "dates" && <DateStep />}
      {step === "rooms" && <RoomStep />}
      {step === "extras" && <ExtrasStep />}
      {step === "guest-info" && <GuestInfoStep />}
      {step === "review" && <ReviewStep />}
      {step === "confirmation" && <ConfirmationStep />}
    </div>
  );
}

export default function BookingWidget({ propertyId, demoMode = false }: { propertyId?: string; demoMode?: boolean }) {
  const { isOpen, close, step, back } = useBookingStore();

  const canGoBack = step !== "dates" && step !== "confirmation";

  return (
    <WidgetDataProvider propertyId={propertyId} demoMode={demoMode}>
    <Sheet open={isOpen} onOpenChange={(open) => { if (open) analytics.bookingWidgetOpened(propertyId || ""); if (!open) close(); }}>
      <SheetContent
        side="bottom"
        className="inset-0 sm:inset-auto sm:top-1/2 sm:left-1/2 sm:-translate-x-1/2 sm:-translate-y-1/2 sm:w-[420px] sm:h-[680px] sm:rounded-2xl h-full w-full flex flex-col overflow-hidden p-0 border-0 [&>button:last-of-type]:hidden"
      >
        {/* Header */}
        <SheetHeader className="flex flex-row items-center justify-between px-4 py-3 border-b border-border bg-card shrink-0 space-y-0">
          {canGoBack ? (
            <Button
              variant="ghost"
              size="icon"
              onClick={back}
              aria-label="Go back"
              className="rounded-full"
            >
              <ChevronLeft className="h-4 w-4" />
            </Button>
          ) : (
            <div className="w-9" />
          )}

          <SheetTitle className="text-base font-semibold text-foreground">
            {step === "dates" && "Select dates"}
            {step === "rooms" && "Choose a room"}
            {step === "extras" && "Add extras"}
            {step === "guest-info" && "Your details"}
            {step === "review" && "Review & Pay"}
            {step === "confirmation" && "Confirmed!"}
          </SheetTitle>

          {!demoMode ? (
            <Button
              variant="ghost"
              size="icon"
              onClick={close}
              aria-label="Close"
              className="rounded-full"
            >
              <X className="h-4 w-4" />
            </Button>
          ) : (
            <div className="w-9" />
          )}
        </SheetHeader>

        {/* Offline banner */}
        <OfflineBanner />

        {/* Progress bar */}
        <ProgressBar />

        {/* Step content */}
        <StepContent />
      </SheetContent>
    </Sheet>
    </WidgetDataProvider>
  );
}
