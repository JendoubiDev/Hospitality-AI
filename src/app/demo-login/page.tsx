"use client";

import { useEffect, useRef, useState } from "react";
import { Input } from "@/components/ui/input";
import {
  InputOTP,
  InputOTPGroup,
  InputOTPSlot,
} from "@/components/ui/input-otp";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { LogoFull } from "@/components/Logo";
import { AlertCircle } from "lucide-react";

export default function DemoLoginPage() {
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [verifying, setVerifying] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const submittedRef = useRef<string | null>(null);

  // Auto-submit at 6 digits, mirroring /login/verify UX.
  useEffect(() => {
    if (code.length !== 6 || verifying) return;
    if (!email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setError("Inserisci una email valida prima del codice.");
      return;
    }
    const key = `${email}:${code}`;
    if (submittedRef.current === key) return;
    submittedRef.current = key;
    void handleSubmit();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [code]);

  async function handleSubmit() {
    setVerifying(true);
    setError(null);
    try {
      const res = await fetch("/api/auth/demo-login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim().toLowerCase(), code }),
      });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        setError(body?.error || "Login failed");
        setCode("");
        submittedRef.current = null;
        setVerifying(false);
        return;
      }
      // Hard nav so the new sb-* session cookies are picked up.
      window.location.href = "/manager/home";
    } catch {
      setError("Network error. Please try again.");
      setCode("");
      submittedRef.current = null;
      setVerifying(false);
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center p-6 bg-background">
      <div className="w-full max-w-[380px] space-y-8">
        <div className="flex justify-center">
          <LogoFull />
        </div>

        <div className="text-center space-y-1">
          <h1 className="text-2xl font-bold text-foreground">Demo access</h1>
          <p className="text-sm text-muted-foreground">
            Enter the email and 6-digit code provided to you.
          </p>
        </div>

        <div className="space-y-4">
          <Input
            type="email"
            placeholder="email@example.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            disabled={verifying}
            autoComplete="email"
            inputMode="email"
          />

          <div className="flex justify-center">
            <InputOTP
              maxLength={6}
              value={code}
              onChange={(v) => setCode(v.replace(/\D/g, "").slice(0, 6))}
              disabled={verifying}
              aria-label="6-digit demo access code"
              inputMode="numeric"
              autoComplete="one-time-code"
            >
              <InputOTPGroup layout="separated">
                {[0, 1, 2, 3, 4, 5].map((i) => (
                  <InputOTPSlot
                    key={i}
                    index={i}
                    size="lg"
                    layout="separated"
                  />
                ))}
              </InputOTPGroup>
            </InputOTP>
          </div>

          {error && (
            <Alert variant="destructive">
              <AlertCircle className="h-4 w-4" />
              <div>
                <AlertTitle>Couldn&apos;t sign in</AlertTitle>
                <AlertDescription>{error}</AlertDescription>
              </div>
            </Alert>
          )}

          {verifying && (
            <p className="text-center text-sm text-muted-foreground">
              Signing you in…
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
