"use client";

import { useCallback, useEffect, useState } from "react";
import { useBookingStore, checkReturningGuest } from "../store";
import { t as translate, type Locale } from "@/lib/i18n/translations";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { DatePicker } from "@/components/ui/date-picker";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { useWidgetData } from "../WidgetDataProvider";
import { analytics } from "@/lib/analytics/events";
import { useWidgetLocale } from "../use-widget-locale";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

// Country list ordered by Bedly's pilot/launch markets first, then a
// long-tail of common nationalities. Each item is { flag, label, prefix }.
// The label is "Country (prefix)" in the dropdown so screen readers and
// users on flag-stripped fonts (some Linux/Win combos) still see something
// useful.
const PHONE_COUNTRIES: Array<{ code: string; name: string; flag: string; prefix: string }> = [
  { code: "IT", name: "Italy",          flag: "🇮🇹", prefix: "+39" },
  { code: "CH", name: "Switzerland",    flag: "🇨🇭", prefix: "+41" },
  { code: "DE", name: "Germany",        flag: "🇩🇪", prefix: "+49" },
  { code: "FR", name: "France",         flag: "🇫🇷", prefix: "+33" },
  { code: "AT", name: "Austria",        flag: "🇦🇹", prefix: "+43" },
  { code: "ES", name: "Spain",          flag: "🇪🇸", prefix: "+34" },
  { code: "GB", name: "United Kingdom", flag: "🇬🇧", prefix: "+44" },
  { code: "NL", name: "Netherlands",    flag: "🇳🇱", prefix: "+31" },
  { code: "BE", name: "Belgium",        flag: "🇧🇪", prefix: "+32" },
  { code: "PT", name: "Portugal",       flag: "🇵🇹", prefix: "+351" },
  { code: "IE", name: "Ireland",        flag: "🇮🇪", prefix: "+353" },
  { code: "DK", name: "Denmark",        flag: "🇩🇰", prefix: "+45" },
  { code: "SE", name: "Sweden",         flag: "🇸🇪", prefix: "+46" },
  { code: "NO", name: "Norway",         flag: "🇳🇴", prefix: "+47" },
  { code: "FI", name: "Finland",        flag: "🇫🇮", prefix: "+358" },
  { code: "PL", name: "Poland",         flag: "🇵🇱", prefix: "+48" },
  { code: "US", name: "United States",  flag: "🇺🇸", prefix: "+1"  },
  { code: "CA", name: "Canada",         flag: "🇨🇦", prefix: "+1"  },
];

function getDefaultPhonePrefix(): string {
  if (typeof document === "undefined") return "+39";
  const match = document.cookie
    .split("; ")
    .find((row) => row.startsWith("country="));
  const country = match?.split("=")[1]?.toUpperCase();
  const hit = PHONE_COUNTRIES.find((c) => c.code === country);
  return hit?.prefix ?? "+39";
}

export default function GuestInfoStep() {
  const { guestInfo, setGuestInfo, marketingConsent, setMarketingConsent, next } = useBookingStore();
  const { propertyName, marketingConsentEnabled } = useWidgetData();
  const [autoFilled, setAutoFilled] = useState(false);
  const [phonePrefix, setPhonePrefix] = useState("+41");
  const locale: Locale = useWidgetLocale();
  const tt = (key: Parameters<typeof translate>[0]) => translate(key, locale);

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
          {tt("widget.guestInfo.title")}
        </h2>
        <p className="text-base text-muted-foreground mb-5">
          {tt("widget.guestInfo.subtitle")}
        </p>

        {autoFilled && (
          <div className="rounded-xl bg-primary/10 px-4 py-3 text-base text-primary mb-4">
            {tt("widget.guestInfo.welcomeBack")}
          </div>
        )}

        <div className="space-y-4">
          {/* Name */}
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="guest-name" className="text-xs uppercase tracking-wider">
              {tt("widget.guestInfo.fullName")}
            </Label>
            <Input
              id="guest-name"
              type="text"
              autoFocus
              value={guestInfo.name}
              onChange={(e) => setGuestInfo({ name: e.target.value })}
              placeholder={tt("widget.guest.namePlaceholder")}
              className="h-11 rounded-xl"
            />
          </div>

          {/* Email */}
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="guest-email" className="text-xs uppercase tracking-wider">
              {tt("widget.guestInfo.email")}
            </Label>
            <Input
              id="guest-email"
              type="email"
              value={guestInfo.email}
              onChange={(e) => setGuestInfo({ email: e.target.value })}
              onBlur={handleEmailBlur}
              placeholder={tt("widget.guest.emailPlaceholder")}
              className="h-11 rounded-xl"
            />
          </div>

          {/* Birth date — required for TULPS Art. 109 / Alloggiati Web. */}
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="guest-birth" className="text-xs uppercase tracking-wider">
              {tt("manifest.dob")}
            </Label>
            <DatePicker
              id="guest-birth"
              value={guestInfo.birthDate ?? ""}
              onValueChange={(v) => setGuestInfo({ birthDate: v })}
              maxDate={new Date()}
              placeholder={tt("widget.guest.pickDate")}
            />
          </div>

          {/* Nationality — ISO 3166-1 alpha-2. Reuse the phone-prefix
               country list (already 18 popular countries) since the
               same set covers ~95% of guests. */}
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="guest-nationality" className="text-xs uppercase tracking-wider">
              {tt("manifest.nationality")}
            </Label>
            <Select
              value={guestInfo.nationality ?? ""}
              onValueChange={(v) => setGuestInfo({ nationality: v })}
            >
              <SelectTrigger id="guest-nationality" className="h-11 rounded-xl">
                <SelectValue placeholder={tt("widget.guest.nationalityPlaceholder")} />
              </SelectTrigger>
              <SelectContent position="popper" sideOffset={4}>
                {PHONE_COUNTRIES.map((c) => (
                  <SelectItem key={c.code} value={c.code}>
                    <span className="flex items-center gap-2">
                      <span aria-hidden="true">{c.flag}</span>
                      <span>{c.name}</span>
                    </span>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Phone */}
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="guest-phone" className="text-xs uppercase tracking-wider">
              {tt("widget.guestInfo.phone")}
            </Label>
            <div className="flex gap-2">
              <Select value={phonePrefix} onValueChange={(val) => {
                setPhonePrefix(val);
                // Update stored phone with new prefix
                const localNum = guestInfo.phone.replace(/^\+\d+\s?/, "");
                setGuestInfo({ phone: localNum ? `${val} ${localNum}` : "" });
              }}>
                <SelectTrigger className="w-[120px] h-12 rounded-xl shrink-0 text-base">
                  <SelectValue>
                    {(() => {
                      const c = PHONE_COUNTRIES.find((x) => x.prefix === phonePrefix);
                      return c ? <span className="flex items-center gap-1.5"><span aria-hidden="true">{c.flag}</span><span>{c.prefix}</span></span> : phonePrefix;
                    })()}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent position="popper" sideOffset={4}>
                  {PHONE_COUNTRIES.map((c) => (
                    <SelectItem key={c.code} value={c.prefix} className="text-base py-3">
                      <span className="flex items-center gap-2">
                        <span aria-hidden="true" className="text-lg">{c.flag}</span>
                        <span className="tabular-nums">{c.prefix}</span>
                        <span className="text-muted-foreground">{c.name}</span>
                      </span>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Input
                id="guest-phone"
                type="tel"
                value={guestInfo.phone.replace(/^\+\d+\s?/, "")}
                onChange={(e) => setGuestInfo({ phone: `${phonePrefix} ${e.target.value}` })}
                placeholder="79 123 45 67"
                className="h-12 rounded-xl flex-1 text-base"
              />
            </div>
          </div>
        </div>

        <Card className="mt-4 bg-transparent shadow-none border-0">
          <CardContent className="p-0">
            <p className="text-xs text-muted-foreground">
              {tt("widget.guestInfo.privacy")}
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
              {tt("widget.guest.marketingConsent").replace("{property}", propertyName || tt("widget.guest.thisProperty"))}
            </span>
          </label>
        </div>
      )}

      {/* Bottom bar */}
      <div className="border-t border-border px-6 py-4 bg-card">
        <Button
          disabled={!isValid}
          onClick={() => {
            analytics.bookingGuestInfoCompleted();
            next();
          }}
          className="w-full rounded-xl py-3.5 h-auto"
        >
          {tt("widget.guest.reviewBooking")}
        </Button>
      </div>
    </div>
  );
}
