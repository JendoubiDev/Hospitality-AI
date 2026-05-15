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
import { ShieldCheck, Loader2 } from "lucide-react";
import { toast } from "sonner";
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

const RESEND_COOLDOWN_SECONDS = 30;

export default function GuestInfoStep() {
  const { guestInfo, setGuestInfo, marketingConsent, setMarketingConsent, next } = useBookingStore();
  const { propertyName, marketingConsentEnabled, phoneVerificationRequired } = useWidgetData();
  const [autoFilled, setAutoFilled] = useState(false);
  const [phonePrefix, setPhonePrefix] = useState("+41");
  const locale: Locale = (() => {
    if (typeof window === "undefined") return "en";
    const saved = localStorage.getItem("locale") as Locale | null;
    return saved && ["en", "it", "de", "fr"].includes(saved) ? saved : "en";
  })();
  const tt = (key: Parameters<typeof translate>[0]) => translate(key, locale);

  // Phone OTP state
  const [otpStage, setOtpStage] = useState<"idle" | "sending" | "code" | "checking" | "verified">("idle");
  const [otpCode, setOtpCode] = useState("");
  const [otpError, setOtpError] = useState<string | null>(null);
  // Cooldown for the "Resend code" button — prevents accidental double-tap
  // and gives the SMS time to actually arrive (avg ~10-15s in EU).
  const [resendCooldown, setResendCooldown] = useState(0);

  useEffect(() => {
    requestAnimationFrame(() => setPhonePrefix(getDefaultPhonePrefix()));
  }, []);

  // Resend countdown — 30s by default, decrements every second.
  useEffect(() => {
    if (resendCooldown <= 0) return;
    const id = setTimeout(() => setResendCooldown((s) => s - 1), 1000);
    return () => clearTimeout(id);
  }, [resendCooldown]);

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

  const sendOtp = async () => {
    setOtpError(null);
    setOtpStage("sending");
    try {
      // Step 1: check if this guest is already phone-verified from a previous booking
      // If yes, skip the OTP flow entirely — zero friction for returning guests.
      const checkRes = await fetch(
        `/api/guests/check-verification?email=${encodeURIComponent(guestInfo.email)}`
      );
      if (checkRes.ok) {
        const checkData = await checkRes.json();
        if (checkData.phone_verified) {
          analytics.bookingGuestInfoCompleted();
          next();
          return;
        }
      }

      // Step 2: new/unverified guest → trigger SMS OTP
      const res = await fetch("/api/verify/phone/send", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ phone: guestInfo.phone }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to send code");
      setOtpStage("code");
      setResendCooldown(RESEND_COOLDOWN_SECONDS);
      if (data.dev_mode) toast.info("Dev mode: enter 000000 as the code");
    } catch (err) {
      setOtpError((err as Error).message);
      setOtpStage("idle");
    }
  };

  const skipOtp = () => {
    analytics.bookingGuestInfoCompleted();
    next();
  };

  const checkOtp = async () => {
    setOtpError(null);
    setOtpStage("checking");
    try {
      const res = await fetch("/api/verify/phone/check", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ phone: guestInfo.phone, code: otpCode, email: guestInfo.email }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Invalid code");
      setOtpStage("verified");
      analytics.bookingGuestInfoCompleted();
      next();
    } catch (err) {
      setOtpError((err as Error).message);
      setOtpStage("code");
    }
  };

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
              placeholder="e.g. Maria Rossi"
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
              placeholder="your@email.com"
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
                <SelectValue placeholder="Select…" />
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
              I&apos;d like to receive special offers and news from {propertyName || "this property"}. You can unsubscribe anytime.
            </span>
          </label>
        </div>
      )}

      {/* OTP code entry */}
      {otpStage === "code" || otpStage === "checking" ? (
        <div className="border-t border-border px-6 py-4 bg-muted/30 space-y-2">
          <div className="flex items-center gap-2">
            <ShieldCheck size={14} className="text-primary shrink-0" />
            <p className="text-sm text-foreground font-medium">
              Enter the 6-digit code we sent to {guestInfo.phone}
            </p>
          </div>
          <div className="flex gap-2">
            <Input
              autoFocus
              type="text"
              inputMode="numeric"
              pattern="[0-9]*"
              maxLength={6}
              autoComplete="one-time-code"
              name="one-time-code"
              value={otpCode}
              onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, ""))}
              placeholder="000000"
              aria-label="6-digit verification code"
              className="h-11 rounded-xl text-center font-mono text-lg tracking-widest"
            />
            <Button
              onClick={checkOtp}
              disabled={otpStage === "checking" || otpCode.length < 4}
              className="rounded-xl"
            >
              {otpStage === "checking" ? <Loader2 size={14} className="animate-spin" /> : "Verify"}
            </Button>
          </div>
          {otpError && <p className="text-xs text-destructive">{otpError}</p>}
          <div className="flex items-center justify-between gap-4 pt-1">
            <button
              type="button"
              onClick={sendOtp}
              disabled={resendCooldown > 0 || otpStage === "checking"}
              className="text-xs text-muted-foreground hover:text-foreground underline disabled:opacity-50 disabled:no-underline disabled:cursor-not-allowed"
            >
              {resendCooldown > 0 ? `Resend in ${resendCooldown}s` : "Resend code"}
            </button>
            <button
              type="button"
              onClick={skipOtp}
              className="text-xs text-muted-foreground hover:text-foreground underline"
            >
              {tt("widget.common.skip")}
            </button>
          </div>
        </div>
      ) : null}

      {/* Bottom bar */}
      {otpStage !== "code" && otpStage !== "checking" && (
        <div className="border-t border-border px-6 py-4 bg-card space-y-2">
          <Button
            disabled={!isValid || otpStage === "sending"}
            onClick={() => {
              // Free plan: skip OTP entirely and go straight to Review
              if (!phoneVerificationRequired) {
                analytics.bookingGuestInfoCompleted();
                next();
                return;
              }
              sendOtp();
            }}
            className="w-full rounded-xl py-3.5 h-auto"
          >
            {otpStage === "sending" ? (
              <><Loader2 size={14} className="animate-spin mr-1.5" /> Checking…</>
            ) : phoneVerificationRequired ? (
              "Continue — verify phone"
            ) : (
              "Review Booking"
            )}
          </Button>
          {otpError && <p className="text-xs text-destructive">{otpError}</p>}
          {phoneVerificationRequired && otpStage === "idle" && isValid && (
            <button
              type="button"
              onClick={skipOtp}
              className="w-full text-center text-xs text-muted-foreground hover:text-foreground underline"
            >
              {tt("widget.guestInfo.skipPhoneVerify")}
            </button>
          )}
        </div>
      )}
    </div>
  );
}
