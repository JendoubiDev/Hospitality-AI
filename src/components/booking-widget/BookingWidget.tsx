"use client";

import { useEffect, useCallback } from "react";
import { useBookingStore } from "./store";
import ProgressBar from "./components/ProgressBar";
import DateStep from "./steps/DateStep";
import RoomStep from "./steps/RoomStep";
import ExtrasStep from "./steps/ExtrasStep";
import GuestInfoStep from "./steps/GuestInfoStep";
import ReviewStep from "./steps/ReviewStep";
import ConfirmationStep from "./steps/ConfirmationStep";

function StepContent() {
  const step = useBookingStore((s) => s.step);
  const direction = useBookingStore((s) => s.direction);

  const animation =
    direction === "forward"
      ? "animate-[slide-up_0.25s_ease-out]"
      : "animate-[slide-down_0.25s_ease-out]";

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

export default function BookingWidget() {
  const { isOpen, close, step, back } = useBookingStore();

  // Lock body scroll when open
  useEffect(() => {
    if (isOpen) {
      document.body.style.overflow = "hidden";
    } else {
      document.body.style.overflow = "";
    }
    return () => {
      document.body.style.overflow = "";
    };
  }, [isOpen]);

  // Escape key
  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape" && isOpen) close();
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, close]);

  const canGoBack = step !== "dates" && step !== "confirmation";

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50">
      {/* Backdrop */}
      <div
        className="absolute inset-0 bg-black/50 animate-[fade-in_0.2s_ease-out]"
        onClick={close}
        aria-hidden
      />

      {/* Drawer: full screen on mobile, centered modal on desktop */}
      <div className="absolute inset-0 sm:inset-auto sm:top-1/2 sm:left-1/2 sm:-translate-x-1/2 sm:-translate-y-1/2 sm:w-[420px] sm:h-[680px] sm:rounded-2xl bg-background flex flex-col overflow-hidden animate-[slide-up_0.3s_ease-out] shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between px-4 py-3 border-b border-border bg-card shrink-0">
          {canGoBack ? (
            <button
              type="button"
              onClick={back}
              className="w-9 h-9 flex items-center justify-center rounded-full hover:bg-muted transition-colors"
              aria-label="Go back"
            >
              <svg
                width="18"
                height="18"
                viewBox="0 0 18 18"
                fill="none"
              >
                <path
                  d="M11 14L6 9l5-5"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </button>
          ) : (
            <div className="w-9" />
          )}

          <span className="text-sm font-semibold text-foreground">
            {step === "confirmation" ? "Confirmed" : "Book a Room"}
          </span>

          <button
            type="button"
            onClick={close}
            className="w-9 h-9 flex items-center justify-center rounded-full hover:bg-muted transition-colors"
            aria-label="Close"
          >
            <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
              <path
                d="M4 4l8 8M12 4l-8 8"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
              />
            </svg>
          </button>
        </div>

        {/* Progress bar */}
        <ProgressBar />

        {/* Step content */}
        <StepContent />
      </div>
    </div>
  );
}
