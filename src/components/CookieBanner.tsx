"use client";

import { useState, useEffect } from "react";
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
  "/manager",
  "/book/",
  "/booking/",
  "/guide/",
  "/stay/",
  "/verify",
  "/chat/",
  "/review/",
  "/setup",
  "/signup",
  "/login",
  "/forgot-password",
  "/reset-password",
  "/onboarding",
];

type Consent = "accepted" | "rejected" | null;

export default function CookieBanner() {
  const [consent, setConsent] = useState<Consent>(null);
  const [visible, setVisible] = useState(false);
  const [onHiddenPath, setOnHiddenPath] = useState(true); // hide until we know client-side

  useEffect(() => {
    // Read consent + current path only on the client to avoid any SSR / hydration issues.
    let stored: Consent = null;
    try {
      const raw = localStorage.getItem(CONSENT_KEY);
      if (raw === "accepted" || raw === "rejected") stored = raw;
    } catch {
      // ignore — private browsing or storage blocked
    }
    const path = window.location.pathname;
    const hidden = HIDDEN_PATH_PREFIXES.some((p) => path === p || path.startsWith(p));
    requestAnimationFrame(() => {
      setConsent(stored);
      setOnHiddenPath(hidden);
    });
  }, []);

  useEffect(() => {
    if (consent || onHiddenPath) return;
    const timer = setTimeout(() => requestAnimationFrame(() => setVisible(true)), 1000);
    return () => clearTimeout(timer);
  }, [consent, onHiddenPath]);

  function accept() {
    localStorage.setItem(CONSENT_KEY, "accepted");
    window.dispatchEvent(new CustomEvent("bedly:consent", { detail: "accepted" }));
    setConsent("accepted");
    setVisible(false);
  }

  function reject() {
    localStorage.setItem(CONSENT_KEY, "rejected");
    window.dispatchEvent(new CustomEvent("bedly:consent", { detail: "rejected" }));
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
