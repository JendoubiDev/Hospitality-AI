"use client";

import { useState, useEffect } from "react";
import { usePathname } from "next/navigation";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import Link from "next/link";

const CONSENT_KEY = "bedly-cookie-consent";

// Banner appears only on marketing/landing pages. Hide everywhere the user
// is in a focused flow (dashboard, auth, booking widget, guest journey) —
// either because the banner would overlap with modal dialogs (Radix traps
// focus and swallows outside clicks) or because it's just visual clutter
// in a signed-in product experience.
const HIDDEN_PATH_PREFIXES = [
  "/manager",        // entire dashboard
  "/book/",          // booking widget
  "/booking/",       // booking-specific pages (cancel, success, bank-transfer, etc.)
  "/guide/",         // guest digital guide
  "/verify",         // ID verification flow (also catches /verify-email)
  "/chat/",          // guest chat
  "/review/",        // post-stay review
  "/setup",          // property setup wizard
  "/signup",         // registration
  "/login",          // login
  "/forgot-password",
  "/reset-password",
  "/onboarding",     // AI onboarding chat
];

type Consent = "accepted" | "rejected" | null;

export default function CookieBanner() {
  const pathname = usePathname();
  const [consent, setConsent] = useState<Consent>(() => {
    if (typeof window !== "undefined") {
      const stored = localStorage.getItem(CONSENT_KEY);
      if (stored) return stored as Consent;
    }
    return null;
  });
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (consent) return;
    // Show banner after a short delay
    const timer = setTimeout(() => setVisible(true), 1000);
    return () => clearTimeout(timer);
  }, [consent]);

  // Bail out on pages that own the viewport with a modal/widget.
  const onHiddenPath = HIDDEN_PATH_PREFIXES.some(
    (p) => pathname === p || pathname?.startsWith(p)
  );

  function accept() {
    localStorage.setItem(CONSENT_KEY, "accepted");
    setConsent("accepted");
    setVisible(false);
  }

  function reject() {
    localStorage.setItem(CONSENT_KEY, "rejected");
    setConsent("rejected");
    setVisible(false);
  }

  if (!visible || consent || onHiddenPath) return null;

  return (
    <div className="fixed bottom-0 left-0 right-0 z-[60] p-4 sm:p-6">
      <div className="mx-auto max-w-lg">
        <div className="rounded-2xl border border-border bg-card p-5 shadow-lg space-y-4">
          <div>
            <h3 className="font-semibold text-foreground text-sm">We use cookies</h3>
            <p className="text-sm text-muted-foreground mt-1 leading-relaxed">
              We use essential cookies for authentication and functionality. No tracking or advertising cookies.{" "}
              <Link href="/cookies" className="text-primary hover:underline">
                Learn more
              </Link>
            </p>
          </div>
          <div className="flex gap-2">
            <Button onClick={accept} size="sm" className="flex-1">
              Accept
            </Button>
            <Button onClick={reject} variant="outline" size="sm" className="flex-1">
              Reject non-essential
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
