"use client";

import { useCallback, useState } from "react";
import { useBookingStore, checkReturningGuest } from "../store";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

export default function GuestInfoStep() {
  const { guestInfo, setGuestInfo, next } = useBookingStore();
  const [autoFilled, setAutoFilled] = useState(false);

  const isValid =
    guestInfo.name.length > 1 &&
    guestInfo.email.includes("@") &&
    guestInfo.phone.length > 5;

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
        <p className="text-base text-muted-foreground mb-5">
          No account needed. We just need a few details to confirm your booking.
        </p>

        {autoFilled && (
          <div className="rounded-xl bg-primary/10 px-4 py-3 text-base text-primary mb-4">
            Welcome back! We filled in your details from your last stay.
          </div>
        )}

        <div className="space-y-4">
          {/* Name */}
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="guest-name" className="text-xs uppercase tracking-wider">
              Full Name
            </Label>
            <Input
              id="guest-name"
              type="text"
              value={guestInfo.name}
              onChange={(e) => setGuestInfo({ name: e.target.value })}
              placeholder="e.g. Maria Rossi"
              className="h-11 rounded-xl"
            />
          </div>

          {/* Email */}
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="guest-email" className="text-xs uppercase tracking-wider">
              Email
            </Label>
            <Input
              id="guest-email"
              type="email"
              value={guestInfo.email}
              onChange={(e) => setGuestInfo({ email: e.target.value })}
              onBlur={handleEmailBlur}
              placeholder="your@email.com"
              className="h-11 rounded-xl"
            />
          </div>

          {/* Phone */}
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="guest-phone" className="text-xs uppercase tracking-wider">
              Phone (WhatsApp)
            </Label>
            <Input
              id="guest-phone"
              type="tel"
              value={guestInfo.phone}
              onChange={(e) => setGuestInfo({ phone: e.target.value })}
              placeholder="+41 79 123 45 67"
              className="h-11 rounded-xl"
            />
          </div>
        </div>

        <Card className="mt-4 bg-transparent shadow-none border-0">
          <CardContent className="p-0">
            <p className="text-xs text-muted-foreground">
              Your information is only used for this booking. We never share your data with third parties.
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Bottom bar */}
      <div className="border-t border-border px-6 py-4 bg-card">
        <Button
          disabled={!isValid}
          onClick={next}
          className="w-full rounded-xl py-3.5 h-auto"
        >
          Review Booking
        </Button>
      </div>
    </div>
  );
}
