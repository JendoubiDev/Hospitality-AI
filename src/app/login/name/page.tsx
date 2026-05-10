"use client";

import { Suspense, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { Button } from "@/components/ui/button";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { LogoFull } from "@/components/Logo";
import { AlertCircle } from "lucide-react";
import { sendOtp } from "@/lib/api/auth";
import { useI18n } from "@/lib/i18n/context";

function NameContent() {
  const router = useRouter();
  const params = useSearchParams();
  const { locale } = useI18n();
  const email = params.get("email")?.trim().toLowerCase() ?? "";

  const [fullName, setFullName] = useState("");
  const [marketingConsent, setMarketingConsent] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // No email in the URL → the user jumped here directly. Send them back.
  if (!email) {
    if (typeof window !== "undefined") {
      router.replace("/login");
    }
    return null;
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const name = fullName.trim();
    if (name.length < 1) {
      setError("Please enter your full name");
      return;
    }
    setError(null);
    setLoading(true);

    try {
      const res = await sendOtp({ email, fullName: name, marketingConsent, locale });
      if (!res.success || !res.otpSent) {
        setError(
          res.reason === "rate_limited"
            ? "Too many requests. Please try again in a few minutes."
            : "Couldn't send the verification code. Please try again."
        );
        setLoading(false);
        return;
      }

      const q = new URLSearchParams({
        email,
        fullName: name,
        new: "1",
      });
      router.push(`/login/verify?${q.toString()}`);
    } catch {
      setError("Something went wrong. Please try again.");
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-6 bg-background">
      <div className="w-full max-w-[380px] space-y-8">
        <div className="flex justify-center">
          <LogoFull />
        </div>

        <div className="text-center space-y-1">
          <h1 className="text-2xl font-bold text-foreground">Create your account</h1>
          <p className="text-sm text-muted-foreground">{email}</p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="full-name">Full name</Label>
            <Input
              id="full-name"
              type="text"
              placeholder="Your full name"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              autoComplete="name"
              autoFocus
              required
            />
          </div>

          <div className="flex items-start gap-2.5">
            <Checkbox
              id="marketing-consent"
              checked={marketingConsent}
              onCheckedChange={(v) => setMarketingConsent(v === true)}
            />
            <Label htmlFor="marketing-consent" className="text-sm font-normal leading-snug cursor-pointer">
              Send me Bedly news and offers
            </Label>
          </div>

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
            {loading ? "Creating..." : "Create account"}
          </Button>
        </form>

        <p className="text-center text-xs text-muted-foreground leading-relaxed">
          By clicking Create account you accept our{" "}
          <Link href="/terms" className="text-primary hover:underline">Terms</Link>{" "}
          and{" "}
          <Link href="/privacy" className="text-primary hover:underline">Privacy Policy</Link>.
        </p>
      </div>
    </div>
  );
}

export default function NamePage() {
  return (
    <Suspense>
      <NameContent />
    </Suspense>
  );
}
