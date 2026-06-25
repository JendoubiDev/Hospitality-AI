"use client";

import { Suspense, useState } from "react";
import { useRouter } from "next/navigation";
import Image from "next/image";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { LogoFull } from "@/components/Logo";
import { AlertCircle } from "lucide-react";
import { checkEmail, sendOtp } from "@/lib/api/auth";
import { useI18n } from "@/lib/i18n/context";

const HERO_IMAGE = "/images/login-bg.jpg";

function GoogleIcon({ size = 20 }: { size?: number }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} aria-hidden="true">
      <path fill="#4285F4" d="M21.6 12.227c0-.709-.064-1.39-.182-2.045H12v3.868h5.382a4.6 4.6 0 0 1-1.995 3.018v2.51h3.232c1.891-1.742 2.981-4.305 2.981-7.351z"/>
      <path fill="#34A853" d="M12 22c2.7 0 4.964-.895 6.618-2.423l-3.232-2.509c-.895.6-2.04.955-3.386.955-2.605 0-4.81-1.76-5.596-4.123H3.064v2.59A9.996 9.996 0 0 0 12 22z"/>
      <path fill="#FBBC05" d="M6.404 13.9A6.007 6.007 0 0 1 6.09 12c0-.66.114-1.3.314-1.9V7.51H3.064A9.996 9.996 0 0 0 2 12c0 1.614.386 3.14 1.064 4.49L6.404 13.9z"/>
      <path fill="#EA4335" d="M12 5.977c1.468 0 2.786.505 3.823 1.496l2.868-2.868C16.959 2.99 14.695 2 12 2A9.996 9.996 0 0 0 3.064 7.51L6.404 10.1C7.191 7.736 9.395 5.977 12 5.977z"/>
    </svg>
  );
}

function LoginContent() {
  const router = useRouter();
  const { locale } = useI18n();
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleContinue = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = email.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) {
      setError("Please enter a valid email address");
      return;
    }
    setError(null);
    setLoading(true);

    try {
      const result = await checkEmail(trimmed);

      // Google-linked account — don't send OTP, redirect to OAuth.
      if (result.exists && result.authMethod === "google") {
        setError(
          "This account uses Google. Click Continue with Google below to sign in."
        );
        setLoading(false);
        return;
      }

      // New user → collect full name on next screen, then send OTP.
      if (!result.exists) {
        router.push(`/login/name?email=${encodeURIComponent(trimmed)}`);
        return;
      }

      // Returning OTP user → send code and go to verify.
      const otp = await sendOtp({ email: trimmed, locale });
      if (!otp.success || !otp.otpSent) {
        setError(
          otp.reason === "rate_limited"
            ? "Too many requests. Please try again in a few minutes."
            : "Couldn't send the verification code. Please try again."
        );
        setLoading(false);
        return;
      }

      router.push(`/login/verify?email=${encodeURIComponent(trimmed)}`);
    } catch {
      setError("Something went wrong. Please try again.");
      setLoading(false);
    }
  };

  const handleGoogle = () => {
    // /api/auth/google/start owns the PKCE exchange + redirect to Google.
    // Forward any ?redirect= param so the post-auth landing page matches
    // wherever the user came from (e.g. a deep-link into /manager/*).
    const redirect = new URLSearchParams(window.location.search).get("redirect") ?? "";
    const url = redirect
      ? `/api/auth/google/start?redirect=${encodeURIComponent(redirect)}`
      : "/api/auth/google/start";
    window.location.href = url;
  };

  return (
    <div className="min-h-screen grid lg:grid-cols-2">
      {/* Left: minimal form */}
      <div className="flex items-center justify-center p-6 lg:p-12 bg-background">
        <div className="w-full max-w-[380px] space-y-8">
          <div className="flex justify-center">
            <LogoFull />
          </div>

          <h1 className="text-center text-2xl font-bold text-foreground">
            Sign in or create an account
          </h1>

          <form onSubmit={handleContinue} className="space-y-4">
            <Input
              type="email"
              name="email"
              placeholder="Email address"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              autoComplete="email"
              autoFocus
              required
            />

            {error && (
              <Alert variant="destructive">
                <AlertCircle className="h-4 w-4" />
                <div>
                  <AlertTitle>Can&apos;t continue</AlertTitle>
                  <AlertDescription>{error}</AlertDescription>
                </div>
              </Alert>
            )}

            <Button type="submit" disabled={loading} className="w-full">
              {loading ? "Continuing..." : "Continue"}
            </Button>
          </form>

          <div className="relative">
            <div className="absolute inset-0 flex items-center"><Separator /></div>
            <div className="relative flex justify-center text-xs uppercase">
              <span className="bg-background px-2 text-muted-foreground">or</span>
            </div>
          </div>

          <div className="flex justify-center">
            <Button
              variant="outline"
              size="icon"
              onClick={handleGoogle}
              aria-label="Continue with Google"
              className="h-12 w-12"
            >
              <GoogleIcon />
            </Button>
          </div>
        </div>
      </div>

      {/* Right: hero image */}
      <div className="hidden lg:block relative">
        <Image
          src={HERO_IMAGE}
          alt="Tuscan boutique hotel"
          fill
          priority
          className="object-cover"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-black/20 to-transparent" />
        <div className="absolute bottom-0 left-0 right-0 p-12">
          <blockquote className="space-y-3">
            <p className="text-lg text-white/90 leading-relaxed font-medium">
              &ldquo;Bedly replaced our spreadsheets, WhatsApp chaos, and Lodgify subscription — all in one afternoon.&rdquo;
            </p>
            <footer className="text-sm text-white/70">
              — Maria Rossi, Casa dei Fiori · Toscana
            </footer>
          </blockquote>
        </div>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense>
      <LoginContent />
    </Suspense>
  );
}
