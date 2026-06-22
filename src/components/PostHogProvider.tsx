"use client";

import { useEffect } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { initPostHog, getPostHog, optOutPostHog } from "@/lib/analytics/posthog";

const CONSENT_KEY = "bedly-cookie-consent";

export function PostHogProvider({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const searchParams = useSearchParams();

  useEffect(() => {
    // Only init when the user has explicitly accepted analytics cookies.
    // GDPR Art. 5(1)(a) — no tracking before consent.
    const stored = localStorage.getItem(CONSENT_KEY);
    if (stored === "accepted") {
      initPostHog();
    } else if (stored === "rejected") {
      optOutPostHog();
    }

    // Handle same-tab consent decisions (CookieBanner dispatches this event).
    function onConsentChange(e: Event) {
      const decision = (e as CustomEvent<string>).detail;
      if (decision === "accepted") {
        initPostHog();
      } else {
        optOutPostHog();
      }
    }

    // Handle cross-tab consent changes (storage event fires in other tabs).
    function onStorage(e: StorageEvent) {
      if (e.key !== CONSENT_KEY) return;
      if (e.newValue === "accepted") {
        initPostHog();
      } else {
        optOutPostHog();
      }
    }

    window.addEventListener("bedly:consent", onConsentChange);
    window.addEventListener("storage", onStorage);
    return () => {
      window.removeEventListener("bedly:consent", onConsentChange);
      window.removeEventListener("storage", onStorage);
    };
  }, []);

  // Track page views on route change — only fires when PostHog is initialised.
  useEffect(() => {
    const ph = getPostHog();
    if (pathname && ph) {
      let url = window.origin + pathname;
      if (searchParams.toString()) {
        url = url + "?" + searchParams.toString();
      }
      ph.capture("$pageview", { $current_url: url });
    }
  }, [pathname, searchParams]);

  return <>{children}</>;
}
