"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { LogoFull } from "@/components/Logo";
import { Check, ArrowRight } from "lucide-react";

export default function ComingSoonPage() {
  const [email, setEmail] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.includes("@")) return;
    setLoading(true);

    try {
      await fetch("/api/waitlist", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
    } catch {
      // Still show success — we don't want to lose the lead
    }

    setSubmitted(true);
    setLoading(false);
  };

  return (
    <div className="min-h-screen bg-background flex flex-col">
      {/* Content */}
      <main className="flex-1 flex items-center justify-center px-6">
        <div className="max-w-lg w-full text-center space-y-8">
          <LogoFull className="mx-auto" />

          <div className="space-y-4">
            <h1 className="text-4xl md:text-5xl font-extrabold text-foreground tracking-tight leading-tight">
              Direct bookings for your B&B.
              <br />
              <span className="text-primary">Coming soon.</span>
            </h1>
            <p className="text-lg text-muted-foreground leading-relaxed max-w-md mx-auto">
              Bedly is the booking system built for small B&Bs and boutique hotels. Beautiful booking page, smart dashboard, AI concierge — live in 15 minutes.
            </p>
          </div>

          {submitted ? (
            <div className="flex items-center justify-center gap-3 rounded-xl bg-primary/5 border border-primary/20 p-4">
              <div className="h-8 w-8 rounded-full bg-primary/10 flex items-center justify-center shrink-0">
                <Check size={16} className="text-primary" />
              </div>
              <p className="text-sm text-foreground">
                You&apos;re on the list! We&apos;ll notify you when we launch.
              </p>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="flex gap-3 max-w-sm mx-auto">
              <Input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                required
                className="flex-1"
              />
              <Button type="submit" disabled={loading}>
                {loading ? "..." : "Notify me"}
              </Button>
            </form>
          )}

          <div className="flex items-center justify-center gap-8 text-sm text-muted-foreground pt-4">
            <span>Free plan available</span>
            <span>·</span>
            <span>Setup in 15 minutes</span>
            <span>·</span>
            <span>Zero commissions</span>
          </div>
        </div>
      </main>

      {/* Footer */}
      <footer className="px-6 py-6 text-center">
        <p className="text-xs text-muted-foreground">
          &copy; {new Date().getFullYear()} Bedly. All rights reserved.
        </p>
      </footer>
    </div>
  );
}
