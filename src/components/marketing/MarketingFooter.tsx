"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Separator } from "@/components/ui/separator";
import { LogoFull } from "@/components/Logo";
import { Globe } from "lucide-react";
import { type MarketingLocale, MARKETING_LOCALES } from "@/lib/i18n/marketing-translations";

const LOCALE_LABELS: Record<MarketingLocale, string> = {
  en: "English",
  it: "Italiano",
  de: "Deutsch",
  fr: "Français",
};

export function MarketingFooter({ locale = "en" as MarketingLocale }) {
  const pathname = usePathname();
  const prefix = locale === "en" ? "" : `/${locale}`;

  // Strip locale prefix from current path to get the base path
  const basePath = pathname.replace(/^\/(it|de|fr)/, "") || "/bedly";

  function localizedHref(l: MarketingLocale) {
    const p = l === "en" ? "" : `/${l}`;
    return `${p}${basePath}`;
  }

  return (
    <footer className="border-t border-border">
      <div className="mx-auto max-w-6xl px-6 py-12">
        <div className="grid grid-cols-2 md:grid-cols-5 gap-8">
          {/* Logo + tagline */}
          <div className="col-span-2 md:col-span-1">
            <Link href={`${prefix}/bedly`} className="mb-4 inline-block" aria-label="Bedly home">
              <LogoFull />
            </Link>
            <p className="text-sm text-muted-foreground">
              Direct booking system for B&Bs and small hotels.
            </p>
          </div>

          {/* Bedly */}
          <div>
            <h4 className="font-semibold text-foreground text-sm mb-3">Bedly</h4>
            <div className="space-y-2 text-sm text-muted-foreground">
              <Link href={`${prefix}/bedly#pricing`} className="block hover:text-foreground">Pricing</Link>
              <Link href={`${prefix}/bedly#how`} className="block hover:text-foreground">How it works</Link>
              <Link href="/signup" className="block hover:text-foreground">Sign up free</Link>
            </div>
          </div>

          {/* Features */}
          <div>
            <h4 className="font-semibold text-foreground text-sm mb-3">Features</h4>
            <div className="space-y-2 text-sm text-muted-foreground">
              <Link href={`${prefix}/features/booking-widget`} className="block hover:text-foreground">Booking widget</Link>
              <Link href={`${prefix}/features/smart-dashboard`} className="block hover:text-foreground">Smart dashboard</Link>
              <Link href={`${prefix}/features/ai-concierge`} className="block hover:text-foreground">AI concierge</Link>
              <span className="block text-muted-foreground/50">Guest CRM <span className="text-xs">(coming soon)</span></span>
              <span className="block text-muted-foreground/50">Smart lock <span className="text-xs">(coming soon)</span></span>
              <span className="block text-muted-foreground/50">Mobile app <span className="text-xs">(coming soon)</span></span>
            </div>
          </div>

          {/* Resources */}
          <div>
            <h4 className="font-semibold text-foreground text-sm mb-3">Resources</h4>
            <div className="space-y-2 text-sm text-muted-foreground">
              <Link href={`${prefix}/partners`} className="block hover:text-foreground">Partner program</Link>
              <Link href={`${prefix}/services`} className="block hover:text-foreground">Website service</Link>
              <Link href="/book/00000000-0000-0000-0000-000000000001" className="block hover:text-foreground">Live demo</Link>
            </div>
          </div>

          {/* Support */}
          <div>
            <h4 className="font-semibold text-foreground text-sm mb-3">Support</h4>
            <div className="space-y-2 text-sm text-muted-foreground">
              <a href="mailto:hello@bedly.io" className="block hover:text-foreground">Contact us</a>
              <Link href="/help" className="block hover:text-foreground">Help center</Link>
            </div>
          </div>
        </div>

        <Separator className="my-8" />

        <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
          <p className="text-sm text-muted-foreground">
            &copy; {new Date().getFullYear()} Bedly. All rights reserved.
          </p>
          <div className="flex items-center gap-6 text-sm text-muted-foreground">
            {/* Language switcher */}
            <div className="flex items-center gap-1">
              <Globe size={14} />
              {MARKETING_LOCALES.map((l) => (
                <Link
                  key={l}
                  href={localizedHref(l)}
                  className={`px-1.5 py-0.5 rounded text-xs ${l === locale ? "font-bold text-foreground" : "hover:text-foreground"}`}
                >
                  {LOCALE_LABELS[l]}
                </Link>
              ))}
            </div>
            <Link href="/privacy" className="hover:text-foreground">Privacy</Link>
            <Link href="/terms" className="hover:text-foreground">Terms</Link>
          </div>
        </div>
      </div>
    </footer>
  );
}
