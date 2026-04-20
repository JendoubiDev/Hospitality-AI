"use client";

import { useCallback, useEffect, useState } from "react";
import { useBookingStore, checkReturningGuest } from "../store";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { useWidgetData } from "../WidgetDataProvider";
import { analytics } from "@/lib/analytics/events";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

function getDefaultPhonePrefix(): string {
  if (typeof document === "undefined") return "+1";
  const match = document.cookie
    .split("; ")
    .find((row) => row.startsWith("country="));
  const country = match?.split("=")[1]?.toUpperCase();
  const prefixMap: Record<string, string> = {
    IT: "+39",
    DE: "+49",
    FR: "+33",
    CH: "+41",
  };
  return prefixMap[country ?? ""] ?? "+1";
}

export default function GuestInfoStep() {
  const { guestInfo, setGuestInfo, marketingConsent, setMarketingConsent, next } = useBookingStore();
  const { propertyName, marketingConsentEnabled } = useWidgetData();
  const [autoFilled, setAutoFilled] = useState(false);
  const [phonePrefix, setPhonePrefix] = useState("+41");

  useEffect(() => {
    requestAnimationFrame(() => setPhonePrefix(getDefaultPhonePrefix()));
  }, []);

  // E.164-ish: optional +, 8–15 digits, allow spaces/dashes/parens as separators
  const phoneDigits = guestInfo.phone.replace(/[^\d]/g, "");
  const isValid =
    guestInfo.name.length > 1 &&
    /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(guestInfo.email) &&
    /^\+?[\d\s()\-]{8,20}$/.test(guestInfo.phone) &&
    phoneDigits.length >= 8 && phoneDigits.length <= 15;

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
              autoFocus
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
            <div className="flex gap-2">
              <Select value={phonePrefix} onValueChange={(val) => {
                setPhonePrefix(val);
                // Update stored phone with new prefix
                const localNum = guestInfo.phone.replace(/^\+\d+\s?/, "");
                setGuestInfo({ phone: localNum ? `${val} ${localNum}` : "" });
              }}>
                <SelectTrigger className="w-[90px] h-11 rounded-xl shrink-0">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="+39">+39 IT</SelectItem>
                  <SelectItem value="+41">+41 CH</SelectItem>
                  <SelectItem value="+49">+49 DE</SelectItem>
                  <SelectItem value="+33">+33 FR</SelectItem>
                  <SelectItem value="+43">+43 AT</SelectItem>
                  <SelectItem value="+44">+44 UK</SelectItem>
                  <SelectItem value="+34">+34 ES</SelectItem>
                </SelectContent>
              </Select>
              <Input
                id="guest-phone"
                type="tel"
                value={guestInfo.phone.replace(/^\+\d+\s?/, "")}
                onChange={(e) => setGuestInfo({ phone: `${phonePrefix} ${e.target.value}` })}
                placeholder="79 123 45 67"
                className="h-11 rounded-xl flex-1"
              />
            </div>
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

      {/* Marketing consent */}
      {marketingConsentEnabled && (
        <div className="px-6 py-3 border-t border-border">
          <label className="flex items-start gap-2.5 cursor-pointer">
            <input
              type="checkbox"
              checked={marketingConsent}
              onChange={(e) => setMarketingConsent(e.target.checked)}
              className="mt-0.5 h-4 w-4 rounded border-border accent-primary shrink-0"
            />
            <span className="text-xs text-muted-foreground leading-relaxed">
              I&apos;d like to receive special offers and news from {propertyName || "this property"}. You can unsubscribe anytime.
            </span>
          </label>
        </div>
      )}

      {/* Bottom bar */}
      <div className="border-t border-border px-6 py-4 bg-card">
        <Button
          disabled={!isValid}
          onClick={() => { analytics.bookingGuestInfoCompleted(); next(); }}
          className="w-full rounded-xl py-3.5 h-auto"
        >
          Review Booking
        </Button>
      </div>
    </div>
  );
}
