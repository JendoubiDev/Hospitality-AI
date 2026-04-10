"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { signIn } from "@/lib/actions/auth";
import Link from "next/link";
import { useI18n } from "@/lib/i18n/context";
import { Sparkles } from "lucide-react";
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
  CardFooter,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { AlertCircle } from "lucide-react";

export default function LoginPage() {
  const { t } = useI18n();
  const router = useRouter();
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

  return (
    <div className="flex min-h-screen flex-col items-center justify-center p-4 bg-muted">
      <Card className="w-full max-w-sm">
        <CardHeader className="text-center">
          <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-primary/10 text-2xl font-bold text-primary">
            CS
          </div>
          <CardTitle className="text-2xl">{t("login.welcome")}</CardTitle>
          <CardDescription>
            {t("login.subtitle")}
          </CardDescription>
        </CardHeader>

        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="email">{t("login.email")}</Label>
              <Input
                id="email"
                type="email"
                name="email"
                placeholder="manager@casagalati.com"
                required
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <div className="flex items-center justify-between">
                <Label htmlFor="password">{t("login.password")}</Label>
                <Link
                  href="/manager/forgot-password"
                  className="text-sm text-primary hover:underline"
                >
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
        </CardContent>

        <CardFooter className="justify-center">
          <p className="text-sm text-muted-foreground">
            {t("login.noAccount")}{" "}
            <Link
              href="/onboarding"
              className="font-medium text-primary hover:underline"
            >
              {t("login.signUp")}
            </Link>
          </p>
        </CardFooter>
      </Card>

      <Card className="mt-4 w-full max-w-sm border-primary/20 bg-primary/5">
        <CardContent className="p-5 space-y-3">
          <div className="flex items-center gap-2">
            <Sparkles size={16} className="text-primary" />
            <p className="text-sm font-semibold text-foreground">Try the demo</p>
          </div>
          <p className="text-sm text-muted-foreground">
            Get your own sandbox with sample data — no signup needed.
          </p>
          <Button
            variant="outline"
            className="w-full"
            disabled={demoLoading}
            onClick={async () => {
              setDemoLoading(true);
              setError(null);
              try {
                const res = await fetch("/api/demo/create", { method: "POST" });
                const data = await res.json();
                if (!res.ok) throw new Error(data.error);

                // Auto-login with demo credentials
                const formData = new FormData();
                formData.set("email", data.email);
                formData.set("password", data.password);
                const result = await signIn(formData);
                if (result?.error) throw new Error(result.error);
              } catch (err) {
                setError(err instanceof Error ? err.message : "Demo creation failed");
                setDemoLoading(false);
              }
            }}
          >
            {demoLoading ? "Creating your demo..." : "Start demo →"}
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
