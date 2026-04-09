"use client";

import { useState } from "react";
import { signIn } from "@/lib/actions/auth";
import Link from "next/link";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";

export default function LoginPage() {
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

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
    <div className="flex min-h-screen items-center justify-center p-4 bg-background">
      <Card className="w-full max-w-sm">
        <CardHeader className="text-center">
          <div className="mx-auto mb-4 h-16 w-16 rounded-2xl bg-primary/10 flex items-center justify-center text-2xl font-bold text-primary">
            CS
          </div>
          <CardTitle className="text-2xl">Casa Galati</CardTitle>
          <CardDescription>Sign in to your dashboard</CardDescription>
        </CardHeader>

        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="email">Email</Label>
              <Input
                id="email"
                type="email"
                name="email"
                placeholder="manager@casagalati.com"
                required
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="password">Password</Label>
              <Input
                id="password"
                type="password"
                name="password"
                placeholder="••••••••"
                required
              />
            </div>

            {error && (
              <div className="rounded-xl bg-destructive/10 px-4 py-3 text-base text-destructive">
                {error}
              </div>
            )}

            <Button type="submit" disabled={loading} className="w-full">
              {loading ? "Signing in..." : "Sign In"}
            </Button>
          </form>
        </CardContent>
      </Card>

      <Card className="w-full max-w-sm mt-4 bg-primary/5 border-primary/20">
        <CardContent className="p-5 space-y-1">
          <p className="text-sm font-semibold text-foreground">Demo credentials:</p>
          <p className="text-sm text-muted-foreground">
            Email: <span className="font-mono text-foreground">manager@casaserena.com</span>
          </p>
          <p className="text-sm text-muted-foreground">
            Password: <span className="font-mono text-foreground">CasaSerena2026!</span>
          </p>
        </CardContent>
      </Card>

      <p className="mt-4 text-sm text-muted-foreground">
        Don&apos;t have an account?{" "}
        <Link href="/onboarding" className="text-primary font-medium hover:underline">
          Sign up free
        </Link>
      </p>
    </div>
  );
}
