"use client";

import { useCallback, useEffect, useState } from "react";
import { useBookingStore, checkReturningGuest } from "../store";

export default function GuestInfoStep() {
  const { guestInfo, setGuestInfo, next } = useBookingStore();
  const [autoFilled, setAutoFilled] = useState(false);

  const isValid =
    guestInfo.name.length > 1 &&
    guestInfo.email.includes("@") &&
    guestInfo.phone.length > 5;

  // Returning guest auto-fill
  const handleEmailBlur = useCallback(() => {
    if (!guestInfo.email || autoFilled) return;
    const returning = checkReturningGuest(guestInfo.email);
    if (returning) {
      setGuestInfo({ name: returning.name, phone: returning.phone });
      setAutoFilled(true);
    }
  }, [guestInfo.email, autoFilled, setGuestInfo]);

  return (
    <div className="flex flex-col h-full">
      <div className="flex-1 overflow-y-auto px-6 pt-4 pb-4">
        <h2 className="text-xl font-bold text-foreground mb-1">
          Your details
        </h2>
        <p className="text-sm text-muted-foreground mb-5">
          No account needed. We just need a few details to confirm your booking.
        </p>

        {autoFilled && (
          <div className="rounded-xl bg-primary/10 px-4 py-3 text-sm text-primary mb-4">
            Welcome back! We filled in your details from your last stay.
          </div>
        )}

        <div className="space-y-4">
          {/* Name */}
          <div>
            <label
              htmlFor="guest-name"
              className="block text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-1.5"
            >
              Full Name
            </label>
            <div className="relative">
              <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-muted-foreground">
                <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
                  <circle cx="8" cy="5" r="3" stroke="currentColor" strokeWidth="1.5"/>
                  <path d="M2.5 14c0-2.5 2.5-4 5.5-4s5.5 1.5 5.5 4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"/>
                </svg>
              </span>
              <input
                id="guest-name"
                type="text"
                value={guestInfo.name}
                onChange={(e) => setGuestInfo({ name: e.target.value })}
                placeholder="e.g. Maria Rossi"
                className="w-full rounded-xl border border-input bg-card py-3 pl-10 pr-4 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring"
              />
            </div>
          </div>

          {/* Email */}
          <div>
            <label
              htmlFor="guest-email"
              className="block text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-1.5"
            >
              Email
            </label>
            <div className="relative">
              <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-muted-foreground">
                <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
                  <rect x="1.5" y="3" width="13" height="10" rx="2" stroke="currentColor" strokeWidth="1.5"/>
                  <path d="M1.5 5l6.5 4 6.5-4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"/>
                </svg>
              </span>
              <input
                id="guest-email"
                type="email"
                value={guestInfo.email}
                onChange={(e) => setGuestInfo({ email: e.target.value })}
                onBlur={handleEmailBlur}
                placeholder="your@email.com"
                className="w-full rounded-xl border border-input bg-card py-3 pl-10 pr-4 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring"
              />
            </div>
          </div>

          {/* Phone */}
          <div>
            <label
              htmlFor="guest-phone"
              className="block text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-1.5"
            >
              Phone (WhatsApp)
            </label>
            <div className="relative">
              <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-muted-foreground">
                <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
                  <rect x="4" y="1.5" width="8" height="13" rx="2" stroke="currentColor" strokeWidth="1.5"/>
                  <line x1="6.5" y1="12" x2="9.5" y2="12" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"/>
                </svg>
              </span>
              <input
                id="guest-phone"
                type="tel"
                value={guestInfo.phone}
                onChange={(e) => setGuestInfo({ phone: e.target.value })}
                placeholder="+41 79 123 45 67"
                className="w-full rounded-xl border border-input bg-card py-3 pl-10 pr-4 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring"
              />
            </div>
          </div>
        </div>

        <p className="text-xs text-muted-foreground mt-4">
          Your information is only used for this booking. We never share your data with third parties.
        </p>
      </div>

      {/* Bottom bar */}
      <div className="border-t border-border px-6 py-4 bg-card">
        <button
          type="button"
          disabled={!isValid}
          onClick={next}
          className="w-full rounded-xl bg-primary py-3.5 text-sm font-semibold text-primary-foreground disabled:opacity-40 disabled:cursor-not-allowed hover:opacity-90 transition-opacity"
        >
          Review Booking
        </button>
      </div>
    </div>
  );
}
