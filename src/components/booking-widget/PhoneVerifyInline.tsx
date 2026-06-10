"use client";

import { useEffect, useRef, useState } from "react";
import { ShieldCheck, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { t, type Locale } from "@/lib/i18n/translations";

const RESEND_COOLDOWN_SECONDS = 30;

type Props = {
  phone: string;
  email: string;
  /** Guest's name — sent to /check so a first-time guest's row can be
   *  INSERTed with the NOT NULL name column populated. */
  name?: string;
  locale: Locale;
  /** Verification confirmed (or guest already verified from a past booking). */
  onVerified: () => void;
  /** Twilio is down/unconfigured (send returned 503) — caller falls back to
   *  the email-verification path instead of blocking the booking. */
  onUnavailable: () => void;
};

/**
 * Inline phone-OTP block for the booking widget. Extracted from GuestInfoStep
 * (UX wins preserved: resend cooldown, SMS autofill, returning-guest skip).
 * Mounted by ReviewStep only when the guest picks an unpaid payment option —
 * pay-now relies on Stripe SCA instead (see spec
 * 2026-06-06-conditional-phone-otp-design.md).
 */
export default function PhoneVerifyInline({
  phone,
  email,
  name,
  locale,
  onVerified,
  onUnavailable,
}: Props) {
  const [stage, setStage] = useState<
    "checking-existing" | "idle" | "sending" | "code" | "verifying"
  >("checking-existing");
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [resendCooldown, setResendCooldown] = useState(0);

  const tt = (key: Parameters<typeof t>[0]) => t(key, locale);

  // Callback refs — keep async work calling the latest prop values.
  const onVerifiedRef = useRef(onVerified);
  const onUnavailableRef = useRef(onUnavailable);
  useEffect(() => {
    onVerifiedRef.current = onVerified;
    onUnavailableRef.current = onUnavailable;
  });

  // Returning-guest short-circuit: already phone-verified → zero friction.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        // Pass the current phone (#313): the short-circuit must only fire when
        // THIS number was the one verified before — a returning guest with a
        // new number still has to verify it.
        const res = await fetch(
          `/api/guests/check-verification?email=${encodeURIComponent(email)}&phone=${encodeURIComponent(phone)}`
        );
        if (!cancelled && res.ok) {
          const data = await res.json();
          if (data.phone_verified) {
            onVerifiedRef.current();
            return;
          }
        }
      } catch {
        // network error → fall through to manual flow
      }
      if (!cancelled) setStage("idle");
    })();
    return () => {
      cancelled = true;
    };
  }, [email, phone]);

  useEffect(() => {
    if (resendCooldown <= 0) return;
    const id = setTimeout(() => setResendCooldown((s) => s - 1), 1000);
    return () => clearTimeout(id);
  }, [resendCooldown]);

  const sendCode = async () => {
    setCode("");
    setError(null);
    setStage("sending");
    try {
      const res = await fetch("/api/verify/phone/send", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ phone }),
      });
      const data = await res.json();
      if (res.status === 503) {
        // Twilio down in production — never block the funnel for an SMS
        // outage; the server falls back to email verification.
        setStage("idle");
        onUnavailableRef.current();
        return;
      }
      if (!res.ok) throw new Error(data.error || "Failed to send code");
      setStage("code");
      setResendCooldown(RESEND_COOLDOWN_SECONDS);
      if (data.dev_mode) toast.info("Dev mode: enter 000000 as the code");
    } catch (err) {
      setError((err as Error).message);
      setStage("idle");
    }
  };

  const checkCode = async () => {
    setError(null);
    setStage("verifying");
    try {
      const res = await fetch("/api/verify/phone/check", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ phone, code, email, name }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Invalid code");
      onVerifiedRef.current();
    } catch (err) {
      setError((err as Error).message);
      setStage("code");
    }
  };

  if (stage === "checking-existing") {
    return (
      <div className="flex items-center gap-2 rounded-xl bg-muted/30 px-4 py-3 text-sm text-muted-foreground">
        <Loader2 size={14} className="animate-spin shrink-0" />
        {tt("widget.review.verifyPhone.title")}
      </div>
    );
  }

  return (
    <div className="rounded-xl bg-muted/30 px-4 py-3 space-y-2">
      <div className="flex items-center gap-2">
        <ShieldCheck size={14} className="text-primary shrink-0" />
        <p className="text-sm text-foreground font-medium">
          {stage === "code" || stage === "verifying"
            ? tt("widget.review.verifyPhone.sent").replace("{phone}", phone)
            : tt("widget.review.verifyPhone.title")}
        </p>
      </div>

      {(stage === "idle" || stage === "sending") && (
        <>
          <p className="text-xs text-muted-foreground">
            {tt("widget.review.verifyPhone.body")}
          </p>
          <Button
            onClick={sendCode}
            disabled={stage === "sending"}
            className="rounded-xl"
            size="sm"
          >
            {stage === "sending" ? (
              <Loader2 size={14} className="animate-spin" />
            ) : (
              tt("widget.review.verifyPhone.send")
            )}
          </Button>
        </>
      )}

      {(stage === "code" || stage === "verifying") && (
        <>
          <div className="flex gap-2">
            <Input
              autoFocus
              type="text"
              inputMode="numeric"
              pattern="[0-9]*"
              maxLength={6}
              autoComplete="one-time-code"
              name="one-time-code"
              value={code}
              onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
              placeholder="000000"
              aria-label="6-digit verification code"
              className="h-11 rounded-xl text-center font-mono text-lg tracking-widest"
            />
            <Button
              onClick={checkCode}
              disabled={stage === "verifying" || code.length < 4}
              className="rounded-xl"
            >
              {stage === "verifying" ? (
                <Loader2 size={14} className="animate-spin" />
              ) : (
                tt("widget.review.verifyPhone.verify")
              )}
            </Button>
          </div>
          <button
            type="button"
            onClick={sendCode}
            disabled={resendCooldown > 0 || stage === "verifying"}
            className="text-xs text-muted-foreground hover:text-foreground underline disabled:opacity-50 disabled:no-underline disabled:cursor-not-allowed"
          >
            {resendCooldown > 0
              ? tt("widget.review.verifyPhone.resendIn").replace(
                  "{s}",
                  String(resendCooldown)
                )
              : tt("widget.review.verifyPhone.resend")}
          </button>
        </>
      )}

      {error && <p className="text-xs text-destructive">{error}</p>}
    </div>
  );
}
