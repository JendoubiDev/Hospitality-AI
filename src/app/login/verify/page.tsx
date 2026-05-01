"use client";

import { Suspense, useEffect, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { InputOTP, InputOTPGroup, InputOTPSlot } from "@/components/ui/input-otp";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { LogoFull } from "@/components/Logo";
import { AlertCircle } from "lucide-react";
import { sendOtp, verifyOtp } from "@/lib/api/auth";

const RESEND_COOLDOWN_SECONDS = 30;

function VerifyContent() {
  const router = useRouter();
  const params = useSearchParams();
  const email = params.get("email")?.trim().toLowerCase() ?? "";
  const fullName = params.get("fullName") ?? undefined;
  const isNewFromQuery = params.get("new") === "1";

  const [code, setCode] = useState("");
  const [verifying, setVerifying] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [resending, setResending] = useState(false);
  const [resendCooldown, setResendCooldown] = useState(0);
  const submittedRef = useRef<string | null>(null);

  // Bounce back to step 1 if the user landed here without the email context.
  useEffect(() => {
    if (!email) router.replace("/login");
  }, [email, router]);

  // Count down the resend cooldown.
  useEffect(() => {
    if (resendCooldown <= 0) return;
    const id = setTimeout(() => setResendCooldown((s) => s - 1), 1000);
    return () => clearTimeout(id);
  }, [resendCooldown]);

  // Auto-submit the moment we hit 6 digits. Guard against double-submit on
  // React strict-mode double-render by comparing against the last submitted
  // code.
  useEffect(() => {
    if (code.length !== 6 || verifying) return;
    if (submittedRef.current === code) return;
    submittedRef.current = code;
    void handleVerify(code);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [code]);

  const handleVerify = async (submitted: string) => {
    setVerifying(true);
    setError(null);
    try {
      const res = await verifyOtp({ email, code: submitted, fullName });
      if (!res.success) {
        setError("Couldn't verify the code. Please try again.");
        setCode("");
        submittedRef.current = null;
        setVerifying(false);
        return;
      }
      // Hard navigation so auth cookies from the future real endpoint are
      // picked up on the next request (matches the pattern used in demo login).
      // Always land on /manager/home and let middleware decide /setup vs
      // dashboard based on owner_user_id + team_members membership.
      // (`isNewUser` from app_metadata.welcomed_at is unreliable for users
      //  created via auth.admin.createUser, e.g. team-invited collaborators.)
      window.location.href = "/manager/home";
    } catch (err) {
      setError(err instanceof Error ? err.message : "Invalid or expired code");
      setCode("");
      submittedRef.current = null;
      setVerifying(false);
    }
  };

  const handleResend = async () => {
    if (resendCooldown > 0) return;
    setResending(true);
    setError(null);
    try {
      const res = await sendOtp({ email, fullName });
      if (!res.success || !res.otpSent) {
        setError(
          res.reason === "rate_limited"
            ? "Too many requests. Please wait a few minutes and try again."
            : "Couldn't send a new code."
        );
      } else {
        setResendCooldown(RESEND_COOLDOWN_SECONDS);
      }
    } catch {
      setError("Couldn't send a new code. Please try again.");
    } finally {
      setResending(false);
    }
  };

  const headerTitle = isNewFromQuery ? "Confirm your email" : "Enter your code";
  const headerHint = isNewFromQuery
    ? "We sent a 6-digit code to activate your account."
    : "We sent a 6-digit code to sign you in.";

  if (!email) return null;

  return (
    <div className="min-h-screen flex items-center justify-center p-6 bg-background">
      <div className="w-full max-w-[380px] space-y-8">
        <div className="flex justify-center">
          <LogoFull />
        </div>

        <div className="text-center space-y-1">
          <h1 className="text-2xl font-bold text-foreground">{headerTitle}</h1>
          <p className="text-sm text-muted-foreground">{headerHint}</p>
          <p className="text-sm font-medium text-foreground mt-2">{email}</p>
        </div>

        <div className="space-y-4">
          <div className="flex justify-center">
            <InputOTP
              maxLength={6}
              value={code}
              onChange={(v) => setCode(v.replace(/\D/g, "").slice(0, 6))}
              disabled={verifying}
              autoFocus
              aria-label="6-digit verification code"
              inputMode="numeric"
              autoComplete="one-time-code"
            >
              <InputOTPGroup layout="separated">
                {[0, 1, 2, 3, 4, 5].map((i) => (
                  <InputOTPSlot key={i} index={i} size="lg" layout="separated" />
                ))}
              </InputOTPGroup>
            </InputOTP>
          </div>

          {error && (
            <Alert variant="destructive">
              <AlertCircle className="h-4 w-4" />
              <div>
                <AlertTitle>Couldn&apos;t verify</AlertTitle>
                <AlertDescription>{error}</AlertDescription>
              </div>
            </Alert>
          )}

          {verifying && (
            <p className="text-center text-sm text-muted-foreground">Verifying…</p>
          )}
        </div>

        <div className="text-center space-y-2">
          <p className="text-sm text-muted-foreground">
            Didn&apos;t get the code?{" "}
            <button
              type="button"
              onClick={handleResend}
              disabled={resending || resendCooldown > 0}
              className="text-primary font-medium hover:underline disabled:opacity-50 disabled:no-underline disabled:cursor-not-allowed"
            >
              {resendCooldown > 0 ? `Resend in ${resendCooldown}s` : resending ? "Sending…" : "Resend code"}
            </button>
          </p>
          <button
            type="button"
            onClick={() => router.push("/login")}
            className="text-xs text-muted-foreground hover:text-foreground"
          >
            ← Use a different email
          </button>
        </div>
      </div>
    </div>
  );
}

export default function VerifyPage() {
  return (
    <Suspense>
      <VerifyContent />
    </Suspense>
  );
}
