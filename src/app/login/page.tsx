"use client";

import { useState, useEffect } from "react";
import { useSearchParams } from "next/navigation";
import { Suspense } from "react";
import { signIn, verifyMfa } from "@/lib/actions/auth";
import Link from "next/link";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { LogoFull } from "@/components/Logo";
import { AlertCircle, Sparkles, ShieldCheck } from "lucide-react";

const HERO_IMAGE = "/images/login-bg.jpg";

function LoginContent() {
  const searchParams = useSearchParams();
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [demoLoading, setDemoLoading] = useState(false);

  // Auto-login for demo redirect
  useEffect(() => {
    const demoEmail = searchParams.get("demo_email");
    const demoPassword = searchParams.get("demo_password");
    if (demoEmail && demoPassword) {
      setDemoLoading(true);
      const formData = new FormData();
      formData.set("email", demoEmail);
      formData.set("password", demoPassword);
      signIn(formData).then((result) => {
        if (result?.error) {
          setError(result.error);
          setDemoLoading(false);
        }
      });
    }
  }, [searchParams]);

  // MFA state
  const [mfaRequired, setMfaRequired] = useState(false);
  const [mfaFactorId, setMfaFactorId] = useState<string | null>(null);
  const [mfaCode, setMfaCode] = useState("");
  const [mfaLoading, setMfaLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    const formData = new FormData(e.currentTarget);
    const result = await signIn(formData);

    if (result?.mfaRequired) {
      setMfaRequired(true);
      setMfaFactorId(result.factorId);
      setLoading(false);
      return;
    }

    if (result?.error) {
      setError(result.error);
      setLoading(false);
    }
  };

  const handleMfaVerify = async () => {
    if (mfaCode.length !== 6 || !mfaFactorId) return;
    setMfaLoading(true);
    setError(null);

    const result = await verifyMfa(mfaFactorId, mfaCode);
    if (result?.error) {
      setError(result.error);
      setMfaLoading(false);
    }
  };

  const handleDemo = async () => {
    setDemoLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/demo/create", { method: "POST" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);

      const formData = new FormData();
      formData.set("email", data.email);
      formData.set("password", data.password);
      const result = await signIn(formData);
      if (result?.error) throw new Error(result.error);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Demo creation failed");
      setDemoLoading(false);
    }
  };

  return (
    <div className="min-h-screen grid lg:grid-cols-2">
      {/* Left: Form */}
      <div className="flex items-center justify-center p-6 lg:p-12 bg-background">
        <div className="w-full max-w-[380px] space-y-8">
          <LogoFull />

          {mfaRequired ? (
            /* MFA verification step */
            <>
              <div>
                <div className="flex items-center gap-2 mb-2">
                  <ShieldCheck size={20} className="text-primary" />
                  <h1 className="text-2xl font-bold text-foreground">Two-factor authentication</h1>
                </div>
                <p className="text-sm text-muted-foreground">
                  Enter the 6-digit code from your authenticator app.
                </p>
              </div>

              <div className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="mfa-code">Verification code</Label>
                  <Input
                    id="mfa-code"
                    value={mfaCode}
                    onChange={(e) => setMfaCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
                    placeholder="000000"
                    maxLength={6}
                    className="font-mono text-center text-lg tracking-widest"
                    autoFocus
                  />
                </div>

                {error && (
                  <Alert variant="destructive">
                    <AlertCircle className="h-4 w-4" />
                    <AlertTitle>Verification failed</AlertTitle>
                    <AlertDescription>{error}</AlertDescription>
                  </Alert>
                )}

                <Button
                  onClick={handleMfaVerify}
                  disabled={mfaCode.length !== 6 || mfaLoading}
                  className="w-full"
                >
                  {mfaLoading ? "Verifying..." : "Verify"}
                </Button>

                <Button
                  variant="ghost"
                  className="w-full"
                  onClick={() => {
                    setMfaRequired(false);
                    setMfaCode("");
                    setError(null);
                  }}
                >
                  Back to login
                </Button>
              </div>
            </>
          ) : (
            /* Normal login form */
            <>
              <div>
                <h1 className="text-2xl font-bold text-foreground">Welcome back</h1>
                <p className="text-sm text-muted-foreground mt-1">Sign in to your dashboard</p>
              </div>

              <form onSubmit={handleSubmit} className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="email">Email</Label>
                  <Input
                    id="email"
                    type="email"
                    name="email"
                    placeholder="manager@casagalati.com"
                    required
                  />
                </div>

                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <Label htmlFor="password">Password</Label>
                    <Link href="/forgot-password" className="text-sm text-primary hover:underline">
                      Forgot password?
                    </Link>
                  </div>
                  <Input
                    id="password"
                    type="password"
                    name="password"
                    placeholder="••••••••"
                    required
                  />
                </div>

                {error && (
                  <Alert variant="destructive">
                    <AlertCircle className="h-4 w-4" />
                    <AlertTitle>Login failed</AlertTitle>
                    <AlertDescription>{error}</AlertDescription>
                  </Alert>
                )}

                <Button type="submit" disabled={loading} className="w-full">
                  {loading ? "Signing in..." : "Sign In"}
                </Button>
              </form>

              <div className="relative">
                <div className="absolute inset-0 flex items-center"><Separator /></div>
                <div className="relative flex justify-center text-xs uppercase">
                  <span className="bg-background px-2 text-muted-foreground">or</span>
                </div>
              </div>

              <Button
                variant="outline"
                className="w-full"
                disabled={demoLoading}
                onClick={handleDemo}
              >
                <Sparkles size={16} />
                {demoLoading ? "Creating your demo..." : "Try the demo — no signup needed"}
              </Button>

              <p className="text-center text-sm text-muted-foreground">
                Don&apos;t have an account?{" "}
                <Link href="/signup" className="text-primary hover:underline font-medium">
                  Sign up free
                </Link>
              </p>
            </>
          )}
        </div>
      </div>

      {/* Right: Image */}
      <div className="hidden lg:block relative">
        <img
          src={HERO_IMAGE}
          alt="Tuscan boutique hotel"
          className="absolute inset-0 w-full h-full object-cover"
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
