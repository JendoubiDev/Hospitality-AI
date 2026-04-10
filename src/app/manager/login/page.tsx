"use client";

import { useState } from "react";
import { signIn } from "@/lib/actions/auth";
import Link from "next/link";
import { useI18n } from "@/lib/i18n/context";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { Card, CardContent } from "@/components/ui/card";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { AlertCircle, Sparkles, Key } from "lucide-react";

const HERO_IMAGE = "https://images.unsplash.com/photo-1566073771259-6a8506099945?w=1200&q=80&auto=format&fit=crop";

export default function LoginPage() {
  const { t } = useI18n();
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [demoLoading, setDemoLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    const formData = new FormData(e.currentTarget);
    const result = await signIn(formData);

    if (result?.error) {
      setError(result.error);
      setLoading(false);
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
      <div className="flex items-center justify-center p-6 lg:p-12">
        <div className="w-full max-w-[380px] space-y-8">
          {/* Logo */}
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary text-sm font-bold text-primary-foreground">
              <Key size={18} />
            </div>
            <div>
              <div className="text-lg font-bold text-foreground tracking-tight">KeyStay</div>
              <div className="text-xs text-muted-foreground">Booking Management</div>
            </div>
          </div>

          {/* Heading */}
          <div>
            <h1 className="text-2xl font-bold text-foreground">{t("login.welcome")}</h1>
            <p className="text-sm text-muted-foreground mt-1">{t("login.subtitle")}</p>
          </div>

          {/* Form */}
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="email">{t("login.email")}</Label>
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
                <Label htmlFor="password">{t("login.password")}</Label>
                <Link href="/manager/forgot-password" className="text-sm text-primary hover:underline">
                  {t("login.forgotPassword")}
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
                <AlertTitle>{t("login.failed")}</AlertTitle>
                <AlertDescription>{error}</AlertDescription>
              </Alert>
            )}

            <Button type="submit" disabled={loading} className="w-full">
              {loading ? t("login.signingIn") : t("login.signIn")}
            </Button>
          </form>

          <div className="relative">
            <div className="absolute inset-0 flex items-center"><Separator /></div>
            <div className="relative flex justify-center text-xs uppercase">
              <span className="bg-background px-2 text-muted-foreground">or</span>
            </div>
          </div>

          {/* Demo button */}
          <Button
            variant="outline"
            className="w-full"
            disabled={demoLoading}
            onClick={handleDemo}
          >
            <Sparkles size={16} />
            {demoLoading ? "Creating your demo..." : "Try the demo — no signup needed"}
          </Button>

          {/* Sign up link */}
          <p className="text-center text-sm text-muted-foreground">
            {t("login.noAccount")}{" "}
            <Link href="/onboarding" className="text-primary hover:underline font-medium">
              {t("login.signUp")}
            </Link>
          </p>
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
              &ldquo;KeyStay replaced our spreadsheets, WhatsApp chaos, and Lodgify subscription — all in one afternoon.&rdquo;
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
